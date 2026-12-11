export class LobbyView {
    constructor(handlers = {}) {
        this.handlers = handlers;

        this.registerEl = document.getElementById('register-view');
        this.registerFormEl = document.getElementById('register-form');
        this.nameInputEl = document.getElementById('player-name-input');
        this.registerBtnEl = document.getElementById('register-submit-btn');
        this.registerErrorEl = document.getElementById('register-error');

        this.lobbyEl = document.getElementById('lobby-view');
        this.playerNameEl = document.getElementById('lobby-player-name');
        this.statusPillEl = document.getElementById('lobby-status-pill');
        this.connPillEl = document.getElementById('lobby-conn-pill');
        this.connectBtnEl = document.getElementById('lobby-connect-btn');
        this.switchNameBtnEl = document.getElementById('lobby-switch-name-btn');
        this.friendsCountEl = document.getElementById('lobby-friends-count');
        this.friendsListEl = document.getElementById('lobby-friends-list');
        this.emptyStateEl = document.getElementById('lobby-empty-state');
        this.lobbyErrorEl = document.getElementById('lobby-error');

        this.currentLooking = false;
        this.pairingBusy = false;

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
        setTimeout(() => this.nameInputEl?.focus(), 0);
    }

    showLobby() {
        this.registerEl?.classList.add('is-hidden');
        this.lobbyEl?.classList.remove('is-hidden');
    }

    hideAll() {
        this.registerEl?.classList.add('is-hidden');
        this.lobbyEl?.classList.add('is-hidden');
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
        if (this.statusPillEl) {
            this.statusPillEl.textContent = this.currentLooking ? 'LOOKING for friend' : 'In Lobby (Idle)';
            this.statusPillEl.classList.toggle('is-looking', this.currentLooking);
        }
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
            for (const friend of lookingPlayers) {
                const li = document.createElement('li');
                li.className = 'friend-row';

                const nameSpan = document.createElement('span');
                nameSpan.className = 'friend-name';
                nameSpan.textContent = friend.name;

                const pairBtn = document.createElement('button');
                pairBtn.type = 'button';
                pairBtn.className = 'btn btn-primary btn-small';
                pairBtn.textContent = 'Play Together';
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
                        pairBtn.textContent = 'Play Together';
                        pairBtn.blur();
                    }
                });

                li.appendChild(nameSpan);
                li.appendChild(pairBtn);
                this.friendsListEl.appendChild(li);
            }
        }
    }
}
