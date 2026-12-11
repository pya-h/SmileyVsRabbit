<?php declare(strict_types=1);

namespace LoveBites\Api;

use PDO;

final class SyncService
{
    /**
     * @param array<string, mixed> $config
     */
    public function __construct(
        private readonly Database $database,
        private readonly array $config,
    ) {}

    /**
     * @param array<string, mixed> $payload
     * @return array<string, mixed>
     */
    public function syncState(string $token, array $payload): array
    {
        $nowMs = Clock::nowMs();

        $requestedEmote = null;
        $hasEmote = array_key_exists('emote', $payload) && $payload['emote'] !== null && $payload['emote'] !== '';
        if ($hasEmote) {
            if (!is_string($payload['emote']) || !ActionCatalog::isEmote($payload['emote'])) {
                throw new HttpException(400, 'INVALID_EMOTE', 'Unknown solo emote.');
            }
            $requestedEmote = $payload['emote'];
        }

        return $this->database->withImmediateTransaction(function (PDO $tx) use ($token, $payload, $requestedEmote, $nowMs): array {
            $caller = MatchStore::authenticate($tx, $token);
            $callerId = (int) $caller['id'];
            MatchStore::touchPlayer($tx, $callerId, $nowMs);
            $caller['last_seen_ms'] = $nowMs;

            if ($caller['match_id'] === null) {
                return [
                    'player' => Serializers::player($caller),
                    'partner' => null,
                    'match' => [
                        'id' => 0,
                        'state' => ActionCatalog::MATCH_ENDED,
                        'reason' => 'PARTNER_LEFT',
                    ],
                ];
            }

            $matchId = (int) $caller['match_id'];
            $matchRow = MatchStore::findMatchById($tx, $matchId);
            if (!is_array($matchRow) || $matchRow['state'] === ActionCatalog::MATCH_ENDED) {
                MatchStore::endMatchAndResetPlayers($tx, $matchId, $nowMs);
                $fresh = MatchStore::findPlayerById($tx, $callerId) ?? $caller;
                return [
                    'player' => Serializers::player($fresh),
                    'partner' => null,
                    'match' => [
                        'id' => $matchId,
                        'state' => ActionCatalog::MATCH_ENDED,
                        'reason' => 'PARTNER_LEFT',
                    ],
                ];
            }

            $partnerId = MatchStore::partnerIdFor($matchRow, $callerId);
            $partner = $partnerId !== null ? MatchStore::findPlayerById($tx, $partnerId) : null;
            $staleCutoff = $nowMs - (int) $this->config['active_match_ttl_ms'];

            if (!is_array($partner) || (int) $partner['last_seen_ms'] < $staleCutoff) {
                MatchStore::endMatchAndResetPlayers($tx, $matchId, $nowMs);
                $fresh = MatchStore::findPlayerById($tx, $callerId) ?? $caller;
                return [
                    'player' => Serializers::player($fresh),
                    'partner' => null,
                    'match' => [
                        'id' => $matchId,
                        'state' => ActionCatalog::MATCH_ENDED,
                        'reason' => 'PARTNER_TIMEOUT',
                    ],
                ];
            }

            $matchRow = $this->expireFinishedAction($tx, $matchRow, $nowMs);

            $emote = $caller['emote'];
            $emoteUntilMs = (int) $caller['emote_until_ms'];
            if ($requestedEmote !== null) {
                $emote = $requestedEmote;
                $emoteUntilMs = $nowMs + ActionCatalog::EMOTE_DURATION_MS;
            } elseif ($emote !== null && $emoteUntilMs <= $nowMs) {
                $emote = null;
                $emoteUntilMs = 0;
            }

            $isPlaying = (string) $matchRow['state'] === ActionCatalog::MATCH_PLAYING;
            $hasCoupledAction = $matchRow['active_action'] !== null;

            $x = (float) $caller['x'];
            $y = (float) $caller['y'];
            $vx = 0.0;
            $vy = 0.0;
            $facing = (int) $caller['facing'];

            // freeze positional drift while both characters perform a coupled sequence
            if ($isPlaying && !$hasCoupledAction) {
                if (isset($payload['x']) && is_numeric($payload['x'])) {
                    $x = ActionCatalog::clamp((float) $payload['x'], ActionCatalog::MIN_X, ActionCatalog::MAX_X);
                }
                if (isset($payload['y']) && is_numeric($payload['y'])) {
                    $y = ActionCatalog::clamp((float) $payload['y'], ActionCatalog::MIN_Y, ActionCatalog::MAX_Y);
                }
                if (isset($payload['vx']) && is_numeric($payload['vx'])) {
                    $vx = ActionCatalog::clamp((float) $payload['vx'], -ActionCatalog::MAX_SPEED, ActionCatalog::MAX_SPEED);
                }
                if (isset($payload['vy']) && is_numeric($payload['vy'])) {
                    $vy = ActionCatalog::clamp((float) $payload['vy'], -ActionCatalog::MAX_SPEED, ActionCatalog::MAX_SPEED);
                }
                if (isset($payload['facing']) && is_numeric($payload['facing'])) {
                    $facing = ((int) $payload['facing']) < 0 ? -1 : 1;
                }
            }

            $tx->prepare(
                'UPDATE players
                 SET x = :x,
                     y = :y,
                     vx = :vx,
                     vy = :vy,
                     facing = :facing,
                     emote = :emote,
                     emote_until_ms = :emote_until_ms,
                     last_seen_ms = :now_ms
                 WHERE id = :id',
            )->execute([
                ':x' => $x,
                ':y' => $y,
                ':vx' => $vx,
                ':vy' => $vy,
                ':facing' => $facing,
                ':emote' => $emote,
                ':emote_until_ms' => $emoteUntilMs,
                ':now_ms' => $nowMs,
                ':id' => $callerId,
            ]);

            $tx->prepare('UPDATE matches SET updated_ms = :now_ms WHERE id = :id')
                ->execute([':now_ms' => $nowMs, ':id' => $matchId]);

            $freshCaller = MatchStore::findPlayerById($tx, $callerId) ?? $caller;
            $freshPartner = MatchStore::findPlayerById($tx, $partnerId) ?? $partner;
            $freshMatch = MatchStore::findMatchById($tx, $matchId) ?? $matchRow;

            return [
                'player' => Serializers::player($freshCaller),
                'partner' => Serializers::player($freshPartner),
                'match' => Serializers::match($freshMatch),
            ];
        });
    }

