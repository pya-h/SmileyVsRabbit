import { clamp, easeInOutCubic, easeOutBack, lerp } from '../engine/morph.js';
import { windowT } from '../engine/timeline.js';
import { PALETTE } from '../engine/palette.js';

export const SWALLOW_ACTION = {
    id: 'SWALLOW',

    evaluateCoupled(t, ctx) {
        const openJaw = easeInOutCubic(windowT(t, 0.06, 0.24));
        const diveIn = easeInOutCubic(windowT(t, 0.24, 0.42));
        const stuffedPhase = t >= 0.42 && t < 0.72;
        const popOut = easeOutBack(windowT(t, 0.72, 0.90), 1.45);
        const settle = easeInOutCubic(windowT(t, 0.88, 1.0));

        if (t >= 0.24) {
            ctx.once('gulp', () => ctx.sfx?.playGulp());
        }
        if (t >= 0.72) {
            ctx.once('pop', () => {
                ctx.sfx?.playPop();
                ctx.particles?.spawnStarburst(ctx.anchor.x + ctx.dir * 20, ctx.anchor.y - 84, PALETTE.STAR_YELLOW, 0.95);
                ctx.particles?.spawnHeartBurst(ctx.anchor.x + ctx.dir * 28, ctx.anchor.y - 120, 3);
            });
        }

        const jawWeight = t < 0.42 ? openJaw * (1 - clamp((t - 0.34) / 0.08, 0, 1)) : 0;
        const stuffedWeight = stuffedPhase
            ? clamp(windowT(t, 0.40, 0.46), 0, 1) * (1 - windowT(t, 0.69, 0.74))
            : 0;

        const wobble = stuffedPhase ? Math.sin(windowT(t, 0.42, 0.72) * Math.PI * 4) : 0;

        const attackerPose = {
            zBias: t < 0.30 ? 0 : 2,
            relX: stuffedPhase ? lerp(-24, 0, clamp(windowT(t, 0.40, 0.48), 0, 1)) : lerp(-56, -24, openJaw) * (1 - settle) + -56 * settle,
            offsetY: stuffedPhase ? Math.abs(wobble) * -6 : 0,
            rotation: wobble * 0.08,
            scaleX: stuffedPhase ? 1.04 + Math.abs(wobble) * 0.05 : 1,
            morph: {
                mega_swallow_jaw: jawWeight,
                stuffed_bulging_cheeks: stuffedWeight,
            },
            expression: jawWeight > 0.35 ? 'mega_swallow' : stuffedWeight > 0.3 ? 'stuffed' : 'idle',
            stuffedMini: stuffedWeight > 0.35 ? { scale: 1 + wobble * 0.08 } : null,
            armL: jawWeight > 0.3
                ? { dx: -40, dy: -60 }
                : stuffedWeight > 0.3
                    ? { dx: -48, dy: -34 }
                    : { dx: -34, dy: -28 },
            armR: jawWeight > 0.3
                ? { dx: 40, dy: -60 }
                : stuffedWeight > 0.3
                    ? { dx: 48, dy: -34 }
                    : { dx: 34, dy: -28 },
        };

        let defenderPose;
        if (t < 0.24) {
            const cower = easeInOutCubic(windowT(t, 0.08, 0.24));
            defenderPose = {
                zBias: 2,
                relX: lerp(56, 46, cower),
                rotation: 0.1 * cower,
                expression: cower > 0.4 ? (ctx.defenderKind === 'smiley' ? 'shock_sweat' : 'shock') : 'idle',
                armL: { dx: -36, dy: -52 },
                armR: { dx: 36, dy: -52 },
            };
        } else if (t < 0.42) {
            defenderPose = {
                zBias: 1,
                relX: lerp(46, -6, diveIn),
                offsetY: -Math.sin(diveIn * Math.PI) * 32 - diveIn * 24,
                rotation: -diveIn * 1.15,
                scaleX: lerp(1, 0.26, diveIn),
                scaleY: lerp(1, 0.26, diveIn),
                expression: ctx.defenderKind === 'smiley' ? 'shock_sweat' : 'shock',
            };
        } else if (t < 0.72) {
            defenderPose = {
                zBias: 0,
                visible: false,
                relX: 0,
            };
        } else {
            defenderPose = {
                zBias: 2,
                relX: lerp(14, 56, clamp(popOut, 0, 1)),
                offsetY: -Math.sin(clamp(windowT(t, 0.72, 0.94), 0, 1) * Math.PI) * 44,
                scaleX: lerp(0.55, 1, clamp(popOut, 0, 1)),
                scaleY: lerp(0.55, 1, clamp(popOut, 0, 1)),
                blushAlpha: 0.8 * (1 - settle),
                expression: 'happy',
            };
        }

        return {
            attackerPose,
            defenderPose,
            cameraZoom: 1 + 0.07 * clamp(openJaw + stuffedWeight, 0, 1) * (1 - settle),
        };
    },

    evaluateWhiff(t) {
        const chomp = Math.sin(clamp(t, 0, 1) * Math.PI);
        return {
            offsetX: chomp * 20,
            morph: { mega_swallow_jaw: chomp * 0.9 },
            expression: chomp > 0.35 ? 'mega_swallow' : 'idle',
        };
    },
};
