import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { HttpPollingTransport, HttpTransportError } from '../../public/js/net/http-polling.js';
import { POLL_MODE } from '../../public/js/net/transport.js';
import { GameWorld } from '../../public/js/game/world.js';
import { ACTION_KEYS_ORDER, CONTROLS_CONFIG, EMOTE_KEYS_ORDER } from '../../public/js/config/controls.js';
import { ACTION_CATALOG, LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../../public/js/engine/constants.js';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function createStorageMock() {
    const store = new Map();
    return {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
        removeItem: (k) => store.delete(k),
    };
}

function createSilentMockCtx() {
    const noop = () => {};
    return {
        fillStyle: '#000',
        strokeStyle: '#000',
        lineWidth: 1,
        lineCap: 'round',
        lineJoin: 'round',
        globalAlpha: 1,
        font: '12px sans-serif',
        textAlign: 'center',
        textBaseline: 'middle',
        createLinearGradient: () => ({ addColorStop: noop }),
        save: noop,
        restore: noop,
        translate: noop,
        rotate: noop,
        scale: noop,
        setTransform: noop,
        beginPath: noop,
        closePath: noop,
        moveTo: noop,
        lineTo: noop,
        bezierCurveTo: noop,
        quadraticCurveTo: noop,
        arc: noop,
        ellipse: noop,
        rect: noop,
        roundRect: noop,
        fill: noop,
        stroke: noop,
        clip: noop,
        fillRect: noop,
        strokeRect: noop,
        clearRect: noop,
        setLineDash: noop,
        fillText: noop,
        strokeText: noop,
    };
}

function getFreePort() {
    return new Promise((resolve, reject) => {
        const srv = net.createServer();
        srv.listen(0, '127.0.0.1', () => {
            const addr = srv.address();
            srv.close(() => resolve(addr.port));
        });
        srv.on('error', reject);
    });
}

async function startPhpServer({ docRoot, storageDir = null }) {
    const port = await getFreePort();
    const env = { ...process.env };
    if (storageDir) {
        env.LOVE_BITE_STORAGE_DIR = storageDir;
    }
    // ignore stdio so php -S request logging never fills the 64KB pipe buffer during high-rate polling
    const child = spawn('php', ['-S', `127.0.0.1:${port}`, '-t', docRoot], {
        env,
        stdio: 'ignore',
    });
    const baseUrl = `http://127.0.0.1:${port}`;
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
        try {
            const res = await fetch(`${baseUrl}/api.php?r=player/me`);
            if (res.status === 401 || res.status === 200) {
                return { baseUrl, child };
            }
        } catch {
            // waiting for server bind
        }
        await new Promise((r) => setTimeout(r, 60));
    }
    await stopPhpServer(child);
    throw new Error('PHP built-in server failed to start within 5s');
}

async function stopPhpServer(child) {
    if (!child || child.exitCode !== null) {
        return;
    }
    await new Promise((resolve) => {
        const timer = setTimeout(() => {
            try {
                child.kill('SIGKILL');
            } catch {
                // already exited
            }
            resolve();
        }, 1500);
        child.once('exit', () => {
            clearTimeout(timer);
            resolve();
        });
        try {
            child.kill('SIGTERM');
        } catch {
            clearTimeout(timer);
            resolve();
        }
    });
}

async function waitUntil(fn, timeoutMs = 4000, stepMs = 35) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        const res = await fn();
        if (res) {
            return res;
        }
        await new Promise((r) => setTimeout(r, stepMs));
    }
    throw new Error(`Condition timed out after ${timeoutMs}ms`);
}

function copyTree(src, dst) {
    fs.mkdirSync(dst, { recursive: true });
    for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
        const s = path.join(src, entry.name);
        const d = path.join(dst, entry.name);
        if (entry.isDirectory()) {
            copyTree(s, d);
        } else {
            fs.copyFileSync(s, d);
        }
    }
}

