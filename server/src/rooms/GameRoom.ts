import { Room, Client } from '@colyseus/core';
import { randomBytes } from 'node:crypto';
import {
  type Car,
  type CarTypeFilter,
  type Guess,
  buildGuess,
  isWinningComparison,
} from '@gtguessr/shared';
import { getCarDb, pickTarget } from '../carDb.js';
import {
  generateRoomCode,
  registerRoomCode,
  resolveRoomCode,
  unregisterRoomCode,
} from '../roomCodeRegistry.js';
import { GameRoomState, LaneState } from '@gtguessr/shared';

type JoinOptions = {
  spectator?: boolean;
  displayName?: string;
};

const RECONNECT_MS = 60_000;

export class GameRoom extends Room<GameRoomState> {
  private targetCar: Car | null = null;
  private guessesByLane: [Guess[], Guess[]] = [[], []];
  private sessionToLane = new Map<string, 0 | 1>();
  private spectatorSessions = new Set<string>();
  private tickInterval: ReturnType<typeof setInterval> | null = null;

  onCreate(options: { mode?: string; carTypeFilter?: string }): void {
    this.setState(new GameRoomState());
    const mode = options?.mode === 'multiplayer' ? 'multiplayer' : 'singleplayer';
    this.state.mode = mode;
    this.state.phase = 'lobby';
    const validFilters = ['Road', 'Race', 'Tuner', 'All'];
    this.state.carTypeFilter = validFilters.includes(options?.carTypeFilter ?? '')
      ? options!.carTypeFilter!
      : 'Road';
    const { datasetVersion } = getCarDb();
    this.state.datasetVersion = datasetVersion;

    if (mode === 'multiplayer') {
      let code = generateRoomCode(6);
      while (resolveRoomCode(code)) {
        code = generateRoomCode(6);
      }
      registerRoomCode(code, this.roomId);
      this.state.roomCode = code;
    }

    this.autoDispose = true;
    this.maxClients = 32;

    this.registerMessages();
  }

  onDispose(): void {
    if (this.state.roomCode) {
      unregisterRoomCode(this.state.roomCode);
    }
    this.clearTick();
  }

  private clearTick(): void {
    if (this.tickInterval) {
      clearInterval(this.tickInterval);
      this.tickInterval = null;
    }
  }

  private startElapsedTicker(): void {
    this.clearTick();
    // Delay by 3 seconds to match the client-side countdown before ticking starts
    this.tickInterval = setTimeout(() => {
      this.tickInterval = setInterval(() => {
        if (this.state.phase !== 'playing') return;
        this.state.serverElapsedSeconds++;
      }, 1000);
    }, 3000);
  }

  onJoin(client: Client, options: JoinOptions = {}): void {
    const name = (options.displayName || 'Player').slice(0, 32);
    const sid = String(client.sessionId);

    if (options.spectator) {
      if (this.state.mode === 'singleplayer') {
        client.leave(4000, 'Spectators not allowed in solo rooms');
        return;
      }
      this.spectatorSessions.add(sid);
      this.state.spectatorCount++;
      this.sendSpectatorSnapshots(client);
      return;
    }

    const lane = this.assignPlayerToLane(sid, name);
    if (lane < 0) {
      client.leave(4000, 'Room is full');
    }
  }

  private assignPlayerToLane(sessionId: string, displayName: string): number {
    if (!this.state.lane0.sessionId) {
      this.state.lane0.sessionId = sessionId;
      this.state.lane0.displayName = displayName;
      this.state.lane0.connected = true;
      this.sessionToLane.set(sessionId, 0);
      if (!this.state.hostSessionId) {
        this.state.hostSessionId = sessionId;
      }
      return 0;
    }
    if (this.state.mode === 'multiplayer' && !this.state.lane1.sessionId) {
      this.state.lane1.sessionId = sessionId;
      this.state.lane1.displayName = displayName;
      this.state.lane1.connected = true;
      this.sessionToLane.set(sessionId, 1);
      return 1;
    }
    return -1;
  }

  async onLeave(client: Client, consented: boolean): Promise<void> {
    const sid = String(client.sessionId);
    if (this.spectatorSessions.has(sid)) {
      this.spectatorSessions.delete(sid);
      this.state.spectatorCount = Math.max(0, this.state.spectatorCount - 1);
      return;
    }

    const laneIdx = this.sessionToLane.get(sid);
    if (laneIdx === undefined) return;

    const lane = laneIdx === 0 ? this.state.lane0 : this.state.lane1;
    lane.connected = false;

    if (!consented) {
      try {
        await this.allowReconnection(client, RECONNECT_MS / 1000);
        lane.connected = true;
        client.send('guesses_snapshot', {
          lane: laneIdx,
          guesses: this.guessesByLane[laneIdx],
        });
        return;
      } catch {
        /* finalize leave */
      }
    }

    this.clearLane(laneIdx);
    this.sessionToLane.delete(sid);

    if (this.state.hostSessionId === sid) {
      this.state.hostSessionId =
        this.state.lane0.sessionId && this.state.lane0.sessionId !== sid
          ? this.state.lane0.sessionId
          : this.state.lane1.sessionId && this.state.lane1.sessionId !== sid
            ? this.state.lane1.sessionId
            : '';
    }
  }

