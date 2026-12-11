# Love Bites

Playful real-time two-player couple "love-bumping" web game featuring procedural Canvas 2D vector rigs of **Spoiled Rabbit** and **Smiley**, built to run cleanly on shared **cPanel PHP + SQLite** hosting with zero Node runtime, zero WebSocket daemon, and zero external image or GIF assets.

## Features

- **Procedural Canvas 2D Vector Engine:** Two-pass ink-and-fill rigs (`drawRabbit`, `drawSmiley`), squash-and-stretch morph targets, animated ears/cheeks, translucent smear arcs, props (strawberry heart pillow, wooden bed + blue duvet, carrot hammer, chick Piyo), and synthesized Web Audio sound effects.
- **Nickname Lobby & Fast Character Lock:** Unique nicknames (`2-20` chars), `LOOKING` availability toggle, clickable friend list, and live animated character-select cards where the first player to click locks Spoiled Rabbit or Smiley.
- **2.5D Meadow Stage & Reach System:** Smooth movement along horizontal and vertical depth lanes (`WASD` / Arrow keys) with Y-depth scaling, soft reach halo when close enough to trigger coupled moves, and playful air whiffs when out of reach.
- **8 Coupled Actions + 3 Emotes:** Real-time "sooner press wins" clash arbitration (`110ms` overtake tiebreaker with a `140ms` comedic loser freeze `!` / sweat cue), synchronized over adaptive HTTP polling (`750ms` lobby / `250ms` select / `80ms` gameplay) with rolling min-RTT clock offset estimation.
- **cPanel Split Deployment:** Frontend lives in `public/` (`public_html` or subdirectory) and private API/SQLite lives outside webroot in `love-bite-api/`.

## Customizable Controls

All movement keys, action hotkeys, and emote hotkeys are isolated in [`public/js/config/controls.js`](public/js/config/controls.js) using standard `KeyboardEvent.code` identifiers. Changing that single file updates both keyboard handling and the bottom HUD button badges automatically.

| Category | ID | Display Name | Default Key(s) |
| --- | --- | --- | --- |
| Movement | `up` / `down` / `left` / `right` | Walk / Depth | `KeyW` `KeyS` `KeyA` `KeyD` and Arrow keys |
| Action | `KISS` | Smooch Shower | `KeyJ` (`J`) |
| Action | `BITE` | Love Bite | `KeyK` (`K`) |
| Action | `SWALLOW` | Whole Gulp | `KeyL` (`L`) |
| Action | `HIT` | Bop Flurry | `KeyU` (`U`) |
| Action | `HAMMER` | Carrot Bonk | `KeyI` (`I`) |
| Action | `HUG` | Cozy Snuggle | `KeyO` (`O`) |
| Action | `BED` | Tuck To Bed | `KeyH` (`H`) |
| Action | `PINCH` | Cheek Stretch | `Semicolon` (`;`) |
| Emote | `WAVE` | Wave Hi | `Digit1` (`1`) |
| Emote | `CRY` | Cry Waterfall | `Digit2` (`2`) |
| Emote | `BLOW_HEART` | Blow Heart | `Digit3` (`3`) |

> All coupled actions can also be triggered by clicking the action dock buttons at the bottom of the game stage.

## Project Layout

```text
love-bites/
├── love-bite-api/              # Private PHP 8.1+ backend & SQLite database (deploy outside webroot)
│   ├── .htaccess               # Apache deny-all safeguard
│   ├── bootstrap.php           # Autoloader, error-to-JSON handler, DB & Router wiring
│   ├── config.php              # TTLs, name rules, LOVE_BITE_STORAGE_DIR override
│   ├── src/                    # Services (LobbyService, MatchService, SyncService, SQLite WAL store)
│   └── storage/                # SQLite database directory (must be writable by PHP)
└── public/                     # Public webroot (upload contents to public_html or a subfolder)
    ├── .htaccess               # MIME types (.js/.mjs/.css), Auth header forwarding, gzip, cache rules
    ├── api.php                 # Front controller locating love-bite-api/bootstrap.php
    ├── index.html              # SPA shell (Register, Lobby, Character Select, Game Stage)
    ├── css/app.css             # Pastel cartoon theme & responsive 16:9 stage framing
    └── js/
        ├── config/controls.js  # Editable keyboard mapping
        ├── engine/             # HiDPI loop, palette, ink renderer, morphs, camera, particles, WebAudio SFX
        ├── characters/         # Spoiled Rabbit rig, Smiley rig, animated props
        ├── actions/            # 8 coupled action timelines, 3 emotes, clash ActionDirector
        ├── game/               # Stage background & 2.5D GameWorld
        ├── net/                # TransportAdapter contract, HttpPollingTransport, WebSocketTransport (planned)
        └── ui/                 # LobbyView, SelectView (live Canvas previews), HudView
```

