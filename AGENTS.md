# AGENTS.md

## Architecture

Two-process client-server game. **Express + Socket.IO** backend (`server.js`, port 3000) and **Vite** dev server (port 5173). Frontend is vanilla JS ES Modules with Canvas 2D rendering — no frameworks, no TypeScript, no image/audio assets.

```
server.js              → Express + Socket.IO relay, room management, validation
src/main.js            → Client entry: socket, UI screens, Web Audio sound system
src/game/GameEngine.js → Game loop, combat, projectiles, multiplayer sync
src/game/Player.js     → Physics, drawing, passives (procedural pixel art per character)
src/game/Renderer.js   → Backgrounds, particles, FX, screenshake
src/game/Controls.js   → Keyboard, mouse, mobile touch input
src/game/BotAI.js      → Utility-based AI for single-player mode
```

## Commands

```bash
npm run dev          # Starts server (3000) + Vite (5173) concurrently
npm run server       # Server only (production: serves dist/)
npm run client       # Vite dev server only
npm run build        # Vite production build → dist/
```

No lint, format, test, or typecheck scripts exist. Verify changes with `node --check <file>` and `npm run build`.

## Key Conventions

- **ES Modules throughout** — `"type": "module"` in package.json. Use `import`/`export`, not `require`.
- **No `window.` globals for cross-module communication** — sound is passed to `GameEngine` via constructor (`playSound` param), not attached to `window`.
- **All characters/procedures are defined in `CHARACTER_DATA`** (`src/main.js:9`) — add new characters there and in `Player.js` draw methods.
- **Only 3 characters are currently selectable** in the UI — `PLAYABLE_CHARS = ['goku', 'naruto', 'luffy']` (`src/main.js:330`). All 6 previously hidden characters were removed.
- **Ability configs are data-driven** in `GameEngine.js` — each ability method uses a config object + `switch` for unique effects. Prefer extending the config over adding new if-chains.
- **Sound calls use `this.playSound(type)`** — not `window.playGameSound`. The `playSound` function is injected via the `GameEngine` constructor.

## Server

- CORS locked to `localhost:5173`, `localhost:3000` (+ env `ALLOWED_ORIGINS`).
- Rate limiting per event type (e.g. 300 sync-state/sec for high refresh rate, 10 combat-event/sec), input sanitization on all state syncs.
- Valid characters validated server-side against `VALID_CHARACTERS` array (`server.js:51`).
- Room codes are 4-digit numeric strings.

## Gotchas

- `node_env/` contains a bundled Node.js install (in `.gitignore`) — use `node_env/bin/node` if system `node` is unavailable.
- `dist/` is in `.gitignore` but may exist locally from builds.
- Energy regen runs via `setInterval` in `main.js` — must call `stopEnergyRegen()` when game engine is destroyed to avoid leaked intervals.
- Bot mode passes `socket=null` to `GameEngine` — all socket emits check `!this.isBotMode` before calling.