  private static readReadyFlag(payload: unknown): boolean {
    if (payload == null) return false;
    if (payload instanceof Map) {
      return Boolean(payload.get('ready'));
    }
    if (typeof payload === 'object' && 'ready' in payload) {
      return Boolean((payload as { ready: unknown }).ready);
    }
    return false;
  }

  private currentPhase(): string {
    return String(this.state.phase ?? '');
  }

  private clearLane(idx: 0 | 1): void {
    const lane = idx === 0 ? this.state.lane0 : this.state.lane1;
    lane.sessionId = '';
    lane.displayName = 'Player';
    lane.connected = true;
    lane.ready = false;
    lane.guessCount = 0;
    lane.finished = false;
    lane.gaveUp = false;
    lane.wonExact = false;
    lane.finishElapsedSeconds = 0;
    this.guessesByLane[idx] = [];
  }

  private registerMessages(): void {
    this.onMessage('set_display_name', (client, payload: { name: string }) => {
      const lane = this.sessionToLane.get(String(client.sessionId));
      if (lane === undefined) return;
      const l = lane === 0 ? this.state.lane0 : this.state.lane1;
      l.displayName = (payload?.name || 'Player').slice(0, 32);
    });

    this.onMessage('set_settings', (client, payload: { carTypeFilter: CarTypeFilter }) => {
      if (String(client.sessionId) !== String(this.state.hostSessionId)) return;
      const f = payload?.carTypeFilter;
      if (!f || !['Road', 'Race', 'Tuner', 'All'].includes(f)) return;

      const ph = this.currentPhase();
      if (ph === 'lobby' || ph === 'readyCheck') {
        this.state.carTypeFilter = f;
        return;
      }
      if (ph === 'playing' && this.state.mode === 'singleplayer') {
        this.state.carTypeFilter = f;
        this.resetForNewRound();
        this.state.lane0.ready = true;
        this.tryStartPlaying();
        this.broadcastPatch();
      }
    });

    this.onMessage('set_ready', (client, payload: unknown) => {
      const lane = this.sessionToLane.get(String(client.sessionId));
      if (lane === undefined) return;
      const ph = this.currentPhase();
      if (ph !== 'lobby' && ph !== 'readyCheck') return;
      const l = lane === 0 ? this.state.lane0 : this.state.lane1;
      l.ready = GameRoom.readReadyFlag(payload);
      this.tryStartPlaying();
      this.broadcastPatch();
    });

    this.onMessage('guess', (client, payload: { carId: string }) => {
      if (this.currentPhase() !== 'playing' || !this.targetCar) return;
      const lane = this.sessionToLane.get(String(client.sessionId));
      if (lane === undefined) return;
      const laneState = lane === 0 ? this.state.lane0 : this.state.lane1;
      if (laneState.finished) return;

      const { carById } = getCarDb();
      const picked = carById.get(payload?.carId || '');
      if (!picked) {
        client.send('error', { code: 'unknown_car' });
        return;
      }

      const guess = buildGuess(picked, this.targetCar);
      this.guessesByLane[lane].unshift(guess);
      laneState.guessCount++;

      client.send('guess_result', { lane, guess });

      this.broadcastGuessToSpectators(lane, guess);

      if (isWinningComparison(guess.comparison)) {
        laneState.finished = true;
        laneState.wonExact = true;
        laneState.gaveUp = false;
        laneState.finishElapsedSeconds = this.state.serverElapsedSeconds;
        this.checkRoundComplete();
        this.broadcastPatch();
      }
    });

    this.onMessage('give_up', (client) => {
      if (this.currentPhase() !== 'playing' || !this.targetCar) return;
      const lane = this.sessionToLane.get(String(client.sessionId));
      if (lane === undefined) return;
      const laneState = lane === 0 ? this.state.lane0 : this.state.lane1;
      if (laneState.finished) return;
      laneState.finished = true;
      laneState.gaveUp = true;
      laneState.wonExact = false;
      laneState.finishElapsedSeconds = this.state.serverElapsedSeconds;
      this.checkRoundComplete();
      this.broadcastPatch();
    });

    this.onMessage('restart', (client) => {
      if (this.spectatorSessions.has(String(client.sessionId))) return;
      if (this.currentPhase() !== 'finished') return;
      this.resetForNewRound();
      this.broadcastPatch();
    });
  }

