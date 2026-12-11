import {
    ACTION_CATALOG,
    BASE_INK_WIDTH,
    CLASH_FREEZE_MS,
    EMOTE_DURATION_MS,
    WHIFF_DURATION_MS,
} from '../engine/constants.js';
import { clamp } from '../engine/morph.js';
import { PALETTE } from '../engine/palette.js';
import { drawClashBangBadge } from '../characters/props.js';
import { KISS_ACTION } from './kiss.js';
import { BITE_ACTION } from './bite.js';
import { SWALLOW_ACTION } from './swallow.js';
import { HIT_ACTION } from './hit.js';
import { HAMMER_ACTION } from './hammer.js';
import { HUG_ACTION } from './hug.js';
import { BED_ACTION } from './bed.js';
import { PINCH_ACTION } from './pinch.js';
import { POUNCE_ACTION } from './pounce.js';
import { MASSAGE_ACTION } from './massage.js';
import { HEART_THROW_ACTION } from './heart-throw.js';
import { CARROT_FEED_ACTION } from './carrot-feed.js';
import { evaluateSoloEmote } from './emotes.js';

export const COUPLED_REGISTRY = Object.freeze({
    KISS: KISS_ACTION,
    BITE: BITE_ACTION,
    SWALLOW: SWALLOW_ACTION,
    HIT: HIT_ACTION,
    HAMMER: HAMMER_ACTION,
    HUG: HUG_ACTION,
    BED: BED_ACTION,
    PINCH: PINCH_ACTION,
    POUNCE: POUNCE_ACTION,
    MASSAGE: MASSAGE_ACTION,
    HEART_THROW: HEART_THROW_ACTION,
    CARROT_FEED: CARROT_FEED_ACTION,
});

const HAPPY_PIYO_ACTIONS = new Set(['KISS', 'HUG', 'BED', 'MASSAGE', 'HEART_THROW']);

export class ActionDirector {
    constructor({ sfx = null, particles = null, camera = null, stage = null } = {}) {
        this.sfx = sfx;
        this.particles = particles;
        this.camera = camera;
        this.stage = stage;

        this.localPrediction = null;
        this.localWhiff = null;
        this.activeCoupled = null;
        this.lastSeenActionSeq = 0;
        this.lastSeenClashSeq = 0;
        this.emoteCues = new Map();
    }

    reset() {
        this.localPrediction = null;
        this.localWhiff = null;
        this.activeCoupled = null;
        this.lastSeenActionSeq = 0;
        this.lastSeenClashSeq = 0;
        this.emoteCues.clear();
    }

    startLocalPrediction(actorPlayerId, actionId, startedClientMs) {
        if (!COUPLED_REGISTRY[actionId] || this.activeCoupled) {
            return;
        }
        const spec = ACTION_CATALOG[actionId];
        this.localPrediction = {
            actorPlayerId,
            actionId,
            startedMs: startedClientMs,
            windupMs: spec ? spec.windupMs : 100,
        };
    }

    startWhiff(actorPlayerId, actionId, startedMs) {
        if (!COUPLED_REGISTRY[actionId]) {
            return;
        }
        if (this.localPrediction?.actorPlayerId === actorPlayerId) {
            this.localPrediction = null;
        }
        this.localWhiff = {
            actorPlayerId,
            actionId,
            startedMs,
            durationMs: WHIFF_DURATION_MS,
        };
        this.sfx?.playWhiff();
    }

    forceServerWhiff(actorPlayerId, actionId, startedMs) {
        if (!COUPLED_REGISTRY[actionId]) {
            return;
        }
        this.localPrediction = null;
        this.localWhiff = {
            actorPlayerId,
            actionId,
            startedMs,
            durationMs: WHIFF_DURATION_MS,
        };
        this.sfx?.playWhiff();
    }

