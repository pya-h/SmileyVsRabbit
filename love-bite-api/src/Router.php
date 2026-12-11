<?php declare(strict_types=1);

namespace LoveBites\Api;

final class Router
{
    public function __construct(
        private readonly LobbyService $lobbyService,
        private readonly MatchService $matchService,
        private readonly ?SyncService $syncService = null,
    ) {}

    public function handle(): void
    {
        $method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
        $route = trim((string) ($_GET['r'] ?? ''));

        if ($route === '') {
            throw new HttpException(404, 'ROUTE_NOT_FOUND', 'Missing route parameter.');
        }

        $body = $method === 'POST' ? $this->readJsonBody() : [];
        $token = $this->extractToken($body);

        $data = match ("{$method} {$route}") {
            'POST player/register' => $this->lobbyService->register(
                $this->requireString($body, 'name'),
                $this->optionalString($body, 'token') ?? $token,
            ),
            'GET player/me' => $this->lobbyService->me($this->requireToken($token)),
            'POST lobby/connect' => $this->lobbyService->setLooking(
                $this->requireToken($token),
                array_key_exists('looking', $body) ? (bool) $body['looking'] : true,
            ),
            'GET lobby/poll' => $this->lobbyService->pollLobby($this->requireToken($token)),
            'POST lobby/pair' => $this->lobbyService->pair(
                $this->requireToken($token),
                $this->requireInt($body, 'targetPlayerId'),
            ),
            'GET match/state' => $this->matchService->getState($this->requireToken($token)),
            'POST match/select' => $this->matchService->selectCharacter(
                $this->requireToken($token),
                $this->requireString($body, 'character'),
            ),
            'POST match/leave' => $this->matchService->leave($this->requireToken($token)),
            'POST match/sync' => $this->requireSyncService()->syncState($this->requireToken($token), $body),
            'POST match/action' => $this->requireSyncService()->triggerAction(
                $this->requireToken($token),
                $this->requireString($body, 'actionId'),
                $this->optionalInt($body, 'clientPressMs'),
                $body,
            ),
            default => $this->throwRouteError($route, $method),
        };

        $this->sendJson(200, [
            'ok' => true,
            'serverNowMs' => Clock::nowMs(),
            'data' => $data,
        ]);
    }

    public function sendJson(int $statusCode, array $payload): void
    {
        http_response_code($statusCode);
        header('Content-Type: application/json; charset=UTF-8');
        header('Cache-Control: no-store, no-cache, must-revalidate');
        echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    }

    private function requireSyncService(): SyncService
    {
        if ($this->syncService === null) {
            throw new HttpException(501, 'NOT_IMPLEMENTED', 'Match sync service is unavailable.');
        }
        return $this->syncService;
    }

    private function throwRouteError(string $route, string $method): never
    {
        $knownRoutes = [
            'player/register' => 'POST',
            'player/me' => 'GET',
            'lobby/connect' => 'POST',
            'lobby/poll' => 'GET',
            'lobby/pair' => 'POST',
            'match/state' => 'GET',
            'match/select' => 'POST',
            'match/leave' => 'POST',
            'match/sync' => 'POST',
            'match/action' => 'POST',
        ];
        if (isset($knownRoutes[$route]) && $knownRoutes[$route] !== $method) {
            throw new HttpException(405, 'METHOD_NOT_ALLOWED', "Expected {$knownRoutes[$route]} for {$route}.");
        }
        throw new HttpException(404, 'ROUTE_NOT_FOUND', "Unknown route: {$route}.");
    }

    /**
     * @return array<string, mixed>
     */
    private function readJsonBody(): array
    {
        $raw = file_get_contents('php://input');
        if ($raw === false || trim($raw) === '') {
            return [];
        }

        try {
            $decoded = json_decode($raw, true, 16, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            throw new HttpException(400, 'INVALID_JSON', 'Request body must be valid JSON.');
        }

        if (!is_array($decoded)) {
            throw new HttpException(400, 'INVALID_JSON', 'JSON request body must be an object.');
        }

        return $decoded;
    }

    /**
     * @param array<string, mixed> $body
     */
    private function extractToken(array $body): ?string
    {
        $authHeader = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
        if (is_string($authHeader) && preg_match('/^Bearer\s+(.+)$/i', trim($authHeader), $matches) === 1) {
            return trim($matches[1]);
        }

        $headerToken = $_SERVER['HTTP_X_PLAYER_TOKEN'] ?? '';
        if (is_string($headerToken) && trim($headerToken) !== '') {
            return trim($headerToken);
        }

        if (isset($body['token']) && is_string($body['token']) && trim($body['token']) !== '') {
            return trim($body['token']);
        }

        return null;
    }

    private function requireToken(?string $token): string
    {
        if ($token === null || trim($token) === '') {
            throw new HttpException(401, 'UNAUTHORIZED', 'Missing session token.');
        }
        return $token;
    }

    /**
     * @param array<string, mixed> $body
     */
    private function requireString(array $body, string $key): string
    {
        if (!isset($body[$key]) || !is_string($body[$key])) {
            throw new HttpException(400, 'MISSING_FIELD', "Field '{$key}' must be a string.");
        }
        return $body[$key];
    }

    /**
     * @param array<string, mixed> $body
     */
    private function optionalString(array $body, string $key): ?string
    {
        if (!array_key_exists($key, $body) || $body[$key] === null) {
            return null;
        }
        if (!is_string($body[$key])) {
            throw new HttpException(400, 'INVALID_FIELD', "Field '{$key}' must be a string.");
        }
        return $body[$key];
    }

    /**
     * @param array<string, mixed> $body
     */
    private function requireInt(array $body, string $key): int
    {
        if (!isset($body[$key]) || !is_numeric($body[$key])) {
            throw new HttpException(400, 'MISSING_FIELD', "Field '{$key}' must be an integer.");
        }
        return (int) $body[$key];
    }

    /**
     * @param array<string, mixed> $body
     */
    private function optionalInt(array $body, string $key): ?int
    {
        if (!array_key_exists($key, $body) || $body[$key] === null) {
            return null;
        }
        if (!is_numeric($body[$key])) {
            throw new HttpException(400, 'INVALID_FIELD', "Field '{$key}' must be an integer.");
        }
        return (int) $body[$key];
    }
}
