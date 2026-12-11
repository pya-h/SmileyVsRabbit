<?php declare(strict_types=1);

namespace LoveBites\Api;

use PDO;
use PDOException;

final class LobbyService
{
    /**
     * @param array<string, mixed> $config
     */
    public function __construct(
        private readonly Database $database,
        private readonly array $config,
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function register(string $rawName, ?string $existingToken): array
    {
        $name = $this->validateName($rawName);
        $nowMs = Clock::nowMs();

        return $this->database->withImmediateTransaction(function (PDO $tx) use ($name, $existingToken, $nowMs): array {
            MatchStore::reapStaleSessions($tx, $this->config, $nowMs);

            if ($existingToken !== null && trim($existingToken) !== '') {
                $trimmedToken = trim($existingToken);
                $tokenHash = hash('sha256', $trimmedToken);
                $stmt = $tx->prepare('SELECT * FROM players WHERE token_hash = :token_hash LIMIT 1');
                $stmt->execute([':token_hash' => $tokenHash]);
                $existing = $stmt->fetch();

                if (is_array($existing)) {
                    $inActiveMatch = in_array(
                        (string) $existing['status'],
                        [ActionCatalog::STATUS_CHAR_SELECT, ActionCatalog::STATUS_PLAYING],
                        true,
                    );
                    if ($inActiveMatch && strcasecmp((string) $existing['name'], $name) !== 0) {
                        throw new HttpException(409, 'INVALID_STATE', 'Leave your current match before changing your name.');
                    }

                    $this->executeUniqueWrite(
                        $tx,
                        'UPDATE players SET name = :name, last_seen_ms = :now_ms WHERE id = :id',
                        [
                            ':name' => $name,
                            ':now_ms' => $nowMs,
                            ':id' => (int) $existing['id'],
                        ],
                    );

                    $updated = MatchStore::findPlayerById($tx, (int) $existing['id']);
                    if (!is_array($updated)) {
                        throw new \RuntimeException('Registered player vanished unexpectedly.');
                    }

                    return [
                        'token' => $trimmedToken,
                        'player' => Serializers::player($updated),
                    ];
                }
            }

            $rawToken = bin2hex(random_bytes(32));
            $tokenHash = hash('sha256', $rawToken);
            $this->executeUniqueWrite(
                $tx,
                'INSERT INTO players (name, token_hash, status, last_seen_ms)
                 VALUES (:name, :token_hash, :status, :now_ms)',
                [
                    ':name' => $name,
                    ':token_hash' => $tokenHash,
                    ':status' => ActionCatalog::STATUS_IDLE,
                    ':now_ms' => $nowMs,
                ],
            );

            $playerId = (int) $tx->lastInsertId();
            $created = MatchStore::findPlayerById($tx, $playerId);
            if (!is_array($created)) {
                throw new \RuntimeException('Newly created player could not be loaded.');
            }

            return [
                'token' => $rawToken,
                'player' => Serializers::player($created),
            ];
        });
    }

    /**
     * @return array<string, mixed>
     */
    public function me(string $token): array
    {
        $nowMs = Clock::nowMs();

        return $this->database->withImmediateTransaction(function (PDO $tx) use ($token, $nowMs): array {
            $player = MatchStore::authenticate($tx, $token);
            $playerId = (int) $player['id'];
            MatchStore::touchPlayer($tx, $playerId, $nowMs);
            MatchStore::reapStaleSessions($tx, $this->config, $nowMs);
            return $this->buildLobbySnapshot($tx, $playerId, $nowMs);
        });
    }

    /**
     * @return array<string, mixed>
     */
    public function setLooking(string $token, bool $looking): array
    {
        $nowMs = Clock::nowMs();

        return $this->database->withImmediateTransaction(function (PDO $tx) use ($token, $looking, $nowMs): array {
            MatchStore::reapStaleSessions($tx, $this->config, $nowMs);
            $player = MatchStore::authenticate($tx, $token);
            $playerId = (int) $player['id'];

            if ($player['match_id'] !== null) {
                $match = MatchStore::findMatchById($tx, (int) $player['match_id']);
                if (is_array($match) && $match['state'] !== ActionCatalog::MATCH_ENDED) {
                    throw new HttpException(409, 'INVALID_STATE', 'Already in an active match.');
                }
            }

            $nextStatus = $looking ? ActionCatalog::STATUS_LOOKING : ActionCatalog::STATUS_IDLE;
            $update = $tx->prepare(
                'UPDATE players
                 SET status = :status,
                     match_id = NULL,
                     character_choice = NULL,
                     emote = NULL,
                     emote_until_ms = 0,
                     last_seen_ms = :now_ms
                 WHERE id = :id',
            );
            $update->execute([
                ':status' => $nextStatus,
                ':now_ms' => $nowMs,
                ':id' => $playerId,
            ]);

            return $this->buildLobbySnapshot($tx, $playerId, $nowMs);
        });
    }

    /**
     * @return array<string, mixed>
     */
    public function pollLobby(string $token): array
    {
        $nowMs = Clock::nowMs();

        return $this->database->withImmediateTransaction(function (PDO $tx) use ($token, $nowMs): array {
            $player = MatchStore::authenticate($tx, $token);
            $playerId = (int) $player['id'];
            MatchStore::touchPlayer($tx, $playerId, $nowMs);
            MatchStore::reapStaleSessions($tx, $this->config, $nowMs);
            return $this->buildLobbySnapshot($tx, $playerId, $nowMs);
        });
    }

    /**
     * @return array<string, mixed>
     */
    public function pair(string $token, int $targetPlayerId): array
    {
        $nowMs = Clock::nowMs();

        return $this->database->withImmediateTransaction(function (PDO $tx) use ($token, $targetPlayerId, $nowMs): array {
            MatchStore::reapStaleSessions($tx, $this->config, $nowMs, true);
            $caller = MatchStore::authenticate($tx, $token);
            $callerId = (int) $caller['id'];

            if ($callerId === $targetPlayerId) {
                throw new HttpException(400, 'CANNOT_PAIR_SELF', 'You cannot pair with yourself.');
            }

            $target = MatchStore::findPlayerById($tx, $targetPlayerId);

            // allow both friends clicking connect on each other in the same instant to join cleanly
            if (
                $caller['match_id'] !== null
                && is_array($target)
                && (int) $target['match_id'] === (int) $caller['match_id']
                && (string) $caller['status'] === ActionCatalog::STATUS_CHAR_SELECT
            ) {
                MatchStore::touchPlayer($tx, $callerId, $nowMs);
                return $this->buildLobbySnapshot($tx, $callerId, $nowMs);
            }

            if ((string) $caller['status'] !== ActionCatalog::STATUS_LOOKING) {
                throw new HttpException(409, 'INVALID_STATE', 'Press Connect before choosing a friend.');
            }

            $lookingCutoff = $nowMs - (int) $this->config['looking_ttl_ms'];
            if (
                !is_array($target)
                || (string) $target['status'] !== ActionCatalog::STATUS_LOOKING
                || (int) $target['last_seen_ms'] < $lookingCutoff
            ) {
                throw new HttpException(409, 'PARTNER_UNAVAILABLE', 'That player is no longer looking.');
            }

            $insertMatch = $tx->prepare(
                'INSERT INTO matches (player1_id, player2_id, state, updated_ms)
                 VALUES (:p1, :p2, :state, :updated_ms)',
            );
            $insertMatch->execute([
                ':p1' => $callerId,
                ':p2' => $targetPlayerId,
                ':state' => ActionCatalog::MATCH_CHAR_SELECT,
                ':updated_ms' => $nowMs,
            ]);
            $matchId = (int) $tx->lastInsertId();

            $resetForMatch = $tx->prepare(
                'UPDATE players
                 SET status = :status,
                     match_id = :match_id,
                     character_choice = NULL,
                     x = :x,
                     y = :y,
                     vx = 0.0,
                     vy = 0.0,
                     facing = :facing,
                     emote = NULL,
                     emote_until_ms = 0,
                     last_seen_ms = :seen
                 WHERE id = :id',
            );

            $resetForMatch->execute([
                ':status' => ActionCatalog::STATUS_CHAR_SELECT,
                ':match_id' => $matchId,
                ':x' => ActionCatalog::SPAWN_P1_X,
                ':y' => ActionCatalog::SPAWN_Y,
                ':facing' => 1,
                ':seen' => $nowMs,
                ':id' => $callerId,
            ]);

            $resetForMatch->execute([
                ':status' => ActionCatalog::STATUS_CHAR_SELECT,
                ':match_id' => $matchId,
                ':x' => ActionCatalog::SPAWN_P2_X,
                ':y' => ActionCatalog::SPAWN_Y,
                ':facing' => -1,
                ':seen' => (int) $target['last_seen_ms'],
                ':id' => $targetPlayerId,
            ]);

            return $this->buildLobbySnapshot($tx, $callerId, $nowMs);
        });
    }

    /**
     * @return array<string, mixed>
     */
    private function buildLobbySnapshot(PDO $tx, int $playerId, int $nowMs): array
    {
        $player = MatchStore::findPlayerById($tx, $playerId);
        if (!is_array($player)) {
            throw new \RuntimeException('Authenticated player could not be reloaded.');
        }

        $matchData = null;
        $partnerData = null;
        if ($player['match_id'] !== null) {
            $matchRow = MatchStore::findMatchById($tx, (int) $player['match_id']);
            if (is_array($matchRow) && $matchRow['state'] !== ActionCatalog::MATCH_ENDED) {
                $partnerId = MatchStore::partnerIdFor($matchRow, $playerId);
                $partnerRow = $partnerId !== null ? MatchStore::findPlayerById($tx, $partnerId) : null;
                if (is_array($partnerRow)) {
                    $matchData = Serializers::match($matchRow);
                    $partnerData = Serializers::player($partnerRow);
                }
            }
        }

        $lookingPlayers = [];
        if ($matchData === null && (string) $player['status'] === ActionCatalog::STATUS_LOOKING) {
            $minSeen = $nowMs - (int) $this->config['looking_ttl_ms'];
            $lookingPlayers = MatchStore::fetchLookingPlayers($tx, $playerId, $minSeen);
        }

        return [
            'player' => Serializers::player($player),
            'partner' => $partnerData,
            'match' => $matchData,
            'lookingPlayers' => $lookingPlayers,
        ];
    }

    private function validateName(string $rawName): string
    {
        $collapsed = trim((string) preg_replace('/\s+/u', ' ', $rawName));
        $length = mb_strlen($collapsed, 'UTF-8');
        $min = (int) $this->config['name_min_length'];
        $max = (int) $this->config['name_max_length'];

        if ($length < $min || $length > $max) {
            throw new HttpException(400, 'INVALID_NAME', "Display name must be between {$min} and {$max} characters.");
        }

        if (preg_match('/^[\p{L}\p{N}_\- ]+$/u', $collapsed) !== 1) {
            throw new HttpException(400, 'INVALID_NAME', 'Display name may only contain letters, numbers, spaces, _ or -.');
        }

        return $collapsed;
    }

    /**
     * @param array<string, int|string> $params
     */
    private function executeUniqueWrite(PDO $tx, string $sql, array $params): void
    {
        try {
            $stmt = $tx->prepare($sql);
            $stmt->execute($params);
        } catch (PDOException $error) {
            if ($error->getCode() === '23000' || str_contains($error->getMessage(), 'UNIQUE')) {
                throw new HttpException(409, 'NAME_TAKEN', 'That display name is already taken.');
            }
            throw $error;
        }
    }
}
