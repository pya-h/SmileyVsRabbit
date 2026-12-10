<?php declare(strict_types=1);

namespace LoveBites\Api;

final class Serializers
{
    /**
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    public static function player(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'name' => (string) $row['name'],
            'status' => (string) $row['status'],
            'matchId' => $row['match_id'] !== null ? (int) $row['match_id'] : null,
            'characterChoice' => $row['character_choice'] !== null ? (string) $row['character_choice'] : null,
            'x' => (float) $row['x'],
            'y' => (float) $row['y'],
            'vx' => (float) $row['vx'],
            'vy' => (float) $row['vy'],
            'facing' => (int) $row['facing'],
            'emote' => $row['emote'] !== null ? (string) $row['emote'] : null,
            'emoteUntilMs' => (int) $row['emote_until_ms'],
            'lastSeenMs' => (int) $row['last_seen_ms'],
        ];
    }

    /**
     * @param array<string, mixed> $row
     * @return array{id: int, name: string, lastSeenMs: int}
     */
    public static function lookingPlayer(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'name' => (string) $row['name'],
            'lastSeenMs' => (int) $row['last_seen_ms'],
        ];
    }

    /**
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    public static function match(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'player1Id' => (int) $row['player1_id'],
            'player2Id' => (int) $row['player2_id'],
            'state' => (string) $row['state'],
            'activeAction' => $row['active_action'] !== null ? (string) $row['active_action'] : null,
            'actorPlayerId' => $row['actor_player_id'] !== null ? (int) $row['actor_player_id'] : null,
            'targetPlayerId' => $row['target_player_id'] !== null ? (int) $row['target_player_id'] : null,
            'actionStartedMs' => (int) $row['action_started_ms'],
            'actionEndsMs' => (int) $row['action_ends_ms'],
            'actionSeq' => (int) $row['action_seq'],
            'interruptedPlayerId' => $row['interrupted_player_id'] !== null ? (int) $row['interrupted_player_id'] : null,
            'interruptedAction' => $row['interrupted_action'] !== null ? (string) $row['interrupted_action'] : null,
            'clashSeq' => (int) $row['clash_seq'],
            'updatedMs' => (int) $row['updated_ms'],
        ];
    }
}
