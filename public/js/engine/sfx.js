export class SfxEngine {
    constructor() {
        this.ctx = null;
        this.muted = false;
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
        return this.ctx;
    }

    isMuted() {
        return this.muted;
    }

    setMuted(muted) {
        this.muted = Boolean(muted);
    }

    toggleMute() {
        this.muted = !this.muted;
        return this.muted;
    }

    playSmooch() {
        this.tone(720, 420, 0.08, 'sine', 0.14);
        this.tone(920, 560, 0.06, 'triangle', 0.09, 0.03);
    }

    playChomp() {
        this.tone(240, 110, 0.09, 'triangle', 0.18);
        this.tone(160, 80, 0.07, 'square', 0.05, 0.01);
    }

    playGulp() {
        this.tone(360, 140, 0.16, 'sine', 0.17);
        this.tone(180, 310, 0.12, 'sine', 0.13, 0.14);
    }

    playPop() {
        this.tone(300, 820, 0.11, 'sine', 0.18);
    }

    playBop() {
        this.tone(320, 160, 0.06, 'triangle', 0.15);
    }

    playBonk() {
        this.tone(200, 62, 0.22, 'sawtooth', 0.15);
        this.tone(420, 140, 0.16, 'triangle', 0.16);
    }

    playBoing() {
        this.tone(210, 580, 0.24, 'sine', 0.14);
    }

    playSnuggle() {
        this.tone(440, 554, 0.18, 'sine', 0.09);
        this.tone(659, 880, 0.22, 'sine', 0.08, 0.07);
    }

    playWhiff() {
        this.tone(480, 260, 0.09, 'sine', 0.08);
    }

    playClashFreeze() {
        this.tone(680, 980, 0.09, 'triangle', 0.14);
    }

    playEmote() {
        this.tone(523, 784, 0.14, 'sine', 0.1);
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
