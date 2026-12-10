<?php declare(strict_types=1);

$envDir = getenv('LOVE_BITE_API_DIR');
$apiDir = (is_string($envDir) && trim($envDir) !== '')
    ? rtrim($envDir, DIRECTORY_SEPARATOR)
    : dirname(__DIR__) . DIRECTORY_SEPARATOR . 'love-bite-api';

$bootstrap = $apiDir . DIRECTORY_SEPARATOR . 'bootstrap.php';
if (!is_file($bootstrap)) {
    http_response_code(500);
    header('Content-Type: application/json; charset=UTF-8');
    echo json_encode([
        'ok' => false,
        'error' => [
            'code' => 'API_BOOTSTRAP_MISSING',
            'message' => 'Backend bootstrap directory was not found.',
        ],
    ]);
    exit;
}

require $bootstrap;
