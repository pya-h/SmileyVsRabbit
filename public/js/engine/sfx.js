const DEFAULT_SAMPLE_RATE = 44100;

function softLimit(x) {
    return Math.tanh(x);
}

function biquadBandpassFilter(samples, sampleRate, centerHz, q = 2.5) {
    const out = new Float32Array(samples.length);
    const w0 = (2 * Math.PI * centerHz) / sampleRate;
    const cosW0 = Math.cos(w0);
    const alpha = Math.sin(w0) / (2 * q);
    const b0 = alpha;
    const b1 = 0;
    const b2 = -alpha;
    const a0 = 1 + alpha;
    const a1 = -2 * cosW0;
    const a2 = 1 - alpha;

    let x1 = 0;
    let x2 = 0;
    let y1 = 0;
    let y2 = 0;
    for (let i = 0; i < samples.length; i++) {
        const x0 = samples[i];
        const y0 = (b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
        out[i] = y0;
        x2 = x1;
        x1 = x0;
        y2 = y1;
        y1 = y0;
    }
    return out;
}

function deterministicNoise(index) {
    // repeatable hash noise so tests and foley grains sound crisp and consistent
    let n = (index * 374761393) ^ 0x5bf03635;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1;
}

/**
 * Pure PCM cartoon foley & cute vocal synthesizer.
 * Exported so unit tests can verify finite, non-silent waveforms in Node without WebAudio hardware.
 */
export function synthesizeLibrarySamples(sampleRate = DEFAULT_SAMPLE_RATE) {
    return {
        smooch: buildSmoochPcm(sampleRate),
        chomp: buildChompPcm(sampleRate),
        munch: buildMunchPcm(sampleRate),
        gulp: buildGulpPcm(sampleRate),
        pop: buildPopPcm(sampleRate),
        bop: buildBopPcm(sampleRate),
        bonk: buildBonkPcm(sampleRate),
        boing: buildBoingPcm(sampleRate),
        squish: buildSquishPcm(sampleRate),
        pounce: buildPouncePcm(sampleRate),
        zzz: buildZzzPcm(sampleRate),
    };
}

function buildSmoochPcm(sr) {
    const dur = 0.22;
    const len = Math.floor(sr * dur);
    const rawNoise = new Float32Array(len);
    for (let i = 0; i < len; i++) {
        rawNoise[i] = deterministicNoise(i + 11);
    }
    const kissAir = biquadBandpassFilter(rawNoise, sr, 3400, 2.2);
    const lipSnap = biquadBandpassFilter(rawNoise, sr, 1450, 4.5);

    const out = new Float32Array(len);
    let phase = 0;
    let voicePhase = 0;
    for (let i = 0; i < len; i++) {
        const t = i / sr;
        // suction lip-pop transient at t = 0..0.055s
        const popEnv = t < 0.06 ? Math.sin((t / 0.06) * Math.PI) * Math.exp(-t * 28) : 0;
        const popFreq = 1320 - Math.min(1, t / 0.055) * 960;
        phase += (2 * Math.PI * popFreq) / sr;
        const lipPop = Math.sin(phase) * popEnv * 0.72 + lipSnap[i] * popEnv * 1.4;

        // airy wet kiss smooch burst
        const airEnv = t < 0.085 ? Math.exp(-Math.pow((t - 0.024) / 0.022, 2)) : 0;
        const air = kissAir[i] * airEnv * 0.95;

        // cute tiny "mwah!" vocalized bell tail (0.045..0.21s)
        let mwah = 0;
        if (t >= 0.04) {
            const vt = t - 0.04;
            const vEnv = Math.sin(Math.min(1, vt / 0.17) * Math.PI) * Math.exp(-vt * 8);
            const vFreq = 640 + Math.sin(Math.min(1, vt / 0.11) * Math.PI) * 250;
            voicePhase += (2 * Math.PI * vFreq) / sr;
            mwah = (Math.sin(voicePhase) * 0.65 + Math.sin(voicePhase * 2) * 0.28) * vEnv * 0.42;
        }

        out[i] = softLimit((lipPop + air + mwah) * 0.9);
    }
    return out;
}

function buildChompPcm(sr) {
    const dur = 0.19;
    const len = Math.floor(sr * dur);
    const grains = new Float32Array(len);

    // cluster of crisp cartoon bite micro-fractures + teeth clack
    for (let i = 0; i < len; i++) {
        const t = i / sr;
        const burst1 = Math.exp(-Math.pow((t - 0.018) / 0.014, 2));
        const burst2 = Math.exp(-Math.pow((t - 0.052) / 0.018, 2)) * 0.75;
        const n = deterministicNoise(i + 103);
        const crackle = Math.abs(n) > 0.62 ? n * 1.8 : n * 0.25;
        grains[i] = crackle * (burst1 + burst2);
    }

    const crispLow = biquadBandpassFilter(grains, sr, 1150, 2.4);
    const crispHigh = biquadBandpassFilter(grains, sr, 3200, 2.8);

    const out = new Float32Array(len);
    let jawPhase = 0;
    for (let i = 0; i < len; i++) {
        const t = i / sr;
        const jawEnv = Math.exp(-t * 26) * (t < 0.004 ? t / 0.004 : 1);
        const jawFreq = 310 * Math.exp(-t * 14) + 75;
        jawPhase += (2 * Math.PI * jawFreq) / sr;
        const jawSnap = (Math.sin(jawPhase) + 0.35 * Math.sin(jawPhase * 2.4)) * jawEnv * 0.55;

        out[i] = softLimit((jawSnap + crispLow[i] * 1.35 + crispHigh[i] * 1.15) * 0.92);
    }
    return out;
}

function buildMunchPcm(sr) {
    const dur = 0.22;
    const len = Math.floor(sr * dur);
    const grains = new Float32Array(len);
    for (let i = 0; i < len; i++) {
        const t = i / sr;
        const b1 = Math.exp(-Math.pow((t - 0.02) / 0.015, 2));
        const b2 = Math.exp(-Math.pow((t - 0.085) / 0.017, 2)) * 0.9;
        const b3 = Math.exp(-Math.pow((t - 0.145) / 0.015, 2)) * 0.8;
        const n = deterministicNoise(i + 509);
        grains[i] = (Math.abs(n) > 0.55 ? n * 1.9 : n * 0.2) * (b1 + b2 + b3);
    }
    const crunchA = biquadBandpassFilter(grains, sr, 1650, 2.2);
    const crunchB = biquadBandpassFilter(grains, sr, 4100, 2.6);

    const out = new Float32Array(len);
    let p = 0;
    for (let i = 0; i < len; i++) {
        const t = i / sr;
        const env = Math.exp(-((t % 0.065) * 38));
        p += (2 * Math.PI * (260 + (t % 0.065) * 1400)) / sr;
        const squeak = Math.sin(p) * env * 0.2;
        out[i] = softLimit((crunchA[i] * 1.4 + crunchB[i] * 1.3 + squeak) * 0.9);
    }
    return out;
}

function buildGulpPcm(sr) {
    const dur = 0.38;
    const len = Math.floor(sr * dur);
    const out = new Float32Array(len);
    let p1 = 0;
    let p2 = 0;
    let dropPhase = 0;

    for (let i = 0; i < len; i++) {
        const t = i / sr;
        // throat gulp 1 (downward resonance) + belly water-droplet bloop (upward chirp)
        let sample = 0;
        if (t < 0.22) {
            const u = t / 0.22;
            const env = Math.sin(u * Math.PI) * (0.7 + 0.3 * Math.sin(u * Math.PI * 3));
            const f1 = 460 - u * 290 + Math.sin(u * Math.PI * 2) * 70;
            const f2 = 1020 - u * 520;
            p1 += (2 * Math.PI * f1) / sr;
            p2 += (2 * Math.PI * f2) / sr;
            sample += (Math.sin(p1) * 0.68 + Math.sin(p2) * 0.24) * env * 0.72;
        }
        if (t >= 0.20) {
            const bt = t - 0.20;
            const bEnv = Math.exp(-bt * 18) * Math.sin(Math.min(1, bt / 0.015) * (Math.PI / 2));
            const bFreq = 210 + Math.min(1, bt / 0.085) * 620;
            dropPhase += (2 * Math.PI * bFreq) / sr;
            sample += Math.sin(dropPhase) * bEnv * 0.65;
        }
        out[i] = softLimit(sample);
    }
    return out;
}

function buildPopPcm(sr) {
    const dur = 0.16;
    const len = Math.floor(sr * dur);
    const out = new Float32Array(len);
    let p = 0;
    let chimeP = 0;
    for (let i = 0; i < len; i++) {
        const t = i / sr;
        const popEnv = t < 0.065 ? Math.sin(Math.min(1, t / 0.006) * (Math.PI / 2)) * Math.exp(-t * 36) : 0;
        const freq = 220 + Math.pow(Math.min(1, t / 0.042), 1.5) * 1080;
        p += (2 * Math.PI * freq) / sr;

        chimeP += (2 * Math.PI * 1568) / sr;
        const chimeEnv = t >= 0.02 ? Math.exp(-(t - 0.02) * 22) : 0;
        out[i] = softLimit(Math.sin(p) * popEnv * 0.85 + Math.sin(chimeP) * chimeEnv * 0.28);
    }
    return out;
}

function buildBopPcm(sr) {
    const dur = 0.14;
    const len = Math.floor(sr * dur);
    const noise = new Float32Array(len);
    for (let i = 0; i < len; i++) {
        noise[i] = deterministicNoise(i + 907);
    }
    const slapSnap = biquadBandpassFilter(noise, sr, 2400, 1.6);

    const out = new Float32Array(len);
    let thumpP = 0;
    let squeakP = 0;
    for (let i = 0; i < len; i++) {
        const t = i / sr;
        // crisp cartoon palm-slap crack + hollow bongo cheek bounce + tiny rubber squeak
        const snapEnv = Math.exp(-t * 85);
        const thumpEnv = Math.exp(-t * 28);
        const thumpFreq = 410 * Math.exp(-t * 18) + 125;
        thumpP += (2 * Math.PI * thumpFreq) / sr;

        const sqEnv = t >= 0.015 && t < 0.085 ? Math.sin(((t - 0.015) / 0.07) * Math.PI) : 0;
        const sqFreq = 1320 + Math.sin(t * 90) * 240;
        squeakP += (2 * Math.PI * sqFreq) / sr;

        const val = slapSnap[i] * snapEnv * 1.45 + Math.sin(thumpP) * thumpEnv * 0.68 + Math.sin(squeakP) * sqEnv * 0.22;
        out[i] = softLimit(val * 0.92);
    }
    return out;
}

function buildBonkPcm(sr) {
    const dur = 0.42;
    const len = Math.floor(sr * dur);
    const out = new Float32Array(len);
    let woodP1 = 0;
    let woodP2 = 0;
    let timpP = 0;
    let squeakP = 0;
    let birdP = 0;

    for (let i = 0; i < len; i++) {
        const t = i / sr;
        // 1. classic Tom & Jerry hollow coconut/woodblock knock (inharmonic 590Hz + 965Hz)
        const woodEnv = Math.exp(-t * 36);
        woodP1 += (2 * Math.PI * 590) / sr;
        woodP2 += (2 * Math.PI * 965) / sr;
        const wood = (Math.sin(woodP1) * 0.65 + Math.sin(woodP2) * 0.45) * woodEnv;

        // 2. deep cartoon timpani pitch-bend thud (195Hz -> 62Hz -> 84Hz)
        const timpEnv = Math.exp(-t * 9.5);
        const timpFreq = t < 0.08 ? 195 - (t / 0.08) * 133 : 62 + Math.min(1, (t - 0.08) / 0.16) * 22;
        timpP += (2 * Math.PI * timpFreq) / sr;
        const timp = Math.sin(timpP) * timpEnv * 0.62;

        // 3. rubber squeaky-mallet squonk (0.01..0.14s)
        let squeak = 0;
        if (t >= 0.01 && t < 0.14) {
            const st = (t - 0.01) / 0.13;
            const sEnv = Math.sin(st * Math.PI);
            const sFreq = 960 + Math.sin(st * Math.PI) * 680;
            squeakP += (2 * Math.PI * sFreq) / sr;
            squeak = (Math.sin(squeakP) + 0.25 * Math.sin(squeakP * 2)) * sEnv * 0.34;
        }

        // 4. dizzy orbiting-stars bird trill tail (0.14..0.41s)
        let bird = 0;
        if (t >= 0.14) {
            const bt = t - 0.14;
            const bEnv = Math.sin(Math.min(1, bt / 0.27) * Math.PI) * 0.26;
            const bFreq = 1920 + Math.sin(bt * 68) * 280;
            birdP += (2 * Math.PI * bFreq) / sr;
            bird = Math.sin(birdP) * bEnv;
        }

        out[i] = softLimit((wood * 0.72 + timp + squeak + bird) * 0.9);
    }
    return out;
}

function buildBoingPcm(sr) {
    const dur = 0.44;
    const len = Math.floor(sr * dur);
    const out = new Float32Array(len);
    let carrierP = 0;
    for (let i = 0; i < len; i++) {
        const t = i / sr;
        // classic Looney Tunes vibrating coil-spring jaw-harp BOIOIOING
        const env = Math.exp(-t * 5.8) * (t < 0.005 ? t / 0.005 : 1);
        const wobble = Math.sin(2 * Math.PI * 18.5 * t) * Math.exp(-t * 3.4);
        const freq = 250 + t * 280 + wobble * 165;
        carrierP += (2 * Math.PI * freq) / sr;
        const fm = Math.sin(carrierP + Math.sin(carrierP * 2.02) * (1.35 * env));
        out[i] = softLimit(fm * env * 0.76);
    }
    return out;
}

function buildSquishPcm(sr) {
    const dur = 0.18;
    const len = Math.floor(sr * dur);
    const out = new Float32Array(len);
    let p = 0;
    let bodyP = 0;
    for (let i = 0; i < len; i++) {
        const t = i / sr;
        const u = t / dur;
        // cute plush mochi-dough / rubber-ducky soft squeeze
        const env = Math.sin(u * Math.PI) * Math.exp(-t * 4.5);
        const freq = 580 + Math.sin(u * Math.PI * 2) * 320;
        p += (2 * Math.PI * freq) / sr;
        bodyP += (2 * Math.PI * (145 - u * 45)) / sr;
        const val = (Math.sin(p) * 0.52 + Math.sin(p * 2) * 0.22) * env + Math.sin(bodyP) * Math.exp(-t * 22) * 0.38;
        out[i] = softLimit(val * 0.85);
    }
    return out;
}

function buildPouncePcm(sr) {
    const dur = 0.34;
    const len = Math.floor(sr * dur);
    const noise = new Float32Array(len);
    for (let i = 0; i < len; i++) {
        noise[i] = deterministicNoise(i + 1301);
    }
    const breath = biquadBandpassFilter(noise, sr, 2100, 3.0);

    const out = new Float32Array(len);
    let whistleP = 0;
    for (let i = 0; i < len; i++) {
        const t = i / sr;
        const u = t / dur;
        // classic rising-then-dipping cartoon slide-whistle zoom!
        const env = Math.sin(u * Math.PI);
        const freq = u < 0.72
            ? 520 + (u / 0.72) * 980
            : 1500 - ((u - 0.72) / 0.28) * 460;
        whistleP += (2 * Math.PI * freq) / sr;
        const whistle = Math.sin(whistleP) * 0.62 + breath[i] * 0.28;
        out[i] = softLimit(whistle * env * 0.82);
    }
    return out;
}

function buildZzzPcm(sr) {
    const dur = 0.1;
    const len = Math.floor(sr * dur);
    const out = new Float32Array(len);
    let phase = 0;
    for (let i = 0; i < len; i++) {
        const t = i / sr;
        const env = Math.exp(-t * 12) * (0.55 + 0.45 * Math.sin(t * Math.PI));
        const freq = 880 - (t / dur) * 620;
        phase += (2 * Math.PI * freq) / sr;
        out[i] = softLimit(Math.sin(phase) * env * 0.75);
    }
    return out;
}

export class SfxEngine {
    constructor() {
        this.ctx = null;
        this.muted = false;
        this.buffers = null;
    }

    unlock() {
        if (typeof window === 'undefined') {
            return null;
        }
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) {
            return null;
        }
        if (!this.ctx) {
            this.ctx = new AudioCtx();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
        if (!this.buffers && typeof this.ctx.createBuffer === 'function') {
            this._ensureBuffers();
        }
        return this.ctx;
    }

    _ensureBuffers() {
        if (this.buffers || !this.ctx) {
            return;
        }
        const sr = this.ctx.sampleRate || DEFAULT_SAMPLE_RATE;
        const pcmMap = synthesizeLibrarySamples(sr);
        this.buffers = {};
        for (const [name, floatData] of Object.entries(pcmMap)) {
            const buf = this.ctx.createBuffer(1, floatData.length, sr);
            if (typeof buf.copyToChannel === 'function') {
                buf.copyToChannel(floatData, 0);
            } else if (typeof buf.getChannelData === 'function') {
                buf.getChannelData(0).set(floatData);
            }
            this.buffers[name] = buf;
        }
    }

    isMuted() {
        return this.muted;
    }

    setMuted(muted) {
        this.muted = Boolean(muted);
    }

    toggleMute() {
        this.muted = !this.muted;
        if (!this.muted) {
            this.playUiTap();
        }
        return this.muted;
    }

    playBuffer(name, { rate = 1.0, gainLevel = 0.36, delaySec = 0 } = {}) {
        if (this.muted) {
            return false;
        }
        const ctx = this.unlock();
        if (!ctx) {
            return false;
        }
        const buffer = this.buffers?.[name];
        if (!buffer || typeof ctx.createBufferSource !== 'function') {
            return false;
        }
        const t0 = ctx.currentTime + delaySec;
        const src = ctx.createBufferSource();
        const gain = ctx.createGain();
        src.buffer = buffer;
        if (src.playbackRate) {
            src.playbackRate.setValueAtTime(rate, t0);
        }
        gain.gain.setValueAtTime(gainLevel, t0);
        src.connect(gain);
        gain.connect(ctx.destination);
        src.start(t0);
        return true;
    }

    playSmooch() {
        const pitchJitter = 0.94 + Math.random() * 0.14;
        if (!this.playBuffer('smooch', { rate: pitchJitter, gainLevel: 0.42 })) {
            this.tone(860, 420, 0.09, 'sine', 0.14);
        }
    }

    playChomp() {
        const pitchJitter = 0.95 + Math.random() * 0.12;
        if (!this.playBuffer('chomp', { rate: pitchJitter, gainLevel: 0.46 })) {
            this.tone(260, 105, 0.09, 'triangle', 0.16);
        }
    }

    playMunch() {
        const pitchJitter = 0.96 + Math.random() * 0.12;
        if (!this.playBuffer('munch', { rate: pitchJitter, gainLevel: 0.44 })) {
            this.tone(340, 180, 0.08, 'triangle', 0.14);
        }
    }

    playGulp() {
        if (!this.playBuffer('gulp', { rate: 1.0, gainLevel: 0.48 })) {
            this.tone(380, 140, 0.16, 'sine', 0.17);
        }
    }

    playPop() {
        if (!this.playBuffer('pop', { rate: 1.0, gainLevel: 0.46 })) {
            this.tone(300, 920, 0.11, 'sine', 0.18);
        }
    }

    playBop() {
        const pitchJitter = 0.92 + Math.random() * 0.18;
        if (!this.playBuffer('bop', { rate: pitchJitter, gainLevel: 0.44 })) {
            this.tone(340, 150, 0.06, 'triangle', 0.15);
        }
    }

    playBonk() {
        if (!this.playBuffer('bonk', { rate: 1.0, gainLevel: 0.50 })) {
            this.tone(200, 62, 0.22, 'sawtooth', 0.15);
        }
    }

    playBoing() {
        const pitchJitter = 0.96 + Math.random() * 0.1;
        if (!this.playBuffer('boing', { rate: pitchJitter, gainLevel: 0.42 })) {
            this.tone(210, 580, 0.24, 'sine', 0.14);
        }
    }

    playSquish() {
        const pitchJitter = 0.93 + Math.random() * 0.16;
        if (!this.playBuffer('squish', { rate: pitchJitter, gainLevel: 0.40 })) {
            this.tone(520, 680, 0.12, 'sine', 0.12);
        }
    }

    playPounce() {
        if (!this.playBuffer('pounce', { rate: 1.0, gainLevel: 0.40 })) {
            this.tone(520, 1280, 0.22, 'sine', 0.14);
        }
    }

    playZzz() {
        if (!this.playBuffer('zzz', { rate: 1.0, gainLevel: 0.34 })) {
            this.tone(700, 260, 0.1, 'sine', 0.2);
        }
    }

    playHeartThrow() {
        // sparkling cartoon harp glissando on giant heart hoist
        const notes = [523.25, 659.25, 783.99, 880.0, 1046.5, 1318.5];
        notes.forEach((hz, idx) => {
            this.tone(hz, hz * 1.01, 0.16, 'triangle', 0.085, idx * 0.036);
        });
    }

    playSnuggle() {
        // warm marimba-celesta cuddle chord + soft bunny coo
        this.playBuffer('squish', { rate: 1.15, gainLevel: 0.24 });
        const notes = [523.25, 659.25, 783.99, 987.77];
        notes.forEach((hz, idx) => {
            this.tone(hz, hz * 1.005, 0.22, 'sine', 0.08, idx * 0.05);
        });
    }

    playWhiff() {
        // quick cartoon bamboo-stick "fwoop" air swing
        this.tone(580, 210, 0.11, 'sine', 0.11);
        this.tone(760, 290, 0.09, 'triangle', 0.06, 0.015);
    }

    playClashFreeze() {
        // anime shock "BING-!" double bell sting
        this.tone(880, 1320, 0.08, 'triangle', 0.14);
        this.tone(1320, 1760, 0.11, 'sine', 0.12, 0.045);
    }

    playEmote(emoteId = 'WAVE') {
        if (emoteId === 'CRY') {
            // comical descending 3-sob cartoon violin/vocal whimper
            this.tone(740, 580, 0.13, 'triangle', 0.11, 0.0);
            this.tone(660, 500, 0.13, 'triangle', 0.11, 0.15);
            this.tone(580, 390, 0.20, 'triangle', 0.12, 0.30);
            return;
        }
        if (emoteId === 'TANTRUM') {
            // grumpy low double stomp + kettle puff
            this.playBuffer('bop', { rate: 0.72, gainLevel: 0.30, delaySec: 0.0 });
            this.playBuffer('bop', { rate: 0.78, gainLevel: 0.32, delaySec: 0.14 });
            this.tone(220, 145, 0.18, 'sawtooth', 0.08, 0.04);
            return;
        }
        if (emoteId === 'DANCE') {
            // bouncy 4-note cartoon xylophone riff
            const riff = [587.33, 739.99, 880.0, 1174.66];
            riff.forEach((hz, idx) => {
                this.tone(hz, hz, 0.11, 'triangle', 0.10, idx * 0.09);
            });
            return;
        }
        if (emoteId === 'SULK') {
            // classic sad descending slide-whistle "waaah..."
            this.tone(560, 220, 0.38, 'sine', 0.12, 0.0);
            this.tone(540, 205, 0.38, 'triangle', 0.06, 0.02);
            return;
        }
        // joyful two-syllable "hi-hiii!" chirp
        this.tone(660, 880, 0.09, 'sine', 0.10, 0.0);
        this.tone(880, 1175, 0.14, 'sine', 0.11, 0.10);
    }

    playUiTap() {
        this.playBuffer('pop', { rate: 1.35, gainLevel: 0.20 });
    }

    playMatchStart() {
        const fanfare = [523.25, 659.25, 783.99, 1046.5];
        fanfare.forEach((hz, idx) => {
            this.tone(hz, hz, 0.14, 'triangle', 0.09, idx * 0.07);
        });
    }

    tone(startHz, endHz, durationSec, wave = 'sine', gainLevel = 0.12, delaySec = 0) {
        if (this.muted) {
            return;
        }
        const ctx = this.unlock();
        if (!ctx) {
            return;
        }
        const t0 = ctx.currentTime + delaySec;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(startHz, t0);
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endHz), t0 + durationSec);

        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(gainLevel, t0 + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durationSec);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + durationSec + 0.02);
    }
}
