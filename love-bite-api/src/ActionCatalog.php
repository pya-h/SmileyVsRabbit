<?php declare(strict_types=1);

namespace LoveBites\Api;

final class ActionCatalog
{
    public const MIN_X = 0.08;
    public const MAX_X = 0.92;
    public const MIN_Y = 0.42;
    public const MAX_Y = 0.88;
    public const MAX_SPEED = 2.5;

    public const SPAWN_P1_X = 0.32;
    public const SPAWN_P2_X = 0.68;
    public const SPAWN_Y = 0.60;

    /// Simultaneous press overtake grace window in milliseconds.
    public const CLASH_OVERTAKE_WINDOW_MS = 110;
    /// Duration the losing wind-up freezes before the winning coupled action plays out.
    public const CLASH_FREEZE_MS = 140;
    /// Client press timestamp drift clamp relative to server receipt time.
    public const CLIENT_CLOCK_MAX_PAST_MS = 220;
    public const CLIENT_CLOCK_MAX_FUTURE_MS = 25;
    /// Maximum position adjustment accepted directly with an action press between 80ms sync polls.
    public const MAX_ACTION_STEP_DELTA = 0.08;
    public const EMOTE_DURATION_MS = 1400;

    public const STATUS_IDLE = 'IDLE';
    public const STATUS_LOOKING = 'LOOKING';
    public const STATUS_CHAR_SELECT = 'CHAR_SELECT';
    public const STATUS_PLAYING = 'PLAYING';

    public const MATCH_CHAR_SELECT = 'CHAR_SELECT';
    public const MATCH_PLAYING = 'PLAYING';
    public const MATCH_ENDED = 'ENDED';

    public const CHARACTER_RABBIT = 'rabbit';
    public const CHARACTER_SMILEY = 'smiley';

    /** @var list<string> */
    public const CHARACTERS = [
        self::CHARACTER_RABBIT,
        self::CHARACTER_SMILEY,
    ];

    /** @var list<string> */
    public const EMOTES = [
        'WAVE',
        'CRY',
        'BLOW_HEART',
        'TANTRUM',
        'DANCE',
        'SULK',
    ];

    /**
     * @var array<string, array{reachX: float, reachY: float, windupMs: int, durationMs: int}>
     */
    public const COUPLED_ACTIONS = [
        'KISS' => ['reachX' => 0.15, 'reachY' => 0.09, 'windupMs' => 95, 'durationMs' => 1550],
        'BITE' => ['reachX' => 0.15, 'reachY' => 0.09, 'windupMs' => 100, 'durationMs' => 1700],
        'SWALLOW' => ['reachX' => 0.16, 'reachY' => 0.10, 'windupMs' => 120, 'durationMs' => 2150],
        'HIT' => ['reachX' => 0.16, 'reachY' => 0.09, 'windupMs' => 85, 'durationMs' => 1500],
        'HAMMER' => ['reachX' => 0.18, 'reachY' => 0.10, 'windupMs' => 135, 'durationMs' => 1900],
        'HUG' => ['reachX' => 0.15, 'reachY' => 0.09, 'windupMs' => 95, 'durationMs' => 1750],
        'BED' => ['reachX' => 0.17, 'reachY' => 0.10, 'windupMs' => 130, 'durationMs' => 2350],
        'PINCH' => ['reachX' => 0.15, 'reachY' => 0.09, 'windupMs' => 100, 'durationMs' => 1700],
        'POUNCE' => ['reachX' => 0.21, 'reachY' => 0.10, 'windupMs' => 105, 'durationMs' => 1750],
        'MASSAGE' => ['reachX' => 0.16, 'reachY' => 0.09, 'windupMs' => 110, 'durationMs' => 2050],
        'HEART_THROW' => ['reachX' => 0.20, 'reachY' => 0.10, 'windupMs' => 120, 'durationMs' => 1850],
        'CARROT_FEED' => ['reachX' => 0.16, 'reachY' => 0.09, 'windupMs' => 100, 'durationMs' => 1800],
    ];

    /**
     * @return array{reachX: float, reachY: float, windupMs: int, durationMs: int}|null
     */
    public static function coupledAction(string $actionId): ?array
    {
        return self::COUPLED_ACTIONS[$actionId] ?? null;
    }

    public static function isCharacter(string $character): bool
    {
        return in_array($character, self::CHARACTERS, true);
    }

    public static function isEmote(string $emote): bool
    {
        return in_array($emote, self::EMOTES, true);
    }

    public static function clamp(float $value, float $min, float $max): float
    {
        return max($min, min($max, $value));
    }
}
