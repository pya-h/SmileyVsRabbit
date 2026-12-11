import { clamp } from '../engine/morph.js';
import { windowT } from '../engine/timeline.js';

export function evaluateSoloEmote(emoteId, t, characterKind) {
    const progress = clamp(t, 0, 1);

    if (emoteId === 'WAVE') {
        const wave = Math.sin(progress * Math.PI * 6);
        const hop = Math.abs(Math.sin(progress * Math.PI * 2)) * 18;
        return {
            offsetY: -hop,
            expression: 'happy',
            blushAlpha: characterKind === 'smiley' ? 0.45 : 1,
            armR: { dx: 42 + wave * 10, dy: -66 + wave * 8 },
            earAngleR: 0.14 + wave * 0.15,
        };
    }

    if (emoteId === 'CRY') {
        const sob = Math.abs(Math.sin(progress * Math.PI * 6));
        return {
            offsetY: -sob * 4,
            scaleY: 1 - sob * 0.04,
            expression: 'cry',
            armL: { dx: -26, dy: -62 - sob * 4 },
            armR: { dx: 26, dy: -62 - sob * 4 },
        };
    }

    if (emoteId === 'BLOW_HEART') {
        const lean = Math.sin(windowT(progress, 0.0, 0.45) * Math.PI);
        return {
            rotation: 0.1 * lean,
            expression: progress < 0.45 ? 'kiss_pucker' : 'happy',
            blushAlpha: 0.85,
            armR: { dx: 40, dy: -46 },
        };
    }

    return {};
}
