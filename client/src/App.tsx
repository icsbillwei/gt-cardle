import { useState, type ReactNode } from 'react';
import { Navbar } from './components/Navbar';
import { GameHeader } from './components/GameHeader';
import { SearchBar } from './components/SearchBar';
import { GuessGrid } from './components/GuessGrid';
import { SettingsModal } from './components/SettingsModal';
import { RevealAnswer } from './components/RevealAnswer';
import { useGtGuessr } from './hooks/useGtGuessr';
import { Loader2, Eye, Copy, Check, Users, Play } from 'lucide-react';
import type { CarTypeFilter } from './types';

const FILTER_OPTIONS: { value: CarTypeFilter; label: string }[] = [
  { value: 'Road', label: 'Road' },
  { value: 'Race', label: 'Race' },
  { value: 'Tuner', label: 'Tuner' },
  { value: 'All', label: 'All' },
];

function App() {
  const [showSettings, setShowSettings] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [gameSearch, setGameSearch] = useState('');

  const g = useGtGuessr();

  const bgStyle = {
    backgroundImage: 'url(/bg.png)',
    backgroundSize: 'cover' as const,
    backgroundPosition: 'center' as const,
    backgroundRepeat: 'no-repeat' as const,
    backgroundAttachment: 'fixed' as const,
  };

  if (g.csvLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={bgStyle}>
        <div className="text-center glass rounded-xl p-8">
          <Loader2 className="w-12 h-12 text-blue-400 animate-spin mx-auto mb-4" />
          <p className="text-white/60 text-lg">Loading car database...</p>
        </div>
      </div>
    );
  }

  if (g.csvError) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={bgStyle}>
        <div className="text-center max-w-md px-4 glass rounded-xl p-8">
          <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-red-400 text-2xl">!</span>
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Failed to load car data</h2>
          <p className="text-white/60">{g.csvError}</p>
        </div>
      </div>
    );
  }

  const canEditSettings =
    g.isHost &&
    !g.isSpectator &&
    (g.mode === 'singleplayer' || g.phase === 'lobby' || g.phase === 'readyCheck');

  const isGamePlaying = g.phase === 'playing';

  const copyRoomCode = async () => {
    if (!g.roomCode) return;
    try {
      await navigator.clipboard.writeText(g.roomCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      /* ignore */
    }
  };

  const MenuImageButton = ({
    label,
    bgSrc,
    onClick,
    disabled,
    icon,
    className,
  }: {
    label: string;
    bgSrc: string;
    onClick: () => void;
    disabled?: boolean;
    icon?: ReactNode;
    className?: string;
  }) => (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={[
        'menu-image-button',
        disabled ? 'opacity-40 cursor-not-allowed' : 'hover:brightness-110 active:brightness-95',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ backgroundImage: `url(${bgSrc})` }}
    >
      <span className="menu-image-button__content">
        {icon ? <span className="menu-image-button__icon">{icon}</span> : null}
        <span className="menu-image-button__label">{label}</span>
      </span>
    </button>
  );

  const renderMenu = () => (
    <main className="pt-24 pb-12 px-4">
      <div className="max-w-2xl mx-auto space-y-5">
        {/* Primary play section */}
        <div className="glass rounded-xl p-8 space-y-6">
          {g.connectionError && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
              {g.connectionError}
            </div>
          )}

          <MenuImageButton
            label="Singleplayer Play"
            bgSrc="/singleplayer-button.png"
            disabled={g.connecting}
            onClick={() => void g.startSolo()}
            icon={
              g.connecting ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Play className="w-5 h-5" />
              )
            }
          />

          {/* Car filter segmented control */}
          <div className="space-y-2">
            <p className="text-xs text-white/40 uppercase tracking-wider text-center">Car pool</p>
            <div className="flex rounded-lg overflow-hidden border border-white/10">
              {FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => g.updateLocalCarFilter(opt.value)}
                  className={`flex-1 py-2 text-sm font-medium transition-colors ${
                    g.localCarFilter === opt.value
                      ? 'bg-blue-600 text-white'
                      : 'bg-white/5 text-white/50 hover:bg-white/10 hover:text-white/70'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Multiplayer section - always open */}
        <div className="glass rounded-xl overflow-hidden">
          <div className="w-full px-6 py-4 flex items-center justify-between text-white/70">
            <span className="flex items-center gap-2 font-semibold text-sm">
              <Users className="w-4 h-4" />
              Multiplayer
            </span>
          </div>

          <div className="px-6 pb-5 space-y-4 border-t border-white/5 pt-4">
            <div className="space-y-1.5">
              <label className="text-xs text-white/40 uppercase tracking-wider">Display name</label>
              <input
                value={g.displayName}
                onChange={(e) => g.setDisplayName(e.target.value)}
                className="w-full px-4 py-2 bg-black/40 border border-white/10 rounded-lg text-white
                           placeholder:text-white/20 focus:outline-none focus:border-blue-500/50"
              />
            </div>

            <MenuImageButton
              label="Create Multiplayer Room"
              bgSrc="/mp-room-button.png"
              disabled={g.connecting}
              onClick={() => void g.createMultiplayer()}
            />

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-white/10" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-gray-900/80 px-3 text-xs text-white/30 uppercase">or join</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-white/40 uppercase tracking-wider">Room code</label>
              <input
                value={g.joinCode}
                onChange={(e) => g.setJoinCode(e.target.value.toUpperCase())}
                placeholder="ABC123"
                className="w-full px-4 py-2 bg-black/40 border border-white/10 rounded-lg text-white
                           font-mono uppercase placeholder:text-white/20 focus:outline-none focus:border-blue-500/50"
              />
            </div>

            <div className="space-y-2">
              <MenuImageButton
                label="Join Multiplayer"
                bgSrc="/mp-join-button.png"
                disabled={g.connecting}
                onClick={() => void g.joinMultiplayer()}
              />
              <button
                type="button"
                disabled={g.connecting}
                onClick={() => void g.spectateRoom()}
                className="w-full py-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-white/70
                           hover:text-white font-semibold text-sm disabled:opacity-40 transition-colors"
              >
                Spectate
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );

  const renderLobby = () => {
    const myReady =
      g.myLane === 0 ? g.state?.lane0.ready : g.myLane === 1 ? g.state?.lane1.ready : false;
    const l0 = g.state?.lane0;
    const l1 = g.state?.lane1;
    const p2Present = !!l1?.sessionId;
    const isHostP1 = g.state?.hostSessionId === l0?.sessionId;

    const PlayerCard = ({ name, ready, isHost: host, empty }: {
      name: string; ready: boolean; isHost: boolean; empty?: boolean;
    }) => (
      <div className={`flex-1 rounded-xl p-5 border transition-colors ${
        empty
          ? 'border-dashed border-white/10 bg-white/[0.02]'
          : ready
            ? 'border-green-500/30 bg-green-500/5'
            : 'border-white/10 bg-white/5'
      }`}>
        {empty ? (
          <div className="text-center py-4">
            <div className="w-10 h-10 rounded-full bg-white/5 mx-auto mb-3 flex items-center justify-center">
              <Users className="w-5 h-5 text-white/20" />
            </div>
            <p className="text-white/30 text-sm">Waiting for opponent...</p>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2 mb-3">
              <div className={`w-2.5 h-2.5 rounded-full ${ready ? 'bg-green-400' : 'bg-white/20'}`} />
              <span className="text-white font-semibold truncate">{name}</span>
              {host && (
                <span className="text-[10px] uppercase tracking-wider bg-blue-500/20 text-blue-300 px-1.5 py-0.5 rounded font-medium">
                  Host
                </span>
              )}
            </div>
            <p className={`text-xs ${ready ? 'text-green-400/80' : 'text-white/30'}`}>
              {ready ? 'Ready' : 'Not ready'}
            </p>
          </>
        )}
      </div>
    );

    return (
      <main className="pt-24 pb-12 px-4">
        <div className="max-w-lg mx-auto space-y-4">
          {/* Room code header */}
          {g.roomCode && (
            <div className="glass rounded-xl p-5">
              <p className="text-xs text-white/40 uppercase tracking-wider text-center mb-2">Room Code</p>
              <div className="flex gap-2 items-center justify-center">
                <code className="text-3xl font-mono tracking-[0.3em] text-white font-bold">
                  {g.roomCode}
                </code>
                <button
                  type="button"
                  onClick={() => void copyRoomCode()}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white/60 hover:text-white transition-colors"
                >
                  {copiedCode ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-xs text-white/30 text-center mt-2">Share this code with your opponent</p>
            </div>
          )}

          {g.datasetMismatch && (
            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-200 text-sm">
              Your car list may be out of date. Refresh after redeploying.
            </div>
          )}

          {/* Player cards */}
          <div className="flex gap-3">
            <PlayerCard
              name={l0?.displayName || 'Player 1'}
              ready={!!l0?.ready}
              isHost={!!isHostP1}
            />
            <PlayerCard
              name={l1?.displayName || 'Player 2'}
              ready={!!l1?.ready}
              isHost={!isHostP1 && p2Present}
              empty={!p2Present}
            />
          </div>

          {/* Car pool selector (host only) */}
          {g.isHost && (
            <div className="glass rounded-xl p-5 space-y-2">
              <p className="text-xs text-white/40 uppercase tracking-wider text-center">Car pool</p>
              <div className="flex rounded-lg overflow-hidden border border-white/10">
                {FILTER_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => g.applyCarFilter(opt.value)}
                    className={`flex-1 py-2 text-sm font-medium transition-colors ${
                      g.carTypeFilter === opt.value
                        ? 'bg-blue-600 text-white'
                        : 'bg-white/5 text-white/50 hover:bg-white/10 hover:text-white/70'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="glass rounded-xl p-5 flex items-center justify-between">
            <button
              type="button"
              onClick={() => g.setReady(!myReady)}
              className={`px-8 py-3 rounded-lg font-semibold text-sm transition-colors ${
                myReady
                  ? 'bg-amber-600 hover:bg-amber-500 text-white'
                  : 'bg-green-600 hover:bg-green-500 text-white'
              }`}
            >
              {myReady ? 'Unready' : 'Ready Up'}
            </button>

            <button
              type="button"
              onClick={() => void g.leaveRoom()}
              className="px-5 py-3 rounded-lg bg-white/5 hover:bg-white/10 text-white/50
                         hover:text-white text-sm transition-colors"
            >
              Leave
            </button>
          </div>
        </div>
      </main>
    );
  };

  const renderSpectatorLobby = () => (
    <main className="pt-24 pb-12 px-4">
      <div className="max-w-xl mx-auto glass rounded-xl p-8 space-y-4">
        <h2 className="text-xl font-bold text-white">Spectating</h2>
        <p className="text-white/60 text-sm">
          Room {g.roomCode || '…'} · You will see both boards once the match starts.
        </p>
        <button
          type="button"
          onClick={() => void g.leaveRoom()}
          className="px-6 py-3 rounded-lg bg-white/10 hover:bg-white/20 text-white"
        >
          Leave
        </button>
      </div>
    </main>
  );

  const renderGame = () => {
    const isSolo = g.mode === 'singleplayer';
    const showOpp =
      !isSolo && g.opponentGuessCount != null && g.myLane !== null;
    const myFinished =
      g.myLane === 0
        ? !!g.state?.lane0.finished
        : g.myLane === 1
          ? !!g.state?.lane1.finished
          : false;
    const soloFinished = isSolo && myFinished;
    const counting = g.countdown !== null;
    const gameActive = isGamePlaying && !myFinished && !counting;
    return (
      <main className="pt-24 pb-12 px-4">
        {/* Countdown overlay */}
        {counting && (
          <div className="fixed inset-0 z-40 flex items-center justify-center pointer-events-none">
            <span
              key={g.countdown}
              className="countdown-number text-[12rem] font-black text-white leading-none select-none"
              style={{ textShadow: '0 0 60px rgba(59,130,246,0.8), 0 0 120px rgba(59,130,246,0.4)' }}
            >
              {g.countdown}
            </span>
          </div>
        )}

        <div className="max-w-6xl mx-auto">
          <GameHeader
            timeElapsed={g.formattedTime}
            tries={g.tries}
            isWon={g.isWon}
            isRevealed={g.isRevealed}
            opponentTries={showOpp ? g.opponentGuessCount : null}
            opponentLabel={
              showOpp ? `${g.opponentDisplayName || 'Opponent'} (guesses)` : undefined
            }
          />

          <div className="mb-8 space-y-4">
            <SearchBar
              cars={g.filteredCars}
              searchQuery={gameSearch}
              setSearchQuery={setGameSearch}
              onSelectCar={(car) => {
                g.submitGuess(car);
                setGameSearch('');
              }}
              disabled={!gameActive}
            />

            {gameActive && g.myGuesses.length > 0 && (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => g.giveUp()}
                  className="flex items-center space-x-2 px-6 py-3 bg-amber-400/10 hover:bg-amber-500/80 
                             text-gray-300 font-bold rounded-lg transition-all duration-200
                             border border-amber-500/10 hover:border-amber-400/50
                             shadow-lg shadow-amber-900/20"
                >
                  <Eye className="w-5 h-5" />
                  <span>Give up</span>
                </button>
              </div>
            )}
          </div>

          <div className="glass rounded-xl p-4 md:p-6">
            <GuessGrid guesses={g.myGuesses} />
          </div>

          {/* Solo inline results */}
          {soloFinished && g.targetCar && (
            <div className="mt-6 space-y-4">
              <RevealAnswer targetCar={g.targetCar} />
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => g.restartRound()}
                  className="px-8 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white
                             font-semibold transition-colors shadow-lg shadow-blue-600/20"
                >
                  Play Again
                </button>
              </div>
            </div>
          )}

          {/* Multiplayer: waiting for opponent after finishing */}
          {!isSolo && myFinished && isGamePlaying && (
            <div className="mt-6 glass rounded-xl p-6 text-center space-y-2">
              <Loader2 className="w-6 h-6 text-blue-400 animate-spin mx-auto" />
              <p className="text-white/70 font-semibold">
                {g.isWon ? 'You got it!' : 'Round over for you'}
              </p>
              <p className="text-white/40 text-sm">
                Waiting for {g.opponentDisplayName || 'opponent'} to finish...
              </p>
            </div>
          )}

          <footer className="mt-12 italic text-center text-white/30 text-sm">
            <p>By Speedyboi • Not affiliated with Polyphony Digital</p>
          </footer>
        </div>
      </main>
    );
  };

  const renderSpectating = () => (
    <main className="pt-24 pb-12 px-4">
      <div className="max-w-6xl mx-auto space-y-4">
        <div className="glass rounded-xl p-4 flex flex-wrap justify-between items-center gap-4">
          <div>
            <p className="text-white/50 text-xs uppercase">Spectating</p>
            <p className="text-white font-mono text-lg">{g.roomCode}</p>
          </div>
          <p className="text-white/60 text-md">
            Elapsed - <span className="font-bold">{g.formattedTime}</span>
          </p>
          <button
            type="button"
            onClick={() => void g.leaveRoom()}
            className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-sm"
          >
            Leave
          </button>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <div className="glass rounded-xl p-4">
            <h3 className="text-white font-bold mb-2">
              {g.state?.lane0.displayName || 'Player 1'}
            </h3>
            <GuessGrid guesses={g.specGuesses[0]} />
          </div>
          <div className="glass rounded-xl p-4">
            <h3 className="text-white font-bold mb-2">
              {g.state?.lane1.displayName || 'Player 2'}
            </h3>
            <GuessGrid guesses={g.specGuesses[1]} />
          </div>
        </div>

        {g.phase === 'finished' && g.targetCar && (
          <RevealAnswer targetCar={g.targetCar} />
        )}
      </div>
    </main>
  );

  const renderResults = () => {
    const winnerLane = g.results?.winnerLane;
    const winText =
      g.mode === 'singleplayer'
        ? g.isWon
          ? 'You got it!'
          : 'Round over'
        : winnerLane === -1
          ? "It's a draw"
          : winnerLane === 0
            ? `${g.state?.lane0.displayName} wins`
            : `${g.state?.lane1.displayName} wins`;

    return (
      <main className="pt-24 pb-12 px-4">
        <div className="mx-auto glass rounded-xl p-8 space-y-6 text-center">
          <h2 className="text-2xl font-bold text-white">{winText}</h2>
          {g.targetCar && <RevealAnswer targetCar={g.targetCar} />}
          <div className="flex flex-wrap gap-3 justify-center">
            <button
              type="button"
              onClick={() => g.restartRound()}
              className="px-6 py-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold"
            >
              Play again
            </button>
            <button
              type="button"
              onClick={() => void g.leaveRoom()}
              className="px-6 py-3 rounded-lg bg-white/10 hover:bg-white/20 text-white"
            >
              Back to menu
            </button>
          </div>
        </div>
      </main>
    );
  };

  let body: ReactNode;
  if (g.screen === 'menu') body = renderMenu();
  else if (g.screen === 'lobby') body = renderLobby();
  else if (g.screen === 'spectating' && (g.phase === 'lobby' || g.phase === 'readyCheck'))
    body = renderSpectatorLobby();
  else if (g.screen === 'spectating') body = renderSpectating();
  else if (g.screen === 'game') body = renderGame();
  else if (g.screen === 'results') body = renderResults();
  else body = renderMenu();

  return (
    <div className="min-h-screen" style={bgStyle}>
      <Navbar
        settingsEnabled={!!g.room && !g.isSpectator}
        onSettingsClick={() => setShowSettings(true)}
        showHome={!!g.room}
        onHomeClick={() => void g.leaveRoom()}
      />
      {body}

      <SettingsModal
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
        carTypeFilter={g.carTypeFilter}
        onApply={(filter) => g.applyCarFilter(filter)}
        canEdit={canEditSettings}
        willRestart={g.mode === 'singleplayer' && g.phase === 'playing'}
      />
    </div>
  );
}

export default App;