    applyServerMatchState(matchSnapshot, localPlayer, partnerPlayer, localClockMs, clientNowMs = (typeof performance !== 'undefined' ? performance.now() : Date.now())) {
        if (!matchSnapshot || !matchSnapshot.activeAction) {
            this.activeCoupled = null;
            return;
        }

        const actionSeq = Number(matchSnapshot.actionSeq || 0);
        const clashSeq = Number(matchSnapshot.clashSeq || 0);
        const actionId = matchSnapshot.activeAction;
        if (!COUPLED_REGISTRY[actionId]) {
            return;
        }

        const startedNewAction = !this.activeCoupled || actionSeq !== this.lastSeenActionSeq;
        if (startedNewAction) {
            this.lastSeenActionSeq = actionSeq;
            this.localPrediction = null;
            this.localWhiff = null;

            const actor = localPlayer?.id === matchSnapshot.actorPlayerId ? localPlayer : partnerPlayer;
            const target = localPlayer?.id === matchSnapshot.targetPlayerId ? localPlayer : partnerPlayer;
            const anchorX = actor && target ? (actor.worldX + target.worldX) * 0.5 : 640;
            const anchorY = actor && target ? (actor.worldY + target.worldY) * 0.5 : 432;
            const dir = actor && target
                ? (actor.worldX < target.worldX ? 1 : actor.worldX > target.worldX ? -1 : (actor.facing || 1))
                : 1;
            const avgScale = actor && target ? (actor.depthScale + target.depthScale) * 0.5 : 1;
            const actorStartDx = actor && target ? ((actor.worldX - anchorX) / avgScale) * dir + 56 : 0;
            const actorStartDy = actor && target ? (actor.worldY - anchorY) / avgScale : 0;

            const hasClash = Boolean(matchSnapshot.interruptedPlayerId);
            this.activeCoupled = {
                actionId,
                actorPlayerId: matchSnapshot.actorPlayerId,
                targetPlayerId: matchSnapshot.targetPlayerId,
                startedMs: Number(matchSnapshot.actionStartedMs),
                endsMs: Number(matchSnapshot.actionEndsMs),
                hasClash,
                freezeUntilClientMs: hasClash ? clientNowMs + CLASH_FREEZE_MS : 0,
                freezeHoldT: 0.08,
                interruptedPlayerId: matchSnapshot.interruptedPlayerId ?? null,
                interruptedAction: matchSnapshot.interruptedAction ?? null,
                anchor: { x: anchorX, y: anchorY },
                dir,
                startEdge: {
                    actorDx: actorStartDx,
                    actorDy: actorStartDy,
                    actorScaleDelta: actor ? actor.depthScale - avgScale : 0,
                    targetScaleDelta: target ? target.depthScale - avgScale : 0,
                },
                firedCues: new Set(),
            };

            this.stage?.triggerPiyoReaction(HAPPY_PIYO_ACTIONS.has(actionId) ? 'happy' : 'startled');
        } else {
            this.activeCoupled.endsMs = Number(matchSnapshot.actionEndsMs);
            if (matchSnapshot.interruptedPlayerId && !this.activeCoupled.hasClash) {
                this.activeCoupled.hasClash = true;
                this.activeCoupled.interruptedPlayerId = matchSnapshot.interruptedPlayerId;
                this.activeCoupled.interruptedAction = matchSnapshot.interruptedAction;
                this.activeCoupled.freezeUntilClientMs = clientNowMs + CLASH_FREEZE_MS;
                const freezeOffsetMs = CLASH_FREEZE_MS;
                const span = Math.max(1, this.activeCoupled.endsMs - this.activeCoupled.startedMs - freezeOffsetMs);
                this.activeCoupled.freezeHoldT = clamp((localClockMs - this.activeCoupled.startedMs) / span, 0.04, 0.14);
            }
        }

        if (clashSeq > this.lastSeenClashSeq && matchSnapshot.interruptedPlayerId) {
            this.lastSeenClashSeq = clashSeq;
            this.sfx?.playClashFreeze();
            if (this.activeCoupled) {
                const loser = localPlayer?.id === matchSnapshot.interruptedPlayerId ? localPlayer : partnerPlayer;
                if (loser) {
                    this.particles?.spawnSweatDrops(loser.worldX, loser.worldY - 70, 2);
                }
            }
        }

        if (this.activeCoupled && localClockMs >= this.activeCoupled.endsMs) {
            this.activeCoupled = null;
        }
    }