    /**
     * @param array<string, mixed> $telemetry
     * @return array<string, mixed>
     */
    public function triggerAction(string $token, string $actionId, ?int $clientPressMs, array $telemetry = []): array
    {
        $spec = ActionCatalog::coupledAction($actionId);
        if ($spec === null) {
            throw new HttpException(400, 'INVALID_ACTION', "Unknown coupled action: {$actionId}.");
        }

        $nowMs = Clock::nowMs();

        return $this->database->withImmediateTransaction(function (PDO $tx) use ($token, $actionId, $spec, $clientPressMs, $telemetry, $nowMs): array {
            $caller = MatchStore::authenticate($tx, $token);
            $callerId = (int) $caller['id'];
            MatchStore::touchPlayer($tx, $callerId, $nowMs);

            if ($caller['match_id'] === null) {
                throw new HttpException(409, 'INVALID_STATE', 'Not currently in a match.');
            }

            $matchId = (int) $caller['match_id'];
            $matchRow = MatchStore::findMatchById($tx, $matchId);
            if (!is_array($matchRow) || (string) $matchRow['state'] !== ActionCatalog::MATCH_PLAYING) {
                throw new HttpException(409, 'INVALID_STATE', 'Match is not currently in PLAYING state.');
            }

            $partnerId = MatchStore::partnerIdFor($matchRow, $callerId);
            $partner = $partnerId !== null ? MatchStore::findPlayerById($tx, $partnerId) : null;
            $staleCutoff = $nowMs - (int) $this->config['active_match_ttl_ms'];

            if (!is_array($partner) || (int) $partner['last_seen_ms'] < $staleCutoff) {
                MatchStore::endMatchAndResetPlayers($tx, $matchId, $nowMs);
                throw new HttpException(409, 'PARTNER_LEFT', 'Partner disconnected.');
            }

            $matchRow = $this->expireFinishedAction($tx, $matchRow, $nowMs);

            // apply step-bounded caller position sent alongside the action so walk-up punches do not lag-whiff
            if ($matchRow['active_action'] === null) {
                $caller = $this->applyBoundedActionPosition($tx, $caller, $telemetry);
            }

            $dx = abs((float) $caller['x'] - (float) $partner['x']);
            $dy = abs((float) $caller['y'] - (float) $partner['y']);
            if ($dx > $spec['reachX'] || $dy > $spec['reachY']) {
                return [
                    'outcome' => 'WHIFF',
                    'whiffAction' => $actionId,
                    'distance' => ['dx' => $dx, 'dy' => $dy],
                    'player' => Serializers::player($caller),
                    'partner' => Serializers::player($partner),
                    'match' => Serializers::match($matchRow),
                ];
            }

            $clampedPressMs = $clientPressMs === null
                ? $nowMs
                : max(
                    $nowMs - ActionCatalog::CLIENT_CLOCK_MAX_PAST_MS,
                    min($nowMs + ActionCatalog::CLIENT_CLOCK_MAX_FUTURE_MS, $clientPressMs),
                );

            if ($matchRow['active_action'] === null) {
                $this->facePartnersTogether($tx, $caller, $partner);
                $tx->prepare(
                    'UPDATE matches
                     SET active_action = :action,
                         actor_player_id = :actor,
                         target_player_id = :target,
                         action_started_ms = :started,
                         action_ends_ms = :ends,
                         action_seq = action_seq + 1,
                         interrupted_player_id = NULL,
                         interrupted_action = NULL,
                         updated_ms = :updated
                     WHERE id = :id',
                )->execute([
                    ':action' => $actionId,
                    ':actor' => $callerId,
                    ':target' => $partnerId,
                    ':started' => $clampedPressMs,
                    ':ends' => $clampedPressMs + $spec['durationMs'],
                    ':updated' => $nowMs,
                    ':id' => $matchId,
                ]);

                return $this->reloadMatchResult($tx, 'STARTED', $callerId, $partnerId, $matchId);
            }

            $existingActorId = (int) $matchRow['actor_player_id'];
            if ($existingActorId === $callerId) {
                return $this->reloadMatchResult($tx, 'ALREADY_ACTIVE', $callerId, $partnerId, $matchId);
            }

            $existingStartMs = (int) $matchRow['action_started_ms'];
            $withinClashWindow = ($nowMs - $existingStartMs) <= ActionCatalog::CLASH_OVERTAKE_WINDOW_MS
                || abs($clampedPressMs - $existingStartMs) <= ActionCatalog::CLASH_OVERTAKE_WINDOW_MS;

            if ($withinClashWindow && $clampedPressMs < $existingStartMs) {
                $this->facePartnersTogether($tx, $caller, $partner);
                $tx->prepare(
                    'UPDATE matches
                     SET active_action = :action,
                         actor_player_id = :actor,
                         target_player_id = :target,
                         action_started_ms = :started,
                         action_ends_ms = :ends,
                         action_seq = action_seq + 1,
                         interrupted_player_id = :interrupted_player,
                         interrupted_action = :interrupted_action,
                         clash_seq = clash_seq + 1,
                         updated_ms = :updated
                     WHERE id = :id',
                )->execute([
                    ':action' => $actionId,
                    ':actor' => $callerId,
                    ':target' => $partnerId,
                    ':started' => $clampedPressMs,
                    ':ends' => $clampedPressMs + $spec['durationMs'] + ActionCatalog::CLASH_FREEZE_MS,
                    ':interrupted_player' => $existingActorId,
                    ':interrupted_action' => (string) $matchRow['active_action'],
                    ':updated' => $nowMs,
                    ':id' => $matchId,
                ]);

                return $this->reloadMatchResult($tx, 'CLASH_WON_OVERTAKE', $callerId, $partnerId, $matchId);
            }

            if ($withinClashWindow) {
                if ($matchRow['interrupted_player_id'] === null) {
                    $tx->prepare(
                        'UPDATE matches
                         SET interrupted_player_id = :interrupted_player,
                             interrupted_action = :interrupted_action,
                             clash_seq = clash_seq + 1,
                             action_ends_ms = :extended_ends,
                             updated_ms = :updated
                         WHERE id = :id',
                    )->execute([
                        ':interrupted_player' => $callerId,
                        ':interrupted_action' => $actionId,
                        ':extended_ends' => (int) $matchRow['action_ends_ms'] + ActionCatalog::CLASH_FREEZE_MS,
                        ':updated' => $nowMs,
                        ':id' => $matchId,
                    ]);
                }

                return $this->reloadMatchResult($tx, 'CLASH_LOST', $callerId, $partnerId, $matchId);
            }

            return $this->reloadMatchResult($tx, 'LOCKED_BY_ACTIVE_ACTION', $callerId, $partnerId, $matchId);
        });
    }

