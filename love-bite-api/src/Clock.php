<?php declare(strict_types=1);

namespace LoveBites\Api;

final class Clock
{
    public static function nowMs(): int
    {
        return (int) round(microtime(true) * 1000);
    }
}
