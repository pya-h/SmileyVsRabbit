import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
    ACTION_CATALOG,
    BASE_INK_WIDTH,
    CLASH_FREEZE_MS,
    EMOTE_DURATION_MS,
    LOGICAL_HEIGHT,
    LOGICAL_WIDTH,
    depthScaleForY,
    normToWorld,
} from '../../public/js/engine/constants.js';
import {
    ACTION_KEYS_ORDER,
    CONTROLS_CONFIG,
    EMOTE_KEYS_ORDER,
    findActionByKeyCode,
    findEmoteByKeyCode,
    formatKeyLabel,
} from '../../public/js/config/controls.js';
import {
    SpringDamper,
    bezierNode,
    blendShapeTable,
    clamp,
    easeInOutCubic,
    easeOutBack,
    easeOutElastic,
    lerp,
    steppedCel,
} from '../../public/js/engine/morph.js';
import { evalTrack, windowT } from '../../public/js/engine/timeline.js';
import { drawRabbit } from '../../public/js/characters/rabbit-rig.js';
import { drawSmiley } from '../../public/js/characters/smiley-rig.js';
import {
    drawBedBlanket,
    drawBedHeadboard,
    drawCarrotMallet,
    drawFeedingCarrot,
    drawGlossyGiantHeart,
    drawHeadSteamMushrooms,
    drawMassageCushion,
    drawRadialSpeedLines,
} from '../../public/js/characters/props.js';
import { ActionDirector, COUPLED_REGISTRY } from '../../public/js/actions/action-director.js';
import { evaluateSoloEmote } from '../../public/js/actions/emotes.js';
import { SfxEngine, synthesizeLibrarySamples } from '../../public/js/engine/sfx.js';
import { StageBackground } from '../../public/js/game/stage-bg.js';
import { GameWorld } from '../../public/js/game/world.js';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function createMockCanvasCtx() {
    const ops = [];
    const noop = (name) => (...args) => ops.push([name, args]);
    return {
        ops,
        fillStyle: '#000',
        strokeStyle: '#000',
        lineWidth: 1,
        lineCap: 'round',
        lineJoin: 'round',
        globalAlpha: 1,
        font: '12px sans-serif',
        textAlign: 'center',
        textBaseline: 'middle',
        createLinearGradient: () => ({ addColorStop() {} }),
        save: noop('save'),
        restore: noop('restore'),
        translate: noop('translate'),
        rotate: noop('rotate'),
        scale: noop('scale'),
        setTransform: noop('setTransform'),
        beginPath: noop('beginPath'),
        closePath: noop('closePath'),
        moveTo: noop('moveTo'),
        lineTo: noop('lineTo'),
        bezierCurveTo: noop('bezierCurveTo'),
        quadraticCurveTo: noop('quadraticCurveTo'),
        arc: noop('arc'),
        ellipse: noop('ellipse'),
        rect: noop('rect'),
        roundRect: noop('roundRect'),
        fill: noop('fill'),
        stroke: noop('stroke'),
        clip: noop('clip'),
        fillRect: noop('fillRect'),
        strokeRect: noop('strokeRect'),
        clearRect: noop('clearRect'),
        setLineDash: noop('setLineDash'),
        fillText: noop('fillText'),
        strokeText: noop('strokeText'),
    };
}

test('ActionCatalog parity between PHP ActionCatalog.php and JS constants/registry', () => {
    const phpSrc = fs.readFileSync(path.join(ROOT_DIR, 'love-bite-api/src/ActionCatalog.php'), 'utf8');
    const coupledMatches = [...phpSrc.matchAll(/'([A-Z_]+)'\s*=>\s*\['reachX'\s*=>\s*([\d.]+),\s*'reachY'\s*=>\s*([\d.]+),\s*'windupMs'\s*=>\s*(\d+),\s*'durationMs'\s*=>\s*(\d+)\]/g)];

    assert.equal(coupledMatches.length, 12, 'Expected 12 actions in ActionCatalog.php');
    assert.equal(Object.keys(ACTION_CATALOG).length, 12);
    assert.equal(Object.keys(COUPLED_REGISTRY).length, 12);
    assert.equal(ACTION_KEYS_ORDER.length, 12);

    for (const [, id, reachX, reachY, windupMs, durationMs] of coupledMatches) {
        const jsSpec = ACTION_CATALOG[id];
        assert.ok(jsSpec, `Missing ${id} in ACTION_CATALOG`);
        assert.ok(COUPLED_REGISTRY[id], `Missing ${id} in COUPLED_REGISTRY`);
        assert.equal(jsSpec.reachX, Number(reachX), `${id} reachX mismatch`);
        assert.equal(jsSpec.reachY, Number(reachY), `${id} reachY mismatch`);
        assert.equal(jsSpec.windupMs, Number(windupMs), `${id} windupMs mismatch`);
        assert.equal(jsSpec.durationMs, Number(durationMs), `${id} durationMs mismatch`);
    }

    const emoteBlockMatch = phpSrc.match(/public const EMOTES = \[(.*?)\];/s);
    assert.ok(emoteBlockMatch);
    const phpEmotes = [...emoteBlockMatch[1].matchAll(/'([A-Z_]+)'/g)].map((m) => m[1]);
    assert.deepEqual(phpEmotes, EMOTE_KEYS_ORDER);
});

