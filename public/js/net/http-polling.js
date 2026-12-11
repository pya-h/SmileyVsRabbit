import { POLL_MODE, TransportAdapter } from './transport.js';

const POLL_INTERVALS_MS = Object.freeze({
    [POLL_MODE.NONE]: 0,
    [POLL_MODE.LOBBY]: 750,
    [POLL_MODE.CHAR_SELECT]: 250,
    [POLL_MODE.PLAYING]: 80,
});

const TOKEN_STORAGE_KEY = 'love_bites_player_token';
const NAME_STORAGE_KEY = 'love_bites_player_name';
const MAX_CLOCK_SAMPLES = 8;

function getDefaultStorage() {
    try {
        if (typeof window !== 'undefined' && window.sessionStorage) {
            return window.sessionStorage;
        }
    } catch {
        // storage disabled in sandboxed iframe
    }
    return null;
}

export class HttpTransportError extends Error {
    constructor(message, { status = 0, code = 'NETWORK_ERROR', serverNowMs = 0 } = {}) {
        super(message);
        this.name = 'HttpTransportError';
        this.status = status;
        this.code = code;
        this.serverNowMs = serverNowMs;
    }
}

export class HttpPollingTransport extends TransportAdapter {
    constructor(options = {}) {
        super();
        this.baseUrl = options.baseUrl || './api.php';
        this.fetchImpl = options.fetchImpl || ((url, init) => fetch(url, init));
        this.storage = options.storage !== undefined ? options.storage : getDefaultStorage();
        this.intervals = { ...POLL_INTERVALS_MS, ...(options.intervals || {}) };

        this.token = this._readStorage(TOKEN_STORAGE_KEY);
        this.savedName = this._readStorage(NAME_STORAGE_KEY);
        this.mode = POLL_MODE.NONE;
        this.running = false;
        this.pollTimer = null;
        this.pollAbort = null;
        this.pollInFlight = false;
        this.telemetryProvider = null;

        this.clockSamples = [];
        this.clockOffsetMs = 0;
        this.hasClockSync = false;
        this.lastRttMs = 0;
        this.lastServerNowMs = 0;
        this.consecutiveErrors = 0;
    }

    _readStorage(key) {
        try {
            return this.storage ? (this.storage.getItem(key) || '') : '';
        } catch {
            return '';
        }
    }

    _writeStorage(key, value) {
        try {
            if (!this.storage) {
                return;
            }
            if (value) {
                this.storage.setItem(key, value);
            } else {
                this.storage.removeItem(key);
            }
        } catch {
            // ignore quota/private-mode storage failures
        }
    }

    hasToken() {
        return Boolean(this.token);
    }

    getSavedName() {
        return this.savedName;
    }

    clearSession() {
        this.token = '';
        this._writeStorage(TOKEN_STORAGE_KEY, '');
    }

    setToken(token, name = null) {
        this.token = token || '';
        this._writeStorage(TOKEN_STORAGE_KEY, this.token);
        if (name !== null) {
            this.savedName = name;
            this._writeStorage(NAME_STORAGE_KEY, name);
        }
    }

    setTelemetryProvider(providerFn) {
        this.telemetryProvider = typeof providerFn === 'function' ? providerFn : null;
    }

    estimateServerNowMs() {
        if (!this.hasClockSync) {
            return Date.now();
        }
        return Math.round(Date.now() + this.clockOffsetMs);
    }

    getDiagnostics() {
        return {
            rttMs: Math.round(this.lastRttMs),
            clockOffsetMs: Math.round(this.clockOffsetMs),
            hasClockSync: this.hasClockSync,
            connected: this.consecutiveErrors === 0 && Boolean(this.token),
            consecutiveErrors: this.consecutiveErrors,
        };
    }

    setMode(nextMode) {
        if (!(nextMode in this.intervals)) {
            throw new Error(`Unknown poll mode: ${nextMode}`);
        }
        if (this.mode === nextMode) {
            return;
        }
        this.mode = nextMode;
        this._abortActivePoll();
        if (this.running) {
            this._scheduleNextPoll(0);
        }
    }

    start(initialMode = null) {
        if (initialMode) {
            this.mode = initialMode;
        }
        if (this.running) {
            return;
        }
        this.running = true;
        if (this.mode !== POLL_MODE.NONE) {
            this._scheduleNextPoll(0);
        }
    }

    stop() {
        this.running = false;
        if (this.pollTimer !== null) {
            clearTimeout(this.pollTimer);
            this.pollTimer = null;
        }
        this._abortActivePoll();
    }

    _abortActivePoll() {
        if (this.pollAbort) {
            this.pollAbort.abort();
            this.pollAbort = null;
        }
        this.pollInFlight = false;
    }

