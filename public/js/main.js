import {
    CONTROLS_CONFIG,
    findActionByKeyCode,
    findEmoteByKeyCode,
} from './config/controls.js';
import { FixedLoop, resizeHiDpiCanvas } from './engine/loop.js';
import { GameWorld } from './game/world.js';
import { HttpPollingTransport } from './net/http-polling.js';
import { POLL_MODE } from './net/transport.js';
import { HudView } from './ui/hud-view.js';
import { LobbyView } from './ui/lobby-view.js';
import { SelectView } from './ui/select-view.js';

const APP_SCREEN = Object.freeze({
    REGISTER: 'REGISTER',
    LOBBY: 'LOBBY',
    CHAR_SELECT: 'CHAR_SELECT',
    PLAYING: 'PLAYING',
});

class LoveBitesApp {
    constructor() {
        this.stageCanvas = document.getElementById('stage-canvas');
        this.stageCtx = this.stageCanvas?.getContext('2d') || null;
        this.menuBackdropEl = document.getElementById('menu-backdrop');

        this.transport = new HttpPollingTransport({ baseUrl: './api.php' });
        this.world = new GameWorld();
        this.screen = APP_SCREEN.REGISTER;
        this.localPlayerId = null;
        this.lastMatchState = null;
        this.lastSeenClashSeq = 0;

        this.lobbyView = new LobbyView({
            onRegister: (name) => this.handleRegister(name),
            onToggleLooking: (looking) => this.handleToggleLooking(looking),
            onPairWith: (targetId) => this.handlePairWith(targetId),
            onSwitchName: () => this.handleSwitchName(),
        });

        this.selectView = new SelectView({
            onSelectCharacter: (charId) => this.handleSelectCharacter(charId),
            onLeaveMatch: () => this.handleLeaveMatch(),
        });

        this.hudView = new HudView({
            onActionClick: (actionId) => this.handleHudAction(actionId),
            onEmoteClick: (emoteId) => this.handleHudEmote(emoteId),
            onMoveHoldChange: (code, pressed) => {
                if (this.screen === APP_SCREEN.PLAYING) {
                    this.world.setVirtualKey(code, pressed);
                } else {
                    this.world.setVirtualKey(code, false);
                }
            },
            onToggleMute: () => this.world.sfx.toggleMute(),
            onLeaveMatch: () => this.handleLeaveMatch(),
        });

        this.hudView.setMuted(this.world.sfx.isMuted());
        this.lobbyView.setInitialName(this.transport.getSavedName());

        this.loop = new FixedLoop(
            (dt) => this._stepFrame(dt),
            () => this._renderFrame(),
            1 / 60,
        );

        this._bindWorldCallbacks();
        this._bindTransportEvents();
        this._bindInputEvents();
    }

    async boot() {
        this.loop.start();

        if (this.transport.hasToken()) {
            try {
                await this.transport.fetchMe();
                this.transport.start();
                return;
            } catch {
                // Invalid or reaped token; transition to clean Register screen
                this.transport.clearSession();
            }
        }
        this._transitionScreen(APP_SCREEN.REGISTER);
    }

    _bindWorldCallbacks() {
        this.world.onActionRequested = async (actionId, estServerNowMs, _inReach) => {
            if (this.screen !== APP_SCREEN.PLAYING) {
                return;
            }
            this.hudView.pulseControl('action', actionId);
            const telemetry = this.world.getLocalTelemetry();
            try {
                const res = await this.transport.sendAction(actionId, estServerNowMs, telemetry);
                const outcome = res?.data?.outcome;
                if (outcome === 'WHIFF') {
                    if (!this.world.director.localWhiff && this.world.localPlayer) {
                        this.world.director.forceServerWhiff(
                            this.world.localPlayer.id,
                            res.data.whiffAction || actionId,
                            performance.now(),
                        );
                    }
                    this.hudView.showToast('Move a little closer!', 1300);
                } else if (outcome === 'CLASH_WON_OVERTAKE') {
                    this.hudView.showToast('Quick press! You won the bump!', 1700);
                } else if (outcome === 'CLASH_LOST') {
                    this.hudView.showToast('Partner pressed faster!', 1700);
                } else if (outcome === 'LOCKED_BY_ACTIVE_ACTION') {
                    this.hudView.showToast('Wait until the current bump finishes!', 1200);
                }
            } catch (err) {
                this.world.director.localPrediction = null;
                if (err?.code === 'MATCH_NOT_ACTIVE') {
                    this.lobbyView.showError('lobby', 'Your partner left the match.');
                }
            }
        };

        this.world.onEmoteRequested = (emoteId) => {
            if (this.screen === APP_SCREEN.PLAYING) {
                this.hudView.pulseControl('emote', emoteId);
                const telemetry = this.world.getLocalTelemetry();
                if (telemetry) {
                    this.transport.syncTelemetry(telemetry).catch(() => {});
                    this.world.clearQueuedEmote();
                }
            }
        };

        this.transport.setTelemetryProvider(() => {
            if (this.screen !== APP_SCREEN.PLAYING) {
                return null;
            }
            const telemetry = this.world.getLocalTelemetry();
            if (telemetry?.emote) {
                this.world.clearQueuedEmote();
            }
            return telemetry;
        });
    }