test('CONTROLS_CONFIG maps numpad/space actions and I/K/J/L/U/O emotes cleanly without collisions', () => {
    const expectedActions = {
        KISS: 'Numpad1',
        BITE: 'Numpad2',
        SWALLOW: 'Numpad3',
        HIT: 'Numpad4',
        HAMMER: 'Numpad5',
        HUG: 'Numpad6',
        BED: 'Numpad7',
        PINCH: 'Numpad8',
        POUNCE: 'Numpad9',
        MASSAGE: 'Numpad0',
        HEART_THROW: 'Space',
        CARROT_FEED: 'KeyH',
    };
    const expectedEmotes = {
        WAVE: 'KeyI',
        CRY: 'KeyK',
        BLOW_HEART: 'KeyJ',
        TANTRUM: 'KeyL',
        DANCE: 'KeyU',
        SULK: 'KeyO',
    };

    const usedCodes = new Set([
        ...CONTROLS_CONFIG.movement.up,
        ...CONTROLS_CONFIG.movement.down,
        ...CONTROLS_CONFIG.movement.left,
        ...CONTROLS_CONFIG.movement.right,
    ]);

    for (const [id, code] of Object.entries(expectedActions)) {
        assert.equal(CONTROLS_CONFIG.actions[id].code, code);
        assert.equal(findActionByKeyCode(code), id);
        assert.ok(!usedCodes.has(code), `Collision on key ${code}`);
        usedCodes.add(code);
        for (const alt of CONTROLS_CONFIG.actions[id].altCodes || []) {
            assert.ok(!usedCodes.has(alt), `Collision on altCode ${alt}`);
            usedCodes.add(alt);
            assert.equal(findActionByKeyCode(alt), id);
        }
    }

    for (const [id, code] of Object.entries(expectedEmotes)) {
        assert.equal(CONTROLS_CONFIG.emotes[id].code, code);
        assert.equal(findEmoteByKeyCode(code), id);
        assert.ok(!usedCodes.has(code), `Collision on emote key ${code}`);
        usedCodes.add(code);
    }

    assert.equal(formatKeyLabel('Numpad4'), 'Num 4');
    assert.equal(formatKeyLabel('Space'), 'Space');
    assert.equal(formatKeyLabel('KeyI'), 'I');
});

test('morph, timeline, and coordinate math produce bounded outputs', () => {
    assert.equal(clamp(5, 0, 2), 2);
    assert.equal(clamp(-3, 0, 2), 0);
    assert.equal(lerp(10, 20, 0.25), 12.5);
    assert.equal(easeInOutCubic(0), 0);
    assert.equal(easeInOutCubic(1), 1);
    assert.ok(easeOutBack(0.7, 1.5) > 0.9);
    assert.equal(easeOutElastic(0), 0);
    assert.equal(easeOutElastic(1), 1);
    assert.equal(steppedCel(0.55, 10), 0.5);
    assert.ok(Math.abs(windowT(0.5, 0.2, 0.8) - 0.5) < 1e-12);

    const a = [bezierNode(0, 0, -1, 0, 1, 0)];
    const b = [bezierNode(10, 20, -2, 0, 2, 0)];
    const blended = blendShapeTable(a, { b }, { b: 0.5 });
    assert.equal(blended[0].x, 5);
    assert.equal(blended[0].y, 10);

    const track = [
        { t: 0, val: { x: 0 } },
        { t: 1, val: { x: 100 }, ease: easeInOutCubic },
    ];
    assert.equal(evalTrack(track, 0.5).x, 50);

    const spring = new SpringDamper(0);
    for (let i = 0; i < 120; i++) {
        spring.update(1.0, 95, 7.5, 1 / 60);
    }
    assert.ok(Math.abs(spring.value - 1.0) < 0.05);

    const worldPt = normToWorld(0.5, 0.5);
    assert.equal(worldPt.x, LOGICAL_WIDTH * 0.5);
    assert.equal(worldPt.y, LOGICAL_HEIGHT * 0.5);
    assert.ok(depthScaleForY(0.88) > depthScaleForY(0.42));
});

