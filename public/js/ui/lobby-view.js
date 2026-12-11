import { drawRabbit } from '../characters/rabbit-rig.js';
import { drawSmiley } from '../characters/smiley-rig.js';
import { drawHeartShape } from '../engine/particles.js';
import { PALETTE } from '../engine/palette.js';

const BANNER_W = 380;
const BANNER_H = 136;

function prepareBannerCanvas(canvas, ctx) {
    const dpr = Math.min(2.5, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    const rect = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : null;
    const cssW = rect && rect.width > 0 ? rect.width : BANNER_W;
    const cssH = rect && rect.height > 0 ? rect.height : BANNER_H;
    const targetW = Math.max(1, Math.round(cssW * dpr));
    const targetH = Math.max(1, Math.round(cssH * dpr));

    if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
    }

    const fit = Math.min(targetW / BANNER_W, targetH / BANNER_H);
    const ox = (targetW - BANNER_W * fit) * 0.5;
    const oy = (targetH - BANNER_H * fit) * 0.5;
    ctx.setTransform(fit, 0, 0, fit, ox, oy);
    return { width: BANNER_W, height: BANNER_H };
}

export class LobbyView {
    constructor(handlers = {}) {
        this.handlers = handlers;

        this.registerEl = document.getElementById('register-view');
        this.registerFormEl = document.getElementById('register-form');
        this.nameInputEl = document.getElementById('player-name-input');
        this.registerBtnEl = document.getElementById('register-submit-btn');
        this.registerErrorEl = document.getElementById('register-error');
        this.welcomeCanvas = document.getElementById('welcome-duo-canvas');
        this.welcomeCtx = this.welcomeCanvas?.getContext('2d') || null;

        this.lobbyEl = document.getElementById('lobby-view');
        this.playerNameEl = document.getElementById('lobby-player-name');
        this.statusPillEl = document.getElementById('lobby-status-pill');
        this.statusTextEl = document.getElementById('lobby-status-text');
        this.connPillEl = document.getElementById('lobby-conn-pill');
        this.connectBtnEl = document.getElementById('lobby-connect-btn');
        this.switchNameBtnEl = document.getElementById('lobby-switch-name-btn');
        this.friendsCountEl = document.getElementById('lobby-friends-count');
        this.friendsListEl = document.getElementById('lobby-friends-list');
        this.emptyStateEl = document.getElementById('lobby-empty-state');
        this.lobbyErrorEl = document.getElementById('lobby-error');

        this.currentLooking = false;
        this.pairingBusy = false;
        this.bannerRaf = 0;

        this._bindEvents();
    }

    _bindEvents() {
        this.registerFormEl?.addEventListener('submit', async (e) => {
            e.preventDefault();
            this.clearError('register');
            const name = (this.nameInputEl?.value || '').trim();
            if (!name) {
                this.showError('register', 'Please enter a nickname first.');
                this.nameInputEl?.focus();
                return;
            }
            this.setRegisterBusy(true);
            try {
                await this.handlers.onRegister?.(name);
            } finally {
                this.setRegisterBusy(false);
            }
        });

        this.connectBtnEl?.addEventListener('click', async () => {
            this.clearError('lobby');
            this.connectBtnEl.disabled = true;
            try {
                await this.handlers.onToggleLooking?.(!this.currentLooking);
            } finally {
                this.connectBtnEl.disabled = false;
                this.connectBtnEl.blur();
            }
        });

        this.switchNameBtnEl?.addEventListener('click', async () => {
            this.clearError('lobby');
            await this.handlers.onSwitchName?.();
        });
    }

    setInitialName(name) {
        if (this.nameInputEl && name && !this.nameInputEl.value) {
            this.nameInputEl.value = name;
        }
    }

    showRegister() {
        this.registerEl?.classList.remove('is-hidden');
        this.lobbyEl?.classList.add('is-hidden');
        this._startWelcomeBanner();
        setTimeout(() => this.nameInputEl?.focus({ preventScroll: true }), 0);
    }

    showLobby() {
        this.registerEl?.classList.add('is-hidden');
        this.lobbyEl?.classList.remove('is-hidden');
        this._stopWelcomeBanner();
    }

    hideAll() {
        this.registerEl?.classList.add('is-hidden');
        this.lobbyEl?.classList.add('is-hidden');
        this._stopWelcomeBanner();
    }

    _startWelcomeBanner() {
        if (this.bannerRaf || !this.welcomeCanvas || !this.welcomeCtx || typeof requestAnimationFrame !== 'function') {
            return;
        }
        const tick = (nowMs) => {
            this.bannerRaf = requestAnimationFrame(tick);
            this._drawWelcomeBanner(nowMs * 0.001);
        };
        this.bannerRaf = requestAnimationFrame(tick);
    }

