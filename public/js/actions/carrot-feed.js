import { clamp, easeInOutCubic, lerp } from '../engine/morph.js';
import { windowT } from '../engine/timeline.js';
import { drawFeedingCarrot } from '../characters/props.js';

// Sptlee #012 -> #094 & RaniRabbit #117: playfully shove a plump orange carrot into partner's mouth until they puff & munch
export const CARROT_FEED_ACTION = {
    id: 'CARROT_FEED',

    evaluateCoupled(t, ctx) {
        const approach = easeInOutCubic(windowT(t, 0.05, 0.24));
        const poke = easeInOutCubic(windowT(t, 0.20, 0.36));
        const stuffedPhase = t >= 0.36 && t < 0.82;
        const depart = easeInOutCubic(windowT(t, 0.82, 1.0));
        const active = approach * (1 - depart);

        const munchWave = stuffedPhase ? Math.sin(windowT(t, 0.36, 0.82) * Math.PI * 8) : 0;
        const chew = Math.abs(munchWave);

        if (t >= 0.26) {
            ctx.once('carrot_poke', () => {
                ctx.sfx?.playPop();
                ctx.particles?.spawnSweatDrops(ctx.anchor.x + ctx.dir * 38, ctx.anchor.y - 88, 2);
            });
        }
        for (const [key, cueT] of [['cm1', 0.40], ['cm2', 0.55], ['cm3', 0.70]]) {
            if (t >= cueT) {
                ctx.once(key, () => {
                    if (ctx.sfx?.playMunch) {
                        ctx.sfx.playMunch();
                    } else {
                        ctx.sfx?.playChomp();
                    }
                    if (key === 'cm3') {
                        ctx.particles?.spawnHeartBurst(ctx.anchor.x + ctx.dir * 24, ctx.anchor.y - 130, 3);
                    }
                });
            }
        }

        const attackerPose = {
            zBias: 0,
            relX: lerp(-58, -48, active) + (t >= 0.20 && t < 0.42 ? poke * 8 : 0),
            rotation: 0.11 * active,
            expression: t >= 0.38 ? 'giggle' : 'happy',
            blushAlpha: 0.65 * active,
            blushHashes: t >= 0.38,
            armR: t < 0.44
                ? { dx: lerp(33, 54, active), dy: lerp(-16, -54, active) }
                : { dx: 36, dy: -28 },
            armL: { dx: -30, dy: -16 },
        };

        const defenderPose = {
            zBias: 2,
            relX: lerp(58, 38, active),
            rotation: t >= 0.24 && t < 0.44 ? -0.12 * poke : -0.04 * active,
            scaleX: stuffedPhase ? 1 + chew * 0.04 : 1,
            scaleY: stuffedPhase ? 1 - chew * 0.035 : 1,
            morph: {
                stuffed_bulging_cheeks: stuffedPhase ? 0.45 + chew * 0.15 : 0,
            },
            // defender faces toward attacker (-dir), so +x in defender local face points right toward the carrot
            expression: stuffedPhase
                ? 'carrot_stuffed'
                : t >= 0.22 && t < 0.36
                    ? (ctx.defenderKind === 'smiley' ? 'shock_sweat' : 'shock')
                    : 'idle',
            blushAlpha: 0.85 * active,
            armL: stuffedPhase ? { dx: -26, dy: -36 } : { dx: -33, dy: -16 },
            armR: stuffedPhase ? { dx: 28, dy: -36 } : { dx: 33, dy: -16 },
        };

        return {
            attackerPose,
            defenderPose,
            cameraZoom: 1 + 0.06 * active,
            drawFront: (c, inkW) => {
                // show handheld carrot flying into mouth before switching to defender's stuffed leafy carrot mouth
                if (t >= 0.06 && t < 0.38) {
                    const cx = lerp(-6, 16, poke);
                    const cy = lerp(-56, -65, poke);
                    drawFeedingCarrot(c, cx, cy, -0.14, 0.96, inkW * 0.92);
                }
            },
        };
    },

    evaluateWhiff(t) {
        const jab = Math.sin(clamp(t, 0, 1) * Math.PI);
        return {
            offsetX: jab * 20,
            expression: 'happy',
            armR: { dx: 48, dy: -48 },
        };
    },
};