    /**
     * @param array<string, mixed> $matchRow
     * @return array<string, mixed>
     */
    private function expireFinishedAction(PDO $tx, array $matchRow, int $nowMs): array
    {
        if ($matchRow['active_action'] === null || $nowMs < (int) $matchRow['action_ends_ms']) {
            return $matchRow;
        }

        $tx->prepare(
            'UPDATE matches
             SET active_action = NULL,
                 actor_player_id = NULL,
                 target_player_id = NULL,
                 action_started_ms = 0,
                 action_ends_ms = 0,
                 interrupted_player_id = NULL,
                 interrupted_action = NULL,
                 updated_ms = :now_ms
             WHERE id = :id',
        )->execute([
            ':now_ms' => $nowMs,
            ':id' => (int) $matchRow['id'],
        ]);

        return MatchStore::findMatchById($tx, (int) $matchRow['id']) ?? $matchRow;
    }

    /**
     * @param array<string, mixed> $caller
     * @param array<string, mixed> $partner
     */
    private function facePartnersTogether(PDO $tx, array $caller, array $partner): void
    {
        $callerFacing = ((float) $caller['x'] <= (float) $partner['x']) ? 1 : -1;
        $partnerFacing = -$callerFacing;

        $stmt = $tx->prepare('UPDATE players SET facing = :facing, vx = 0.0, vy = 0.0 WHERE id = :id');
        $stmt->execute([':facing' => $callerFacing, ':id' => (int) $caller['id']]);
        $stmt->execute([':facing' => $partnerFacing, ':id' => (int) $partner['id']]);
    }