test('Live two-player multiplayer E2E against php -S & WAL SQLite', async () => {
    const storageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'love_bites_e2e_db_'));
    let server = null;

    globalThis.window = { sessionStorage: createStorageMock() };
    const ctx1 = createSilentMockCtx();
    const ctx2 = createSilentMockCtx();

    let t1 = null;
    let t2 = null;

    try {
        server = await startPhpServer({
            docRoot: path.join(ROOT_DIR, 'public'),
            storageDir,
        });

        // 1. Static asset serving & clean JSON error envelope check
        const indexRes = await fetch(`${server.baseUrl}/`);
        assert.equal(indexRes.status, 200);
        const html = await indexRes.text();
        assert.ok(
            html.includes('Smiley')
            && html.includes('VS')
            && html.includes('Rabbit')
            && html.includes('title-vs-heart')
            && html.includes('./js/main.js'),
        );

        const badRouteRes = await fetch(`${server.baseUrl}/api.php?r=missing/route`);
        assert.equal(badRouteRes.status, 404);
        const badRouteJson = await badRouteRes.json();
        assert.equal(badRouteJson.ok, false);
        assert.equal(badRouteJson.error.code, 'ROUTE_NOT_FOUND');

        // 2. Two isolated polling transports & GameWorlds
        t1 = new HttpPollingTransport({ baseUrl: `${server.baseUrl}/api.php`, storage: createStorageMock() });
        t2 = new HttpPollingTransport({ baseUrl: `${server.baseUrl}/api.php`, storage: createStorageMock() });
        const w1 = new GameWorld();
        const w2 = new GameWorld();

        const snap = { p1: null, p2: null };
        const bindClient = (transport, world, key) => {
            transport.on('state', (env) => {
                snap[key] = env.payload;
                const st = env.payload.match?.state;
                if (!env.payload.match || env.payload.player?.status === 'IDLE' || env.payload.player?.status === 'LOOKING') {
                    transport.setMode(POLL_MODE.LOBBY);
                } else if (st === 'CHAR_SELECT') {
                    transport.setMode(POLL_MODE.CHAR_SELECT);
                } else if (st === 'PLAYING') {
                    transport.setMode(POLL_MODE.PLAYING);
                    world.setPlayersFromServer(
                        env.payload.player,
                        env.payload.partner,
                        env.payload.match,
                        transport.estimateServerNowMs(),
                        performance.now(),
                    );
                }
            });
            transport.setTelemetryProvider(() => world.getLocalTelemetry());
        };
        bindClient(t1, w1, 'p1');
        bindClient(t2, w2, 'p2');

        // 3. Unique name registration + NAME_TAKEN check
        await t1.register('BunnyOne');
        await assert.rejects(
            () => t2.register('bunnyone'),
            (err) => err instanceof HttpTransportError && err.code === 'NAME_TAKEN',
        );
        await t2.register('SmileyTwo');

        t1.start(POLL_MODE.LOBBY);
        t2.start(POLL_MODE.LOBBY);
        await t1.setLooking(true);
        await t2.setLooking(true);

        const friendEntry = await waitUntil(() => snap.p1?.lookingPlayers?.find((p) => p.name === 'SmileyTwo'));
        await t1.pairWith(friendEntry.id);
        await waitUntil(() => snap.p1?.match?.state === 'CHAR_SELECT' && snap.p2?.match?.state === 'CHAR_SELECT');

        // 4. Character claim race
        await t1.selectCharacter('rabbit');
        await assert.rejects(
            () => t2.selectCharacter('rabbit'),
            (err) => err instanceof HttpTransportError && err.code === 'CHARACTER_TAKEN',
        );
        await t2.selectCharacter('smiley');
        await waitUntil(() => snap.p1?.match?.state === 'PLAYING' && snap.p2?.match?.state === 'PLAYING');

        // 5. Out-of-reach WHIFF -> walk into reach via keyboard
        const whiffRes = await t1.sendAction('KISS', t1.estimateServerNowMs(), w1.getLocalTelemetry());
        assert.equal(whiffRes.data.outcome, 'WHIFF');

        w1.handleKeyDown(CONTROLS_CONFIG.movement.right[0], t1.estimateServerNowMs());
        w2.handleKeyDown(CONTROLS_CONFIG.movement.left[0], t2.estimateServerNowMs());
        for (let step = 0; step < 30; step++) {
            w1.step(1 / 60, t1.estimateServerNowMs());
            w2.step(1 / 60, t2.estimateServerNowMs());
            await new Promise((r) => setTimeout(r, 15));
        }
        w1.handleKeyUp(CONTROLS_CONFIG.movement.right[0]);
        w2.handleKeyUp(CONTROLS_CONFIG.movement.left[0]);

        await t1.syncTelemetry(w1.getLocalTelemetry());
        await t2.syncTelemetry(w2.getLocalTelemetry());
        await waitUntil(() => w1.isInReach() && w2.isInReach());

        // 6. Execute ALL 12 coupled actions end-to-end and verify clean render + reset
        for (let i = 0; i < ACTION_KEYS_ORDER.length; i++) {
            const actionId = ACTION_KEYS_ORDER[i];
            const initiator = i % 2 === 0 ? { t: t1, w: w1, name: 'P1' } : { t: t2, w: w2, name: 'P2' };
            const res = await initiator.t.sendAction(actionId, initiator.t.estimateServerNowMs(), initiator.w.getLocalTelemetry());
            assert.equal(res.data.outcome, 'STARTED', `${actionId} failed to start (${initiator.name})`);

            // Sync both clients cleanly into active coupled state and render frame
            await t1.syncTelemetry(w1.getLocalTelemetry());
            await t2.syncTelemetry(w2.getLocalTelemetry());
            w1.render(ctx1, t1.estimateServerNowMs(), performance.now());
            w2.render(ctx2, t2.estimateServerNowMs(), performance.now());
            assert.equal(w1.director.activeCoupled?.actionId, actionId);
            assert.equal(w2.director.activeCoupled?.actionId, actionId);

            // Fast-forward finish boundary to test next action without waiting 2s per move
            const spec = ACTION_CATALOG[actionId];
            assert.ok(res.data.match.actionEndsMs >= res.data.match.actionStartedMs + spec.durationMs);
            // Force expiry on next test iteration by leaving or direct DB wait? No—don't touch DB directly in E2E except if needed?
            // Wait: waiting real 1.6s x 12 = 19s is completely fine for real E2E! Let's check actual real-time completion on a fast subset and wait real duration OR wait real time!
            await waitUntil(
                async () => {
                    await t1.syncTelemetry(w1.getLocalTelemetry());
                    return snap.p1?.match?.activeAction === null;
                },
                spec.durationMs + 2000,
                90,
            );
        }

        // 7. Real simultaneous clash overtake arbitration (`CLASH_WON_OVERTAKE`)
        const nowEst = t2.estimateServerNowMs();
        const firstStart = await t1.sendAction('HIT', nowEst - 5, w1.getLocalTelemetry());
        assert.equal(firstStart.data.outcome, 'STARTED');
        const overtake = await t2.sendAction('POUNCE', nowEst - 75, w2.getLocalTelemetry());
        assert.equal(overtake.data.outcome, 'CLASH_WON_OVERTAKE');
        assert.equal(overtake.data.match.activeAction, 'POUNCE');
        assert.equal(overtake.data.match.interruptedAction, 'HIT');

        await waitUntil(
            async () => {
                await t1.syncTelemetry(w1.getLocalTelemetry());
                return snap.p1?.match?.activeAction === null;
            },
            3200,
            90,
        );

        // 8. Exercise all 6 solo emotes via mapped keys (I, K, J, L, U, O)
        for (const emoteId of EMOTE_KEYS_ORDER) {
            const keyCode = CONTROLS_CONFIG.emotes[emoteId].code;
            const handled = w1.handleKeyDown(keyCode, t1.estimateServerNowMs());
            assert.equal(handled, true, `Key ${keyCode} did not trigger ${emoteId}`);
            w1.handleKeyUp(keyCode);
            await t1.syncTelemetry(w1.getLocalTelemetry());
            w1.clearQueuedEmote();
            const partnerSync = await t2.syncTelemetry(w2.getLocalTelemetry());
            assert.equal(partnerSync.data.partner.emote, emoteId, `Partner received ${emoteId}`);
            w2.render(ctx2, t2.estimateServerNowMs(), performance.now());
        }

        // 9. Session reload recovery + clean Leave Match
        const recovered = await t1.fetchMe();
        assert.equal(recovered.data.player.name, 'BunnyOne');
        assert.equal(recovered.data.match.state, 'PLAYING');

        await t1.leaveMatch();
        await waitUntil(() => snap.p2?.player?.status === 'IDLE');
        assert.equal(LOGICAL_WIDTH, 1280);
        assert.equal(LOGICAL_HEIGHT, 720);
    } finally {
        t1?.stop();
        t2?.stop();
        await stopPhpServer(server?.child);
        fs.rmSync(storageDir, { recursive: true, force: true });
    }
});

