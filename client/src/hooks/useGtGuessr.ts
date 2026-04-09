import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Papa from 'papaparse';
import { Client, Room } from 'colyseus.js';
import {
  GameRoomState,
  type Car,
  type CarTypeFilter,
  type Guess,
  carsFromParseResult,
  filterCars,
  hashDatasetVersion,
  type ParsedRow,
} from '@gtguessr/shared';
import { getColyseusHttpBase, getColyseusWsUrl } from '../lib/colyseusEndpoint';

const CSV_URL = '/gt6_year_updated.csv';

export type FlowScreen = 'menu' | 'lobby' | 'game' | 'results' | 'spectating';

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

export function useGtGuessr() {
  const clientRef = useRef<Client | null>(null);
  const [room, setRoom] = useState<Room<GameRoomState> | null>(null);
  const [screen, setScreen] = useState<FlowScreen>('menu');
  const [isSpectator, setIsSpectator] = useState(false);

  const [displayName, setDisplayName] = useState(() => {
    try {
      return localStorage.getItem('gtguessr_display_name') || 'Player';
    } catch {
      return 'Player';
    }
  });
  const [joinCode, setJoinCode] = useState('');
  const [localCarFilter, setLocalCarFilter] = useState<CarTypeFilter>(() => {
    try {
      const saved = localStorage.getItem('gtguessr_car_filter');
      if (saved && ['Road', 'Race', 'Tuner', 'All'].includes(saved)) return saved as CarTypeFilter;
    } catch { /* ignore */ }
    return 'Road';
  });

  const [allCars, setAllCars] = useState<Car[]>([]);
  const [csvLoading, setCsvLoading] = useState(true);
  const [csvError, setCsvError] = useState<string | null>(null);
  const [clientCsvVersion, setClientCsvVersion] = useState('');

  const [stateVersion, setStateVersion] = useState(0);
  const bump = useCallback(() => setStateVersion((v) => v + 1), []);

  const [myGuesses, setMyGuesses] = useState<Guess[]>([]);
  const [specGuesses, setSpecGuesses] = useState<[Guess[], Guess[]]>([[], []]);

  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);

  const prevPhaseRef = useRef<string>('');
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const getClient = useCallback(() => {
    if (!clientRef.current) {
      clientRef.current = new Client(getColyseusWsUrl());
    }
    return clientRef.current;
  }, []);

  useEffect(() => {
    setCsvLoading(true);
    fetch(CSV_URL)
      .then((r) => {
        if (!r.ok) throw new Error(r.statusText);
        return r.text();
      })
      .then((text) => {
        setClientCsvVersion(hashDatasetVersion(text));
        const results = Papa.parse<ParsedRow>(text, {
          header: true,
          skipEmptyLines: true,
        });
        setAllCars(carsFromParseResult(results));
        setCsvLoading(false);
      })
      .catch((e) => {
        setCsvError(e instanceof Error ? e.message : String(e));
        setCsvLoading(false);
      });
  }, []);

  const leaveRoom = useCallback(async () => {
    const r = room;
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setCountdown(null);
    setRoom(null);
    setIsSpectator(false);
    setMyGuesses([]);
    setSpecGuesses([[], []]);
    setScreen('menu');
    setConnectionError(null);
    if (r) {
      try {
        await r.leave(true);
      } catch {
        /* ignore */
      }
    }
  }, [room]);

  useEffect(() => {
    if (!room) return;

    room.onStateChange(bump);

    const onLeaveCb = (code: number) => {
      if (code !== 1000) {
        setConnectionError('Disconnected from game server');
      }
      setRoom(null);
      setScreen('menu');
      setIsSpectator(false);
    };
    room.onLeave(onLeaveCb);

    const onErrCb = (_code: number, msg?: string) => {
      setConnectionError(msg || 'Connection error');
    };
    room.onError(onErrCb);

    const unGuess = room.onMessage(
      'guess_result',
      (msg: { lane: number; guess: Guess }) => {
        void msg.lane;
        setMyGuesses((prev) => [msg.guess, ...prev]);
      }
    );

    const unSnap = room.onMessage(
      'guesses_snapshot',
      (msg: { guesses: Guess[] }) => {
        setMyGuesses(msg.guesses ?? []);
      }
    );

    const unSpec = room.onMessage(
      'spectator_guess',
      (msg: { lane: 0 | 1; guess: Guess }) => {
        setSpecGuesses((prev) => {
          const next: [Guess[], Guess[]] = [[...prev[0]], [...prev[1]]];
          next[msg.lane] = [msg.guess, ...next[msg.lane]];
          return next;
        });
      }
    );

    const unSpecSnap = room.onMessage(
      'spectator_snapshot',
      (msg: { lane0?: Guess[]; lane1?: Guess[] }) => {
        setSpecGuesses([msg.lane0 ?? [], msg.lane1 ?? []]);
      }
    );

    return () => {
      room.onStateChange.remove(bump);
      room.onLeave.remove(onLeaveCb);
      room.onError.remove(onErrCb);
      unGuess();
      unSnap();
      unSpec();
      unSpecSnap();
    };
  }, [room, bump]);

  const startCountdown = useCallback(() => {
    if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
    setCountdown(3);
    let n = 3;
    countdownTimerRef.current = setInterval(() => {
      n -= 1;
      if (n <= 0) {
        clearInterval(countdownTimerRef.current!);
        countdownTimerRef.current = null;
        setCountdown(null);
      } else {
        setCountdown(n);
      }
    }, 1000);
  }, []);

  useEffect(() => {
    if (!room) return;
    const phase = room.state.phase;
    const wasNotPlaying = prevPhaseRef.current !== 'playing';
    if (prevPhaseRef.current === 'finished' && phase === 'readyCheck') {
      setMyGuesses([]);
      setSpecGuesses([[], []]);
    }
    prevPhaseRef.current = phase;

    const isSolo = room.state.mode === 'singleplayer';
    if (phase === 'lobby' || phase === 'readyCheck') {
      setScreen(isSpectator ? 'spectating' : isSolo ? 'game' : 'lobby');
    } else if (phase === 'playing') {
      if (wasNotPlaying) startCountdown();
      setScreen(isSpectator ? 'spectating' : 'game');
    } else if (phase === 'finished') {
      if (countdownTimerRef.current) {
        clearInterval(countdownTimerRef.current);
        countdownTimerRef.current = null;
        setCountdown(null);
      }
      setScreen(isSpectator ? 'spectating' : isSolo ? 'game' : 'results');
    }
  }, [room, stateVersion, isSpectator, startCountdown]);

  const startSolo = useCallback(async () => {
    setConnecting(true);
    setConnectionError(null);
    try {
      try {
        localStorage.setItem('gtguessr_display_name', displayName);
      } catch {
        /* ignore */
      }
      const c = getClient();
      const r = await c.create(
        'game',
        { mode: 'singleplayer', displayName, carTypeFilter: localCarFilter },
        GameRoomState
      );
      setMyGuesses([]);
      prevPhaseRef.current = '';
      setRoom(r);
      setIsSpectator(false);
      r.send('set_ready', { ready: true });
      setScreen('game');
    } catch (e) {
      setConnectionError(e instanceof Error ? e.message : String(e));
    } finally {
      setConnecting(false);
    }
  }, [displayName, getClient, localCarFilter]);

  const createMultiplayer = useCallback(async () => {
    setConnecting(true);
    setConnectionError(null);
    try {
      try {
        localStorage.setItem('gtguessr_display_name', displayName);
      } catch {
        /* ignore */
      }
      const c = getClient();
      const r = await c.create(
        'game',
        { mode: 'multiplayer', displayName, carTypeFilter: localCarFilter },
        GameRoomState
      );
      setMyGuesses([]);
      prevPhaseRef.current = '';
      setRoom(r);
      setIsSpectator(false);
      setScreen('lobby');
    } catch (e) {
      setConnectionError(e instanceof Error ? e.message : String(e));
    } finally {
      setConnecting(false);
    }
  }, [displayName, getClient, localCarFilter]);

  const joinMultiplayer = useCallback(async () => {
    const code = joinCode.trim().toUpperCase();
    if (!code) {
      setConnectionError('Enter a room code');
      return;
    }
    setConnecting(true);
    setConnectionError(null);
    try {
      try {
        localStorage.setItem('gtguessr_display_name', displayName);
      } catch {
        /* ignore */
      }
      const base = getColyseusHttpBase();
      const res = await fetch(`${base}/resolve-room/${encodeURIComponent(code)}`);
      if (!res.ok) {
        throw new Error('Room not found');
      }
      const { roomId } = (await res.json()) as { roomId: string };
      const c = getClient();
      const r = await c.joinById(
        roomId,
        { displayName, spectator: false },
        GameRoomState
      );
      setMyGuesses([]);
      prevPhaseRef.current = '';
      setRoom(r);
      setIsSpectator(false);
    } catch (e) {
      setConnectionError(e instanceof Error ? e.message : String(e));
    } finally {
      setConnecting(false);
    }
  }, [displayName, joinCode, getClient]);

  const spectateRoom = useCallback(async () => {
    const code = joinCode.trim().toUpperCase();
    if (!code) {
      setConnectionError('Enter a room code');
      return;
    }
    setConnecting(true);
    setConnectionError(null);
    try {
      const base = getColyseusHttpBase();
      const res = await fetch(`${base}/resolve-room/${encodeURIComponent(code)}`);
      if (!res.ok) {
        throw new Error('Room not found');
      }
      const { roomId } = (await res.json()) as { roomId: string };
      const c = getClient();
      const r = await c.joinById(
        roomId,
        { displayName: 'Spectator', spectator: true },
        GameRoomState
      );
      setSpecGuesses([[], []]);
      prevPhaseRef.current = '';
      setRoom(r);
      setIsSpectator(true);
      setScreen('spectating');
    } catch (e) {
      setConnectionError(e instanceof Error ? e.message : String(e));
    } finally {
      setConnecting(false);
    }
  }, [joinCode, getClient]);

  const setReady = useCallback(
    (ready: boolean) => {
      room?.send('set_ready', { ready });
    },
    [room]
  );

  const submitGuess = useCallback(
    (car: Car) => {
      room?.send('guess', { carId: car.id });
    },
    [room]
  );

  const giveUp = useCallback(() => {
    room?.send('give_up', {});
  }, [room]);

  const restartRound = useCallback(() => {
    if (!room) return;
    room.send('restart', {});
    if (room.state.mode === 'singleplayer') {
      room.send('set_ready', { ready: true });
    }
  }, [room]);

  const updateLocalCarFilter = useCallback((filter: CarTypeFilter) => {
    setLocalCarFilter(filter);
    try { localStorage.setItem('gtguessr_car_filter', filter); } catch { /* ignore */ }
  }, []);

  const applyCarFilter = useCallback(
    (filter: CarTypeFilter) => {
      room?.send('set_settings', { carTypeFilter: filter });
    },
    [room]
  );

  const state = room?.state;

  const myLane = useMemo(() => {
    void stateVersion;
    if (!room || !state) return null;
    const sid = String(room.sessionId ?? '');
    const s0 = String(state.lane0.sessionId ?? '');
    const s1 = String(state.lane1.sessionId ?? '');
    if (s0 === sid) return 0 as const;
    if (s1 === sid) return 1 as const;
    if (state.mode === 'singleplayer' && s0 && !s1) {
      return 0 as const;
    }
    return null;
  }, [room, state, stateVersion]);

  const filteredCars = useMemo(() => {
    void stateVersion;
    const f = (state?.carTypeFilter as CarTypeFilter) || 'Road';
    return filterCars(allCars, f);
  }, [allCars, state?.carTypeFilter, stateVersion]);

  const datasetMismatch = useMemo(() => {
    void stateVersion;
    if (!state?.datasetVersion || !clientCsvVersion) return false;
    return state.datasetVersion !== clientCsvVersion;
  }, [state?.datasetVersion, clientCsvVersion, stateVersion]);

  const myLaneState = myLane === null ? null : myLane === 0 ? state?.lane0 : state?.lane1;
  const oppLaneState =
    state?.mode === 'multiplayer' && myLane !== null
      ? myLane === 0
        ? state.lane1
        : state.lane0
      : null;

  const formattedTime = formatTime(state?.serverElapsedSeconds ?? 0);
  const tries = myLaneState?.guessCount ?? myGuesses.length;
  const isWon = !!(myLaneState?.finished && myLaneState.wonExact);
  const isRevealed = !!(myLaneState?.finished && myLaneState.gaveUp);

  const targetCar: Car | null = useMemo(() => {
    void stateVersion;
    if (!state?.revealTargetJson) return null;
    try {
      return JSON.parse(state.revealTargetJson) as Car;
    } catch {
      return null;
    }
  }, [state?.revealTargetJson, stateVersion]);

  const results = useMemo(() => {
    void stateVersion;
    if (!state?.resultsJson) return null;
    try {
      return JSON.parse(state.resultsJson) as Record<string, unknown>;
    } catch {
      return null;
    }
  }, [state?.resultsJson, stateVersion]);

  const isHost = !!(
    state &&
    room &&
    String(state.hostSessionId ?? '') === String(room.sessionId ?? '')
  );

  return {
    allCars,
    filteredCars,
    csvLoading,
    csvError,
    datasetMismatch,

    room,
    screen,
    isSpectator,
    connectionError,
    connecting,
    leaveRoom,

    displayName,
    setDisplayName,
    joinCode,
    setJoinCode,

    startSolo,
    createMultiplayer,
    joinMultiplayer,
    spectateRoom,
    setReady,
    submitGuess,
    giveUp,
    restartRound,
    applyCarFilter,

    state,
    stateVersion,
    myLane,
    myGuesses,
    specGuesses,
    formattedTime,
    tries,
    isWon,
    isRevealed,
    targetCar,
    results,
    isHost,
    opponentGuessCount: oppLaneState?.guessCount ?? null,
    opponentFinished: oppLaneState?.finished ?? false,
    opponentDisplayName:
      myLane === 0 ? state?.lane1.displayName : state?.lane0.displayName,
    roomCode: state?.roomCode ?? '',
    phase: state?.phase ?? '',
    mode: state?.mode ?? '',
    carTypeFilter: (state?.carTypeFilter as CarTypeFilter) || 'Road',
    localCarFilter,
    updateLocalCarFilter,
    countdown,
  };
}