    evaluateFrame({ playersById, estServerNowMs, clientNowMs, worldScale = 1.0 }) {
        const result = {
            poses: new Map(),
            drawBehind: null,
            drawFront: null,
            overlayBadges: [],
            cameraZoom: 1.0,
            cameraFocus: null,
            isCoupledPlaying: false,
        };

        for (const [id, p] of playersById.entries()) {
            result.poses.set(id, {
                worldX: p.worldX,
                worldY: p.worldY,
                facing: p.facing,
                scale: p.depthScale,
                visible: true,
                pose: { ...p.basePose },
            });
        }

        if (this.activeCoupled) {
            const active = this.activeCoupled;
            if (estServerNowMs < active.endsMs) {
                const freezeOffsetMs = active.hasClash ? CLASH_FREEZE_MS : 0;
                const elapsedMs = estServerNowMs - active.startedMs;
                const inClashFreeze = active.hasClash && (
                    clientNowMs < active.freezeUntilClientMs || elapsedMs < freezeOffsetMs
                );

                const actor = playersById.get(active.actorPlayerId);
                const target = playersById.get(active.targetPlayerId);
                if (actor && target) {
                    result.isCoupledPlaying = true;
                    result.cameraFocus = active.anchor;

                    // avoid leaking idle walk stride or breathing wobble into synchronized poses
                    const neutralBase = { lookX: 2.5 };

                    if (inClashFreeze) {
                        const modWin = COUPLED_REGISTRY[active.actionId];
                        const modLose = COUPLED_REGISTRY[active.interruptedAction] || modWin;
                        const remainingFreeze = Math.max(0, active.freezeUntilClientMs - clientNowMs);
                        const freezeAlpha = clamp(1 - remainingFreeze / CLASH_FREEZE_MS, 0, 1);

                        const winSnap = modWin.evaluateCoupled(active.freezeHoldT ?? 0.08, {
                            attackerKind: actor.character,
                            defenderKind: target.character,
                            anchor: active.anchor,
                            dir: active.dir,
                            once: () => {},
                        });
                        const loseSnap = modLose.evaluateWhiff(0.38, target.character);

                        result.poses.set(actor.id, {
                            worldX: active.anchor.x + active.dir * -56 * actor.depthScale,
                            worldY: active.anchor.y,
                            zBias: 1,
                            facing: active.dir,
                            scale: actor.depthScale,
                            visible: true,
                            pose: { ...neutralBase, ...winSnap.attackerPose },
                        });
                        result.poses.set(target.id, {
                            worldX: active.anchor.x + active.dir * 56 * target.depthScale,
                            worldY: active.anchor.y,
                            zBias: 0,
                            facing: -active.dir,
                            scale: target.depthScale,
                            visible: true,
                            pose: { ...neutralBase, ...loseSnap, blushAlpha: 0 },
                        });
                        result.cameraZoom = 1.04;
                        result.overlayBadges.push((c) => {
                            const badgeScale = 0.85 + Math.sin(freezeAlpha * Math.PI) * 0.25;
                            drawClashBangBadge(
                                c,
                                active.anchor.x + active.dir * 56 * target.depthScale,
                                active.anchor.y - 138 * target.depthScale,
                                badgeScale,
                                BASE_INK_WIDTH * 0.78,
                            );
                        });
                        return result;
                    }

                    const activeSpanMs = Math.max(1, active.endsMs - active.startedMs - freezeOffsetMs);
                    const t = clamp((elapsedMs - freezeOffsetMs) / activeSpanMs, 0, 1);
                    const mod = COUPLED_REGISTRY[active.actionId];
                    const evaluated = mod.evaluateCoupled(t, {
                        attackerKind: actor.character,
                        defenderKind: target.character,
                        anchor: active.anchor,
                        dir: active.dir,
                        sfx: this.sfx,
                        particles: this.particles,
                        camera: this.camera,
                        once: (cueKey, fn) => {
                            if (!active.firedCues.has(cueKey)) {
                                active.firedCues.add(cueKey);
                                fn();
                            }
                        },
                    });

                    // smooth edge blend eliminates position/depth snaps on entry and exit
                    const edgeBlend = t < 0.12
                        ? 1 - (t / 0.12) * (t / 0.12) * (3 - 2 * (t / 0.12))
                        : t > 0.88
                            ? ((t - 0.88) / 0.12) * ((t - 0.88) / 0.12) * (3 - 2 * ((t - 0.88) / 0.12))
                            : 0;
                    const edge = active.startEdge || { actorDx: 0, actorDy: 0, actorScaleDelta: 0, targetScaleDelta: 0 };

                    const avgScale = (actor.depthScale + target.depthScale) * 0.5;
                    const atkScale = avgScale + edgeBlend * edge.actorScaleDelta;
                    const defScale = avgScale + edgeBlend * edge.targetScaleDelta;
                    const atkRelX = (evaluated.attackerPose.relX ?? -56) + edgeBlend * edge.actorDx;
                    const defRelX = (evaluated.defenderPose.relX ?? 56) - edgeBlend * edge.actorDx;
                    const atkRelY = (evaluated.attackerPose.relY ?? 0) + edgeBlend * edge.actorDy;
                    const defRelY = (evaluated.defenderPose.relY ?? 0) - edgeBlend * edge.actorDy;
                    const atkFlip = evaluated.attackerPose.flipFacing ?? 1;
                    const defFlip = evaluated.defenderPose.flipFacing ?? 1;

                    result.poses.set(actor.id, {
                        worldX: active.anchor.x + active.dir * atkRelX * avgScale,
                        worldY: active.anchor.y + atkRelY * avgScale,
                        zBias: evaluated.attackerPose.zBias ?? 1,
                        facing: active.dir * atkFlip,
                        scale: atkScale,
                        visible: evaluated.attackerPose.visible !== false,
                        pose: { ...neutralBase, ...evaluated.attackerPose },
                    });

                    result.poses.set(target.id, {
                        worldX: active.anchor.x + active.dir * defRelX * avgScale,
                        worldY: active.anchor.y + defRelY * avgScale,
                        zBias: evaluated.defenderPose.zBias ?? 0,
                        facing: -active.dir * defFlip,
                        scale: defScale,
                        visible: evaluated.defenderPose.visible !== false,
                        pose: { ...neutralBase, ...evaluated.defenderPose },
                    });

                    result.cameraZoom = evaluated.cameraZoom ?? 1.0;

                    if (evaluated.drawBehind) {
                        result.drawBehind = (c) => {
                            c.save();
                            c.translate(active.anchor.x, active.anchor.y);
                            c.scale(active.dir * avgScale * worldScale, avgScale * worldScale);
                            evaluated.drawBehind(c, BASE_INK_WIDTH);
                            c.restore();
                        };
                    }
                    if (evaluated.drawFront) {
                        result.drawFront = (c) => {
                            c.save();
                            c.translate(active.anchor.x, active.anchor.y);
                            c.scale(active.dir * avgScale * worldScale, avgScale * worldScale);
                            evaluated.drawFront(c, BASE_INK_WIDTH);
                            c.restore();
                        };
                    }
                    return result;
                }
            } else {
                this.activeCoupled = null;
            }
        }

        // local wind-up prediction before server ack
        if (this.localPrediction) {
            const p = playersById.get(this.localPrediction.actorPlayerId);
            const mod = COUPLED_REGISTRY[this.localPrediction.actionId];
            if (p && mod && clientNowMs - this.localPrediction.startedMs < this.localPrediction.windupMs + 160) {
                const modPose = mod.evaluateWhiff(0.25, p.character);
                const cur = result.poses.get(p.id);
                if (cur) {
                    cur.pose = { ...cur.pose, ...modPose };
                }
            } else {
                this.localPrediction = null;
            }
        }

        // local out-of-reach whiff
        if (this.localWhiff) {
            const elapsed = clientNowMs - this.localWhiff.startedMs;
            const p = playersById.get(this.localWhiff.actorPlayerId);
            const mod = COUPLED_REGISTRY[this.localWhiff.actionId];
            if (p && mod && elapsed < this.localWhiff.durationMs) {
                const t = clamp(elapsed / this.localWhiff.durationMs, 0, 1);
                const whiffPose = mod.evaluateWhiff(t, p.character);
                const cur = result.poses.get(p.id);
                if (cur) {
                    cur.pose = { ...cur.pose, ...whiffPose };
                }
            } else {
                this.localWhiff = null;
            }
        }

        // non-blocking solo emotes
        for (const [id, p] of playersById.entries()) {
            if (p.emote && p.emoteUntilMs > estServerNowMs) {
                const startMs = p.emoteUntilMs - EMOTE_DURATION_MS;
                const t = clamp((estServerNowMs - startMs) / EMOTE_DURATION_MS, 0, 1);
                const emoteMod = evaluateSoloEmote(p.emote, t, p.character);
                const cur = result.poses.get(id);
                if (cur) {
                    cur.pose = { ...cur.pose, ...emoteMod };
                }
                const cueTag = `${id}:${p.emote}:${p.emoteUntilMs}`;
                if (p.emote === 'BLOW_HEART' && t >= 0.2 && !this.emoteCues.has(cueTag)) {
                    this.emoteCues.set(cueTag, true);
                    this.sfx?.playSmooch();
                    this.particles?.spawn('heart', {
                        x: p.worldX + p.facing * 48,
                        y: p.worldY - 96,
                        vx: p.facing * 130,
                        vy: -44,
                        scale: 1.28,
                        lifeMs: 920,
                    });
                } else if (p.emote !== 'BLOW_HEART' && !this.emoteCues.has(cueTag)) {
                    this.emoteCues.set(cueTag, true);
                    this.sfx?.playEmote(p.emote);
                    if (p.emote === 'TANTRUM') {
                        this.particles?.spawn('anger', {
                            x: p.worldX + p.facing * 34,
                            y: p.worldY - 122,
                            vy: -14,
                            scale: 1.05,
                            lifeMs: 850,
                        });
                        this.particles?.spawnSteamClouds(p.worldX, p.worldY - 92);
                    } else if (p.emote === 'DANCE') {
                        for (const side of [-1, 1]) {
                            this.particles?.spawn('note', {
                                x: p.worldX + side * 42,
                                y: p.worldY - 106,
                                vx: side * 26,
                                vy: -52,
                                color: side < 0 ? PALETTE.HEART_PINK : PALETTE.STAR_YELLOW,
                                lifeMs: 950,
                            });
                        }
                    } else if (p.emote === 'SULK') {
                        this.particles?.spawnSweatDrops(p.worldX, p.worldY - 46, 1);
                    }
                }
            }
        }

        return result;
    }
}