test('Simulated cPanel split layout (public_html/love-bites -> ../love-bite-api) works zero-config', async () => {
    const simHome = fs.mkdtempSync(path.join(os.tmpdir(), 'love_bites_cpanel_e2e_'));
    let server = null;

    try {
        const apiDst = path.join(simHome, 'love-bite-api');
        const publicDst = path.join(simHome, 'public_html/love-bites');
        copyTree(path.join(ROOT_DIR, 'love-bite-api'), apiDst);
        copyTree(path.join(ROOT_DIR, 'public'), publicDst);
        // Strip stale sqlite files in copied storage if any existed
        for (const f of fs.readdirSync(path.join(apiDst, 'storage'))) {
            if (f.includes('.sqlite')) {
                fs.rmSync(path.join(apiDst, 'storage', f));
            }
        }

        const port = await getFreePort();
        const child = spawn('php', ['-S', `127.0.0.1:${port}`, '-t', path.join(simHome, 'public_html')], {
            stdio: 'ignore',
        });
        server = { child };

        const baseUrl = `http://127.0.0.1:${port}/love-bites`;
        const deadline = Date.now() + 5000;
        let ready = false;
        while (Date.now() < deadline) {
            try {
                const res = await fetch(`${baseUrl}/api.php?r=player/me`);
                if (res.status === 401) {
                    ready = true;
                    break;
                }
            } catch {
                // retry
            }
            await new Promise((r) => setTimeout(r, 60));
        }
        assert.ok(ready, 'Subdirectory cPanel simulation did not respond');

        const regRes = await fetch(`${baseUrl}/api.php?r=player/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: 'CpanelTester' }),
        });
        assert.equal(regRes.status, 200);
        const regJson = await regRes.json();
        assert.equal(regJson.ok, true);
        assert.equal(regJson.data.player.name, 'CpanelTester');
        assert.ok(fs.existsSync(path.join(apiDst, 'storage/love_bites.sqlite')));
    } finally {
        await stopPhpServer(server?.child);
        fs.rmSync(simHome, { recursive: true, force: true });
    }
});
