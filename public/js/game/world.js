import {
    ACTION_CATALOG,
    BASE_INK_WIDTH,
    CHARACTER_BASE_SCALE,
    LOGICAL_HEIGHT,
    LOGICAL_WIDTH,
    MOVEMENT_PHYSICS,
    PLAYFIELD_BOUNDS,
    depthScaleForY,
    normToWorld,
} from '../engine/constants.js';
import { clamp, lerp, SpringDamper } from '../engine/morph.js';
import { Camera } from '../engine/camera.js';
import { ParticleSystem } from '../engine/particles.js';
import { SfxEngine } from '../engine/sfx.js';
import { drawRabbit, createDefaultRabbitPose } from '../characters/rabbit-rig.js';
import { drawSmiley, createDefaultSmileyPose } from '../characters/smiley-rig.js';
import { StageBackground } from './stage-bg.js';
import { ActionDirector } from '../actions/action-director.js';
import {
    CONTROLS_CONFIG,
    findActionByKeyCode,
    findEmoteByKeyCode,
} from '../config/controls.js';

export class GameWorld {
    constructor() {
        this.stage = new StageBackground();
        this.camera = new Camera();
        this.particles = new ParticleSystem();
        this.sfx = new SfxEngine();
        this.director = new ActionDirector({
            sfx: this.sfx,
            particles: this.particles,
            camera: this.camera,
            stage: this.stage,
        });

        this.localPlayer = null;
        this.partnerPlayer = null;
        this.heldKeys = new Set();
        this.earSpringL = new SpringDamper(-0.14);
        this.earSpringR = new SpringDamper(0.17);
        this.walkClock = 0;
        this.localEmote = null;
        this.localEmoteUntilMs = 0;
        this.lastSyncedSnapshot = null;
        this.lastRenderClientMs = 0;

        this.onActionRequested = null;
        this.onEmoteRequested = null;
    }

    reset() {
        this.localPlayer = null;
        this.partnerPlayer = null;
        this.heldKeys.clear();
        this.particles.clear();
        this.director.reset();
        this.localEmote = null;
        this.localEmoteUntilMs = 0;
        this.lastSyncedSnapshot = null;
        this.lastRenderClientMs = 0;
    }

    clearHeldKeys() {
        this.heldKeys.clear();
    }

