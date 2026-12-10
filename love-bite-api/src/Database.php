<?php declare(strict_types=1);

namespace LoveBites\Api;

use PDO;
use Throwable;

final class Database
{
    private PDO $pdo;

    public function __construct(string $storageDir, string $databaseFile, int $busyTimeoutMs)
    {
        if (!is_dir($storageDir) && !mkdir($storageDir, 0750, true) && !is_dir($storageDir)) {
            throw new \RuntimeException('Failed to create SQLite storage directory.');
        }

        $dbPath = rtrim($storageDir, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR . $databaseFile;
        $this->pdo = new PDO(
            'sqlite:' . $dbPath,
            null,
            null,
            [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ],
        );

        // apply busy timeout before enabling wal so simultaneous cold starts wait cleanly
        $this->pdo->exec('PRAGMA busy_timeout = ' . max(100, $busyTimeoutMs));
        $this->pdo->exec('PRAGMA journal_mode = WAL');
        $this->pdo->exec('PRAGMA synchronous = NORMAL');
        $this->pdo->exec('PRAGMA foreign_keys = ON');
    }

    public function pdo(): PDO
    {
        return $this->pdo;
    }

    /**
     * @template T
     * @param callable(PDO): T $operation
     * @return T
     */
    public function withImmediateTransaction(callable $operation): mixed
    {
        // use immediate write lock rather than pdo deferred transactions to avoid busy deadlocks
        $this->pdo->exec('BEGIN IMMEDIATE');
        try {
            $result = $operation($this->pdo);
            $this->pdo->exec('COMMIT');
            return $result;
        } catch (Throwable $error) {
            try {
                $this->pdo->exec('ROLLBACK');
            } catch (Throwable) {
                // ignore rollback failure if sqlite already aborted the transaction
            }
            throw $error;
        }
    }
}