test('Character rigs and props render across all expressions and morphs', () => {
    const rabbitExpressions = [
        'idle', 'happy', 'giggle', 'sleep', 'blink', 'kiss_pucker',
        'squint_pain', 'tantrum', 'dizzy', 'cry', 'shock', 'sulk',
        'chomp_teeth', 'mega_swallow', 'half_swallow', 'stuffed', 'carrot_stuffed',
    ];
    for (const expression of rabbitExpressions) {
        const ctx = createMockCanvasCtx();
        drawRabbit(ctx, {
            expression,
            blushHashes: true,
            gooseBump: 0.8,
            stuffedMini: { scale: 1 },
            morph: { wide_chomp: 0.5, pancake_squashed_dome: 0.3 },
        }, BASE_INK_WIDTH);
        assert.ok(ctx.ops.length > 20, `Rabbit ${expression} drew paths`);
    }

    const smileyExpressions = [
        'idle', 'happy', 'giggle', 'sleep', 'blink', 'kiss_pucker',
        'tantrum', 'wavy_daze', 'dizzy', 'shock_sweat', 'cry', 'sulk',
        'giant_grin', 'toothy_stretch', 'chomp_latch', 'mega_swallow',
        'googly_shock', 'pinch_squint', 'stuffed', 'carrot_stuffed',
    ];
    for (const expression of smileyExpressions) {
        const ctx = createMockCanvasCtx();
        drawSmiley(ctx, {
            expression,
            blushAlpha: 0.8,
            droolSplash: true,
            stuffedMini: { scale: 1 },
            morph: { cheek_pinched_stretch: 0.6 },
        }, BASE_INK_WIDTH);
        assert.ok(ctx.ops.length > 15, `Smiley ${expression} drew paths`);
    }

    const stage = new StageBackground();
    stage.update(0.5, 640);
    stage.triggerPiyoReaction('happy');
    stage.update(0.2, 640);
    stage.triggerPiyoReaction('startled');
    stage.update(0.2, 640);
    const stageCtx = createMockCanvasCtx();
    stage.drawBackdrop(stageCtx);
    assert.ok(stageCtx.ops.length > 150, 'StageBackground drew rich storybook meadow');

    const propCtx = createMockCanvasCtx();
    drawCarrotMallet(propCtx, 0, 0, -0.4, 1);
    drawFeedingCarrot(propCtx, 0, 0, 0, 1);
    drawGlossyGiantHeart(propCtx, 0, 0, 1, 0);
    drawHeadSteamMushrooms(propCtx, 0, 0, 0.5);
    drawRadialSpeedLines(propCtx, 0, 0, 0.8);
    drawMassageCushion(propCtx, 0, 0, 1);
    drawBedHeadboard(propCtx, 0, 0, 1);
    drawBedBlanket(propCtx, 0, 0, 1, 1);
    assert.ok(propCtx.ops.length > 100);
});

test('All 12 coupled actions and 6 solo emotes evaluate cleanly in both character roles', () => {
    const mockCtx = createMockCanvasCtx();
    for (const actionId of ACTION_KEYS_ORDER) {
        const mod = COUPLED_REGISTRY[actionId];
        assert.ok(mod, `Missing action ${actionId}`);
        for (const [atk, def] of [['rabbit', 'smiley'], ['smiley', 'rabbit']]) {
            for (const t of [0, 0.25, 0.5, 0.75, 1]) {
                const res = mod.evaluateCoupled(t, {
                    attackerKind: atk,
                    defenderKind: def,
                    anchor: { x: 640, y: 420 },
                    dir: 1,
                    sfx: null,
                    particles: null,
                    camera: null,
                    once: (_k, fn) => fn(),
                });
                assert.ok(res && res.attackerPose && res.defenderPose, `${actionId} ${atk}->${def} t=${t}`);
                res.drawBehind?.(mockCtx, BASE_INK_WIDTH);
                res.drawFront?.(mockCtx, BASE_INK_WIDTH);
            }
            const whiffPose = mod.evaluateWhiff(0.45, atk);
            assert.ok(whiffPose && typeof whiffPose === 'object', `${actionId} whiff`);
        }
    }

    for (const emoteId of EMOTE_KEYS_ORDER) {
        for (const ch of ['rabbit', 'smiley']) {
            const pose = evaluateSoloEmote(emoteId, 0.5, ch);
            assert.ok(pose && Object.keys(pose).length > 0, `Solo emote ${emoteId} (${ch})`);
        }
    }
});

