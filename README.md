# Smiley VS Rabbit

Playful real-time two-player couple "love-bumping" web game featuring authentic `@cocopry`-styled procedural Canvas 2D vector rigs of **Smiley**, **Spoiled Rabbit**, and **Piyo**, built to run cleanly on shared **cPanel PHP + SQLite** hosting with zero Node runtime, zero WebSocket daemon, and zero external image or GIF assets.

## Features

- **Sticker-Faithful Seamless Vector Engine:** One-piece open-throat ink-and-fill marshmallow rigs (`drawSmiley`, `drawRabbit`) with inverted-U chibi legs, close-set tapered rabbit ears, `#D5EAF2` cel contact shading, googly shock eyes, cheek-squish pinches, squash-and-stretch morph targets (`wide_chomp`, `mega_swallow_jaw`, `stuffed_bulging_cheeks`, `pancake_squashed_dome`, `cheek_pinched_stretch`, `cheek_squish_right`, `melted_puddle`), goose-egg bumps, blush hash lines, radial speed lines, phantom multi-arm slap fans, 3D glossy hearts, carrot mallets, teal massage cushions, and a 3/4 cozy duvet bed.
- **Storybook Pastel Meadow Playground:** Smiling sun with orbiting rays, pastel rainbow, left sakura blossom tree with drifting petals, right carrot garden patch & heart signpost, upper-left checkered picnic blanket & basket, upper-right mini lily pond, fluttering butterflies, wildflowers, twinkling stars, and reactive **Piyo** chick watching players move.
- **Procedural 44.1kHz Cartoon Foley & Vocal SFX (`sfx.js`):** Cached Web Audio PCM buffers and resonant filters for wet lip-smack smooches, micro-fracture crunches, double-glottal gulps, coconut/timpani bonks, jaw-harp boings, slide-whistle pounces, mochi squishes, sleepy `zzz` foley for the bed action, harp glissandos, and per-emote character voices, with a HUD mute toggle.
- **Heart-Framed Logo, Sticker-Book Lobby & Animated Character Select:** Live animated Smiley + Heart + Rabbit + Piyo welcome banner, Canvas-drawn friend avatars, unique nicknames (`2-20` chars), pulsing `LOOKING` availability toggle, clickable friend list, and animated Character Select cards (**Smiley** & **Spoiled Rabbit**).
- **2.5D Meadow Stage & Reach System:** Smooth horizontal and vertical movement (`WASD`, Arrow keys, or smartphone Touch D-Pad) with depth scaling, elliptical ground shadows, a live HUD proximity bar + glowing reach halo, and playful local air whiffs when out of reach.
- **12 Coupled Love Actions + 6 Solo Emotes:** Deep multi-beat sticker animations (including wrap-around `BITE` with sky-blue drool & googly-eye shock, and 4-act `SWALLOW` with half-swallow + full-partner cheek imprints), real-time "sooner press wins" clash arbitration (`110ms` overtake tiebreaker with a `140ms` comedic loser freeze `!` / sweat cue), synchronized over adaptive HTTP polling (`750ms` lobby / `250ms` select / `80ms` gameplay) with rolling min-RTT clock offset estimation.
- **cPanel Split Deployment:** Frontend lives in `public/` (`public_html` or subdirectory) and private API/SQLite lives outside webroot in `love-bite-api/` (internal folder/DB name preserved for backwards-compatible upgrades).

## Customizable Controls

All movement keys, action hotkeys, and emote hotkeys are isolated in [`public/js/config/controls.js`](public/js/config/controls.js) using standard `KeyboardEvent.code` identifiers. Changing that single file updates both keyboard handling and the bottom arcade HUD keycaps automatically.