    _bindTransportEvents() {
        this.transport.on('state', (envelope) => {
            this._applyServerEnvelope(envelope);
        });

        this.transport.on('metrics', (envelope) => {
            const diag = envelope.payload;
            this.lobbyView.updateDiagnostics(diag);
            this.hudView.updateDiagnostics(diag);
        });

        this.transport.on('error', () => {
            const diag = this.transport.getDiagnostics();
            this.lobbyView.updateDiagnostics(diag);
            this.hudView.updateDiagnostics(diag);
        });

        this.transport.on('session_expired', () => {
            this.world.reset();
            this.localPlayerId = null;
            this._transitionScreen(APP_SCREEN.REGISTER);
            this.lobbyView.showError('register', 'Session timed out — enter a nickname to rejoin.');
        });
    }

    _bindInputEvents() {
        window.addEventListener('keydown', (e) => {
            if (this.screen !== APP_SCREEN.PLAYING) {
                return;
            }
            const tag = e.target?.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable) {
                return;
            }
            if (e.metaKey || e.ctrlKey || e.altKey) {
                return;
            }
            if (e.repeat) {
                if (this._isMovementKey(e.code) || findActionByKeyCode(e.code) || findEmoteByKeyCode(e.code)) {
                    e.preventDefault();
                }
                return;
            }

            const handled = this.world.handleKeyDown(e.code, this.transport.estimateServerNowMs());
            if (handled || this._isMovementKey(e.code)) {
                e.preventDefault();
            }
        });

        window.addEventListener('keyup', (e) => {
            this.world.handleKeyUp(e.code);
        });