test('ActionDirector handles clash freeze frames and returns cleanly to IDLE', () => {
    const director = new ActionDirector();
    const p1 = { id: 1, name: 'A', character: 'rabbit', worldX: 560, worldY: 420, facing: 1, depthScale: 1, basePose: {} };
    const p2 = { id: 2, name: 'B', character: 'smiley', worldX: 670, worldY: 420, facing: -1, depthScale: 1, basePose: {} };

    const t0 = 5000;
    director.applyServerMatchState(
        {
            id: 1,
            state: 'PLAYING',
            activeAction: 'POUNCE',
            actorPlayerId: 1,
            targetPlayerId: 2,
            actionStartedMs: t0,
            actionEndsMs: t0 + ACTION_CATALOG.POUNCE.durationMs + CLASH_FREEZE_MS,
            actionSeq: 1,
            clashSeq: 1,
            interruptedPlayerId: 2,
            interruptedAction: 'BITE',
        },
        p1,
        p2,
        t0,
        100,
    );

    const playersById = new Map([[1, p1], [2, p2]]);
    const freezeFrame = director.evaluateFrame({
        playersById,
        estServerNowMs: t0 + 40,
        clientNowMs: 140,
        worldScale: 1,
    });
    assert.equal(freezeFrame.isCoupledPlaying, true);
    assert.equal(freezeFrame.overlayBadges.length, 1, 'Expected comedic ! badge during clash freeze');

    const postFrame = director.evaluateFrame({
        playersById,
        estServerNowMs: t0 + ACTION_CATALOG.POUNCE.durationMs + CLASH_FREEZE_MS + 10,
        clientNowMs: 3000,
        worldScale: 1,
    });
    assert.equal(postFrame.isCoupledPlaying, false, 'Action resets after actionEndsMs');

    p1.emote = 'DANCE';
    p1.emoteUntilMs = 7000 + EMOTE_DURATION_MS;
    const emoteFrame = director.evaluateFrame({
        playersById,
        estServerNowMs: 7400,
        clientNowMs: 3400,
        worldScale: 1,
    });
    assert.equal(emoteFrame.poses.get(1).pose.expression, 'giggle');
});

test('SfxEngine synthesizes finite, non-silent PCM cartoon foley and honors mute state', () => {
    const lib = synthesizeLibrarySamples(44100);
    assert.equal(Object.keys(lib).length, 11);
    for (const [name, samples] of Object.entries(lib)) {
        assert.ok(samples instanceof Float32Array && samples.length > 2000, `${name} length`);
        let peak = 0;
        let energy = 0;
        for (let i = 0; i < samples.length; i++) {
            assert.ok(Number.isFinite(samples[i]), `${name} finite`);
            peak = Math.max(peak, Math.abs(samples[i]));
            energy += samples[i] * samples[i];
        }
        const rms = Math.sqrt(energy / samples.length);
        assert.ok(peak > 0.25 && peak <= 1.0, `${name} peak ${peak}`);
        assert.ok(rms > 0.03, `${name} rms ${rms}`);
    }

    const sfx = new SfxEngine();
    sfx.setMuted(true);
    assert.equal(sfx.isMuted(), true);
    assert.equal(sfx.playBuffer('bonk'), false, 'Muted SFX refuses buffer playback');
});

test('GameWorld supports virtual touch D-pad movement and full-bleed stage clearing', () => {
    const world = new GameWorld();
    world.setPlayersFromServer(
        { id: 1, name: 'Bunny', characterChoice: 'rabbit', x: 0.35, y: 0.6, vx: 0, vy: 0, facing: 1 },
        { id: 2, name: 'Smooch', characterChoice: 'smiley', x: 0.72, y: 0.6, vx: 0, vy: 0, facing: -1 },
        { id: 9, state: 'PLAYING', activeAction: null, actionSeq: 0, clashSeq: 0 },
        1000,
        100,
    );

    const startX = world.localPlayer.x;
    world.setVirtualKey('ArrowRight', true);
    for (let i = 0; i < 10; i++) {
        world.step(1 / 60, 1000 + i * 16);
    }
    assert.ok(world.localPlayer.x > startX, 'Touch D-Pad right advances character position');
    assert.equal(world.localPlayer.facing, 1);

    world.setVirtualKey('ArrowRight', false);
    assert.equal(world.heldKeys.has('ArrowRight'), false);

    const ctx = createMockCanvasCtx();
    world.render(ctx, 1200, 300);
    const clearOp = ctx.ops.find((op) => op[0] === 'clearRect');
    assert.ok(clearOp && clearOp[1][0] < 0 && clearOp[1][2] > LOGICAL_WIDTH, 'Render clears extended bleed region for mobile aspect ratios');
});