## Local Development

Requires **PHP 8.1+** with `pdo_sqlite` enabled (`php -m | grep sqlite`). From the repository root:

```bash
php -S 127.0.0.1:8080 -t public
```

Open `http://127.0.0.1:8080` in **two separate browser tabs or windows** (session tokens use `sessionStorage`, so two tabs on the same browser remain isolated). To isolate temporary test databases, set `LOVE_BITE_STORAGE_DIR`:

```bash
LOVE_BITE_STORAGE_DIR=/tmp/love-bites-db php -S 127.0.0.1:8080 -t public
```

## cPanel Split Deployment

1. **Upload the private backend outside webroot:**
   - Upload `love-bite-api/` to `/home/<cpanel-user>/love-bite-api`.
   - Ensure `/home/<cpanel-user>/love-bite-api/storage` is writable by PHP (`0755` or `0775` depending on PHP handler).
2. **Upload frontend assets to webroot:**
   - Upload the contents of `public/` to `/home/<cpanel-user>/public_html` (for domain root `https://example.com/`) **or** `/home/<cpanel-user>/public_html/love-bites` (for subdirectory `https://example.com/love-bites/`).
   - All HTML/JS/API links inside `public/` are relative (`./css/`, `./js/`, `./api.php`).
   - `public/api.php` checks `LOVE_BITE_API_DIR` first, then sibling `../love-bite-api`, then grandparent `../../love-bite-api` (for subdirectory installs under `public_html/<subdir>/`).
3. **Custom backend path (optional):**
   - If `love-bite-api/` is placed somewhere custom, add this to `public_html/.htaccess`:
     ```apache
     SetEnv LOVE_BITE_API_DIR /home/<cpanel-user>/custom-path/love-bite-api
     ```
4. **Verify Apache & PHP requirements:**
   - **PHP 8.1+** with `PDO` and `pdo_sqlite`.
   - **SQLite WAL support:** `love-bite-api/storage/` must reside on a local POSIX filesystem supporting SQLite `WAL` mode (`busy_timeout_ms = 3000`); avoid NFS/network mounts without advisory locking for the SQLite directory.
   - **Authorization header:** `public/.htaccess` forwards `HTTP_AUTHORIZATION`, and the client also sends `X-Player-Token` as a fallback when hosts strip `Authorization`.

## Planned: WebSocket Upgrade Path

`HttpPollingTransport` (`public/js/net/http-polling.js`) and `WebSocketTransport` (`public/js/net/websocket-stub.js` — **planned, not yet active on cPanel**) share the canonical `TransportAdapter` interface (`{ type, seq, matchId, serverNowMs, payload }`) in `public/js/net/transport.js`. Migrating from PHP HTTP polling to a persistent socket relay only requires implementing `WebSocketTransport` in `public/js/main.js` without rewriting `GameWorld`, rigs, actions, or UI views.

## Limitations & Caveats

- **Shared-host polling latency:** Because cPanel hosts generally disallow long-lived WebSocket servers, gameplay sync uses `80ms` HTTP polling plus server-timestamp overtake arbitration (`220ms` max lookback, `110ms` overtake window). Smooth play works best for two players on normal broadband connections (`<150ms` RTT); high packet jitter can cause brief rubber-banding or a server `WHIFF` if a partner moved out of range between polls.
- **No persistent accounts:** Player sessions are ephemeral in-memory/SQLite records (`12s` `LOOKING` TTL, `45s` active-match heartbeat TTL, `24h` abandoned-session cleanup). Closing or leaving the match resets character lock and returns both players to the lobby.
- **Mobile layout:** Playable with on-screen HUD action buttons, while smooth directional movement currently expects a hardware keyboard (`WASD` / Arrow keys).
