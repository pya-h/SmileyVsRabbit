<?php declare(strict_types=1);

namespace LoveBites\Api;

use PDO;

final class MatchService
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
    public function getState(string $token): array
    {
        $nowMs = Clock::nowMs();

        return $this->database->withImmediateTransaction(function (PDO $tx) use ($token, $nowMs): array {
            $player = MatchStore::authenticate($tx, $token);
            $playerId = (int) $player['id'];
            MatchStore::touchPlayer($tx, $playerId, $nowMs);
            $player['last_seen_ms'] = $nowMs;

            if ($player['match_id'] === null) {
                return [
                    'player' => Serializers::player($player),
                    'partner' => null,
                    'match' => null,
                ];
            }

            $matchId = (int) $player['match_id'];
            $matchRow = MatchStore::findMatchById($tx, $matchId);
            if (!is_array($matchRow) || $matchRow['state'] === ActionCatalog::MATCH_ENDED) {
                MatchStore::endMatchAndResetPlayers($tx, $matchId, $nowMs);
                $freshPlayer = MatchStore::findPlayerById($tx, $playerId) ?? $player;
                return [
                    'player' => Serializers::player($freshPlayer),
                    'partner' => null,
                    'match' => null,
                ];
            }

            $partnerId = MatchStore::partnerIdFor($matchRow, $playerId);
            $partner = $partnerId !== null ? MatchStore::findPlayerById($tx, $partnerId) : null;
            $staleCutoff = $nowMs - (int) $this->config['active_match_ttl_ms'];

            if (!is_array($partner) || (int) $partner['last_seen_ms'] < $staleCutoff) {
                MatchStore::endMatchAndResetPlayers($tx, $matchId, $nowMs);
                $freshPlayer = MatchStore::findPlayerById($tx, $playerId) ?? $player;
                return [
                    'player' => Serializers::player($freshPlayer),
                    'partner' => null,
                    'match' => [
                        'id' => $matchId,
                        'state' => ActionCatalog::MATCH_ENDED,
                        'reason' => 'PARTNER_TIMEOUT',
                    ],
                ];
            }

            return [
                'player' => Serializers::player($player),
                'partner' => Serializers::player($partner),
                'match' => Serializers::match($matchRow),
            ];
        });
    }

    /**
     * @return array<string, mixed>
     */
    public function selectCharacter(string $token, string $character): array
    {
        if (!ActionCatalog::isCharacter($character)) {
            throw new HttpException(400, 'INVALID_CHARACTER', 'Character must be rabbit or smiley.');
        }

        $nowMs = Clock::nowMs();

        return $this->database->withImmediateTransaction(function (PDO $tx) use ($token, $character, $nowMs): array {
            $caller = MatchStore::authenticate($tx, $token);
            $callerId = (int) $caller['id'];
            MatchStore::touchPlayer($tx, $callerId, $nowMs);

            if ($caller['match_id'] === null) {
                throw new HttpException(409, 'INVALID_STATE', 'Not currently in a match.');
            }

            $matchId = (int) $caller['match_id'];
            $matchRow = MatchStore::findMatchById($tx, $matchId);
            if (!is_array($matchRow) || $matchRow['state'] !== ActionCatalog::MATCH_CHAR_SELECT) {
                throw new HttpException(409, 'INVALID_STATE', 'Character selection is not open for this match.');
            }

            $partnerId = MatchStore::partnerIdFor($matchRow, $callerId);
            $partner = $partnerId !== null ? MatchStore::findPlayerById($tx, $partnerId) : null;
            $staleCutoff = $nowMs - (int) $this->config['active_match_ttl_ms'];
            if (!is_array($partner) || (int) $partner['last_seen_ms'] < $staleCutoff) {
                MatchStore::endMatchAndResetPlayers($tx, $matchId, $nowMs);
                throw new HttpException(409, 'PARTNER_LEFT', 'Partner left or timed out.');
            }

            if ((string) ($partner['character_choice'] ?? '') === $character) {
                throw new HttpException(409, 'CHARACTER_TAKEN', 'Your friend already claimed that character.');
            }

            $updateChoice = $tx->prepare(
                'UPDATE players
                 SET character_choice = :choice,
                     last_seen_ms = :now_ms
                 WHERE id = :id',
            );
            $updateChoice->execute([
                ':choice' => $character,
                ':now_ms' => $nowMs,
                ':id' => $callerId,
            ]);

            $bothSelected = $partner['character_choice'] !== null;
            if ($bothSelected) {
                $tx->prepare(
                    'UPDATE matches
                     SET state = :state,
                         updated_ms = :updated_ms
                     WHERE id = :id',
                )->execute([
                    ':state' => ActionCatalog::MATCH_PLAYING,
                    ':updated_ms' => $nowMs,
                    ':id' => $matchId,
                ]);

                $tx->prepare(
                    'UPDATE players
                     SET status = :status
                     WHERE id IN (:p1, :p2)',
                )->execute([
                    ':status' => ActionCatalog::STATUS_PLAYING,
                    ':p1' => $callerId,
                    ':p2' => $partnerId,
                ]);
            } else {
                $tx->prepare('UPDATE matches SET updated_ms = :updated_ms WHERE id = :id')
                    ->execute([':updated_ms' => $nowMs, ':id' => $matchId]);
            }

            $freshCaller = MatchStore::findPlayerById($tx, $callerId);
            $freshPartner = MatchStore::findPlayerById($tx, $partnerId);
            $freshMatch = MatchStore::findMatchById($tx, $matchId);
            if (!is_array($freshCaller) || !is_array($freshPartner) || !is_array($freshMatch)) {
                throw new \RuntimeException('Failed to reload match after character selection.');
            }

            return [
                'player' => Serializers::player($freshCaller),
                'partner' => Serializers::player($freshPartner),
                'match' => Serializers::match($freshMatch),
            ];
        });
    }

    /**
     * @return array<string, mixed>
     */
    public function leave(string $token): array
    {
        $nowMs = Clock::nowMs();

        return $this->database->withImmediateTransaction(function (PDO $tx) use ($token, $nowMs): array {
            $caller = MatchStore::authenticate($tx, $token);
            $callerId = (int) $caller['id'];

            if ($caller['match_id'] !== null) {
                MatchStore::endMatchAndResetPlayers($tx, (int) $caller['match_id'], $nowMs);
            } else {
                $tx->prepare(
                    'UPDATE players
                     SET status = :idle,
                         character_choice = NULL,
                         emote = NULL,
                         emote_until_ms = 0,
                         last_seen_ms = :now_ms
                     WHERE id = :id',
                )->execute([
                    ':idle' => ActionCatalog::STATUS_IDLE,
                    ':now_ms' => $nowMs,
                    ':id' => $callerId,
                ]);
            }

            MatchStore::touchPlayer($tx, $callerId, $nowMs);
            $freshCaller = MatchStore::findPlayerById($tx, $callerId);
            if (!is_array($freshCaller)) {
                throw new \RuntimeException('Player vanished during leave.');
            }

            return [
                'player' => Serializers::player($freshCaller),
                'partner' => null,
                'match' => null,
            ];
        });
    }
}
