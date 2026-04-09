# GTGuessr multiplayer — implementation notes

This document describes what was implemented and how to run and deploy it.

## Layout

- **`client/`** — Vite + React SPA (Netlify).
- **`server/`** — Colyseus + Express (`/health`, `/resolve-room/:code`) on one HTTP server (Render or similar).
- **`shared/`** — Car CSV parsing, guess comparison, and `GameRoomState` / `LaneState` Colyseus schemas (so client and server stay in sync).

Authoritative game logic runs on the server. The client keeps a copy of the CSV only for search/autocomplete. The target car is never sent until the round is finished.

## Local development

From the repository root:

```bash
npm install
npm run dev
```

This runs the Vite client and the Colyseus server together (`concurrently`).

- Client: default `http://localhost:5173`
- Server: default `http://localhost:2567` (WebSocket + HTTP)

Optional client env (e.g. `client/.env.local`):

- `VITE_COLYSEUS_URL` — WebSocket URL (default `ws://127.0.0.1:2567`).
- `VITE_COLYSEUS_HTTP` — HTTP origin for `GET /resolve-room/:code` (default derived from the WS URL).

Server env:

- `PORT` — listen port (Render sets this).
- `CORS_ORIGINS` — comma-separated allowed browser origins (e.g. `https://your-site.netlify.app,http://localhost:5173`).

## Netlify (frontend)

The repo root [`netlify.toml`](../netlify.toml) builds the static site from the monorepo:

- Command: `npm ci && npm run build -w @gtguessr/shared && npm run build -w gt-cardle-client`
- Publish: `client/dist`

In the Netlify UI, clear any old **Base directory** override (previously `/`) so the root `netlify.toml` applies, **or** mirror the same command and publish path manually.

Set `VITE_COLYSEUS_URL` / `VITE_COLYSEUS_HTTP` in Netlify environment variables to point at your deployed game server.

## Render (game server) — recommended

Colyseus needs a long-lived Node process (not Netlify/Vercel serverless).

Example:

- **Root directory**: repository root (or the whole repo).
- **Build command**: `npm ci && npm run build -w @gtguessr/shared && npm run build -w gt-cardle-server`
- **Start command**: `node server/dist/index.js`
- **Environment**: `PORT` (auto), `CORS_ORIGINS` = your Netlify site URL(s).

Free tier: expect idle spin-down and cold starts; WebSocket traffic keeps the instance active during play.

## Game flow (implemented)

1. **Solo** — `create` room (`mode: singleplayer`), lobby → Ready → play → finished → Play again (back to ready check) or leave.
2. **Multiplayer** — Host `create` (`mode: multiplayer`), gets **room code**; guest uses **Join with code** (`GET /resolve-room/:code` then `joinById`). Same code for **Spectate**. Host sets car filter in settings (before ready). Both **Ready** → server picks target → timers. Opponent sees **guess count only**; spectators see **both grids** via messages.
3. **Winner (MP)** — Both must finish; faster elapsed time wins; tie on time → fewer guesses wins.
4. **Reconnection** — Server uses `allowReconnection` (~60s). Clients can be extended to call `client.reconnect(room.reconnectionToken)` after drops (not wired in UI yet).

## Keeping CSV in sync

The same `gt6_year_updated.csv` should be deployed in:

- `client/public/` (for the browser fetch)
- `server/data/` (for authoritative parsing)

If they diverge, the UI may show a dataset version warning (hash mismatch).

## Colyseus + ESM

The server entry uses `createRequire` for `colyseus` and `@colyseus/ws-transport` because the published packages are CommonJS and Node’s native ESM loader does not reliably expose named imports from them.
