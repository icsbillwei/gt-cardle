---
name: Multiplayer Colyseus Plan
overview: Add a Colyseus-backed Node server with a single GameRoom for solo, 1v1, and spectator modes; move all authoritative game logic off the client; keep the React app on Netlify with an updated base/publish path; host the game server on a non-serverless platform (Render recommended for a practical free tier). After you confirm this plan, persist a copy as [context/multiplayer-implementation-plan.md](context/multiplayer-implementation-plan.md) in the repo.
todos:
  - id: split-client
    content: Move Vite app to client/; verify build; optional root netlify.toml (base client, publish dist)
    status: completed
  - id: server-skeleton
    content: Create server/ Colyseus TS project, GameRoom stub, PORT binding for Render
    status: completed
  - id: port-game-logic
    content: Extract CSV parse/filter/compare/win from useGameState into server (shared types optional)
    status: completed
  - id: schema-messages
    content: Implement GameRoom phases, host settings, ready, guess, spectator join, visibility rules
    status: completed
  - id: client-colyseus
    content: Add colyseus.js client hook + screens; wire SearchBar/GuessGrid to server state
    status: completed
  - id: reconnect-polish
    content: Reconnection grace, UX for cold start, CORS/WebSocket env docs
    status: completed
  - id: deploy-docs
    content: Netlify env + Render/Fly service; write context/multiplayer-implementation-plan.md post-confirm
    status: completed
isProject: false
---

# GTGuessr multiplayer and server-authoritative gameplay

## Problems addressed

- **Vercel Node cannot run Colyseus**: Serverless functions are request-scoped; Colyseus needs a long-lived process and WebSockets. The game server must live elsewhere (see hosting comparison below).
- **Cheat surface today**: Target car and comparison logic live in the browser (`[src/hooks/useGameState.ts](src/hooks/useGameState.ts)`). Moving selection, validation, win detection, and timers to the server removes the target from client state/DOM.
- **Monorepo layout**: Introduce a `server/` Colyseus app and move the existing Vite app under `client/` so Netlify builds only the frontend; the server deploys as a separate service.

## Free hosting comparison (practical limits for your usage)

Interpretation: one small Node (Colyseus) service, mostly idle between friend games, bursts of WebSocket traffic during play. “Plays” here means **completed rounds** (lobby + guessing until both finish); CPU/network per round is small compared to **always-on hours** and **idle policy**.

### Railway

