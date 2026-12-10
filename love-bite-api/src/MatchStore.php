<?php declare(strict_types=1);

namespace LoveBites\Api;

use PDO;

final class MatchStore
{
    public static function authenticate(PDO $tx, string $rawToken): array
    {
        $trimmed = trim($rawToken);
        if ($trimmed === '') {
            throw new HttpException(401, 'UNAUTHORIZED', 'Missing session token.');
        }

        $tokenHash = hash('sha256', $trimmed);
        $stmt = $tx->prepare('SELECT * FROM players WHERE token_hash = :token_hash LIMIT 1');
        $stmt->execute([':token_hash' => $tokenHash]);
        $row = $stmt->fetch();
        if (!is_array($row)) {
            throw new HttpException(401, 'UNAUTHORIZED', 'Invalid or expired session token.');
        }

        return $row;
    }

    public static function findPlayerById(PDO $tx, int $playerId): ?array
    {
        $stmt = $tx->prepare('SELECT * FROM players WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $playerId]);
        $row = $stmt->fetch();
        return is_array($row) ? $row : null;
    }

    public static function touchPlayer(PDO $tx, int $playerId, int $nowMs): void
    {
        $stmt = $tx->prepare('UPDATE players SET last_seen_ms = :now_ms WHERE id = :id');
        $stmt->execute([
            ':now_ms' => $nowMs,
            ':id' => $playerId,
        ]);
    }

    public static function findMatchById(PDO $tx, int $matchId): ?array
    {
        $stmt = $tx->prepare('SELECT * FROM matches WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $matchId]);
        $row = $stmt->fetch();
        return is_array($row) ? $row : null;
    }

    public static function partnerIdFor(array $matchRow, int $playerId): ?int
    {
        $p1 = (int) $matchRow['player1_id'];
        $p2 = (int) $matchRow['player2_id'];
        if ($playerId === $p1) {
            return $p2;
        }
        if ($playerId === $p2) {
            return $p1;
        }
        return null;
    }

    /**
     * @return list<array<string, mixed>>
     */
    public static function fetchLookingPlayers(PDO $tx, int $excludePlayerId, int $minLastSeenMs): array
    {
        $stmt = $tx->prepare(
            'SELECT id, name, last_seen_ms
             FROM players
             WHERE status = :status
               AND id != :exclude_id
               AND last_seen_ms >= :min_seen
             ORDER BY id ASC',
        );
        $stmt->execute([
            ':status' => ActionCatalog::STATUS_LOOKING,
            ':exclude_id' => $excludePlayerId,
            ':min_seen' => $minLastSeenMs,
        ]);

        $rows = $stmt->fetchAll();
        $result = [];
        foreach ($rows as $row) {
            $result[] = Serializers::lookingPlayer($row);
        }
        return $result;
    }

    public static function endMatchAndResetPlayers(PDO $tx, int $matchId, int $nowMs): void
    {
        $matchRow = self::findMatchById($tx, $matchId);
        $updateMatch = $tx->prepare(
            'UPDATE matches
             SET state = :state,
                 active_action = NULL,
                 actor_player_id = NULL,
                 target_player_id = NULL,
                 action_started_ms = 0,
                 action_ends_ms = 0,
                 interrupted_player_id = NULL,
                 interrupted_action = NULL,
                 updated_ms = :updated_ms
             WHERE id = :id',
        );
        $updateMatch->execute([
            ':state' => ActionCatalog::MATCH_ENDED,
            ':updated_ms' => $nowMs,
            ':id' => $matchId,
        ]);

        $resetStmt = $tx->prepare(
            'UPDATE players
             SET status = :idle,
                 match_id = NULL,
                 character_choice = NULL,
                 emote = NULL,
                 emote_until_ms = 0
             WHERE match_id = :match_id',
        );
        $resetStmt->execute([
            ':idle' => ActionCatalog::STATUS_IDLE,
            ':match_id' => $matchId,
        ]);

        if (is_array($matchRow)) {
            $fallbackReset = $tx->prepare(
                'UPDATE players
                 SET status = :idle,
                     match_id = NULL,
                     character_choice = NULL,
                     emote = NULL,
                     emote_until_ms = 0
                 WHERE id IN (:p1, :p2) AND (match_id IS NULL OR match_id = :match_id)',
            );
            $fallbackReset->execute([
                ':idle' => ActionCatalog::STATUS_IDLE,
                ':p1' => (int) $matchRow['player1_id'],
                ':p2' => (int) $matchRow['player2_id'],
                ':match_id' => $matchId,
            ]);
        }
    }

    /**
     * @param array<string, mixed> $config
     */
    public static function reapStaleSessions(PDO $tx, array $config, int $nowMs, bool $force = false): void
    {
        if (!$force && random_int(1, 100) > (int) $config['reaper_sample_percent']) {
            return;
        }

        $activeCutoff = $nowMs - (int) $config['active_match_ttl_ms'];
        $staleMatchesStmt = $tx->prepare(
            'SELECT m.id
             FROM matches m
             LEFT JOIN players p1 ON p1.id = m.player1_id
             LEFT JOIN players p2 ON p2.id = m.player2_id
             WHERE m.state IN (:char_select, :playing)
               AND (
                   m.updated_ms < :cutoff
                   OR p1.id IS NULL
                   OR p2.id IS NULL
                   OR p1.last_seen_ms < :cutoff_p1
                   OR p2.last_seen_ms < :cutoff_p2
               )',
        );
        $staleMatchesStmt->execute([
            ':char_select' => ActionCatalog::MATCH_CHAR_SELECT,
            ':playing' => ActionCatalog::MATCH_PLAYING,
            ':cutoff' => $activeCutoff,
            ':cutoff_p1' => $activeCutoff,
            ':cutoff_p2' => $activeCutoff,
        ]);
        foreach ($staleMatchesStmt->fetchAll() as $row) {
            self::endMatchAndResetPlayers($tx, (int) $row['id'], $nowMs);
        }

        $lookingCutoff = $nowMs - (int) $config['looking_ttl_ms'];
        $demoteLooking = $tx->prepare(
            'UPDATE players
             SET status = :idle
             WHERE status = :looking
               AND last_seen_ms < :cutoff',
        );
        $demoteLooking->execute([
            ':idle' => ActionCatalog::STATUS_IDLE,
            ':looking' => ActionCatalog::STATUS_LOOKING,
            ':cutoff' => $lookingCutoff,
        ]);

        $abandonedCutoff = $nowMs - (int) $config['abandoned_player_ttl_ms'];
        $deleteEndedMatches = $tx->prepare(
            'DELETE FROM matches WHERE state = :ended AND updated_ms < :cutoff',
        );
        $deleteEndedMatches->execute([
            ':ended' => ActionCatalog::MATCH_ENDED,
            ':cutoff' => $abandonedCutoff,
        ]);

        $deleteAbandonedPlayers = $tx->prepare(
            'DELETE FROM players WHERE status = :idle AND match_id IS NULL AND last_seen_ms < :cutoff',
        );
        $deleteAbandonedPlayers->execute([
            ':idle' => ActionCatalog::STATUS_IDLE,
            ':cutoff' => $abandonedCutoff,
        ]);
    }
}