        window.addEventListener('blur', () => {
            this.world.clearHeldKeys();
            this.hudView.clearTouchPadState();
        });

        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                this.world.clearHeldKeys();
                this.hudView.clearTouchPadState();
            }
        });
    }

    _isMovementKey(code) {
        const mv = CONTROLS_CONFIG.movement;
        return (
            mv.up.includes(code) ||
            mv.down.includes(code) ||
            mv.left.includes(code) ||
            mv.right.includes(code)
        );
    }

    async handleRegister(name) {
        try {
            await this.transport.register(name);
            this.transport.start();
        } catch (err) {
            this.lobbyView.showError('register', err?.message || 'Could not register nickname.');
        }
    }

    async handleToggleLooking(looking) {
        try {
            await this.transport.setLooking(looking);
        } catch (err) {
            this.lobbyView.showError('lobby', err?.message || 'Failed to update looking state.');
        }
    }

    async handlePairWith(targetId) {
        try {
            await this.transport.pairWith(targetId);
        } catch (err) {
            this.lobbyView.showError('lobby', err?.message || 'That friend is no longer available.');
        }
    }

    async handleSelectCharacter(charId) {
        this.world.sfx.playUiTap();
        try {
            await this.transport.selectCharacter(charId);
        } catch (err) {
            const label = charId === 'rabbit' ? 'Spoiled Rabbit' : 'Smiley';
            const msg = err?.code === 'CHARACTER_TAKEN'
                ? `${label} was just claimed by your partner! Pick the other one.`
                : (err?.message || 'Could not select character.');
            this.selectView.showError(msg);
        }
    }

    async handleLeaveMatch() {
        try {
            await this.transport.leaveMatch();
        } catch {
            // Force local recovery back to lobby if match already closed
            this.world.reset();
            this._transitionScreen(APP_SCREEN.LOBBY);
            this.transport.setMode(POLL_MODE.LOBBY);
        }
    }

    async handleSwitchName() {
        try {
            if (this.screen === APP_SCREEN.PLAYING || this.screen === APP_SCREEN.CHAR_SELECT) {
                await this.transport.leaveMatch();
            }
        } catch {
            // ignore leave error while switching profile
        }
        this.transport.stop();
        this.transport.clearSession();
        this.world.reset();
        this.localPlayerId = null;
        this._transitionScreen(APP_SCREEN.REGISTER);
    }

    handleHudAction(actionId) {
        if (this.screen !== APP_SCREEN.PLAYING) {
            return;
        }
        this.world.triggerLocalAction(actionId, this.transport.estimateServerNowMs());
    }

    handleHudEmote(emoteId) {
        if (this.screen !== APP_SCREEN.PLAYING) {
            return;
        }
        this.world.triggerLocalEmote(emoteId, this.transport.estimateServerNowMs());
    }

    _applyServerEnvelope(envelope) {
        const { player, partner, match, lookingPlayers, source } = envelope.payload || {};
        if (!player) {
            return;
        }
        this.localPlayerId = player.id;

        const prevMatchState = this.lastMatchState;
        const matchState = match?.state || null;
        this.lastMatchState = matchState;

        if (!match || !partner || player.status === 'IDLE' || player.status === 'LOOKING') {
            if (prevMatchState === 'CHAR_SELECT' || prevMatchState === 'PLAYING') {
                if (source !== 'leave') {
                    this.lobbyView.showError('lobby', 'Partner left the match and returned to lobby.');
                }
            }
            this.world.reset();
            this.lastSeenClashSeq = 0;
            this._transitionScreen(APP_SCREEN.LOBBY);
            this.transport.setMode(POLL_MODE.LOBBY);
            this.lobbyView.renderState(player, lookingPlayers || []);
            return;
        }

        if (matchState === 'CHAR_SELECT') {
            if (this.screen !== APP_SCREEN.CHAR_SELECT) {
                this.selectView.clearError();
                this.world.reset();
                this.lastSeenClashSeq = 0;
            }
            this._transitionScreen(APP_SCREEN.CHAR_SELECT);
            this.transport.setMode(POLL_MODE.CHAR_SELECT);
            this.selectView.renderState(player, partner);
            return;
        }

        if (matchState === 'PLAYING') {
            if (this.screen !== APP_SCREEN.PLAYING) {
                this.lastSeenClashSeq = Number(match.clashSeq || 0);
                this.world.sfx.playMatchStart();
            }
            this._transitionScreen(APP_SCREEN.PLAYING);
            this.transport.setMode(POLL_MODE.PLAYING);

            const estServerNowMs = this.transport.estimateServerNowMs();
            this.world.setPlayersFromServer(
                player,
                partner,
                match,
                estServerNowMs,
                performance.now(),
            );
            this.hudView.updatePlayers(player, partner);

            const clashSeq = Number(match.clashSeq || 0);
            if (clashSeq > this.lastSeenClashSeq) {
                this.lastSeenClashSeq = clashSeq;
                if (source !== 'action') {
                    const iWon = match.actorPlayerId === player.id;
                    this.hudView.showToast(
                        iWon ? 'Quick press! You won the bump!' : 'Partner pressed faster!',
                        1700,
                    );
                }
            }
        }
    }

    _transitionScreen(nextScreen) {
        if (this.screen === nextScreen) {
            return;
        }
        this.screen = nextScreen;

        const showMenu = nextScreen !== APP_SCREEN.PLAYING;
        this.menuBackdropEl?.classList.toggle('is-hidden', !showMenu);

        if (nextScreen === APP_SCREEN.REGISTER) {
            this.lobbyView.showRegister();
            this.selectView.hide();
            this.hudView.hide();
        } else if (nextScreen === APP_SCREEN.LOBBY) {
            this.lobbyView.showLobby();
            this.selectView.hide();
            this.hudView.hide();
        } else if (nextScreen === APP_SCREEN.CHAR_SELECT) {
            this.lobbyView.hideAll();
            this.selectView.show();
            this.hudView.hide();
        } else if (nextScreen === APP_SCREEN.PLAYING) {
            if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
                document.activeElement.blur();
            }
            this.lobbyView.hideAll();
            this.selectView.hide();
            this.hudView.show();
        }
    }

    _stepFrame(dt) {
        const estServerNowMs = this.transport.estimateServerNowMs();
        this.world.step(dt, estServerNowMs);
        if (this.screen === APP_SCREEN.PLAYING) {
            this.hudView.updateReach(this.world.isInReach(), this.world.getClosenessRatio());
        }
    }

    _renderFrame() {
        if (!this.stageCanvas || !this.stageCtx) {
            return;
        }
        resizeHiDpiCanvas(this.stageCanvas, this.stageCtx);
        this.world.render(this.stageCtx, this.transport.estimateServerNowMs(), performance.now());
    }
}

window.addEventListener('DOMContentLoaded', () => {
    const app = new LoveBitesApp();
    app.boot();
});
