import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import cors from 'cors';
import express from 'express';
import { GameRoom } from './rooms/GameRoom.js';
import { resolveRoomCode } from './roomCodeRegistry.js';

const require = createRequire(import.meta.url);
const { Server } = require('colyseus') as typeof import('colyseus');
const { WebSocketTransport } = require('@colyseus/ws-transport') as typeof import('@colyseus/ws-transport');

const port = Number(process.env.PORT) || 2567;

const app = express();
app.use(express.json());

const origins = (process.env.CORS_ORIGINS || 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: origins.length === 1 ? origins[0]! : origins,
  })
);

app.get('/health', (_req, res) => {
  res.status(200).send('ok');
});

app.get('/resolve-room/:code', (req, res) => {
  const roomId = resolveRoomCode(req.params.code || '');
  if (!roomId) {
    res.status(404).json({ error: 'not_found' });
    return;
  }
  res.json({ roomId });
});

const httpServer = createServer(app);

const gameServer = new Server({
  transport: new WebSocketTransport({
    server: httpServer,
  }),
});

gameServer.define('game', GameRoom);

async function main(): Promise<void> {
  await gameServer.listen(port);
  console.log(`GTGuessr Colyseus listening on http://localhost:${port}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
