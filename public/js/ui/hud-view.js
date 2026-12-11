import {
    ACTION_KEYS_ORDER,
    CONTROLS_CONFIG,
    EMOTE_KEYS_ORDER,
    formatKeyLabel,
} from '../config/controls.js';
import { drawRabbit } from '../characters/rabbit-rig.js';
import { drawSmiley } from '../characters/smiley-rig.js';

function drawMiniAvatar(canvas, characterChoice) {
    if (!canvas || typeof canvas.getContext !== 'function') {
        return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
        return;
    }
    const dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    const size = 36;
    const target = Math.round(size * dpr);
    if (canvas.width !== target || canvas.height !== target) {
        canvas.width = target;
        canvas.height = target;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    ctx.save();
    if (characterChoice === 'smiley') {
        ctx.translate(18, 36);
        ctx.scale(0.24, 0.24);
        drawSmiley(ctx, { blushAlpha: 0.42 }, 3.4);
    } else {
        ctx.translate(18, 38);
        ctx.scale(0.22, 0.22);
        drawRabbit(ctx, {}, 3.4);
    }
    ctx.restore();
}

export class HudView {
    constructor(handlers = {}) {
        this.handlers = handlers;

        this.hudEl = document.getElementById('hud-view');
        this.localNameEl = document.getElementById('hud-local-name');
        this.localCharEl = document.getElementById('hud-local-char');
        this.localAvatarEl = document.getElementById('hud-local-avatar');
        this.partnerNameEl = document.getElementById('hud-partner-name');
        this.partnerCharEl = document.getElementById('hud-partner-char');
        this.partnerAvatarEl = document.getElementById('hud-partner-avatar');
        this.reachBadgeEl = document.getElementById('hud-reach-badge');
        this.reachTextEl = document.getElementById('hud-reach-text');
        this.proximityFillEl = document.getElementById('hud-proximity-fill');
        this.toastEl = document.getElementById('hud-event-toast');
        this.pingBadgeEl = document.getElementById('hud-ping-badge');
        this.dockToggleBtnEl = document.getElementById('hud-dock-toggle-btn');
        this.bottomBarEl = document.getElementById('hud-bottom-bar');
        this.touchPadEl = document.getElementById('hud-touch-pad');
        this.muteBtnEl = document.getElementById('hud-mute-btn');
        this.leaveBtnEl = document.getElementById('hud-leave-btn');
        this.actionButtonsEl = document.getElementById('hud-action-buttons');
        this.emoteButtonsEl = document.getElementById('hud-emote-buttons');
        this.moveHintEl = document.getElementById('hud-move-hint');

        this.actionButtonNodes = [];
        this.actionButtonsById = new Map();
        this.emoteButtonsById = new Map();
        this.toastTimer = null;
        this.lastInReach = null;
        this.lastLocalChar = null;
        this.lastPartnerChar = null;
        this.dockCollapsed = false;

        this._buildDynamicControls();
        this._bindEvents();
    }

    _buildDynamicControls() {
        if (this.actionButtonsEl) {
            this.actionButtonsEl.replaceChildren();
            this.actionButtonNodes = [];
            this.actionButtonsById.clear();
            for (const actionId of ACTION_KEYS_ORDER) {
                const entry = CONTROLS_CONFIG.actions[actionId];
                const btn = this._createControlButton(
                    formatKeyLabel(entry.code),
                    entry.icon || '',
                    entry.name,
                    false,
                    () => this.handlers.onActionClick?.(actionId),
                );
                btn.dataset.actionId = actionId;
                this.actionButtonsEl.appendChild(btn);
                this.actionButtonNodes.push(btn);
                this.actionButtonsById.set(actionId, btn);
            }
        }

        if (this.emoteButtonsEl) {
            this.emoteButtonsEl.replaceChildren();
            this.emoteButtonsById.clear();
            for (const emoteId of EMOTE_KEYS_ORDER) {
                const entry = CONTROLS_CONFIG.emotes[emoteId];
                const btn = this._createControlButton(
                    formatKeyLabel(entry.code),
                    entry.icon || '',
                    entry.name,
                    true,
                    () => this.handlers.onEmoteClick?.(emoteId),
                );
                btn.dataset.emoteId = emoteId;
                this.emoteButtonsEl.appendChild(btn);
                this.emoteButtonsById.set(emoteId, btn);
            }
        }

        if (this.moveHintEl) {
            const up = formatKeyLabel(CONTROLS_CONFIG.movement.up[0]);
            const left = formatKeyLabel(CONTROLS_CONFIG.movement.left[0]);
            const down = formatKeyLabel(CONTROLS_CONFIG.movement.down[0]);
            const right = formatKeyLabel(CONTROLS_CONFIG.movement.right[0]);
            this.moveHintEl.textContent = `Move: ${up}${left}${down}${right} / Arrows`;
        }
    }

    _createControlButton(keyLabel, iconText, title, isEmote, onClick) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `action-btn${isEmote ? ' is-emote' : ''}`;

        const cap = document.createElement('span');
        cap.className = 'keycap';
        cap.textContent = keyLabel;
        btn.appendChild(cap);

        if (iconText) {
            const icon = document.createElement('span');
            icon.className = 'btn-icon';
            icon.setAttribute('aria-hidden', 'true');
            icon.textContent = iconText;
            btn.appendChild(icon);
        }

        const label = document.createElement('span');
        label.textContent = title;
        btn.appendChild(label);

        btn.addEventListener('click', () => {
            onClick();
            btn.blur();
        });
        return btn;
    }

    _bindEvents() {
        this.dockToggleBtnEl?.addEventListener('click', () => {
            this.dockCollapsed = !this.dockCollapsed;
            this.bottomBarEl?.classList.toggle('is-hidden', this.dockCollapsed);
            if (this.dockToggleBtnEl) {
                this.dockToggleBtnEl.textContent = this.dockCollapsed ? 'Show Pad' : 'Hide Pad';
            }
            this.dockToggleBtnEl.blur();
        });

        this._bindTouchPad();

        this.muteBtnEl?.addEventListener('click', () => {
            const muted = this.handlers.onToggleMute?.();
            this.setMuted(Boolean(muted));
            this.muteBtnEl.blur();
        });

        this.leaveBtnEl?.addEventListener('click', async () => {
            this.leaveBtnEl.disabled = true;
            try {
                await this.handlers.onLeaveMatch?.();
            } finally {
                this.leaveBtnEl.disabled = false;
                this.leaveBtnEl.blur();
            }
        });
    }

    _bindTouchPad() {
        const btns = this.touchPadEl?.querySelectorAll('[data-move-code]');
        if (!btns || !btns.length) {
            return;
        }
        for (const btn of btns) {
            const code = btn.dataset.moveCode;
            const activePointers = new Set();

            const releaseAll = () => {
                if (activePointers.size === 0) {
                    return;
                }
                activePointers.clear();
                btn.classList.remove('is-pressed');
                this.handlers.onMoveHoldChange?.(code, false);
            };

            btn.addEventListener('pointerdown', (e) => {
                e.preventDefault();
                if (btn.setPointerCapture) {
                    try {
                        btn.setPointerCapture(e.pointerId);
                    } catch {
                        // ignore unsupported synthetic pointer capture
                    }
                }
                const wasEmpty = activePointers.size === 0;
                activePointers.add(e.pointerId);
                btn.classList.add('is-pressed');
                if (wasEmpty) {
                    this.handlers.onMoveHoldChange?.(code, true);
                }
            });

            const releasePointer = (e) => {
                if (!activePointers.delete(e.pointerId)) {
                    return;
                }
                if (activePointers.size === 0) {
                    btn.classList.remove('is-pressed');
                    this.handlers.onMoveHoldChange?.(code, false);
                }
            };

            btn.addEventListener('pointerup', releasePointer);
            btn.addEventListener('pointercancel', releasePointer);
            btn.addEventListener('lostpointercapture', releaseAll);
            btn.addEventListener('contextmenu', (e) => e.preventDefault());
        }
    }

    clearTouchPadState() {
        const btns = this.touchPadEl?.querySelectorAll('[data-move-code].is-pressed');
        if (!btns) {
            return;
        }
        for (const btn of btns) {
            btn.classList.remove('is-pressed');
            this.handlers.onMoveHoldChange?.(btn.dataset.moveCode, false);
        }
    }

    pulseControl(kind, id) {
        const map = kind === 'emote' ? this.emoteButtonsById : this.actionButtonsById;
        const btn = map.get(id);
        if (!btn) {
            return;
        }
        btn.classList.remove('is-triggered');
        void btn.offsetWidth;
        btn.classList.add('is-triggered');
    }

    show() {
        this.hudEl?.classList.remove('is-hidden');
        this.hudEl?.setAttribute('aria-hidden', 'false');
    }

    hide() {
        this.clearTouchPadState();
        this.hudEl?.classList.add('is-hidden');
        this.hudEl?.setAttribute('aria-hidden', 'true');
    }

    setMuted(muted) {
        if (this.muteBtnEl) {
            this.muteBtnEl.textContent = muted ? 'SFX: Off' : 'SFX: On';
        }
    }

    updatePlayers(localPlayer, partnerPlayer) {
        if (localPlayer) {
            if (this.localNameEl) {
                this.localNameEl.textContent = localPlayer.name;
            }
            const localChoice = localPlayer.characterChoice === 'smiley' ? 'smiley' : 'rabbit';
            if (this.localCharEl) {
                this.localCharEl.textContent = localChoice === 'smiley' ? 'Smiley' : 'Rabbit';
            }
            if (this.lastLocalChar !== localChoice) {
                this.lastLocalChar = localChoice;
                drawMiniAvatar(this.localAvatarEl, localChoice);
            }
        }
        if (partnerPlayer) {
            if (this.partnerNameEl) {
                this.partnerNameEl.textContent = partnerPlayer.name;
            }
            const partnerChoice = partnerPlayer.characterChoice === 'smiley' ? 'smiley' : 'rabbit';
            if (this.partnerCharEl) {
                this.partnerCharEl.textContent = partnerChoice === 'smiley' ? 'Smiley' : 'Rabbit';
            }
            if (this.lastPartnerChar !== partnerChoice) {
                this.lastPartnerChar = partnerChoice;
                drawMiniAvatar(this.partnerAvatarEl, partnerChoice);
            }
        }
    }

    updateReach(inReach, closenessRatio = null) {
        if (this.proximityFillEl && closenessRatio !== null) {
            const pct = Math.round(Math.max(8, Math.min(100, closenessRatio * 100)));
            this.proximityFillEl.style.width = `${pct}%`;
        }

        if (this.lastInReach === inReach) {
            return;
        }
        this.lastInReach = inReach;
        const isCompact = typeof window !== 'undefined' && window.matchMedia && (
            window.matchMedia('(max-width: 820px)').matches
            || window.matchMedia('(pointer: coarse)').matches
        );
        const msg = inReach
            ? (isCompact ? 'IN REACH! Tap a bump!' : 'IN REACH! Press Numpad / Space!')
            : 'Walk closer to bump!';
        if (this.reachTextEl) {
            this.reachTextEl.textContent = msg;
        } else if (this.reachBadgeEl) {
            this.reachBadgeEl.textContent = msg;
        }
        this.reachBadgeEl?.classList.toggle('is-ready', inReach);
        for (const btn of this.actionButtonNodes) {
            btn.classList.toggle('is-in-reach', inReach);
        }
    }

    updateDiagnostics(diag) {
        if (!this.pingBadgeEl || !diag) {
            return;
        }
        if (diag.consecutiveErrors > 0) {
            this.pingBadgeEl.textContent = 'Reconnecting...';
            this.pingBadgeEl.classList.add('is-warn');
            this.pingBadgeEl.classList.remove('is-ok');
        } else {
            this.pingBadgeEl.textContent = diag.hasClockSync ? `${diag.rttMs} ms` : 'Online';
            this.pingBadgeEl.classList.add('is-ok');
            this.pingBadgeEl.classList.remove('is-warn');
        }
    }

    showToast(message, durationMs = 2000) {
        if (!this.toastEl || !message) {
            return;
        }
        this.toastEl.textContent = message;
        this.toastEl.classList.remove('is-hidden');
        if (this.toastTimer !== null) {
            clearTimeout(this.toastTimer);
        }
        this.toastTimer = setTimeout(() => {
            this.toastEl?.classList.add('is-hidden');
            this.toastTimer = null;
        }, durationMs);
    }
}
