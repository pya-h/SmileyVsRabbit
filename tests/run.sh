#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "==> [1/3] Checking PHP syntax..."
while IFS= read -r -d '' php_file; do
    php -l "$php_file" >/dev/null
done < <(find love-bite-api public tests -name '*.php' -print0)
echo "    PHP syntax OK"

echo "==> [2/3] Running PHP unit tests..."
php tests/php/unit_test.php

echo "==> [3/3] Running Node JS unit & live multiplayer E2E tests..."
node --test --test-reporter=spec tests/js/unit.test.mjs tests/e2e/multiplayer.e2e.mjs

echo "==> All Smiley VS Rabbit checks passed!"
