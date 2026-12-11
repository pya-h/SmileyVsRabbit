import { clamp, easeInOutCubic, easeOutBack, lerp } from '../engine/morph.js';
import { windowT } from '../engine/timeline.js';
import { drawSwayLines } from '../characters/props.js';
import { PALETTE } from '../engine/palette.js';

export const KISS_ACTION = {
    id: 'KISS',

    evaluateCoupled(t, ctx) {
        const approach = easeInOutCubic(windowT(t, 0.08, 0.28));
        const depart = easeInOutCubic(windowT(t, 0.78, 1.0));
        const active = approach * (1 - depart);

        const smoochBeat = t >= 0.28 && t <= 0.78 ? Math.sin(windowT(t, 0.28, 0.78) * Math.PI * 8) : 0;
        const smoochPulse = Math.max(0, smoochBeat);

        for (const [key, cueT] of [['k1', 0.30], ['k2', 0.43], ['k3', 0.56], ['k4', 0.69]]) {
            if (t >= cueT) {
                ctx.once(key, () => {
                    ctx.sfx?.playSmooch();
                    ctx.particles?.spawnHeartBurst(ctx.anchor.x, ctx.anchor.y - 125, 2);
                });
            }
        }

        const attackerX = lerp(-56, -24, active) + smoochPulse * 4;
        const defenderX = lerp(56, 28, active);

        const attackerPose = {
            zBias: 2,
            relX: attackerX,
            offsetY: -Math.sin(windowT(t, 0.12, 0.28) * Math.PI) * 14 - smoochPulse * 3,
            rotation: lerp(0, 0.12, active) + smoochPulse * 0.05,
            headRot: 0.08 * active,
            lookX: 4,
            expression: t >= 0.24 && t <= 0.8 ? 'kiss_pucker' : t > 0.8 ? 'happy' : 'idle',
            blushAlpha: 0.9 * active,
            blushScale: 1 + 0.18 * active,
            armR: { dx: lerp(30, 38, active), dy: lerp(-28, -42, active) },
            armL: { dx: lerp(-30, -24, active), dy: -26 },
        };

        const defenderPose = {
            zBias: 0,
            relX: defenderX,
            rotation: -0.06 * active - smoochPulse * 0.04,
            lookX: 4,
            expression: t >= 0.3 && t <= 0.82 ? 'happy' : 'idle',
            blushAlpha: 0.95 * active,
            blushScale: 1 + 0.22 * active,
            cheekIndentSide: 1,
            cheekIndentAmount: active > 0.4 ? 0.9 : 0,
            armL: { dx: lerp(-30, -20, active), dy: -26 },
            armR: { dx: lerp(30, 34, active), dy: lerp(-28, -40, active) },
        };

        return {
            attackerPose,
            defenderPose,
            cameraZoom: 1 + 0.055 * active,
            drawFront: (c, inkW) => {
                if (t >= 0.14 && t <= 0.32) {
                    c.save();
                    c.strokeStyle = PALETTE.INK;
                    c.lineWidth = inkW * 0.68;
                    c.lineCap = 'round';
                    c.beginPath();
                    c.moveTo(-78, -12);
                    c.quadraticCurveTo(-56, -24, -36, -16);
                    c.moveTo(-82, -2);
                    c.quadraticCurveTo(-58, -12, -40, -6);
                    c.stroke();
                    c.restore();
                }
                if (smoochPulse > 0.45) {
                    drawSwayLines(c, -28, -10, -1, inkW * 0.65);
                }
            },
        };
    },

    evaluateWhiff(t) {
        const lunge = Math.sin(clamp(t, 0, 1) * Math.PI);
        return {
            offsetX: lunge * 22,
            offsetY: -lunge * 8,
            rotation: lunge * 0.14,
            expression: 'kiss_pucker',
            blushAlpha: 0.7,
            armR: { dx: 36, dy: -38 },
        };
    },
};