    _scheduleNextPoll(delayMs = null) {
        if (!this.running || this.mode === POLL_MODE.NONE) {
            return;
        }
        if (this.pollTimer !== null) {
            clearTimeout(this.pollTimer);
            this.pollTimer = null;
        }
        const baseInterval = this.intervals[this.mode] || 750;
        const backoff = this.consecutiveErrors > 0
            ? Math.min(2500, baseInterval * (this.consecutiveErrors + 1))
            : baseInterval;
        const waitMs = delayMs !== null ? delayMs : backoff;

        this.pollTimer = setTimeout(() => {
            this.pollTimer = null;
            this._runPollTick();
        }, waitMs);
    }

    async _runPollTick() {
        if (!this.running || this.mode === POLL_MODE.NONE || !this.token) {
            return;
        }
        if (this.pollInFlight) {
            return;
        }

        const tickMode = this.mode;
        const controller = new AbortController();
        this.pollAbort = controller;
        this.pollInFlight = true;

        try {
            if (tickMode === POLL_MODE.LOBBY) {
                await this._pollLobbyInternal(controller.signal);
            } else if (tickMode === POLL_MODE.CHAR_SELECT) {
                await this._pollMatchStateInternal(controller.signal);
            } else if (tickMode === POLL_MODE.PLAYING) {
                const telemetry = this.telemetryProvider ? this.telemetryProvider() : null;
                if (telemetry) {
                    await this._syncTelemetryInternal(telemetry, controller.signal);
                } else {
                    await this._pollMatchStateInternal(controller.signal);
                }
            }
        } catch (err) {
            if (err?.name !== 'AbortError' && this.running) {
                this.emit('error', null, this.estimateServerNowMs(), {
                    code: err?.code || 'POLL_FAILED',
                    message: err?.message || 'Connection hiccup',
                });
            }
        } finally {
            if (this.pollAbort === controller) {
                this.pollAbort = null;
                this.pollInFlight = false;
            }
            if (this.running && this.mode !== POLL_MODE.NONE && this.token) {
                this._scheduleNextPoll();
            }
        }
    }

    _recordClockSample(t0Ms, t1Ms, serverNowMs) {
        if (!Number.isFinite(serverNowMs) || serverNowMs <= 0) {
            return;
        }
        const rttMs = Math.max(0, t1Ms - t0Ms);
        const estimatedMidpointMs = t0Ms + rttMs * 0.5;
        const offsetMs = serverNowMs - estimatedMidpointMs;

        this.clockSamples.push({ rttMs, offsetMs });
        if (this.clockSamples.length > MAX_CLOCK_SAMPLES) {
            this.clockSamples.shift();
        }

        // Rolling min-RTT reduces asymmetric queueing jitter in clock estimation
        let best = this.clockSamples[0];
        for (let i = 1; i < this.clockSamples.length; i += 1) {
            if (this.clockSamples[i].rttMs <= best.rttMs) {
                best = this.clockSamples[i];
            }
        }
        this.clockOffsetMs = best.offsetMs;
        this.hasClockSync = true;
        this.lastRttMs = rttMs;
        this.lastServerNowMs = serverNowMs;

        this.emit('metrics', null, serverNowMs, this.getDiagnostics());
    }

    async _request(route, { method = 'GET', body = null, signal = null, skipAuth = false } = {}) {
        const separator = this.baseUrl.includes('?') ? '&' : '?';
        const url = `${this.baseUrl}${separator}r=${encodeURIComponent(route)}`;

        const headers = {
            Accept: 'application/json',
        };
        if (!skipAuth && this.token) {
            headers.Authorization = `Bearer ${this.token}`;
            headers['X-Player-Token'] = this.token;
        }

        const init = {
            method,
            headers,
            cache: 'no-store',
        };
        if (signal) {
            init.signal = signal;
        }
        if (body !== null) {
            headers['Content-Type'] = 'application/json';
            init.body = JSON.stringify(body);
        }

        const t0 = Date.now();
        let response;
        try {
            response = await this.fetchImpl(url, init);
        } catch (err) {
            if (err?.name === 'AbortError') {
                throw err;
            }
            this.consecutiveErrors += 1;
            throw new HttpTransportError(err?.message || 'Network request failed', {
                code: 'NETWORK_ERROR',
            });
        }

        const t1 = Date.now();
        let json;
        try {
            json = await response.json();
        } catch {
            this.consecutiveErrors += 1;
            throw new HttpTransportError(`Invalid JSON response (${response.status})`, {
                status: response.status,
                code: 'INVALID_RESPONSE',
            });
        }

        const serverNowMs = Number(json?.serverNowMs || 0);
        if (serverNowMs > 0) {
            this._recordClockSample(t0, t1, serverNowMs);
        }

        if (!response.ok || !json?.ok) {
            const code = json?.error?.code || `HTTP_${response.status}`;
            const message = json?.error?.message || `Request failed (${response.status})`;
            if (response.status === 401 || code === 'UNAUTHORIZED') {
                this.clearSession();
                this.setMode(POLL_MODE.NONE);
                this.emit('session_expired', null, serverNowMs || this.estimateServerNowMs(), {
                    code,
                    message,
                });
            } else {
                this.consecutiveErrors += 1;
            }
            throw new HttpTransportError(message, {
                status: response.status,
                code,
                serverNowMs,
            });
        }

        this.consecutiveErrors = 0;
        return {
            serverNowMs,
            data: json.data,
        };
    }