  private resetForNewRound(): void {
    this.clearTick();
    this.targetCar = null;
    this.state.phase = 'readyCheck';
    this.state.revealTargetJson = '';
    this.state.resultsJson = '';
    this.state.serverElapsedSeconds = 0;

    const resetLane = (l: LaneState) => {
      l.ready = false;
      l.guessCount = 0;
      l.finished = false;
      l.gaveUp = false;
      l.wonExact = false;
      l.finishElapsedSeconds = 0;
    };
    resetLane(this.state.lane0);
    resetLane(this.state.lane1);
    this.guessesByLane = [[], []];
  }

  private tryStartPlaying(): void {
    const ph = this.currentPhase();
    if (ph !== 'lobby' && ph !== 'readyCheck') return;

    const need = this.state.mode === 'singleplayer' ? 1 : 2;
    if (!this.state.lane0.sessionId) return;
    if (need === 2 && !this.state.lane1.sessionId) return;

    const l0 = this.state.lane0;
    const l1 = this.state.lane1;
    if (!l0.ready) return;
    if (need === 2 && !l1.ready) return;

    const seed = randomBytes(12).toString('hex');
    try {
      this.targetCar = pickTarget(this.state.carTypeFilter as CarTypeFilter, seed);
    } catch (e) {
      console.error('[GameRoom] pickTarget failed:', e);
      return;
    }

    this.state.phase = 'playing';
    this.state.serverElapsedSeconds = 0;
    l0.finished = false;
    l0.gaveUp = false;
    l0.wonExact = false;
    l0.guessCount = 0;
    l0.finishElapsedSeconds = 0;
    l1.finished = false;
    l1.gaveUp = false;
    l1.wonExact = false;
    l1.guessCount = 0;
    l1.finishElapsedSeconds = 0;
    this.guessesByLane = [[], []];

    this.startElapsedTicker();
    this.broadcastPatch();
  }

  private checkRoundComplete(): void {
    if (this.state.mode === 'singleplayer') {
      if (this.state.lane0.finished) this.finishRound();
      return;
    }
    if (this.state.lane0.finished && this.state.lane1.finished) {
      this.finishRound();
    }
  }

  private finishRound(): void {
    this.clearTick();
    if (!this.targetCar) return;
    this.state.phase = 'finished';
    this.state.revealTargetJson = JSON.stringify(this.targetCar);
    this.state.resultsJson = JSON.stringify(this.computeResults());
    this.broadcastPatch();
  }

  private computeResults(): Record<string, unknown> {
    const l0 = this.state.lane0;
    const l1 = this.state.lane1;
    const g0 = l0.guessCount;
    const g1 = l1.guessCount;
    const t0 = l0.finishElapsedSeconds;
    const t1 = l1.finishElapsedSeconds;

    if (this.state.mode === 'singleplayer') {
      return {
        mode: 'singleplayer',
        lane0: { time: t0, guesses: g0, gaveUp: l0.gaveUp, wonExact: l0.wonExact },
      };
    }

    let winnerLane: 0 | 1 | -1 = -1;
    if (l0.wonExact && !l1.wonExact) winnerLane = 0;
    else if (!l0.wonExact && l1.wonExact) winnerLane = 1;
    else if (l0.wonExact && l1.wonExact) {
      if (t0 < t1) winnerLane = 0;
      else if (t1 < t0) winnerLane = 1;
      else {
        if (g0 < g1) winnerLane = 0;
        else if (g1 < g0) winnerLane = 1;
        else winnerLane = -1;
      }
    } else {
      if (g0 < g1) winnerLane = 0;
      else if (g1 < g0) winnerLane = 1;
      else winnerLane = -1;
    }

    return {
      mode: 'multiplayer',
      winnerLane,
      lane0: { time: t0, guesses: g0, gaveUp: l0.gaveUp, wonExact: l0.wonExact },
      lane1: { time: t1, guesses: g1, gaveUp: l1.gaveUp, wonExact: l1.wonExact },
    };
  }

  private broadcastGuessToSpectators(lane: 0 | 1, guess: Guess): void {
    this.clients.forEach((c) => {
      if (this.spectatorSessions.has(String(c.sessionId))) {
        c.send('spectator_guess', { lane, guess });
      }
    });
  }

  private sendSpectatorSnapshots(client: Client): void {
    client.send('spectator_snapshot', {
      lane0: this.guessesByLane[0],
      lane1: this.guessesByLane[1],
      phase: this.state.phase,
    });
  }
}