| Category | ID | Display Name | Primary Key | Alternate Keys |
| --- | --- | --- | --- | --- |
| Movement | `up` / `down` / `left` / `right` | Walk / Depth | `WASD` | `ArrowUp` / `ArrowDown` / `ArrowLeft` / `ArrowRight` |
| Action | `KISS` | Smooch Shower | `Numpad1` (`Num 1`) | `Digit1` (`1`) |
| Action | `BITE` | Love Bite | `Numpad2` (`Num 2`) | `Digit2` (`2`) |
| Action | `SWALLOW` | Whole Gulp | `Numpad3` (`Num 3`) | `Digit3` (`3`) |
| Action | `HIT` | Bop Flurry | `Numpad4` (`Num 4`) | `Digit4` (`4`) |
| Action | `HAMMER` | Carrot Bonk | `Numpad5` (`Num 5`) | `Digit5` (`5`) |
| Action | `HUG` | Cheek Snuggle | `Numpad6` (`Num 6`) | `Digit6` (`6`) |
| Action | `BED` | Tuck To Bed | `Numpad7` (`Num 7`) | `Digit7` (`7`) |
| Action | `PINCH` | Cheek & Ear Pull | `Numpad8` (`Num 8`) | `Digit8` (`8`) |
| Action | `POUNCE` | Flying Tackle | `Numpad9` (`Num 9`) | `Digit9` (`9`) |
| Action | `MASSAGE` | Mochi Knead | `Numpad0` (`Num 0`) | `Digit0` (`0`) |
| Action | `HEART_THROW` | Giant Heart Slam | `Space` | — |
| Action | `CARROT_FEED` | Carrot Stuff | `KeyH` (`H`) | `NumpadAdd`, `NumpadEnter` |
| Emote | `WAVE` | Wave Hi | `KeyI` (`I`) | — |
| Emote | `CRY` | Cry Waterfall | `KeyK` (`K`) | — |
| Emote | `BLOW_HEART` | Blow Heart | `KeyJ` (`J`) | — |
| Emote | `TANTRUM` | Angry Puff | `KeyL` (`L`) | — |
| Emote | `DANCE` | Happy Dance | `KeyU` (`U`) | — |
| Emote | `SULK` | Floor Sulk | `KeyO` (`O`) | — |

> All 12 coupled actions and 6 solo emotes can also be triggered by clicking the bottom arcade dock buttons (collapsible via **Hide Pad**).

## Project Layout

```text
love-bites/
├── love-bite-api/              # Private PHP 8.1+ backend & SQLite database (deploy outside webroot)
│   ├── .htaccess               # Apache deny-all safeguard
│   ├── bootstrap.php           # Autoloader, error-to-JSON handler, DB & Router wiring
│   ├── config.php              # TTLs, name rules, LOVE_BITE_STORAGE_DIR override
│   ├── src/                    # Services (LobbyService, MatchService, SyncService, SQLite WAL store)
│   └── storage/                # SQLite database directory (must be writable by PHP)
├── public/                     # Public webroot (upload contents to public_html or a subfolder)
│   ├── .htaccess               # MIME types (.js/.mjs/.css), Auth header forwarding, gzip, cache rules
│   ├── api.php                 # Front controller locating love-bite-api/bootstrap.php
│   ├── index.html              # SPA shell ("Smiley VS Rabbit" Register, Lobby, Select, Stage)
│   ├── css/app.css             # Die-cut sticker theme, heart-VS logo, arcade dock & 16:9 stage
│   └── js/
│       ├── config/controls.js  # Editable keyboard mapping
│       ├── engine/             # HiDPI loop, palette, open-throat ink renderer, morphs, camera, particles, PCM SFX
│       ├── characters/         # Spoiled Rabbit rig, Smiley rig, animated props
│       ├── actions/            # 12 coupled action timelines, 6 emotes, clash ActionDirector
│       ├── game/               # Storybook meadow stage, Piyo mascot & 2.5D GameWorld
│       ├── net/                # TransportAdapter contract, HttpPollingTransport, WebSocketTransport (planned)
│       └── ui/                 # LobbyView, SelectView (live Canvas previews), HudView
└── tests/                      # Automated verification suite (do not upload tests/ to public_html)
    ├── run.sh                  # Runs PHP syntax lint, PHP unit tests, JS unit tests, and live E2E tests
    ├── php/unit_test.php       # Backend SQLite WAL, lobby, select, reach, clash & reaper tests
    ├── js/unit.test.mjs        # ActionCatalog parity, controls, rigs, 12 actions, 6 emotes & SFX tests
    └── e2e/multiplayer.e2e.mjs # Two-client live php -S multiplayer & cPanel layout E2E suite
```

## Local Development & Automated Tests

Requires **PHP 8.1+** with `pdo_sqlite` enabled (`php -m | grep sqlite`), plus **Node.js 20+** for running automated tests locally (not needed on production cPanel servers). From the repository root:

```bash
php -S 127.0.0.1:8080 -t public
```

Open `http://127.0.0.1:8080` in **two separate browser tabs or windows** (session tokens use `sessionStorage`, so two tabs on the same browser remain isolated). To isolate temporary test databases, set `LOVE_BITE_STORAGE_DIR`:

```bash
LOVE_BITE_STORAGE_DIR=/tmp/love-bites-db php -S 127.0.0.1:8080 -t public
```

Run the full unit and live multiplayer E2E suite (uses isolated temp directories and cleans up automatically):

```bash
./tests/run.sh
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
- **Mobile & tenkeyless keyboards:** Responsive portrait and landscape smartphone layout keeps the meadow playground centered and unobstructed between compact top/bottom HUD bars, complete with an on-screen Touch D-Pad (`Move`) and tappable action/emote deck; desktop laptops without a Numpad can also use top-row `1`–`0` digits.
