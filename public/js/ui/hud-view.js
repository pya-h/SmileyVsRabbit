import {
    ACTION_KEYS_ORDER,
    CONTROLS_CONFIG,
    EMOTE_KEYS_ORDER,
    formatKeyLabel,
} from '../config/controls.js';

export class HudView {
    constructor(handlers = {}) {
        this.handlers = handlers;

        this.hudEl = document.getElementById('hud-view');
        this.localNameEl = document.getElementById('hud-local-name');
        this.localCharEl = document.getElementById('hud-local-char');
        this.partnerNameEl = document.getElementById('hud-partner-name');
        this.partnerCharEl = document.getElementById('hud-partner-char');
        this.reachBadgeEl = document.getElementById('hud-reach-badge');
        this.toastEl = document.getElementById('hud-event-toast');
        this.pingBadgeEl = document.getElementById('hud-ping-badge');
        this.muteBtnEl = document.getElementById('hud-mute-btn');
        this.leaveBtnEl = document.getElementById('hud-leave-btn');
        this.actionButtonsEl = document.getElementById('hud-action-buttons');
        this.emoteButtonsEl = document.getElementById('hud-emote-buttons');
        this.moveHintEl = document.getElementById('hud-move-hint');

        this.actionButtonNodes = [];
        this.toastTimer = null;
        this.lastInReach = null;

        this._buildDynamicControls();
        this._bindEvents();
    }

    _buildDynamicControls() {
        if (this.actionButtonsEl) {
            this.actionButtonsEl.replaceChildren();
            this.actionButtonNodes = [];
            for (const actionId of ACTION_KEYS_ORDER) {
                const entry = CONTROLS_CONFIG.actions[actionId];
                const btn = this._createControlButton(
                    formatKeyLabel(entry.code),
                    entry.name,
                    false,
                    () => this.handlers.onActionClick?.(actionId),
                );
                this.actionButtonsEl.appendChild(btn);
                this.actionButtonNodes.push(btn);
            }
        }

        if (this.emoteButtonsEl) {
            this.emoteButtonsEl.replaceChildren();
            for (const emoteId of EMOTE_KEYS_ORDER) {
                const entry = CONTROLS_CONFIG.emotes[emoteId];
                const btn = this._createControlButton(
                    formatKeyLabel(entry.code),
                    entry.name,
                    true,
                    () => this.handlers.onEmoteClick?.(emoteId),
                );
                this.emoteButtonsEl.appendChild(btn);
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

    _createControlButton(keyLabel, title, isEmote, onClick) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `action-btn${isEmote ? ' is-emote' : ''}`;

        const cap = document.createElement('span');
        cap.className = 'keycap';
        cap.textContent = keyLabel;

        const label = document.createElement('span');
        label.textContent = title;

        btn.appendChild(cap);
        btn.appendChild(label);
        btn.addEventListener('click', () => {
            onClick();
            btn.blur();
        });
        return btn;
    }

    _bindEvents() {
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

    show() {
        this.hudEl?.classList.remove('is-hidden');
        this.hudEl?.setAttribute('aria-hidden', 'false');
    }

    hide() {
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
            if (this.localCharEl) {
                this.localCharEl.textContent = localPlayer.characterChoice === 'smiley' ? 'Smiley' : 'Rabbit';
            }
        }
        if (partnerPlayer) {
            if (this.partnerNameEl) {
                this.partnerNameEl.textContent = partnerPlayer.name;
            }
            if (this.partnerCharEl) {
                this.partnerCharEl.textContent = partnerPlayer.characterChoice === 'smiley' ? 'Smiley' : 'Rabbit';
            }
        }
    }

    updateReach(inReach) {
        if (this.lastInReach === inReach) {
            return;
        }
        this.lastInReach = inReach;
        if (this.reachBadgeEl) {
            this.reachBadgeEl.textContent = inReach
                ? 'In reach! Press any action key!'
                : 'Walk closer to bump!';
            this.reachBadgeEl.classList.toggle('is-ready', inReach);
        }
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