    /**
     * @param array<string, mixed> $caller
     * @param array<string, mixed> $telemetry
     * @return array<string, mixed>
     */
    private function applyBoundedActionPosition(PDO $tx, array $caller, array $telemetry): array
    {
        if (!isset($telemetry['x']) && !isset($telemetry['y']) && !isset($telemetry['facing'])) {
            return $caller;
        }

        $prevX = (float) $caller['x'];
        $prevY = (float) $caller['y'];
        $delta = ActionCatalog::MAX_ACTION_STEP_DELTA;

        $nextX = $prevX;
        if (isset($telemetry['x']) && is_numeric($telemetry['x'])) {
            $clampedBound = ActionCatalog::clamp((float) $telemetry['x'], ActionCatalog::MIN_X, ActionCatalog::MAX_X);
            $nextX = ActionCatalog::clamp($clampedBound, $prevX - $delta, $prevX + $delta);
        }

        $nextY = $prevY;
        if (isset($telemetry['y']) && is_numeric($telemetry['y'])) {
            $clampedBound = ActionCatalog::clamp((float) $telemetry['y'], ActionCatalog::MIN_Y, ActionCatalog::MAX_Y);
            $nextY = ActionCatalog::clamp($clampedBound, $prevY - $delta, $prevY + $delta);
        }

        $nextFacing = (int) $caller['facing'];
        if (isset($telemetry['facing']) && is_numeric($telemetry['facing'])) {
            $nextFacing = ((int) $telemetry['facing']) < 0 ? -1 : 1;
        }

        $tx->prepare('UPDATE players SET x = :x, y = :y, facing = :facing WHERE id = :id')
            ->execute([
                ':x' => $nextX,
                ':y' => $nextY,
                ':facing' => $nextFacing,
                ':id' => (int) $caller['id'],
            ]);

        $caller['x'] = $nextX;
        $caller['y'] = $nextY;
        $caller['facing'] = $nextFacing;
        return $caller;
    }

    /**
     * @return array<string, mixed>
     */
    private function reloadMatchResult(PDO $tx, string $outcome, int $callerId, int $partnerId, int $matchId): array
    {
        $freshCaller = MatchStore::findPlayerById($tx, $callerId);
        $freshPartner = MatchStore::findPlayerById($tx, $partnerId);
        $freshMatch = MatchStore::findMatchById($tx, $matchId);
        if (!is_array($freshCaller) || !is_array($freshPartner) || !is_array($freshMatch)) {
            throw new \RuntimeException('Match state missing after action arbitration.');
        }

        return [
            'outcome' => $outcome,
            'player' => Serializers::player($freshCaller),
            'partner' => Serializers::player($freshPartner),
            'match' => Serializers::match($freshMatch),
        ];
    }
}