    _stopWelcomeBanner() {
        if (this.bannerRaf && typeof cancelAnimationFrame === 'function') {
            cancelAnimationFrame(this.bannerRaf);
            this.bannerRaf = 0;
        }
    }

    _drawWelcomeBanner(t) {
        if (!this.welcomeCanvas || !this.welcomeCtx) {
            return;
        }
        const { width, height } = prepareBannerCanvas(this.welcomeCanvas, this.welcomeCtx);
        const ctx = this.welcomeCtx;
        ctx.clearRect(0, 0, width, height);

        const isBlink = (t % 3.8) > 3.66;
        const bobS = Math.sin(t * 3.4) * 3;
        const bobR = Math.sin(t * 3.4 + 1.1) * 3;
        const wave = Math.sin(t * 7.5) * 9;

        // tiny meadow flowers along the bottom strip matching the sticker-book theme
        ctx.save();
        for (const [fx, fy, petal] of [[42, 118, '#FFFFFF'], [188, 121, '#FF9EB5'], [342, 116, '#FFFFFF']]) {
            ctx.fillStyle = petal;
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.32)';
            ctx.lineWidth = 1.2;
            for (let i = 0; i < 5; i++) {
                const a = (i / 5) * Math.PI * 2;
                ctx.beginPath();
                ctx.arc(fx + Math.cos(a) * 4.5, fy + Math.sin(a) * 3.5, 3.0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            }
            ctx.fillStyle = '#FFD94A';
            ctx.beginPath();
            ctx.arc(fx, fy, 2.8, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();

        // shadows for Smiley (left) and Rabbit (right)
        ctx.fillStyle = PALETTE.SHADOW;
        ctx.beginPath();
        ctx.ellipse(128, 124, 28, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(250, 124, 28, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(128, 123);
        ctx.scale(0.62, 0.62);
        drawSmiley(ctx, {
            offsetY: bobS,
            lookX: 2,
            expression: isBlink ? 'blink' : 'idle',
            blushAlpha: 0.55,
            armR: { dx: 40 + wave * 0.4, dy: -50 - wave * 0.6 },
        });
        ctx.restore();

        ctx.save();
        ctx.translate(250, 123);
        ctx.scale(-0.62, 0.62);
        drawRabbit(ctx, {
            offsetY: bobR,
            lookX: 2,
            earAngleL: -0.20 + Math.sin(t * 3) * 0.06,
            earAngleR: 0.21 + Math.cos(t * 2.8) * 0.06,
            expression: isBlink ? 'blink' : 'happy',
            blushHashes: true,
            armR: { dx: 42 + wave * 0.5, dy: -56 + wave },
        });
        ctx.restore();

        // tiny Piyo chick cheering beside Spoiled Rabbit matching SR_043 trio
        const piyoHop = Math.abs(Math.sin(t * 5.2)) * 4;
        ctx.save();
        ctx.translate(308, 114 - piyoHop);
        ctx.scale(-0.64, 0.64);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.strokeStyle = PALETTE.PIYO_ORANGE;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(-6, 12);
        ctx.lineTo(-8, 19);
        ctx.moveTo(6, 12);
        ctx.lineTo(8, 19);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(-2, -24);
        ctx.quadraticCurveTo(1, -30, 4, -23);
        ctx.bezierCurveTo(20, -21, 24, -5, 22, 8);
        ctx.bezierCurveTo(19, 18, -19, 18, -22, 8);
        ctx.bezierCurveTo(-24, -6, -18, -22, -2, -24);
        ctx.closePath();
        ctx.fillStyle = PALETTE.PIYO_YELLOW;
        ctx.fill();
        ctx.lineWidth = 2.8;
        ctx.strokeStyle = PALETTE.INK;
        ctx.stroke();

        ctx.fillStyle = PALETTE.CHEEK_BLUSH;
        ctx.beginPath();
        ctx.arc(3, -1, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PALETTE.INK;
        ctx.beginPath();
        ctx.arc(7, -8, 2.3, 0, Math.PI * 2);
        ctx.arc(15, -8, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PALETTE.PIYO_ORANGE;
        ctx.beginPath();
        ctx.moveTo(17, -6);
        ctx.lineTo(25, -4);
        ctx.lineTo(17, -1);
        ctx.closePath();
        ctx.fill();
        ctx.lineWidth = 2.0;
        ctx.stroke();
        ctx.restore();

        const pulse = 0.85 + Math.sin(t * 4.5) * 0.12;
        ctx.save();
        ctx.translate(189, 44 + Math.sin(t * 2.6) * 4);
        ctx.scale(pulse, pulse);
        drawHeartShape(ctx, 15, PALETTE.HEART_PINK, 2.6);
        ctx.restore();
    }

    setRegisterBusy(busy) {
        if (this.registerBtnEl) {
            this.registerBtnEl.disabled = busy;
            this.registerBtnEl.textContent = busy ? 'Joining...' : 'Enter Lobby';
        }
    }

    showError(scope, message) {
        const el = scope === 'register' ? this.registerErrorEl : this.lobbyErrorEl;
        if (!el) {
            return;
        }
        el.textContent = message;
        el.classList.remove('is-hidden');
    }

    clearError(scope) {
        const el = scope === 'register' ? this.registerErrorEl : this.lobbyErrorEl;
        if (!el) {
            return;
        }
        el.textContent = '';
        el.classList.add('is-hidden');
    }

    updateDiagnostics(diag) {
        if (!this.connPillEl || !diag) {
            return;
        }
        if (diag.consecutiveErrors > 0) {
            this.connPillEl.textContent = 'Reconnecting...';
            this.connPillEl.classList.remove('is-ok');
            this.connPillEl.classList.add('is-warn');
        } else {
            const msLabel = diag.hasClockSync ? `${diag.rttMs} ms` : 'Online';
            this.connPillEl.textContent = `Connected (${msLabel})`;
            this.connPillEl.classList.add('is-ok');
            this.connPillEl.classList.remove('is-warn');
        }
    }

    renderState(player, lookingPlayers = []) {
        if (!player) {
            return;
        }
        if (this.playerNameEl) {
            this.playerNameEl.textContent = player.name;
        }

        this.currentLooking = player.status === 'LOOKING';
        if (this.statusTextEl) {
            this.statusTextEl.textContent = this.currentLooking ? 'LOOKING for friend' : 'In Lobby (Idle)';
        } else if (this.statusPillEl) {
            this.statusPillEl.textContent = this.currentLooking ? 'LOOKING for friend' : 'In Lobby (Idle)';
        }
        this.statusPillEl?.classList.toggle('is-looking', this.currentLooking);

        if (this.connectBtnEl) {
            this.connectBtnEl.textContent = this.currentLooking
                ? 'Stop Looking'
                : 'Connect (Look for Friend)';
            this.connectBtnEl.classList.toggle('is-active', this.currentLooking);
        }

        const count = lookingPlayers.length;
        if (this.friendsCountEl) {
            this.friendsCountEl.textContent = `${count} looking`;
        }
        if (this.emptyStateEl) {
            this.emptyStateEl.classList.toggle('is-hidden', count > 0);
        }

        if (this.friendsListEl) {
            this.friendsListEl.replaceChildren();
            lookingPlayers.forEach((friend, idx) => {
                const li = document.createElement('li');
                li.className = 'friend-row';

                const idWrap = document.createElement('div');
                idWrap.className = 'friend-identity';

                const badge = document.createElement('span');
                badge.className = 'friend-badge';
                badge.setAttribute('aria-hidden', 'true');
                const badgeCanvas = document.createElement('canvas');
                badgeCanvas.className = 'friend-badge-canvas';
                badgeCanvas.width = 28;
                badgeCanvas.height = 28;
                this._drawFriendAvatar(badgeCanvas, idx % 2 === 0 ? 'smiley' : 'rabbit');
                badge.appendChild(badgeCanvas);

                const nameSpan = document.createElement('span');
                nameSpan.className = 'friend-name';
                nameSpan.textContent = friend.name;

                idWrap.appendChild(badge);
                idWrap.appendChild(nameSpan);

                const pairBtn = document.createElement('button');
                pairBtn.type = 'button';
                pairBtn.className = 'btn btn-primary btn-small';
                pairBtn.textContent = 'Bump Together!';
                pairBtn.disabled = this.pairingBusy;
                pairBtn.addEventListener('click', async () => {
                    if (this.pairingBusy) {
                        return;
                    }
                    this.clearError('lobby');
                    this.pairingBusy = true;
                    pairBtn.disabled = true;
                    pairBtn.textContent = 'Pairing...';
                    try {
                        await this.handlers.onPairWith?.(friend.id);
                    } finally {
                        this.pairingBusy = false;
                        pairBtn.disabled = false;
                        pairBtn.textContent = 'Bump Together!';
                        pairBtn.blur();
                    }
                });

                li.appendChild(idWrap);
                li.appendChild(pairBtn);
                this.friendsListEl.appendChild(li);
            });
        }
    }

    _drawFriendAvatar(canvas, kind) {
        const ctx = canvas?.getContext?.('2d');
        if (!ctx) {
            return;
        }
        const dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
        const size = 28;
        canvas.width = Math.round(size * dpr);
        canvas.height = Math.round(size * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, size, size);
        ctx.save();
        if (kind === 'smiley') {
            ctx.translate(14, 28);
            ctx.scale(0.19, 0.19);
            drawSmiley(ctx, { blushAlpha: 0.45 }, 3.4);
        } else {
            ctx.translate(14, 29);
            ctx.scale(0.175, 0.175);
            drawRabbit(ctx, { expression: 'happy' }, 3.4);
        }
        ctx.restore();
    }
}
