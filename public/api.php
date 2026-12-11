<?php declare(strict_types=1);

error_reporting(E_ALL);
ini_set('display_errors', '0');
ini_set('html_errors', '0');

$envDir = getenv('LOVE_BITE_API_DIR');
if (is_string($envDir) && trim($envDir) !== '') {
    $apiDir = rtrim($envDir, DIRECTORY_SEPARATOR);
} else {
    $siblingDir = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'love-bite-api';
    $parentSiblingDir = dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'love-bite-api';
    $apiDir = is_file($siblingDir . DIRECTORY_SEPARATOR . 'bootstrap.php')
        ? $siblingDir
        : $parentSiblingDir;
}

$bootstrap = $apiDir . DIRECTORY_SEPARATOR . 'bootstrap.php';
if (!is_file($bootstrap)) {
    http_response_code(500);
    header('Content-Type: application/json; charset=UTF-8');
    header('Cache-Control: no-store, no-cache, must-revalidate');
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