- **Not a permanent free tier**: New users get a **one-time $5 trial credit**; continuing use expects a **paid plan** (e.g. Hobby with monthly subscription + usage). See [Railway pricing FAQs](https://docs.railway.app/pricing/faqs).
- **Practical limit**: Cost scales with **24/7 uptime** and resource usage. Fine for hobby if you accept **~$5+/month**; unreliable as “free forever.”

### Render (Free web service)

- **Idle**: Free web services **spin down after 15 minutes** without inbound HTTP **or** WebSocket messages from existing connections ([Render free tier docs](https://render.com/docs/free)). Active games that keep the socket alive **do not** count as idle in the same way; between sessions you get **~1 minute cold start** on reconnect.
- **Instance hours**: **750 free instance-hours per workspace per calendar month** while the instance is running (spun-down services do not consume hours). A single service running **~24h/day** is ~720h/month, so **one always-on free instance is roughly within the monthly cap** if it truly runs all month; in practice, spin-down reduces hours but adds latency when waking.
- **Ephemeral disk**: No reliance on writing the CSV to disk at runtime for persistence; **bundle CSV in the server image** or read from repo at startup.
- **“How many plays?”**: For a tiny friend group, **plays/month are not the bottleneck**—**concurrent rooms** (one Node process, one CPU) and **cold starts** are. Rough order: **tens of concurrent connections** is easy; hundreds need tuning and paid tier.

### Fly.io

- **Free story has tightened**: New accounts typically get a **short trial** with very limited included compute, not a generous always-on free VM. Treat as **paid** for a reliable 24/7 Colyseus host unless you already have legacy free allowances. WebSockets are supported ([Fly WebSockets blog](https://fly.io/blog/websockets-and-fly/)).

### Oracle Cloud / VPS (honorable mention)

- **Always-free ARM VMs** can run Colyseus at **$0** but with **ops overhead** (SSH, updates, security). Good if you want maximum free capacity and accept maintenance.

**Recommendation**: Use **Render Free** for early integration testing and light use; budget **Railway/Fly paid** if you want predictable uptime and fewer platform quirks. Keep **Netlify** for the static SPA.

Note from user: use Render in final plan.

## Client-side CSV for SearchBar (your proposal)

**Keeping a local copy of the CSV in the client for autocomplete is reasonable** and aligns with common Wordle-likes: the **full car list is not the secret**; the **target car id** is.

**Residual concerns (manageable)**

- **Full database exposure**: Users can already fetch `/gt6_year_updated.csv` from the Network tab today (`[CSV_URL` in `useGameState](src/hooks/useGameState.ts)`). Hiding it from “React inspection” is not the same as hiding it from the network. Accept that **enumeration cheats** are possible; server authority still prevents **instant win** without guessing.
- **Version skew**: If client CSV is older than server CSV, a player might pick an **id the server rejects**. Mitigation: ship the same file in `client/public` and `server` (or single source copied at build); optional `**datasetVersion` in synced state** so the UI can warn “refresh the page.”
- **ID stability**: Today ids are derived as `${brand}-${model}-${year}-${rowIndex}` in parsing (`[useGameState.ts](src/hooks/useGameState.ts)`). **Server and client must use the same id algorithm** (extract shared `parseCSVData` logic or share a small `shared/` module).

**Server load**: Guesses are **small messages**; avoiding per-keystroke server calls is correct. Server work per guess is O(1) lookup + comparison.

## Netlify frontend deployment changes

There is **no** `[netlify.toml](netlify.toml)` in the repo today; configuration is likely in the Netlify UI. After moving the Vite app to `client/`:


| Setting                   | Value                                                                                                                                                                                                                                                                                     |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Base directory**        | `client`                                                                                                                                                                                                                                                                                  |
| **Build command**         | `npm install && npm run build` (or `npm ci && npm run build`)                                                                                                                                                                                                                             |
| **Publish directory**     | `client/dist` if Netlify resolves relative to repo root, **or** `dist` if Netlify resolves relative to base directory (Netlify’s UI: when base is `client`, publish is often `**dist`**). **Verify in the Netlify build log**: it should show publishing `dist` with `index.html` inside. |
| **Environment variables** | `VITE_COLYSEUS_URL=wss://your-server...` (or `https` host + Colyseus port path as per client API)                                                                                                                                                                                         |


Optional: add a root `[netlify.toml](netlify.toml)` committed to the repo so settings are reproducible:

```toml
[build]
  base = "client"
  command = "npm run build"
  publish = "dist"
```

**CORS / WebSocket**: Netlify only serves static files; the browser will open WebSockets to the **game server origin**. Configure Colyseus `**CORS` / `presence` / `server` options** to allow your Netlify site origin.



Note from user: the netlify deployment currently has the settings (in netlify UI)  
Runtime

**Not set**

Base directory

**/**

Package directory

**Not set**

Build command

**npm run build**

Publish directory

**dist**

Functions directory

**netlify/functions**

Deploy log visibility

**Logs are public**

Build status

**Active**

## Architecture (GameRoom design)

```mermaid
sequenceDiagram
  participant P1 as Player1_client
  participant P2 as Player2_client
  participant S as Colyseus_server
  P1->>S: create_or_join(roomCode, role)
  P2->>S: join(roomCode, role)
  S-->>P1: stateSync(lobby)
  S-->>P2: stateSync(lobby)
  P1->>S: set_settings
  P1->>S: ready
  P2->>S: ready
  S->>S: pickTargetServerOnly_startTimers
  P1->>S: guess(carId)
  S-->>P1: comparison_only
  S-->>P2: opponentGuessCount++
  Note over S: target never sent until finished
  S-->>P1: results_when_both_done
  S-->>P2: results_when_both_done
```



**Single `GameRoom`** with `mode`: `singleplayer` | `multiplayer` and optional `spectator` clients (same room code; join with role `spectator`).

**Phases** (align with your choices): `lobby` → `readyCheck` → `playing` → `finished` → on restart return to `**readyCheck`** (not a full new code unless you want it).

**Authoritative server responsibilities**

- Load and parse CSV once at startup (logic lifted from `[useGameState.ts](src/hooks/useGameState.ts)`: `parseCSVData`, `filterCars`, `selectTargetCar`, `compareGuessToTarget`, win check).
- Hold **target car id** only in server memory; never put target in `@type()` synced fields visible to players.
- **Timer**: server-derived elapsed time (e.g. `startedAt` timestamp + periodic broadcast or compute on demand) so clients cannot tamper.
- **Win ordering**: both players must finish; winner = **lower time**; tie on time → **fewer guesses** wins.

**Visibility**

- Each player: own guess history + comparison cells; **opponent guess count only** (and finished flag / elapsed when you choose to expose it—recommend guess count + `isFinished` only during play).
- Spectators: **both boards** (full guess rows for each player), read-only.

**Reconnection**

- Map `sessionId` → `playerSlot` in room memory; on reconnect within grace window, reattach. If grace expires, mark forfeit / loss per your rules (define constant, e.g. 60s).

## Repository layout (target)

- `[client/](client/)` — existing Vite React app (move `src/`, `public/`, configs, `index.html`).
- `[server/](server/)` — Colyseus project (`npm init`, `colyseus init` or manual), `GameRoom`, schemas, game logic modules.
- `[shared/](shared/)` (optional) — `Car` types, `CarTypeFilter`, id + parse helpers used by both (or duplicate types with strict discipline—shared is cleaner).

Root `package.json` may use **npm workspaces** for `npm run dev` orchestration (concurrently run Vite + Colyseus).

## Implementation phases (detailed but not line-by-line)

### Phase 1 — Repo split and server skeleton

- Move current app into `client/`; fix paths; verify `npm run build` in `client/`.
- Create `server/` with Colyseus, TypeScript, entry `index.ts` listening on `process.env.PORT`.
- Add `GameRoom` registered by name; empty schema + `onCreate` / `onJoin` stubs.
- Add `server` scripts: `dev`, `build`, `start`.

### Phase 2 — Port game logic to server

- Extract from `[useGameState.ts](src/hooks/useGameState.ts)`: CSV parse, filter, RNG target selection, `compareGuessToTarget`, win detection into `server/src/game/`* (and optionally `shared/`).
- Load CSV from `fs` at startup (`readFileSync` or async once); build `Map<carId, Car>`.
- Implement `onMessage("guess")`: validate id exists, append to player’s guess list, compute comparison, if win set player finished time; when **all active players** finished, set phase `finished` and broadcast **reveal payload** (target + stats).

### Phase 3 — Colyseus state and messages

- Define `@Schema()` classes: `RoomPhase`, `Player` (displayName, ready, guessCount, guesses for owner/spectator views), `Spectator`, settings mirror.
- Use **filtered state** or **private fields** patterns so opponents do not receive full guess objects; for spectators, use separate synced structures or `getAvailableRooms` is irrelevant—per-client patch via `room.broadcast` with `except` / targeted messages for guess results.
- Messages: `setDisplayName`, `setSettings` (host only), `ready`, `guess`, `joinAsSpectator`, `restart` (returns to readyCheck).

### Phase 4 — Client integration

- Add `colyseus.js` dependency in `client/`.
- Replace `[useGameState](src/hooks/useGameState.ts)` with a hook that: connects, joins/creates room, subscribes to state, sends messages, derives UI model.
- Routing/screens: **Menu** (solo / create / join / spectate), **Lobby** (code, ready, host settings), **Game** (reuse `[SearchBar](src/components/SearchBar.tsx)`, `[GuessGrid](src/components/GuessGrid.tsx)`, `[GameHeader](src/components/GameHeader.tsx)`), **Results**, **Spectator** dual grid.
- Remove `seedrandom` from gameplay path for multiplayer (server picks target); optional keep seed for **solo debug** only if you still want shareable seeds—product choice: **server-only random** for consistency.

### Phase 5 — Reconnection and polish

- Grace timer, stale connection cleanup, `allowReconnection` (Colyseus built-in) wiring.
- Ping or rely on engine defaults; handle cold start on Render (show “connecting to game server…”).

### Phase 6 — Deploy

- **Netlify**: base `client`, publish `dist`, env `VITE_COLYSEUS_URL`.
- **Server**: Render blueprint or manual Web Service; **start command** `node build/index.js` (or ts-node in dev only); set `NODE_ENV=production`.
- Document **allowed origins** for CORS and WebSocket.

## Testing checklist (high level)

- Solo: play through win and reveal; refresh mid-game → reconnect path.
- Multiplayer: create/join same code, host filter changes, both ready, parallel guesses, opponent sees **count only**, spectators see **both grids**.
- Finished: times and guess counts; tie on time → fewer guesses wins.
- Restart: returns to ready check with **same code** until host leaves or room disposed.

## Doc persistence

After you **confirm** this plan in Cursor, add [context/multiplayer-implementation-plan.md](context/multiplayer-implementation-plan.md) containing this document (plan mode defers actually writing that file until post-confirmation).