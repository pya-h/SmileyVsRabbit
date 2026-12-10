<?php declare(strict_types=1);

namespace LoveBites\Api;

use PDO;

final class Schema
{
    private const SCHEMA_VERSION = 1;

    public static function ensureCreated(Database $database): void
    {
        $pdo = $database->pdo();
        $currentVersion = (int) $pdo->query('PRAGMA user_version')->fetchColumn();
        if ($currentVersion >= self::SCHEMA_VERSION) {
            return;
        }

        $database->withImmediateTransaction(static function (PDO $tx): void {
            $version = (int) $tx->query('PRAGMA user_version')->fetchColumn();
            if ($version >= self::SCHEMA_VERSION) {
                return;
            }

            $tx->exec(
                'CREATE TABLE IF NOT EXISTS players (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL UNIQUE COLLATE NOCASE,
                    token_hash TEXT NOT NULL UNIQUE,
                    status TEXT NOT NULL DEFAULT "IDLE",
                    match_id INTEGER NULL REFERENCES matches(id) ON DELETE SET NULL,
                    character_choice TEXT NULL,
                    x REAL NOT NULL DEFAULT 0.32,
                    y REAL NOT NULL DEFAULT 0.60,
                    vx REAL NOT NULL DEFAULT 0.0,
                    vy REAL NOT NULL DEFAULT 0.0,
                    facing INTEGER NOT NULL DEFAULT 1,
                    emote TEXT NULL,
                    emote_until_ms INTEGER NOT NULL DEFAULT 0,
                    last_seen_ms INTEGER NOT NULL
                )',
            );

            $tx->exec(
                'CREATE TABLE IF NOT EXISTS matches (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    player1_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
                    player2_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
                    state TEXT NOT NULL,
                    active_action TEXT NULL,
                    actor_player_id INTEGER NULL,
                    target_player_id INTEGER NULL,
                    action_started_ms INTEGER NOT NULL DEFAULT 0,
                    action_ends_ms INTEGER NOT NULL DEFAULT 0,
                    action_seq INTEGER NOT NULL DEFAULT 0,
                    interrupted_player_id INTEGER NULL,
                    interrupted_action TEXT NULL,
                    clash_seq INTEGER NOT NULL DEFAULT 0,
                    updated_ms INTEGER NOT NULL
                )',
            );

            $tx->exec('CREATE INDEX IF NOT EXISTS idx_players_status_seen ON players(status, last_seen_ms)');
            $tx->exec('CREATE INDEX IF NOT EXISTS idx_players_match ON players(match_id)');
            $tx->exec('CREATE INDEX IF NOT EXISTS idx_matches_state_updated ON matches(state, updated_ms)');
            $tx->exec('PRAGMA user_version = ' . self::SCHEMA_VERSION);
        });
    }
}
