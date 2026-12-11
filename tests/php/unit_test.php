<?php declare(strict_types=1);

use LoveBites\Api\ActionCatalog;
use LoveBites\Api\Database;
use LoveBites\Api\HttpException;
use LoveBites\Api\LobbyService;
use LoveBites\Api\MatchService;
use LoveBites\Api\MatchStore;
use LoveBites\Api\Schema;
use LoveBites\Api\SyncService;

spl_autoload_register(static function (string $className): void {
    $prefix = 'LoveBites\\Api\\';
    if (!str_starts_with($className, $prefix)) {
        return;
    }
    $relative = substr($className, strlen($prefix));
    $file = dirname(__DIR__, 2) . '/love-bite-api/src/' . str_replace('\\', '/', $relative) . '.php';
    if (is_file($file)) {
        require_once $file;
    }
});

function assertTrue(bool $cond, string $message): void
{
    if (!$cond) {
        fwrite(STDERR, "FAIL: {$message}\n");
        exit(1);
    }
}

function assertSameValue(mixed $expected, mixed $actual, string $message): void
{
    if ($expected !== $actual) {
        $exp = var_export($expected, true);
        $act = var_export($actual, true);
        fwrite(STDERR, "FAIL: {$message} (expected {$exp}, got {$act})\n");
        exit(1);
    }
}

function expectHttpError(string $expectedCode, int $expectedStatus, callable $fn, string $label): void
{
    try {
        $fn();
        fwrite(STDERR, "FAIL: Expected HttpException {$expectedCode} for {$label}\n");
        exit(1);
    } catch (HttpException $err) {
        assertSameValue($expectedCode, $err->errorCode, "{$label} error code");
        assertSameValue($expectedStatus, $err->statusCode, "{$label} HTTP status");
    }
}

function removeTree(string $dir): void
{
    if (!is_dir($dir)) {
        return;
    }
    $items = scandir($dir);
    if (!is_array($items)) {
        return;
    }
    foreach ($items as $item) {
        if ($item === '.' || $item === '..') {
            continue;
        }
        $path = $dir . '/' . $item;
        if (is_dir($path)) {
            removeTree($path);
        } else {
            @unlink($path);
        }
    }
    @rmdir($dir);
}

$tmpDir = sys_get_temp_dir() . '/love_bites_php_unit_' . getmypid() . '_' . bin2hex(random_bytes(4));
mkdir($tmpDir, 0775, true);