    _emitState(serverNowMs, data, source = 'poll') {
        const matchId = data?.match?.id ?? data?.player?.matchId ?? null;
        return this.emit(
            'state',
            matchId,
            serverNowMs,
            {
                ...data,
                source,
            },
            data?.match?.actionSeq ?? null,
        );
    }

    async register(name) {
        const trimmed = String(name || '').trim();
        const body = this.token ? { name: trimmed, token: this.token } : { name: trimmed };
        const res = await this._request('player/register', {
            method: 'POST',
            body,
            skipAuth: !this.token,
        });
        this.setToken(res.data.token, res.data.player?.name || trimmed);
        this._emitState(res.serverNowMs, res.data, 'register');
        return res;
    }

    async fetchMe() {
        if (!this.token) {
            return null;
        }
        const res = await this._request('player/me', { method: 'GET' });
        if (res.data?.player?.name) {
            this.savedName = res.data.player.name;
            this._writeStorage(NAME_STORAGE_KEY, this.savedName);
        }
        this._emitState(res.serverNowMs, res.data, 'me');
        return res;
    }

    async setLooking(looking) {
        const res = await this._request('lobby/connect', {
            method: 'POST',
            body: { looking: Boolean(looking) },
        });
        this._emitState(res.serverNowMs, res.data, 'connect');
        return res;
    }

    async _pollLobbyInternal(signal = null) {
        const res = await this._request('lobby/poll', { method: 'GET', signal });
        this._emitState(res.serverNowMs, res.data, 'lobby_poll');
        return res;
    }

    async pollLobby() {
        return this._pollLobbyInternal(null);
    }

    async pairWith(targetPlayerId) {
        const res = await this._request('lobby/pair', {
            method: 'POST',
            body: { targetPlayerId: Number(targetPlayerId) },
        });
        this._emitState(res.serverNowMs, res.data, 'pair');
        return res;
    }

    async _pollMatchStateInternal(signal = null) {
        const res = await this._request('match/state', { method: 'GET', signal });
        this._emitState(res.serverNowMs, res.data, 'match_state');
        return res;
    }

    async selectCharacter(character) {
        const res = await this._request('match/select', {
            method: 'POST',
            body: { character },
        });
        this._emitState(res.serverNowMs, res.data, 'select');
        return res;
    }

    async leaveMatch() {
        const res = await this._request('match/leave', {
            method: 'POST',
            body: {},
        });
        this._emitState(res.serverNowMs, res.data, 'leave');
        return res;
    }

    async _syncTelemetryInternal(telemetry, signal = null) {
        const res = await this._request('match/sync', {
            method: 'POST',
            body: {
                x: Number(telemetry.x),
                y: Number(telemetry.y),
                vx: Number(telemetry.vx || 0),
                vy: Number(telemetry.vy || 0),
                facing: Number(telemetry.facing) < 0 ? -1 : 1,
                emote: telemetry.emote || null,
            },
            signal,
        });
        this._emitState(res.serverNowMs, res.data, 'sync');
        return res;
    }

    async syncTelemetry(telemetry) {
        return this._syncTelemetryInternal(telemetry, null);
    }

    async sendAction(actionId, clientPressMs, telemetry = null) {
        const body = {
            actionId,
            clientPressMs: Math.round(clientPressMs),
        };
        if (telemetry && Number.isFinite(telemetry.x) && Number.isFinite(telemetry.y)) {
            body.x = Number(telemetry.x);
            body.y = Number(telemetry.y);
            if (telemetry.facing !== undefined) {
                body.facing = Number(telemetry.facing) < 0 ? -1 : 1;
            }
        }
        const res = await this._request('match/action', {
            method: 'POST',
            body,
        });
        const matchId = res.data?.match?.id ?? null;
        this.emit('action_result', matchId, res.serverNowMs, res.data, res.data?.match?.actionSeq ?? null);
        this._emitState(res.serverNowMs, res.data, 'action');
        return res;
    }
}
