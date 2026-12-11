/**
 * Canonical transport envelope and adapter contract shared by HttpPollingTransport
 * and future WebSocketTransport implementations.
 *
 * Envelope shape:
 * {
 *   type: string,        // 'state' | 'action_result' | 'error' | 'session_expired' | 'metrics'
 *   seq: number,         // monotonic client-side envelope sequence or match.actionSeq
 *   matchId: number|null,
 *   serverNowMs: number, // authoritative server epoch ms
 *   payload: object
 * }
 */

export const POLL_MODE = Object.freeze({
    NONE: 'NONE',
    LOBBY: 'LOBBY',
    CHAR_SELECT: 'CHAR_SELECT',
    PLAYING: 'PLAYING',
});

export class TransportAdapter {
    constructor() {
        this._listeners = new Map();
        this._seq = 0;
    }

    on(type, listener) {
        if (!this._listeners.has(type)) {
            this._listeners.set(type, new Set());
        }
        this._listeners.get(type).add(listener);
        return () => this.off(type, listener);
    }

    off(type, listener) {
        this._listeners.get(type)?.delete(listener);
    }

    emit(type, matchId, serverNowMs, payload, explicitSeq = null) {
        this._seq += 1;
        const envelope = {
            type,
            seq: explicitSeq ?? this._seq,
            matchId: matchId ?? null,
            serverNowMs: Number(serverNowMs || Date.now()),
            payload: payload || {},
        };
        const listeners = this._listeners.get(type);
        if (listeners) {
            for (const fn of listeners) {
                fn(envelope);
            }
        }
        const wildcard = this._listeners.get('*');
        if (wildcard) {
            for (const fn of wildcard) {
                fn(envelope);
            }
        }
        return envelope;
    }

    estimateServerNowMs() {
        return Date.now();
    }

    getDiagnostics() {
        return { rttMs: 0, clockOffsetMs: 0, connected: false };
    }

    setMode(_mode) {
        throw new Error('TransportAdapter.setMode must be implemented');
    }

    setTelemetryProvider(_providerFn) {
        throw new Error('TransportAdapter.setTelemetryProvider must be implemented');
    }

    start() {
        throw new Error('TransportAdapter.start must be implemented');
    }

    stop() {
        throw new Error('TransportAdapter.stop must be implemented');
    }

    async register(_name) {
        throw new Error('TransportAdapter.register must be implemented');
    }

    async fetchMe() {
        throw new Error('TransportAdapter.fetchMe must be implemented');
    }

    async setLooking(_looking) {
        throw new Error('TransportAdapter.setLooking must be implemented');
    }

    async pollLobby() {
        throw new Error('TransportAdapter.pollLobby must be implemented');
    }

    async pairWith(_targetPlayerId) {
        throw new Error('TransportAdapter.pairWith must be implemented');
    }

    async selectCharacter(_character) {
        throw new Error('TransportAdapter.selectCharacter must be implemented');
    }

    async leaveMatch() {
        throw new Error('TransportAdapter.leaveMatch must be implemented');
    }

    async syncTelemetry(_telemetry) {
        throw new Error('TransportAdapter.syncTelemetry must be implemented');
    }

    async sendAction(_actionId, _clientPressMs, _telemetry = null) {
        throw new Error('TransportAdapter.sendAction must be implemented');
    }
}
