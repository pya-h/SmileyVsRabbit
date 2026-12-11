<?php declare(strict_types=1);

use LoveBites\Api\Clock;
use LoveBites\Api\Database;
use LoveBites\Api\HttpException;
use LoveBites\Api\LobbyService;
use LoveBites\Api\MatchService;
use LoveBites\Api\Router;
use LoveBites\Api\Schema;
use LoveBites\Api\SyncService;

error_reporting(E_ALL);
ini_set('display_errors', '0');
ini_set('html_errors', '0');

set_error_handler(static function (int $severity, string $message, string $file, int $line): bool {
    if ((error_reporting() & $severity) === 0) {
        return false;
    }
    throw new \ErrorException($message, 0, $severity, $file, $line);
});

spl_autoload_register(static function (string $className): void {
    $prefix = 'LoveBites\\Api\\';
    if (!str_starts_with($className, $prefix)) {
        return;
    }
    $relative = substr($className, strlen($prefix));
    $file = __DIR__ . '/src/' . str_replace('\\', '/', $relative) . '.php';
    if (is_file($file)) {
        require_once $file;
    }
});

$config = require __DIR__ . '/config.php';
$router = null;

try {
    $database = new Database(
        (string) $config['storage_dir'],
        (string) $config['database_file'],
        (int) $config['busy_timeout_ms'],
    );
    Schema::ensureCreated($database);

    $lobbyService = new LobbyService($database, $config);
    $matchService = new MatchService($database, $config);
    $syncService = class_exists(SyncService::class) ? new SyncService($database, $config) : null;

    $router = new Router($lobbyService, $matchService, $syncService);
    $router->handle();
} catch (HttpException $error) {
    $payload = [
        'ok' => false,
        'serverNowMs' => Clock::nowMs(),
        'error' => [
            'code' => $error->errorCode,
            'message' => $error->getMessage(),
        ],
    ];
    if ($router !== null) {
        $router->sendJson($error->statusCode, $payload);
    } else {
        http_response_code($error->statusCode);
        header('Content-Type: application/json; charset=UTF-8');
        header('Cache-Control: no-store, no-cache, must-revalidate');
        echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }
} catch (\Throwable $error) {
    error_log('love-bites api failure: ' . $error->getMessage() . ' in ' . $error->getFile() . ':' . $error->getLine());
    $payload = [
        'ok' => false,
        'serverNowMs' => Clock::nowMs(),
        'error' => [
            'code' => 'INTERNAL_ERROR',
            'message' => 'Unexpected server error.',
        ],
    ];
    http_response_code(500);
    header('Content-Type: application/json; charset=UTF-8');
    header('Cache-Control: no-store, no-cache, must-revalidate');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
}