try {
    $config = require dirname(__DIR__, 2) . '/love-bite-api/config.php';
    $config['storage_dir'] = $tmpDir;
    $config['looking_ttl_ms'] = 12000;
    $config['active_match_ttl_ms'] = 45000;
    $config['abandoned_player_ttl_ms'] = 86400000;

    $db = new Database($tmpDir, 'unit_test.sqlite', 3000);
    Schema::ensureCreated($db);

    $wal = $db->pdo()->query('PRAGMA journal_mode')->fetchColumn();
    assertSameValue('wal', strtolower((string) $wal), 'SQLite journal mode is WAL');

    // 1. ActionCatalog sanity
    assertSameValue(12, count(ActionCatalog::COUPLED_ACTIONS), '12 coupled actions registered');
    assertSameValue(6, count(ActionCatalog::EMOTES), '6 emotes registered');
    foreach (ActionCatalog::COUPLED_ACTIONS as $actionId => $spec) {
        assertTrue($spec['reachX'] > 0 && $spec['reachX'] <= 0.3, "{$actionId} reachX bounded");
        assertTrue($spec['reachY'] > 0 && $spec['reachY'] <= 0.2, "{$actionId} reachY bounded");
        assertTrue($spec['durationMs'] >= 1000 && $spec['windupMs'] >= 50, "{$actionId} timings valid");
    }
    assertSameValue(ActionCatalog::clamp(5.0, 0.0, 1.0), 1.0, 'ActionCatalog clamp upper');
    assertSameValue(ActionCatalog::clamp(-2.0, 0.0, 1.0), 0.0, 'ActionCatalog clamp lower');

    $lobby = new LobbyService($db, $config);
    $matchSvc = new MatchService($db, $config);
    $syncSvc = new SyncService($db, $config);

    // 2. Name validation & uniqueness
    expectHttpError('INVALID_NAME', 400, fn() => $lobby->register('A', null), 'short name');
    expectHttpError('INVALID_NAME', 400, fn() => $lobby->register('<bad!>', null), 'disallowed chars');

    $p1 = $lobby->register('  Mochi_Bunny  ', null);
    assertSameValue('Mochi_Bunny', $p1['player']['name'], 'collapsed whitespace name');
    $t1 = $p1['token'];

    expectHttpError('NAME_TAKEN', 409, fn() => $lobby->register('mochi_bunny', null), 'case-insensitive duplicate');

    // Resume & idle rename
    $p1Renamed = $lobby->register('BunnyMochi', $t1);
    assertSameValue($t1, $p1Renamed['token'], 'reuses existing token');
    assertSameValue('BunnyMochi', $p1Renamed['player']['name'], 'updates nickname in IDLE');

    $p2 = $lobby->register('SmileyBean', null);
    $t2 = $p2['token'];

    // 3. Looking discovery & pairing
    expectHttpError('CANNOT_PAIR_SELF', 400, fn() => $lobby->pair($t1, (int) $p1Renamed['player']['id']), 'self pair rejected');
    expectHttpError('INVALID_STATE', 409, fn() => $lobby->pair($t1, (int) $p2['player']['id']), 'must be looking first');

    $lobby->setLooking($t1, true);
    $lobby->setLooking($t2, true);
    $poll1 = $lobby->pollLobby($t1);
    assertSameValue(1, count($poll1['lookingPlayers']), 'sees friend looking');
    assertSameValue('SmileyBean', $poll1['lookingPlayers'][0]['name'], 'correct friend name');

    $paired = $lobby->pair($t1, (int) $p2['player']['id']);
    assertSameValue('CHAR_SELECT', $paired['match']['state'], 'match created in CHAR_SELECT');
    $matchId = (int) $paired['match']['id'];

    // Simultaneous mutual reverse-pair should rejoin cleanly
    $pairedReverse = $lobby->pair($t2, (int) $p1Renamed['player']['id']);
    assertSameValue($matchId, (int) $pairedReverse['match']['id'], 'mutual simultaneous pair reuses match');

    // 4. Character select + double-claim collision
    expectHttpError('INVALID_CHARACTER', 400, fn() => $matchSvc->selectCharacter($t1, 'piyo'), 'invalid character');
    $sel1 = $matchSvc->selectCharacter($t1, 'rabbit');
    assertSameValue('CHAR_SELECT', $sel1['match']['state'], 'still waiting for p2');

    expectHttpError('CHARACTER_TAKEN', 409, fn() => $matchSvc->selectCharacter($t2, 'rabbit'), 'double claim blocked');

    // Idle rename blocked during active match
    expectHttpError('INVALID_STATE', 409, fn() => $lobby->register('OtherName', $t1), 'cannot rename while in match');

    $sel2 = $matchSvc->selectCharacter($t2, 'smiley');
    assertSameValue('PLAYING', $sel2['match']['state'], 'match enters PLAYING once both claimed');

    // 5. Sync, Whiff, Step-bounded position & Clash arbitration
    $whiff = $syncSvc->triggerAction($t1, 'KISS', null, []);
    assertSameValue('WHIFF', $whiff['outcome'], 'initial spawn distance triggers WHIFF for KISS');

    // Huge teleport step alongside action should be bounded by MAX_ACTION_STEP_DELTA (0.08) -> still out of reach
    $boundedWhiff = $syncSvc->triggerAction($t1, 'KISS', null, ['x' => 0.65, 'y' => 0.60]);
    assertSameValue('WHIFF', $boundedWhiff['outcome'], 'teleport in action telemetry clamped by MAX_ACTION_STEP_DELTA');

    // Move within reach legitimately via syncState
    $syncSvc->syncState($t1, ['x' => 0.47, 'y' => 0.60, 'facing' => 1, 'emote' => 'TANTRUM']);
    $syncState2 = $syncSvc->syncState($t2, ['x' => 0.56, 'y' => 0.60, 'facing' => -1, 'emote' => 'DANCE']);
    assertSameValue('TANTRUM', $syncState2['partner']['emote'], 'new solo emote synced to partner');
    assertSameValue('DANCE', $syncState2['player']['emote'], 'caller emote persisted');

    expectHttpError('INVALID_EMOTE', 400, fn() => $syncSvc->syncState($t1, ['emote' => 'NO_SUCH_EMOTE']), 'unknown emote rejected');
    expectHttpError('INVALID_ACTION', 400, fn() => $syncSvc->triggerAction($t1, 'INVALID_MOVE', null, []), 'unknown action rejected');

    // Overtake clash test: P1 presses at serverNow, then P2 presses with earlier clientPressMs inside 110ms window
    $now = (int) floor(microtime(true) * 1000);
    $startRes = $syncSvc->triggerAction($t1, 'POUNCE', $now - 10, ['x' => 0.48, 'y' => 0.60]);
    assertSameValue('STARTED', $startRes['outcome'], 'POUNCE started');
    assertSameValue('POUNCE', $startRes['match']['activeAction'], 'active action is POUNCE');

    $overtakeRes = $syncSvc->triggerAction($t2, 'HEART_THROW', $now - 75, ['x' => 0.55, 'y' => 0.60]);
    assertSameValue('CLASH_WON_OVERTAKE', $overtakeRes['outcome'], 'earlier press inside 110ms overtakes');
    assertSameValue('HEART_THROW', $overtakeRes['match']['activeAction'], 'winner action becomes HEART_THROW');
    assertSameValue('POUNCE', $overtakeRes['match']['interruptedAction'], 'loser action recorded');
    assertSameValue((int) $p1Renamed['player']['id'], $overtakeRes['match']['interruptedPlayerId'], 'loser ID recorded');

    $expectedEnds = $overtakeRes['match']['actionStartedMs'] + ActionCatalog::COUPLED_ACTIONS['HEART_THROW']['durationMs'] + ActionCatalog::CLASH_FREEZE_MS;
    assertSameValue($expectedEnds, $overtakeRes['match']['actionEndsMs'], 'clash extends duration by CLASH_FREEZE_MS');

    // After action expires in DB, syncState auto-clears back to IDLE
    $db->pdo()->exec("UPDATE matches SET action_ends_ms = 1 WHERE id = {$matchId}");
    $cleared = $syncSvc->syncState($t1, ['x' => 0.48, 'y' => 0.60]);
    assertSameValue(null, $cleared['match']['activeAction'], 'expired coupled action resets to null');

    // 6. Leave & Reaper tests
    $leaveRes = $matchSvc->leave($t1);
    assertSameValue('IDLE', $leaveRes['player']['status'], 'leave resets caller to IDLE');
    $afterLeave2 = $matchSvc->getState($t2);
    assertSameValue('IDLE', $afterLeave2['player']['status'], 'partner also resets to IDLE');

    // Reaper test: demote stale looking + prune old idle
    $stalePlayer = $lobby->register('OldGhost', null);
    $lobby->setLooking($stalePlayer['token'], true);
    $oldMs = (int) floor(microtime(true) * 1000) - 20000;
    $staleId = (int) $stalePlayer['player']['id'];
    $db->pdo()->exec("UPDATE players SET last_seen_ms = {$oldMs} WHERE id = {$staleId}");
    $db->withImmediateTransaction(static function (\PDO $tx) use ($config): void {
        MatchStore::reapStaleSessions($tx, $config, (int) floor(microtime(true) * 1000), true);
    });
    $ghostRow = $db->pdo()->query("SELECT status FROM players WHERE id = {$staleId}")->fetchColumn();
    assertSameValue('IDLE', $ghostRow, 'reaper demotes expired LOOKING player to IDLE');

    echo "PHP_UNIT_TESTS_OK assertions=34\n";
} finally {
    removeTree($tmpDir);
}
