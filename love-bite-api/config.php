<?php declare(strict_types=1);

return [
    'storage_dir' => getenv('LOVE_BITE_STORAGE_DIR') ?: (__DIR__ . '/storage'),
    'database_file' => 'love_bites.sqlite',
    'busy_timeout_ms' => 3000,
    'looking_ttl_ms' => 12000,
    'active_match_ttl_ms' => 45000,
    'abandoned_player_ttl_ms' => 86400000,
    'reaper_sample_percent' => 10,
    'name_min_length' => 2,
    'name_max_length' => 20,
];
