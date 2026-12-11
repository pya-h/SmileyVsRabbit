import { TransportAdapter } from './transport.js';

/**
 * Future WebSocket transport stub preserving the exact TransportAdapter interface.
 *
 * When upgrading off shared cPanel HTTP polling to a persistent WebSocket daemon
 * (e.g. Ratchet / Workerman / Swoole / Node relay behind reverse proxy):
 * 1. Open WebSocket to `this.wsUrl` with `?token=<playerToken>` (or auth frame on open).
 * 2. Translate inbound `{ type, seq, matchId, serverNowMs, payload }` frames directly into
 *    `this.emit(frame.type, frame.matchId, frame.serverNowMs, frame.payload, frame.seq)`.
 * 3. Send telemetry frames (`match/sync`) at 15-30 Hz and action triggers (`match/action`)
 *    immediately over the open socket without HTTP request overhead.
 * 4. Keep `HttpPollingTransport` as automatic fallback when `WebSocket` fails to connect.
 */
export class WebSocketTransport extends TransportAdapter {
    constructor(options = {}) {
        super();
        this.wsUrl = options.wsUrl || '';
        this.socket = null;
        this.mode = null;
        this.telemetryProvider = null;
    }

    _unsupported() {
        return new Error(
            'WebSocketTransport is a future upgrade stub; use HttpPollingTransport on cPanel HTTP hosting.',
        );
    }

    setMode(mode) {
        this.mode = mode;
    }

    setTelemetryProvider(providerFn) {
        this.telemetryProvider = providerFn;
    }

    start() {
        throw this._unsupported();
    }

    stop() {
        if (this.socket) {
            this.socket.close();
            this.socket = null;
        }
    }

    async register() {
        throw this._unsupported();
    }

    async fetchMe() {
        throw this._unsupported();
    }

    async setLooking() {
        throw this._unsupported();
    }

    async pollLobby() {
        throw this._unsupported();
    }

    async pairWith() {
        throw this._unsupported();
    }

    async selectCharacter() {
        throw this._unsupported();
    }

    async leaveMatch() {
        throw this._unsupported();
    }

    async syncTelemetry() {
        throw this._unsupported();
    }

    async sendAction() {
        throw this._unsupported();
    }
}
