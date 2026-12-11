// edit key codes here using standard KeyboardEvent.code names (e.g. 'KeyF', 'Space', 'Slash')
export const CONTROLS_CONFIG = Object.freeze({
    movement: Object.freeze({
        up: ['KeyW', 'ArrowUp'],
        down: ['KeyS', 'ArrowDown'],
        left: ['KeyA', 'ArrowLeft'],
        right: ['KeyD', 'ArrowRight'],
    }),
    actions: Object.freeze({
        KISS: Object.freeze({ code: 'KeyJ', name: 'Smooch Shower' }),
        BITE: Object.freeze({ code: 'KeyK', name: 'Love Bite' }),
        SWALLOW: Object.freeze({ code: 'KeyL', name: 'Whole Gulp' }),
        HIT: Object.freeze({ code: 'KeyU', name: 'Bop Flurry' }),
        HAMMER: Object.freeze({ code: 'KeyI', name: 'Carrot Bonk' }),
        HUG: Object.freeze({ code: 'KeyO', name: 'Cozy Snuggle' }),
        BED: Object.freeze({ code: 'KeyH', name: 'Tuck To Bed' }),
        PINCH: Object.freeze({ code: 'Semicolon', name: 'Cheek Stretch' }),
    }),
    emotes: Object.freeze({
        WAVE: Object.freeze({ code: 'Digit1', name: 'Wave Hi' }),
        CRY: Object.freeze({ code: 'Digit2', name: 'Cry Waterfall' }),
        BLOW_HEART: Object.freeze({ code: 'Digit3', name: 'Blow Heart' }),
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
]);

export const EMOTE_KEYS_ORDER = Object.freeze([
    'WAVE',
    'CRY',
    'BLOW_HEART',
]);

const SPECIAL_LABELS = Object.freeze({
    Semicolon: ';',
    Comma: ',',
    Period: '.',
    Slash: '/',
    Space: 'Space',
    ArrowUp: 'Up',
    ArrowDown: 'Down',
    ArrowLeft: 'Left',
    ArrowRight: 'Right',
});

export function formatKeyLabel(code) {
    if (SPECIAL_LABELS[code]) {
        return SPECIAL_LABELS[code];
    }
    if (code.startsWith('Key')) {
        return code.slice(3);
    }
    if (code.startsWith('Digit')) {
        return code.slice(5);
    }
    return code;
}

export function findActionByKeyCode(code) {
    for (const actionId of ACTION_KEYS_ORDER) {
        if (CONTROLS_CONFIG.actions[actionId].code === code) {
            return actionId;
        }
    }
    return null;
}

export function findEmoteByKeyCode(code) {
    for (const emoteId of EMOTE_KEYS_ORDER) {
        if (CONTROLS_CONFIG.emotes[emoteId].code === code) {
            return emoteId;
        }
    }
    return null;
}
