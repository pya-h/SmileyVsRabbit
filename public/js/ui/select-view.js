import { drawRabbit } from '../characters/rabbit-rig.js';
import { drawSmiley } from '../characters/smiley-rig.js';
import { drawHeartShape } from '../engine/particles.js';
import { PALETTE } from '../engine/palette.js';

const PREVIEW_LOGICAL_W = 260;
const PREVIEW_LOGICAL_H = 220;

function preparePreviewCanvas(canvas, ctx) {
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : null;
    const cssW = rect && rect.width > 0 ? rect.width : PREVIEW_LOGICAL_W;
    const cssH = rect && rect.height > 0 ? rect.height : PREVIEW_LOGICAL_H;
    const targetW = Math.max(1, Math.round(cssW * dpr));
    const targetH = Math.max(1, Math.round(cssH * dpr));

    if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
    }

    const fit = Math.min(targetW / PREVIEW_LOGICAL_W, targetH / PREVIEW_LOGICAL_H);
    const offsetX = (targetW - PREVIEW_LOGICAL_W * fit) * 0.5;
    const offsetY = (targetH - PREVIEW_LOGICAL_H * fit) * 0.5;
    ctx.setTransform(fit, 0, 0, fit, offsetX, offsetY);
    return { width: PREVIEW_LOGICAL_W, height: PREVIEW_LOGICAL_H };
}

export class SelectView {
    constructor(handlers = {}) {
        this.handlers = handlers;

        this.viewEl = document.getElementById('select-view');
        this.partnerNameEl = document.getElementById('select-partner-name');
        this.statusTextEl = document.getElementById('select-status-text');
        this.errorEl = document.getElementById('select-error');
        this.leaveBtnEl = document.getElementById('select-leave-btn');

        this.cards = {
            rabbit: {
                btn: document.getElementById('select-rabbit-btn'),
                badge: document.getElementById('select-rabbit-badge'),
                canvas: document.getElementById('preview-rabbit-canvas'),
                ctx: document.getElementById('preview-rabbit-canvas')?.getContext('2d') || null,
            },
            smiley: {
                btn: document.getElementById('select-smiley-btn'),
                badge: document.getElementById('select-smiley-badge'),
                canvas: document.getElementById('preview-smiley-canvas'),
                ctx: document.getElementById('preview-smiley-canvas')?.getContext('2d') || null,
            },
        };

        this.localChoice = null;
        this.partnerChoice = null;
        this.partnerName = 'Partner';
        this.hoveredChar = null;
        this.busy = false;
        this.animRaf = 0;

        this._bindEvents();
    }