    setPlayersFromServer(
        localData,
        partnerData,
        matchData,
        estServerNowMs,
        clientNowMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()),
    ) {
        if (!localData || !partnerData) {
            return;
        }

        if (!this.localPlayer || this.localPlayer.id !== localData.id) {
            this.localPlayer = {
                id: localData.id,
                name: localData.name,
                character: localData.characterChoice || 'rabbit',
                x: localData.x,
                y: localData.y,
                vx: 0,
                vy: 0,
                facing: localData.facing || 1,
                emote: localData.emote,
                emoteUntilMs: localData.emoteUntilMs || 0,
            };
        } else {
            this.localPlayer.character = localData.characterChoice || this.localPlayer.character;
            if (matchData?.activeAction) {
                this.localPlayer.x = localData.x;
                this.localPlayer.y = localData.y;
                this.localPlayer.facing = localData.facing || this.localPlayer.facing;
            }
            if (localData.emoteUntilMs > this.localEmoteUntilMs) {
                this.localPlayer.emote = localData.emote;
                this.localPlayer.emoteUntilMs = localData.emoteUntilMs;
            }
        }

        if (!this.partnerPlayer || this.partnerPlayer.id !== partnerData.id) {
            this.partnerPlayer = {
                id: partnerData.id,
                name: partnerData.name,
                character: partnerData.characterChoice || 'smiley',
                x: partnerData.x,
                y: partnerData.y,
                targetX: partnerData.x,
                targetY: partnerData.y,
                vx: partnerData.vx || 0,
                vy: partnerData.vy || 0,
                facing: partnerData.facing || -1,
                emote: partnerData.emote,
                emoteUntilMs: partnerData.emoteUntilMs || 0,
            };
        } else {
            this.partnerPlayer.character = partnerData.characterChoice || this.partnerPlayer.character;
            this.partnerPlayer.targetX = partnerData.x;
            this.partnerPlayer.targetY = partnerData.y;
            this.partnerPlayer.vx = partnerData.vx || 0;
            this.partnerPlayer.vy = partnerData.vy || 0;
            this.partnerPlayer.facing = partnerData.facing || this.partnerPlayer.facing;
            this.partnerPlayer.emote = partnerData.emote;
            this.partnerPlayer.emoteUntilMs = partnerData.emoteUntilMs || 0;
        }

        this.lastSyncedSnapshot = matchData;
        const localDecor = this.decoratePlayer(this.localPlayer, 0);
        const partnerDecor = this.decoratePlayer(this.partnerPlayer, 0);
        this.director.applyServerMatchState(matchData, localDecor, partnerDecor, estServerNowMs, clientNowMs);
    }

    handleKeyDown(code, estServerNowMs) {
        this.sfx.unlock();
        this.heldKeys.add(code);

        const actionId = findActionByKeyCode(code);
        if (actionId && this.localPlayer) {
            this.triggerLocalAction(actionId, estServerNowMs);
            return true;
        }

        const emoteId = findEmoteByKeyCode(code);
        if (emoteId && this.localPlayer) {
            this.triggerLocalEmote(emoteId, estServerNowMs);
            return true;
        }
        return false;
    }

    triggerLocalEmote(emoteId, estServerNowMs) {
        if (!this.localPlayer) {
            return;
        }
        this.sfx.unlock();
        this.localEmote = emoteId;
        this.localEmoteUntilMs = estServerNowMs + 1400;
        this.localPlayer.emote = emoteId;
        this.localPlayer.emoteUntilMs = this.localEmoteUntilMs;
        this.onEmoteRequested?.(emoteId);
    }

    handleKeyUp(code) {
        this.heldKeys.delete(code);
    }

    setVirtualKey(code, pressed) {
        if (!code) {
            return;
        }
        if (pressed) {
            this.sfx.unlock();
            this.heldKeys.add(code);
        } else {
            this.heldKeys.delete(code);
        }
    }

    triggerLocalAction(actionId, estServerNowMs) {
        if (!this.localPlayer || !this.partnerPlayer) {
            return;
        }
        const spec = ACTION_CATALOG[actionId];
        if (!spec) {
            return;
        }

        const dx = Math.abs(this.localPlayer.x - this.partnerPlayer.x);
        const dy = Math.abs(this.localPlayer.y - this.partnerPlayer.y);
        const inReach = dx <= spec.reachX && dy <= spec.reachY;

        if (!inReach) {
            this.director.startWhiff(this.localPlayer.id, actionId, performance.now());
        } else {
            this.director.startLocalPrediction(this.localPlayer.id, actionId, performance.now());
        }
        this.onActionRequested?.(actionId, estServerNowMs, inReach);
    }

    isInReach(actionId = null) {
        if (!this.localPlayer || !this.partnerPlayer) {
            return false;
        }
        const dx = Math.abs(this.localPlayer.x - this.partnerPlayer.x);
        const dy = Math.abs(this.localPlayer.y - this.partnerPlayer.y);
        if (actionId && ACTION_CATALOG[actionId]) {
            const spec = ACTION_CATALOG[actionId];
            return dx <= spec.reachX && dy <= spec.reachY;
        }
        return Object.values(ACTION_CATALOG).some((spec) => dx <= spec.reachX && dy <= spec.reachY);
    }

    getClosenessRatio() {
        if (!this.localPlayer || !this.partnerPlayer) {
            return 0;
        }
        const dx = Math.abs(this.localPlayer.x - this.partnerPlayer.x);
        const dy = Math.abs(this.localPlayer.y - this.partnerPlayer.y);
        if (this.isInReach()) {
            return 1;
        }
        const normDist = Math.hypot(dx / 0.16, dy / 0.09);
        return clamp(1 / Math.max(1, normDist), 0.1, 0.96);
    }

    getLocalTelemetry() {
        if (!this.localPlayer) {
            return null;
        }
        return {
            x: this.localPlayer.x,
            y: this.localPlayer.y,
            vx: this.localPlayer.vx,
            vy: this.localPlayer.vy,
            facing: this.localPlayer.facing,
            emote: this.localEmote,
        };
    }

    clearQueuedEmote() {
        this.localEmote = null;
    }

    step(dt, estServerNowMs) {
        this.walkClock += dt;
        const focusX = this.localPlayer && this.partnerPlayer
            ? normToWorld((this.localPlayer.x + this.partnerPlayer.x) * 0.5, 0.5).x
            : null;
        this.stage.update(dt, focusX);
        this.particles.update(dt);

        if (!this.localPlayer || !this.partnerPlayer) {
            this.camera.update(dt, null, 1.0);
            return;
        }

        const isCoupledLocked = Boolean(this.director.activeCoupled && estServerNowMs < this.director.activeCoupled.endsMs);

        if (isCoupledLocked) {
            this.localPlayer.vx = 0;
            this.localPlayer.vy = 0;
            this.partnerPlayer.vx = 0;
            this.partnerPlayer.vy = 0;
        } else {
            const moveVec = this.readMovementVector();
            const targetVx = moveVec.x * MOVEMENT_PHYSICS.SPEED_X;
            const targetVy = moveVec.y * MOVEMENT_PHYSICS.SPEED_Y;
            const accelRate = moveVec.x !== 0 || moveVec.y !== 0 ? MOVEMENT_PHYSICS.ACCEL : MOVEMENT_PHYSICS.DAMPING;
            const blend = 1 - Math.exp(-accelRate * dt);

            this.localPlayer.vx = lerp(this.localPlayer.vx, targetVx, blend);
            this.localPlayer.vy = lerp(this.localPlayer.vy, targetVy, blend);
            if (Math.abs(this.localPlayer.vx) < 0.002) {
                this.localPlayer.vx = 0;
            }
            if (Math.abs(this.localPlayer.vy) < 0.002) {
                this.localPlayer.vy = 0;
            }

            this.localPlayer.x = clamp(
                this.localPlayer.x + this.localPlayer.vx * dt,
                PLAYFIELD_BOUNDS.MIN_X,
                PLAYFIELD_BOUNDS.MAX_X,
            );
            this.localPlayer.y = clamp(
                this.localPlayer.y + this.localPlayer.vy * dt,
                PLAYFIELD_BOUNDS.MIN_Y,
                PLAYFIELD_BOUNDS.MAX_Y,
            );

            if (Math.abs(moveVec.x) > 0.05) {
                this.localPlayer.facing = moveVec.x > 0 ? 1 : -1;
            }

            // partner dead-reckoning toward latest server telemetry
            this.partnerPlayer.targetX = clamp(
                this.partnerPlayer.targetX + this.partnerPlayer.vx * dt,
                PLAYFIELD_BOUNDS.MIN_X,
                PLAYFIELD_BOUNDS.MAX_X,
            );
            this.partnerPlayer.targetY = clamp(
                this.partnerPlayer.targetY + this.partnerPlayer.vy * dt,
                PLAYFIELD_BOUNDS.MIN_Y,
                PLAYFIELD_BOUNDS.MAX_Y,
            );
            const pBlend = 1 - Math.exp(-16 * dt);
            this.partnerPlayer.x = lerp(this.partnerPlayer.x, this.partnerPlayer.targetX, pBlend);
            this.partnerPlayer.y = lerp(this.partnerPlayer.y, this.partnerPlayer.targetY, pBlend);
        }

        const speedNorm = Math.hypot(this.localPlayer.vx, this.localPlayer.vy);
        this.earSpringL.update(-0.14 - speedNorm * 0.28, 95, 7.5, dt);
        this.earSpringR.update(0.17 - speedNorm * 0.24, 95, 7.5, dt);
    }

    render(ctx, estServerNowMs, clientNowMs = performance.now()) {
        ctx.clearRect(-2400, -2400, LOGICAL_WIDTH + 4800, LOGICAL_HEIGHT + 4800);

        if (!this.localPlayer || !this.partnerPlayer) {
            this.stage.drawBackdrop(ctx);
            return;
        }

        const playersById = new Map();
        const localDecor = this.decoratePlayer(this.localPlayer, this.walkClock, true);
        const partnerDecor = this.decoratePlayer(this.partnerPlayer, this.walkClock, false);
        playersById.set(localDecor.id, localDecor);
        playersById.set(partnerDecor.id, partnerDecor);

        const evalResult = this.director.evaluateFrame({
            playersById,
            estServerNowMs,
            clientNowMs,
            worldScale: CHARACTER_BASE_SCALE,
        });

        const renderDt = this.lastRenderClientMs > 0
            ? clamp((clientNowMs - this.lastRenderClientMs) / 1000, 1 / 240, 0.05)
            : 1 / 60;
        this.lastRenderClientMs = clientNowMs;
        this.camera.update(renderDt, evalResult.cameraFocus, evalResult.cameraZoom);

        ctx.save();
        this.camera.applyTransform(ctx);

        this.stage.drawBackdrop(ctx);

        if (!evalResult.isCoupledPlaying) {
            this.stage.drawReachAura(
                ctx,
                { x: localDecor.worldX, y: localDecor.worldY },
                { x: partnerDecor.worldX, y: partnerDecor.worldY },
                this.isInReach(),
            );
        }

        const renderables = [];
        for (const [id, entry] of evalResult.poses.entries()) {
            if (!entry.visible) {
                continue;
            }
            const charKind = playersById.get(id).character;
            renderables.push({ id, charKind, entry });
        }
        renderables.sort((a, b) => {
            if (evalResult.isCoupledPlaying) {
                const dz = (a.entry.zBias ?? 0) - (b.entry.zBias ?? 0);
                if (dz !== 0) {
                    return dz;
                }
            }
            const dy = a.entry.worldY - b.entry.worldY;
            if (Math.abs(dy) > 0.001) {
                return dy;
            }
            return (a.entry.zBias ?? 0) - (b.entry.zBias ?? 0);
        });

        for (const item of renderables) {
            const lift = -(item.entry.pose.offsetY || 0);
            this.stage.drawShadow(ctx, item.entry.worldX, item.entry.worldY, item.entry.scale, Math.max(0, lift));
        }

        if (evalResult.drawBehind) {
            evalResult.drawBehind(ctx);
        }

        for (const item of renderables) {
            const { entry, charKind } = item;
            ctx.save();
            ctx.translate(entry.worldX, entry.worldY);
            ctx.scale(
                entry.facing * entry.scale * CHARACTER_BASE_SCALE,
                entry.scale * CHARACTER_BASE_SCALE,
            );
            if (charKind === 'rabbit') {
                drawRabbit(ctx, entry.pose, BASE_INK_WIDTH);
            } else {
                drawSmiley(ctx, entry.pose, BASE_INK_WIDTH);
            }
            ctx.restore();
        }

        if (evalResult.drawFront) {
            evalResult.drawFront(ctx);
        }

        this.particles.draw(ctx, BASE_INK_WIDTH * 0.78);

        for (const drawBadge of evalResult.overlayBadges) {
            drawBadge(ctx);
        }

        ctx.restore();
    }

    decoratePlayer(p, clock, isLocal = false) {
        const pos = normToWorld(p.x, p.y);
        const scale = depthScaleForY(p.y);
        const speed = Math.hypot(p.vx || 0, p.vy || 0);
        const isWalking = speed > 0.03;
        const breathe = Math.sin(clock * 3.1 + p.id) * 0.015;
        const stride = isWalking ? Math.sin(clock * 14) : 0;

        const basePose = p.character === 'rabbit' ? createDefaultRabbitPose() : createDefaultSmileyPose();
        basePose.scaleY = 1 + breathe;
        basePose.scaleX = 1 - breathe * 0.6;
        basePose.lookX = 2.5;
        if (isWalking) {
            basePose.offsetY = -Math.abs(stride) * 6.5;
            basePose.rotation = stride * 0.035;
            basePose.legPhase = clock * 14;
            basePose.legLiftL = Math.max(0, stride) * 4.5;
            basePose.legLiftR = Math.max(0, -stride) * 4.5;
            basePose.armL = { dx: -25 + stride * 9, dy: -16 - stride * 4 };
            basePose.armR = { dx: 25 - stride * 9, dy: -16 + stride * 4 };
        }
        if (p.character === 'rabbit' && isLocal) {
            basePose.earAngleL = this.earSpringL.value;
            basePose.earAngleR = this.earSpringR.value;
        }

        return {
            id: p.id,
            name: p.name,
            character: p.character,
            worldX: pos.x,
            worldY: pos.y,
            facing: p.facing || 1,
            depthScale: scale,
            emote: p.emote,
            emoteUntilMs: p.emoteUntilMs || 0,
            basePose,
        };
    }

    readMovementVector() {
        let vx = 0;
        let vy = 0;
        if (CONTROLS_CONFIG.movement.left.some((k) => this.heldKeys.has(k))) {
            vx -= 1;
        }
        if (CONTROLS_CONFIG.movement.right.some((k) => this.heldKeys.has(k))) {
            vx += 1;
        }
        if (CONTROLS_CONFIG.movement.up.some((k) => this.heldKeys.has(k))) {
            vy -= 1;
        }
        if (CONTROLS_CONFIG.movement.down.some((k) => this.heldKeys.has(k))) {
            vy += 1;
        }
        if (vx !== 0 && vy !== 0) {
            const inv = 1 / Math.SQRT2;
            vx *= inv;
            vy *= inv;
        }
        return { x: vx, y: vy };
    }
}
