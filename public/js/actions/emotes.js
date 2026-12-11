import { clamp, easeInOutCubic } from '../engine/morph.js';
import { windowT } from '../engine/timeline.js';

export function evaluateSoloEmote(emoteId, t, characterKind) {
    const progress = clamp(t, 0, 1);

    if (emoteId === 'WAVE') {
        const wave = Math.sin(progress * Math.PI * 6);
        const hop = Math.abs(Math.sin(progress * Math.PI * 2)) * 20;
        return {
            offsetY: -hop,
            expression: 'giggle',
            blushAlpha: characterKind === 'smiley' ? 0.55 : 1,
            blushHashes: true,
            armR: { dx: 44 + wave * 10, dy: -62 + wave * 8 },
            earAngleR: 0.17 + wave * 0.16,
        };
    }

    if (emoteId === 'CRY') {
        const sob = Math.abs(Math.sin(progress * Math.PI * 6));
        return {
            offsetY: -sob * 4,
            scaleY: 1 - sob * 0.04,
            expression: 'cry',
            armL: { dx: -24, dy: -48 - sob * 5 },
            armR: { dx: 24, dy: -48 - sob * 5 },
        };
    }

    if (emoteId === 'BLOW_HEART') {
        const lean = Math.sin(windowT(progress, 0.0, 0.45) * Math.PI);
        return {
            rotation: 0.11 * lean,
            expression: progress < 0.45 ? 'kiss_pucker' : 'happy',
            blushAlpha: 0.88,
            blushHashes: true,
            armR: { dx: 40, dy: -44 },
        };
    }

    if (emoteId === 'TANTRUM') {
        // Spoiled_Rabbit #012 & #038: puffed angry cheeks + rapid little foot stomps
        const stomp = Math.sin(progress * Math.PI * 10);
        const puff = Math.sin(progress * Math.PI);
        return {
            offsetY: -Math.abs(stomp) * 6,
            rotation: stomp * 0.06,
            scaleX: 1 + puff * 0.07,
            expression: 'tantrum',
            blushScale: 1.25,
            blushHashes: true,
            legLiftL: Math.max(0, stomp) * 7,
            legLiftR: Math.max(0, -stomp) * 7,
            armL: { dx: -38, dy: -32 - Math.max(0, stomp) * 10 },
            armR: { dx: 38, dy: -32 - Math.max(0, -stomp) * 10 },
        };
    }

    if (emoteId === 'DANCE') {
        // Spoiled_Rabbit #006 & #016: joyful bouncy wiggle dance with alternating raised paws
        const beat = Math.sin(progress * Math.PI * 6);
        const bounce = Math.abs(Math.sin(progress * Math.PI * 6));
        return {
            offsetX: beat * 10,
            offsetY: -bounce * 16,
            rotation: beat * 0.12,
            scaleX: 1 + (1 - bounce) * 0.05,
            scaleY: 1 - (1 - bounce) * 0.04,
            expression: 'giggle',
            blushAlpha: 0.8,
            blushHashes: true,
            earAngleL: -0.14 + beat * 0.22,
            earAngleR: 0.17 + beat * 0.22,
            armL: { dx: -40, dy: -46 - Math.max(0, beat) * 16 },
            armR: { dx: 40, dy: -46 - Math.max(0, -beat) * 16 },
        };
    }

    if (emoteId === 'SULK') {
        // Spoiled_Rabbit #024 & #039: dramatic gloomy floor pancake melt
        const melt = easeInOutCubic(windowT(progress, 0.0, 0.22)) * (1 - easeInOutCubic(windowT(progress, 0.78, 1.0)));
        return {
            morph: { melted_puddle: melt },
            squashPuddle: melt * 0.9,
            expression: 'sulk',
            earAngleL: -0.42 * melt,
            earAngleR: 0.42 * melt,
            armL: { dx: -54 * melt - 33 * (1 - melt), dy: -4 * melt - 16 * (1 - melt) },
            armR: { dx: 54 * melt + 33 * (1 - melt), dy: -4 * melt - 16 * (1 - melt) },
        };
    }

    return {};
}