    _bindEvents() {
        for (const charId of ['rabbit', 'smiley']) {
            const card = this.cards[charId];
            card.btn?.addEventListener('click', async () => {
                if (this.busy || this.partnerChoice === charId) {
                    return;
                }
                this.clearError();
                this.busy = true;
                try {
                    await this.handlers.onSelectCharacter?.(charId);
                } finally {
                    this.busy = false;
                    card.btn.blur();
                }
            });
            card.btn?.addEventListener('mouseenter', () => {
                this.hoveredChar = charId;
            });
            card.btn?.addEventListener('mouseleave', () => {
                if (this.hoveredChar === charId) {
                    this.hoveredChar = null;
                }
            });
        }

        this.leaveBtnEl?.addEventListener('click', async () => {
            this.clearError();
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
        this.viewEl?.classList.remove('is-hidden');
        this._startPreviewLoop();
    }

    hide() {
        this.viewEl?.classList.add('is-hidden');
        this._stopPreviewLoop();
    }

    showError(message) {
        if (!this.errorEl) {
            return;
        }
        this.errorEl.textContent = message;
        this.errorEl.classList.remove('is-hidden');
    }

    clearError() {
        if (!this.errorEl) {
            return;
        }
        this.errorEl.textContent = '';
        this.errorEl.classList.add('is-hidden');
    }

    renderState(player, partner) {
        if (!player) {
            return;
        }
        this.localChoice = player.characterChoice || null;
        this.partnerChoice = partner?.characterChoice || null;
        this.partnerName = partner?.name || 'Partner';

        if (this.partnerNameEl) {
            this.partnerNameEl.textContent = this.partnerName;
        }

        for (const charId of ['rabbit', 'smiley']) {
            const card = this.cards[charId];
            const isMine = this.localChoice === charId;
            const isPartner = this.partnerChoice === charId;

            card.btn?.classList.toggle('is-mine', isMine);
            card.btn?.classList.toggle('is-partner', isPartner);
            if (card.btn) {
                card.btn.disabled = isPartner;
            }
            if (card.badge) {
                if (isMine) {
                    card.badge.textContent = 'Yours!';
                    card.badge.classList.remove('is-hidden', 'is-partner');
                } else if (isPartner) {
                    card.badge.textContent = `${this.partnerName}'s`;
                    card.badge.classList.remove('is-hidden');
                    card.badge.classList.add('is-partner');
                } else {
                    card.badge.classList.add('is-hidden');
                    card.badge.classList.remove('is-partner');
                }
            }
        }

        if (this.statusTextEl) {
            if (this.localChoice && this.partnerChoice) {
                this.statusTextEl.textContent = 'Both characters locked! Starting game stage...';
            } else if (this.localChoice && !this.partnerChoice) {
                this.statusTextEl.textContent = `You picked ${this._labelFor(this.localChoice)}! Waiting for ${this.partnerName}...`;
            } else if (!this.localChoice && this.partnerChoice) {
                const remaining = this.partnerChoice === 'rabbit' ? 'Smiley' : 'Spoiled Rabbit';
                this.statusTextEl.textContent = `${this.partnerName} claimed ${this._labelFor(this.partnerChoice)}! Click ${remaining} to start!`;
            } else {
                this.statusTextEl.textContent = 'First click locks! Pick Spoiled Rabbit or Smiley.';
            }
        }
    }

    _labelFor(charId) {
        return charId === 'rabbit' ? 'Spoiled Rabbit' : 'Smiley';
    }

    _startPreviewLoop() {
        if (this.animRaf) {
            return;
        }
        const renderFrame = (nowMs) => {
            this.animRaf = requestAnimationFrame(renderFrame);
            this._drawPreviews(nowMs * 0.001);
        };
        this.animRaf = requestAnimationFrame(renderFrame);
    }

    _stopPreviewLoop() {
        if (this.animRaf) {
            cancelAnimationFrame(this.animRaf);
            this.animRaf = 0;
        }
    }

    _drawPreviews(t) {
        const isBlink = (t % 3.6) > 3.46;

        // Spoiled Rabbit preview
        const rCard = this.cards.rabbit;
        if (rCard.canvas && rCard.ctx) {
            const { width, height } = preparePreviewCanvas(rCard.canvas, rCard.ctx);
            const ctx = rCard.ctx;
            ctx.clearRect(0, 0, width, height);

            const active = this.localChoice === 'rabbit' || this.hoveredChar === 'rabbit';
            const bob = Math.sin(t * (active ? 5.2 : 2.8)) * (active ? 4.5 : 2.2);
            const scaleY = 1 + Math.sin(t * (active ? 5.2 : 2.8) + 0.6) * 0.025;
            const wave = active ? Math.sin(t * 9) * 10 : 0;

            ctx.fillStyle = PALETTE.SHADOW;
            ctx.beginPath();
            ctx.ellipse(width * 0.5, height * 0.88, 38, 9, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.save();
            ctx.translate(width * 0.5, height * 0.87);
            ctx.scale(1.02, 1.02);
            drawRabbit(ctx, {
                offsetY: bob,
                scaleX: 2 - scaleY,
                scaleY,
                earAngleL: -0.22 + Math.sin(t * 3.1) * 0.06,
                earAngleR: 0.23 + Math.cos(t * 2.7) * 0.06,
                armL: { dx: -33, dy: -16 },
                armR: { dx: 33 + (active ? 10 : 0), dy: active ? -56 + wave : -16 },
                expression: active ? 'giggle' : (isBlink ? 'blink' : 'idle'),
                blushScale: active ? 1.18 : 1,
                blushHashes: active,
            }, 2.75);
            ctx.restore();

            if (active) {
                ctx.save();
                ctx.translate(width * 0.78, height * 0.24 + Math.sin(t * 5) * 4);
                ctx.scale(0.75, 0.75);
                drawHeartShape(ctx, 14, PALETTE.HEART_PINK, 2.6);
                ctx.restore();
            }
        }

        // Smiley preview
        const sCard = this.cards.smiley;
        if (sCard.canvas && sCard.ctx) {
            const { width, height } = preparePreviewCanvas(sCard.canvas, sCard.ctx);
            const ctx = sCard.ctx;
            ctx.clearRect(0, 0, width, height);

            const active = this.localChoice === 'smiley' || this.hoveredChar === 'smiley';
            const bob = Math.sin(t * (active ? 5.4 : 2.6) + 0.9) * (active ? 4.5 : 2.2);
            const scaleY = 1 + Math.sin(t * (active ? 5.4 : 2.6) + 1.5) * 0.025;
            const wave = active ? Math.sin(t * 9) * 10 : 0;

            ctx.fillStyle = PALETTE.SHADOW;
            ctx.beginPath();
            ctx.ellipse(width * 0.5, height * 0.88, 38, 9, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.save();
            ctx.translate(width * 0.5, height * 0.87);
            ctx.scale(1.02, 1.02);
            drawSmiley(ctx, {
                offsetY: bob,
                scaleX: 2 - scaleY,
                scaleY,
                armL: { dx: -33, dy: -15 },
                armR: { dx: 33 + (active ? 10 : 0), dy: active ? -54 + wave : -15 },
                expression: active ? 'giant_grin' : (isBlink ? 'blink' : 'idle'),
                blushAlpha: active ? 0.78 : 0.18,
                blushHashes: active,
            }, 2.75);
            ctx.restore();

            if (active) {
                ctx.save();
                ctx.translate(width * 0.78, height * 0.24 + Math.sin(t * 5 + 1) * 4);
                ctx.scale(0.75, 0.75);
                drawHeartShape(ctx, 14, PALETTE.HEART_PINK, 2.6);
                ctx.restore();
            }
        }
    }
}
