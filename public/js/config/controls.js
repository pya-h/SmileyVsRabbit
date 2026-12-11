// edit key codes here using standard KeyboardEvent.code names (e.g. 'Numpad1', 'Space', 'KeyI')
export const CONTROLS_CONFIG = Object.freeze({
    movement: Object.freeze({
        up: ['KeyW', 'ArrowUp'],
        down: ['KeyS', 'ArrowDown'],
        left: ['KeyA', 'ArrowLeft'],
        right: ['KeyD', 'ArrowRight'],
    }),
    actions: Object.freeze({
        KISS: Object.freeze({ code: 'Numpad1', altCodes: ['Digit1'], icon: '💋', name: 'Smooch Shower' }),
        BITE: Object.freeze({ code: 'Numpad2', altCodes: ['Digit2'], icon: '🦷', name: 'Love Bite' }),
        SWALLOW: Object.freeze({ code: 'Numpad3', altCodes: ['Digit3'], icon: '😮', name: 'Whole Gulp' }),
        HIT: Object.freeze({ code: 'Numpad4', altCodes: ['Digit4'], icon: '💥', name: 'Bop Flurry' }),
        HAMMER: Object.freeze({ code: 'Numpad5', altCodes: ['Digit5'], icon: '🥕', name: 'Carrot Bonk' }),
        HUG: Object.freeze({ code: 'Numpad6', altCodes: ['Digit6'], icon: '🤗', name: 'Cheek Snuggle' }),
        BED: Object.freeze({ code: 'Numpad7', altCodes: ['Digit7'], icon: '🛏️', name: 'Tuck To Bed' }),
        PINCH: Object.freeze({ code: 'Numpad8', altCodes: ['Digit8'], icon: '🤏', name: 'Cheek & Ear Pull' }),
        POUNCE: Object.freeze({ code: 'Numpad9', altCodes: ['Digit9'], icon: '🚀', name: 'Flying Tackle' }),
        MASSAGE: Object.freeze({ code: 'Numpad0', altCodes: ['Digit0'], icon: '🐾', name: 'Mochi Knead' }),
        HEART_THROW: Object.freeze({ code: 'Space', altCodes: [], icon: '❤️', name: 'Giant Heart Slam' }),
        CARROT_FEED: Object.freeze({ code: 'KeyH', altCodes: ['NumpadAdd', 'NumpadEnter'], icon: '🥬', name: 'Carrot Stuff' }),
    }),
    emotes: Object.freeze({
        WAVE: Object.freeze({ code: 'KeyI', altCodes: [], icon: '👋', name: 'Wave Hi' }),
        CRY: Object.freeze({ code: 'KeyK', altCodes: [], icon: '😭', name: 'Cry Waterfall' }),
        BLOW_HEART: Object.freeze({ code: 'KeyJ', altCodes: [], icon: '💖', name: 'Blow Heart' }),
        TANTRUM: Object.freeze({ code: 'KeyL', altCodes: [], icon: '💢', name: 'Angry Puff' }),
        DANCE: Object.freeze({ code: 'KeyU', altCodes: [], icon: '🎵', name: 'Happy Dance' }),
        SULK: Object.freeze({ code: 'KeyO', altCodes: [], icon: '🫠', name: 'Floor Sulk' }),
    }),
});

export const ACTION_KEYS_ORDER = Object.freeze([
    'KISS',
    'BITE',
    'SWALLOW',
    'HIT',
    'HAMMER',
    'HUG',
    'BED',
    'PINCH',
    'POUNCE',
    'MASSAGE',
    'HEART_THROW',
    'CARROT_FEED',
]);

export const EMOTE_KEYS_ORDER = Object.freeze([
    'WAVE',
    'CRY',
    'BLOW_HEART',
    'TANTRUM',
    'DANCE',
    'SULK',
]);

const SPECIAL_LABELS = Object.freeze({
    Semicolon: ';',
    Comma: ',',
    Period: '.',
    Slash: '/',
    Space: 'Space',
    NumpadAdd: 'Num +',
    NumpadEnter: 'Num Ent',
    NumpadDecimal: 'Num .',
    ArrowUp: 'Up',
    ArrowDown: 'Down',
    ArrowLeft: 'Left',
    ArrowRight: 'Right',
});

export function formatKeyLabel(code) {
    if (SPECIAL_LABELS[code]) {
        return SPECIAL_LABELS[code];
    }
    if (code.startsWith('Numpad')) {
        return `Num ${code.slice(6)}`;
    }
    if (code.startsWith('Key')) {
        return code.slice(3);
    }
    if (code.startsWith('Digit')) {
        return code.slice(5);
    }
    return code;
}

function matchesEntryCode(entry, code) {
    if (!entry || !code) {
        return false;
    }
    if (entry.code === code) {
        return true;
    }
    return Array.isArray(entry.altCodes) && entry.altCodes.includes(code);
}

export function findActionByKeyCode(code) {
    for (const actionId of ACTION_KEYS_ORDER) {
        if (matchesEntryCode(CONTROLS_CONFIG.actions[actionId], code)) {
            return actionId;
        }
    }
    return null;
}

export function findEmoteByKeyCode(code) {
    for (const emoteId of EMOTE_KEYS_ORDER) {
        if (matchesEntryCode(CONTROLS_CONFIG.emotes[emoteId], code)) {
            return emoteId;
        }
    }
    return null;
}
