import React, { useEffect, useState } from 'react';
import {
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  Code2,
  Coins,
  Cpu,
  Crosshair,
  Crown,
  Eye,
  Flame,
  Heart,
  Lock,
  Maximize2,
  Minimize2,
  Pause,
  RotateCcw,
  Shield,
  Skull,
  Smartphone,
  Sparkles,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  Wifi,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { AI_BEHAVIOR_CLASSES, MOUNTAIN_BOSSES, getMountainBoss } from '../game/ai';
import { RIDES, canUnlockRide } from '../game/physics';
import {
  MOUNTAIN_CHALLENGES,
  RIDER_OUTFITS,
  TEST_FREE_ALL_MODE,
  formatCurrencyCount,
} from '../game/progression';
import { TouchControlState } from '../game/SlidewildScene';
import { COURSE_LENGTH } from '../game/terrain';
import { getAchievementCatalog, getPlayerLevel, type CareerProgress } from '../game/campaign';
import {
  DIFFICULTY_TIER_ORDER,
  DIFFICULTY_TIERS,
  getDifficultyTierDef,
  getNextLockedDifficultyTier,
  isDifficultyTierUnlocked,
} from '../game/difficulty';
import {
  AtmosphereMode,
  BossId,
  DifficultyTierId,
  EvolutionLevel,
  GameSettings,
  GameState,
  GraphicsQuality,
  HudSnapshot,
  RaceMode,
  RideId,
  RiderOutfitId,
  RunSummary,
  SnowdownCareerStats,
  SnowdownHudSnapshot,
  SnowdownMatchResult,
  TouchLayoutMode,
} from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface GameHudProps {
  gameState: GameState;
  rideId: RideId;
  unlockedRides: RideId[];
  rideLevels: Record<RideId, EvolutionLevel>;
  selectedOutfit: RiderOutfitId;
  unlockedOutfits: RiderOutfitId[];
  completedChallenges: string[];
  bossTrophies: string[];
  raceMode: RaceMode;
  difficultyTier: DifficultyTierId;
  career: CareerProgress;
  selectedBossId: BossId;
  challengesOpen: boolean;
  overlayModalOpen?: boolean;
  settings: GameSettings;
  muted: boolean;
  totalCoins: number;
  energyCores: number;
  legendTokens: number;
  bestTime: number | null;
  hud: HudSnapshot;
  runSummary: RunSummary | null;
  snowdownStats: SnowdownCareerStats;
  snowdownHud: SnowdownHudSnapshot;
  snowdownResult: SnowdownMatchResult | null;
  showTouchControls: boolean;
  touchControlsRef: React.MutableRefObject<TouchControlState>;
  onSelectRide: (id: RideId) => void;
  onSelectOutfit: (id: RiderOutfitId) => void;
  onSelectRaceMode: (mode: RaceMode) => void;
  onSelectDifficulty: (tier: DifficultyTierId) => void;
  onToggleAutoAscend: () => void;
  onSelectBoss: (id: BossId) => void;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onToggleChallenges: () => void;
  onOpenGarage: () => void;
  onOpenSnowdownLobby: () => void;
  onStartGame: () => void;
  onPauseToggle: () => void;
  onRestartRun: () => void;
  onReturnToTitle: () => void;
  onToggleMute: () => void;
  onToggleTouchControls: () => void;
  onOpenUnityKit: () => void;
  onOpenCampaign: () => void;
}

const ATMOSPHERE_OPTIONS: { id: AtmosphereMode; label: string }[] = [
  { id: 'morning', label: 'Morning' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'twilight', label: 'Twilight' },
];

export function formatRunTime(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec - mins * 60;
  const whole = Math.floor(rem);
  const tenths = Math.floor((rem - whole) * 10);
  return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${tenths}`;
}

export function formatPlaceOrdinal(place: number): string {
  if (place === 1) return '1st';
  if (place === 2) return '2nd';
  if (place === 3) return '3rd';
  return `${place}th`;
}

export const GameHud: React.FC<GameHudProps> = ({
  gameState,
  rideId,
  unlockedRides,
  rideLevels,
  selectedOutfit,
  unlockedOutfits,
  completedChallenges,
  bossTrophies,
  raceMode,
  difficultyTier,
  career,
  selectedBossId,
  challengesOpen,
  overlayModalOpen = false,
  settings,
  muted,
  totalCoins,
  energyCores,
  legendTokens,
  bestTime,
  hud,
  runSummary,
  snowdownStats,
  snowdownHud,
  snowdownResult,
  showTouchControls,
  touchControlsRef,
  onSelectRide,
  onSelectOutfit,
  onSelectRaceMode,
  onSelectDifficulty,
  onToggleAutoAscend,
  onSelectBoss,
  onUpdateSettings,
  onToggleChallenges,
  onOpenGarage,
  onOpenSnowdownLobby,
  onStartGame,
  onPauseToggle,
  onRestartRun,
  onReturnToTitle,
  onToggleMute,
  onToggleTouchControls,
  onOpenUnityKit,
  onOpenCampaign,
}) => {
  const rideList = Object.values(RIDES);
  const outfitList = Object.values(RIDER_OUTFITS);
  const wallet = { totalCoins, energyCores, legendTokens };
  const difficultyUnlockInput = {
    tierWins: career.tierWins,
    completedEventsCount: career.completedEventIds.length,
    playerLevel: getPlayerLevel(career.xp),
  };
  const activeTierDef = getDifficultyTierDef(difficultyTier);
  const nextLockedTier = getNextLockedDifficultyTier(difficultyUnlockInput);
  const achievementTitleById = Object.fromEntries(getAchievementCatalog().map((item) => [item.id, item.title]));
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const syncFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', syncFs);
    return () => document.removeEventListener('fullscreenchange', syncFs);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen?.();
    } else {
      void document.documentElement.requestFullscreen?.().catch(() => {
        // Ignore browser gesture restriction
      });
    }
  };

  const touchScale = settings.touchScale ?? 1.0;
  const touchOpacity = settings.touchOpacity ?? 0.9;
  const touchLayout: TouchLayoutMode = settings.touchLayout ?? 'standard';
  const leftHanded = touchLayout === 'left_handed';
  const compactTouch = touchLayout === 'compact';

  const formatRideUnlock = (r: (typeof rideList)[number]) => {
    const parts = [`${r.unlockCost}`];
    if (r.unlockCoreCost) parts.push(`${r.unlockCoreCost}C`);
    if (r.unlockTokenCost) parts.push(`${r.unlockTokenCost}T`);
    return parts.join('+');
  };

  const surfaceAccent =
    hud.surface === 'ice'
      ? 'text-cyan-300'
      : hud.surface === 'powder'
        ? 'text-sky-200'
        : hud.surface === 'rock'
          ? 'text-amber-300'
          : 'text-white';

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between">
      {/* TITLE SCREEN */}
      {gameState === 'title' && (
        <div className="relative w-full h-full flex flex-col justify-between p-4 sm:p-6 md:p-9">
          {/* Left-third anchored Title + Garage so right mountain vista stays wide open */}
          {!overlayModalOpen && !challengesOpen && (
          <div className="max-w-lg max-h-[86vh] overflow-y-auto pr-0.5 pointer-events-auto space-y-3 sm:space-y-3.5">
            {/* Custom inline SVG Alpine Crest & Wordmark */}
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <svg
                  viewBox="0 0 48 48"
                  className="w-10 h-10 sm:w-11 sm:h-11 shrink-0 drop-shadow-md"
                  aria-hidden="true"
                >
                  <polygon
                    points="24,4 44,40 4,40"
                    fill="#0f172a"
                    stroke="#f8fafc"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                  <polygon points="24,4 32,20 26,18 22,22 18,17" fill="#f8fafc" />
                  <path
                    d="M12 34 Q24 27 36 34"
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                </svg>
                <div>
                  <h1 className="font-display text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-white hud-text-stroke leading-none">
                    SLIDEWILD
                  </h1>
                  <div className="text-[11px] sm:text-xs font-bold tracking-[0.22em] text-amber-300 hud-text-stroke mt-1">
                    RIDE · WRECK · ROAM
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-900 bg-white/90 px-3 py-1.5 rounded-lg w-fit shadow-sm">
                {TEST_FREE_ALL_MODE && (
                  <span
                    data-testid="title-free-access"
                    className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-extrabold tracking-wide uppercase"
                  >
                    FREE ACCESS
                  </span>
                )}
                <span className="font-mono-tabular font-bold flex items-center gap-1" data-testid="title-coins">
                  <Coins className="w-3.5 h-3.5 text-amber-600" />
                  {formatCurrencyCount(totalCoins)}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular font-bold flex items-center gap-1 text-cyan-800" data-testid="title-cores">
                  <Cpu className="w-3.5 h-3.5" />
                  {formatCurrencyCount(energyCores)}
                </span>
                {(TEST_FREE_ALL_MODE || legendTokens > 0) && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span
                      className="font-mono-tabular font-bold flex items-center gap-1 text-amber-700"
                      data-testid="title-tokens"
                      title="Legend Tokens"
                    >
                      <Crown className="w-3.5 h-3.5" />
                      {formatCurrencyCount(legendTokens)}
                    </span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  {bestTime !== null ? `Best: ${formatRunTime(bestTime)}` : 'No Time Set'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular flex items-center gap-1 text-emerald-700 font-bold">
                  <Trophy className="w-3.5 h-3.5" />
                  {bossTrophies.length}/5 Bosses
                </span>
                <PWAInstallButton compact />
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                  aria-label="Toggle Fullscreen"
                  className="p-1 rounded bg-slate-200 hover:bg-slate-300 text-slate-800"
                >
                  {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* Ride, Race Mode, Bosses, Outfit & Sky Selector */}
            <div className="bg-slate-950/90 border border-slate-700/70 rounded-xl p-3 sm:p-3.5 shadow-xl space-y-2.5">
              {/* Race Mode Toggle: Mountain Pack, Boss Duel & Snowdown: Last Rider */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-800/90">
                <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5 shrink-0">
                  <Swords className="w-3.5 h-3.5 text-amber-400" />
                  Mode
                </span>
                <div className="grid grid-cols-3 gap-1.5 flex-1">
                  <button
                    type="button"
                    data-testid="mode-pack"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectRaceMode('pack');
                    }}
                    className={`py-1 px-2 rounded-lg text-[11px] font-bold border transition-colors ${
                      raceMode === 'pack'
                        ? 'bg-sky-400 text-slate-950 border-sky-200'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                    }`}
                  >
                    Mountain Pack
                  </button>
                  <button
                    type="button"
                    data-testid="mode-boss"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectRaceMode('boss');
                    }}
                    className={`py-1 px-2 rounded-lg text-[11px] font-bold border transition-colors ${
                      raceMode === 'boss'
                        ? 'bg-amber-500 text-slate-950 border-amber-300'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                    }`}
                  >
                    Boss Duel ({bossTrophies.length}/5)
                  </button>
                  <button
                    type="button"
                    data-testid="mode-snowdown"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectRaceMode('snowdown');
                    }}
                    className={`py-1 px-2 rounded-lg text-[11px] font-bold border transition-colors ${
                      raceMode === 'snowdown'
                        ? 'bg-rose-500 text-white border-rose-300'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                    }`}
                  >
                    Snowdown
                  </button>
                </div>
              </div>

              {/* Progressive Difficulty Selector (Standard -> Mid-Range -> Pro -> Hard -> Very Hard) */}
              <div data-testid="difficulty-selector" className="space-y-1.5 pb-2 border-b border-slate-800/90">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                    <span>Difficulty</span>
                    <span
                      className="px-1.5 py-0.5 rounded text-[10px] font-extrabold text-slate-950"
                      style={{ backgroundColor: activeTierDef.badgeHex }}
                    >
                      {activeTierDef.label} · {activeTierDef.rewardMult}x
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onToggleAutoAscend();
                    }}
                    title="Automatically switch to the next difficulty tier when unlocked"
                    className="text-[10px] font-semibold text-slate-400 hover:text-slate-200"
                  >
                    Auto-Tier: {career.autoAscendDifficulty ? 'ON' : 'OFF'}
                  </button>
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {DIFFICULTY_TIER_ORDER.map((tid) => {
                    const tier = DIFFICULTY_TIERS[tid];
                    const unlocked = isDifficultyTierUnlocked(tid, difficultyUnlockInput);
                    const selected = difficultyTier === tid;
                    const shortName =
                      tid === 'standard'
                        ? 'Standard'
                        : tid === 'mid_range'
                          ? 'Mid-Range'
                          : tid === 'pro'
                            ? 'Pro'
                            : tid === 'hard'
                              ? 'Hard'
                              : 'V. Hard';
                    return (
                      <button
                        key={tid}
                        type="button"
                        data-testid={`difficulty-${tid}`}
                        disabled={!unlocked}
                        title={unlocked ? `${tier.shortLabel}: ${tier.tagline}` : `Locked: ${tier.unlockHint}`}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onSelectDifficulty(tid);
                        }}
                        className={`px-1 py-1 rounded-lg border text-center transition-colors ${
                          selected
                            ? 'text-slate-950 font-extrabold border-white/80'
                            : unlocked
                              ? 'bg-slate-900/90 text-slate-200 border-slate-700/80 hover:bg-slate-800'
                              : 'bg-slate-950/70 text-slate-500 border-slate-800/80 cursor-not-allowed opacity-75'
                        }`}
                        style={selected ? { backgroundColor: tier.badgeHex } : undefined}
                      >
                        <div className="text-[10px] font-bold flex items-center justify-center gap-0.5 truncate">
                          {!unlocked && <Lock className="w-2.5 h-2.5 shrink-0" />}
                          <span className="truncate">{shortName}</span>
                        </div>
                        <div
                          className={`text-[9px] font-mono-tabular ${
                            selected ? 'text-slate-900/90 font-extrabold' : 'text-slate-400'
                          }`}
                        >
                          {tier.rewardMult}x
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                  <span className="truncate">{activeTierDef.tagline}</span>
                  {nextLockedTier && (
                    <span className="shrink-0 text-sky-300 font-semibold truncate max-w-[46%]" title={nextLockedTier.unlockHint}>
                      Next: {nextLockedTier.label}
                    </span>
                  )}
                </div>
              </div>

              {raceMode === 'pack' && (
                <div
                  data-testid="pack-title-card"
                  className="rounded-xl bg-sky-950/40 border border-sky-500/45 p-2.5 flex items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-sky-200 flex items-center gap-1.5">
                      <Wifi className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                      MOUNTAIN PACK · DOWNHILL RACE
                    </div>
                    <div className="text-[10px] text-slate-300 mt-0.5 truncate">
                      Solo AI Pack or Local Wi-Fi Race ({snowdownStats.lobbySettings.maxPlayers} Max Riders)
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="open-pack-lobby"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onOpenSnowdownLobby();
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-[11px] shrink-0 shadow"
                  >
                    <Wifi className="w-3.5 h-3.5" />
                    Wi-Fi Lobby
                  </button>
                </div>
              )}

              {raceMode === 'snowdown' && (
                <div
                  data-testid="snowdown-title-card"
                  className="rounded-xl bg-rose-950/35 border border-rose-500/45 p-2.5 flex items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-rose-200 flex items-center gap-1.5">
                      <Skull className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                      SNOWDOWN: LAST RIDER
                    </div>
                    <div className="text-[10px] text-slate-300 mt-0.5 truncate">
                      {snowdownStats.lobbySettings.maxPlayers} Riders ·{' '}
                      {snowdownStats.lobbySettings.ruleset.replace('_', ' ')} · Wins:{' '}
                      {snowdownStats.wins} · KOs: {snowdownStats.totalEliminations}
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="open-snowdown-lobby"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onOpenSnowdownLobby();
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-bold text-[11px] shrink-0 shadow"
                  >
                    <Wifi className="w-3.5 h-3.5" />
                    Lobby &amp; Rules
                  </button>
                </div>
              )}

              {raceMode === 'boss' && (
                <div className="space-y-1.5" data-testid="boss-selector">
                  <div className="flex items-center justify-between text-[11px] text-slate-300">
                    <span className="font-semibold">Select Mountain Boss</span>
                    <span className="text-amber-300 font-mono-tabular">
                      Beat 1st for Trophy + Tokens
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-28 overflow-y-auto pr-1">
                    {MOUNTAIN_BOSSES.map((boss) => {
                      const active = boss.id === selectedBossId;
                      const defeated = bossTrophies.includes(boss.id);
                      return (
                        <button
                          key={boss.id}
                          type="button"
                          data-testid={`boss-option-${boss.id}`}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onSelectBoss(boss.id);
                          }}
                          className={`text-left px-2.5 py-1.5 rounded-lg border transition-colors ${
                            active
                              ? 'bg-amber-500/20 border-amber-400 text-white'
                              : 'bg-slate-900/90 border-slate-800 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[11px] font-bold truncate flex items-center gap-1">
                              <Crown className="w-3 h-3 shrink-0" style={{ color: boss.accentHex }} />
                              {boss.name}
                            </span>
                            {defeated ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            ) : (
                              <span className="text-[10px] font-mono-tabular text-amber-300 shrink-0">
                                +{boss.rewardTokens}T
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {AI_BEHAVIOR_CLASSES[boss.behaviorClass].label} · Lv{boss.evolutionLevel} {RIDES[boss.rideId].name}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between text-xs font-semibold text-slate-300 mb-1.5">
                  <span>Select Your Ride ({rideList.length} Builds)</span>
                  <span className="text-[11px] font-mono-tabular text-amber-300">
                    Active: Lv {rideLevels[rideId]}
                  </span>
                </div>
                <div
                  data-testid="title-ride-list"
                  className="grid grid-cols-2 gap-1.5 max-h-36 overflow-y-auto pr-1"
                >
                  {rideList.map((r) => {
                    const unlocked = TEST_FREE_ALL_MODE || unlockedRides.includes(r.id);
                    const selected = r.id === rideId;
                    const canUnlock = !unlocked && canUnlockRide(wallet, r);
                    const lv = rideLevels[r.id] ?? 1;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        disabled={!unlocked && !canUnlock}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onSelectRide(r.id);
                        }}
                        className={`text-left px-2.5 py-1.5 rounded-lg border transition-colors ${
                          selected
                            ? 'bg-amber-500 text-slate-950 border-amber-300'
                            : unlocked
                              ? 'bg-slate-900/90 text-slate-100 border-slate-700/70 hover:bg-slate-800'
                              : canUnlock
                                ? 'bg-slate-900/90 text-amber-200 border-amber-500/60 hover:bg-slate-800'
                                : 'bg-slate-900/55 text-slate-400 border-slate-800 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold whitespace-nowrap truncate">
                            {r.name}
                          </span>
                          {unlocked ? (
                            <span
                              className={`text-[10px] font-mono-tabular font-extrabold shrink-0 ${
                                selected ? 'text-slate-900' : 'text-amber-300'
                              }`}
                            >
                              Lv {lv}
                            </span>
                          ) : (
                            <span className="flex items-center gap-0.5 text-[10px] font-mono-tabular font-bold shrink-0">
                              <Lock className="w-3 h-3" />
                              {formatRideUnlock(r)}
                            </span>
                          )}
                        </div>
                        <div
                          className={`text-[10px] mt-0.5 truncate ${
                            selected ? 'text-slate-900/85' : 'text-slate-400'
                          }`}
                        >
                          {unlocked
                            ? selected
                              ? `EQUIPPED · ${r.tagline}`
                              : r.tagline
                            : canUnlock
                              ? `UNLOCK (${formatRideUnlock(r)})`
                              : `Need ${formatRideUnlock(r)}`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Compact Outfit Swatches + Atmosphere Sky Picker */}
              <div className="pt-2 border-t border-slate-800/90 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold text-slate-300">Gear</span>
                  <div className="flex items-center gap-1.5">
                    {outfitList.map((o) => {
                      const unlocked = TEST_FREE_ALL_MODE || unlockedOutfits.includes(o.id);
                      const active = selectedOutfit === o.id;
                      const canAfford = unlocked || totalCoins >= o.unlockCost;
                      return (
                        <button
                          key={o.id}
                          type="button"
                          disabled={!canAfford}
                          title={
                            unlocked
                              ? `${o.name} (Unlocked)`
                              : `${o.name} (${o.unlockCost} Coins)`
                          }
                          aria-label={
                            unlocked
                              ? `Equip ${o.name}`
                              : `Unlock ${o.name} for ${o.unlockCost} coins`
                          }
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onSelectOutfit(o.id);
                          }}
                          className={`relative w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center border transition-transform ${
                            active
                              ? 'border-white scale-110 ring-2 ring-amber-400'
                              : canAfford
                                ? 'border-slate-600 hover:scale-105'
                                : 'border-slate-800 opacity-50 cursor-not-allowed'
                          }`}
                          style={{ backgroundColor: o.swatchHex }}
                        >
                          {active && <Check className="w-3.5 h-3.5 text-white drop-shadow" />}
                          {!unlocked && (
                            <Lock className="w-3 h-3 text-white drop-shadow" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-1" role="group" aria-label="Mountain Sky">
                  {ATMOSPHERE_OPTIONS.map((opt) => {
                    const active = settings.atmosphere === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onUpdateSettings({ atmosphere: opt.id });
                        }}
                        className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                          active
                            ? 'bg-sky-400 text-slate-950'
                            : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-700/70'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Primary Actions (<= 4 menu actions) */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenCampaign();
                }}
                className="flex items-center gap-1.5 px-3 py-2.5 sm:py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs sm:text-sm shadow-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Trophy className="w-4 h-4 text-amber-300" />
                Campaign
              </button>
              <button
                type="button"
                data-start="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onStartGame();
                }}
                className={`px-5 sm:px-6 py-2.5 sm:py-3 rounded-xl font-display font-extrabold text-sm sm:text-base tracking-tight shadow-lg transition-transform active:scale-95 whitespace-nowrap shrink-0 ${
                  raceMode === 'snowdown'
                    ? 'bg-rose-500 hover:bg-rose-400 text-white'
                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                }`}
              >
                {raceMode === 'snowdown' ? 'Start Snowdown' : 'Start Descent'}
              </button>

              <button
                type="button"
                data-testid="btn-open-garage"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenGarage();
                }}
                className="flex items-center gap-1.5 px-3.5 py-2.5 sm:py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs sm:text-sm shadow-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Wrench className="w-4 h-4" />
                3D Garage
              </button>

              {raceMode !== 'snowdown' && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleChallenges();
                  }}
                  className="flex items-center gap-1.5 px-3 py-2.5 sm:py-3 rounded-xl bg-slate-950/90 hover:bg-slate-900 text-slate-100 border border-slate-700 font-semibold text-xs sm:text-sm shadow-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Award className="w-4 h-4 text-emerald-400" />
                  Challenges
                </button>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenUnityKit();
                }}
                className="flex items-center gap-1.5 px-3 py-2.5 sm:py-3 rounded-xl bg-slate-950/90 hover:bg-slate-900 text-slate-100 border border-slate-700 font-semibold text-xs sm:text-sm shadow-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Code2 className="w-4 h-4 text-amber-400" />
                Unity 6 C# Kit
              </button>
            </div>
          </div>
          )}

          {/* Flat borderless bottom control hint */}
          {!overlayModalOpen && !challengesOpen && (
          <div className="text-[11px] sm:text-xs font-medium text-slate-950/85 bg-white/80 px-3 py-1.5 rounded-lg w-fit">
            {raceMode === 'snowdown'
              ? 'W/S Drive · A/D Steer · F Bolt · G/RMB Cryo Lance · Q Nova · X Special · V Super · B Block · C Dodge · Tab Lock'
              : 'W/↑ Tuck · S/↓ Brake · Shift/E Nitro · X Vehicle Special · A/D Carve · Space Jump & Flip · R Recover · P Pause'}
          </div>
          )}

          {/* MOUNTAIN CHALLENGES MODAL */}
          {challengesOpen && (
            <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4 pointer-events-auto">
              <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 p-5 shadow-2xl space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-xl font-extrabold text-white">
                      Mountain Challenges
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {completedChallenges.length} of {MOUNTAIN_CHALLENGES.length} completed
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Close Challenges"
                    onClick={onToggleChallenges}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
                  {MOUNTAIN_CHALLENGES.map((ch) => {
                    const done = completedChallenges.includes(ch.id);
                    return (
                      <div
                        key={ch.id}
                        className={`flex items-start justify-between gap-3 p-3 rounded-xl border ${
                          done
                            ? 'bg-emerald-950/40 border-emerald-500/40'
                            : 'bg-slate-950 border-slate-800'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-white">
                              {ch.title}
                            </span>
                            {done && (
                              <span className="text-[10px] font-bold text-emerald-300">
                                Completed
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            {ch.description}
                          </p>
                        </div>
                        <span className="font-mono-tabular text-xs font-bold text-amber-300 shrink-0">
                          +{ch.rewardCoins}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SNOWDOWN: LAST RIDER INDEPENDENT COMBAT HUD */}
      {gameState === 'playing' && raceMode === 'snowdown' && (
        <div
          data-testid="snowdown-combat-hud"
          className="relative w-full h-full flex flex-col justify-between pointer-events-none"
        >
          {snowdownHud.outsideStorm && (
            <div className="fixed inset-0 border-4 border-rose-500/80 pointer-events-none z-10 animate-pulse" />
          )}

          {/* Projected World-Space Damage Popups & Target Lock Reticle */}
          <div className="fixed inset-0 pointer-events-none overflow-hidden z-10">
            {snowdownHud.lockedTarget && snowdownHud.lockedTarget.onScreen && (
              <div
                style={{
                  left: `${snowdownHud.lockedTarget.screenX}%`,
                  top: `${snowdownHud.lockedTarget.screenY}%`,
                }}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
              >
                <div
                  className={`w-10 h-10 rounded-full border-2 flex items-center justify-center ${
                    snowdownHud.lockedTarget.occluded
                      ? 'border-amber-400/75 border-dashed'
                      : 'border-rose-400 shadow-[0_0_12px_rgba(244,63,94,0.75)]'
                  }`}
                >
                  <Crosshair className="w-4 h-4 text-rose-300" />
                </div>
                <div className="mt-0.5 px-1.5 py-0.5 rounded bg-slate-950/85 text-[9px] font-bold text-white whitespace-nowrap">
                  {snowdownHud.lockedTarget.name} · {snowdownHud.lockedTarget.distanceMeters}m
                </div>
              </div>
            )}

            {snowdownHud.damagePopups.map((dp) => (
              <div
                key={dp.id}
                style={{
                  left: `${dp.screenX}%`,
                  top: `${dp.screenY}%`,
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular font-black hud-text-stroke ${
                  dp.isHeal
                    ? 'text-emerald-300 text-sm'
                    : dp.isCritOrCounter
                      ? 'text-amber-300 text-base sm:text-lg'
                      : 'text-rose-300 text-xs sm:text-sm'
                }`}
              >
                {dp.isHeal ? `+${dp.amount}` : `-${dp.amount}`}
                {dp.label ? ` ${dp.label}` : ''}
              </div>
            ))}
          </div>

          {/* Top Perimeter Combat Clusters */}
          <div className="relative flex items-start justify-between p-3 sm:p-4 md:p-6 gap-2 sm:gap-4 z-20">
            {/* Top-Left: Hull HP, Shield, Block Stamina, Super Charge, Speed & Buff */}
            <div className="bg-slate-950/88 border border-slate-700/75 rounded-xl px-3 py-2 sm:px-4 sm:py-3 text-white shadow-lg min-w-[152px] max-w-[184px] sm:min-w-[230px] sm:max-w-[280px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-rose-300 flex items-center gap-1">
                  <Heart className="w-3.5 h-3.5 text-rose-400" />
                  HULL
                </span>
                <span
                  data-testid="snowdown-hp"
                  className="font-mono-tabular text-xs sm:text-base font-black text-white"
                >
                  {snowdownHud.playerHp} / {snowdownHud.playerMaxHp}
                </span>
              </div>
              <div className="h-2 sm:h-2.5 w-full rounded-full bg-slate-800 overflow-hidden mt-1">
                <div
                  className="h-full bg-rose-500 transition-transform duration-100 origin-left"
                  style={{
                    transform: `scaleX(${Math.max(
                      0,
                      Math.min(1, snowdownHud.playerHp / Math.max(1, snowdownHud.playerMaxHp)),
                    )})`,
                  }}
                />
              </div>

              {snowdownHud.playerShield > 0 && (
                <div className="mt-1.5">
                  <div className="flex justify-between text-[10px] text-amber-300 font-mono-tabular">
                    <span className="flex items-center gap-1">
                      <Shield className="w-3 h-3" /> Shield
                    </span>
                    <span>{snowdownHud.playerShield}</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden mt-0.5">
                    <div
                      className="h-full bg-amber-400 transition-transform duration-100 origin-left"
                      style={{
                        transform: `scaleX(${Math.max(
                          0,
                          Math.min(1, snowdownHud.playerShield / 100),
                        )})`,
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Super Overdrive Meter */}
              <div className="mt-1.5">
                <div className="flex justify-between text-[10px] text-purple-300 font-mono-tabular">
                  <span className="flex items-center gap-1">
                    <Sparkles className="w-3 h-3" /> Super [V]
                  </span>
                  <span data-testid="snowdown-super-pct">{snowdownHud.superCharge}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden mt-0.5">
                  <div
                    className={`h-full transition-transform duration-100 origin-left ${
                      snowdownHud.superCharge >= 100 ? 'bg-fuchsia-400' : 'bg-purple-500'
                    }`}
                    style={{
                      transform: `scaleX(${Math.max(
                        0,
                        Math.min(1, snowdownHud.superCharge / 100),
                      )})`,
                    }}
                  />
                </div>
              </div>

              <div className="mt-1.5 flex items-center justify-between text-[10px] sm:text-[11px] font-mono-tabular text-slate-300">
                <span>{snowdownHud.speedKmh} km/h</span>
                <span className="text-cyan-300">Nitro {snowdownHud.boostEnergyPct}%</span>
              </div>

              {(snowdownHud.blockActive || snowdownHud.counterReady || snowdownHud.stealthActive || snowdownHud.activeBuffLabel) && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {snowdownHud.counterReady && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/25 border border-emerald-400 text-[10px] font-extrabold text-emerald-200">
                      PARRY READY!
                    </span>
                  )}
                  {snowdownHud.blockActive && (
                    <span className="px-1.5 py-0.5 rounded bg-sky-500/25 border border-sky-400 text-[10px] font-bold text-sky-200">
                      Guard {snowdownHud.blockEnergyPct}%
                    </span>
                  )}
                  {snowdownHud.stealthActive && (
                    <span className="px-1.5 py-0.5 rounded bg-cyan-500/25 border border-cyan-300 text-[10px] font-bold text-cyan-200">
                      Stealth
                    </span>
                  )}
                  {snowdownHud.activeBuffLabel && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-[10px] font-bold text-amber-200">
                      {snowdownHud.activeBuffLabel}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Top-Center: Survivors Counter, Blizzard Ring, Target Info & Kill Feed */}
            <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-[146px] sm:top-4 flex flex-col items-center gap-1.5 max-w-[92vw]">
              <div className="bg-slate-950/90 border border-rose-500/50 rounded-xl px-3.5 py-1.5 shadow-lg flex items-center gap-2.5 text-xs font-bold text-white whitespace-nowrap">
                <span data-testid="snowdown-alive" className="text-rose-300 font-display text-sm font-black">
                  ALIVE {snowdownHud.aliveCount}/{snowdownHud.totalCombatants}
                </span>
                <span className="text-slate-500">·</span>
                <span className="font-mono-tabular text-sky-300">
                  Ring {snowdownHud.stormRadius}m (P{snowdownHud.stormPhase})
                </span>
                {snowdownHud.livePlayerCount > 1 && (
                  <>
                    <span className="text-slate-500">·</span>
                    <span className="text-emerald-300 font-mono-tabular">
                      {snowdownHud.livePlayerCount} Live
                    </span>
                  </>
                )}
              </div>

              {snowdownHud.lockedTarget && (
                <div className="bg-slate-950/90 border border-rose-400/60 px-3 py-1 rounded-lg text-[11px] font-bold text-white flex items-center gap-2 whitespace-nowrap">
                  <Crosshair className="w-3 h-3 text-rose-400" />
                  <span>{snowdownHud.lockedTarget.name}</span>
                  <span className="font-mono-tabular text-rose-300">
                    {snowdownHud.lockedTarget.hp}/{snowdownHud.lockedTarget.maxHp}
                  </span>
                  <span className="font-mono-tabular text-slate-400">
                    {snowdownHud.lockedTarget.distanceMeters}m
                  </span>
                  {snowdownHud.lockedTarget.occluded && (
                    <span className="text-[10px] text-amber-300">[COVER]</span>
                  )}
                </div>
              )}

              {snowdownHud.outsideStorm && (
                <div className="px-3 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-extrabold tracking-wide shadow">
                  BLIZZARD STORM! RETURN TO SAFE RING
                </div>
              )}

              {snowdownHud.killFeedText && (
                <div
                  data-testid="snowdown-kill-feed"
                  className="bg-slate-950/90 border border-slate-700 px-3 py-1 rounded-lg text-[11px] font-semibold text-amber-200 max-w-xs truncate"
                >
                  {snowdownHud.killFeedText}
                </div>
              )}
            </div>

            {/* Top-Right: KOs, Damage, Timer & Controls */}
            <div className="flex flex-col items-end gap-1.5 sm:gap-2 shrink-0">
              <div className="bg-slate-950/88 border border-slate-700/75 rounded-xl px-3 py-2 sm:px-4 sm:py-2.5 text-right text-white shadow-lg">
                <div className="flex items-baseline justify-end gap-2.5">
                  <span
                    data-testid="snowdown-kos"
                    className="font-display text-base sm:text-lg font-black text-rose-400 leading-none"
                  >
                    {snowdownHud.eliminations} KOs
                  </span>
                  <span className="font-mono-tabular text-lg sm:text-xl font-bold leading-none">
                    {formatRunTime(snowdownHud.elapsedTime)}
                  </span>
                </div>
                <div className="flex items-center justify-end gap-2 text-[11px] font-mono-tabular text-slate-300 mt-1">
                  <span
                    data-testid="snowdown-tier-badge"
                    className="px-1.5 py-0.5 rounded text-[9px] font-extrabold text-slate-950"
                    style={{ backgroundColor: getDifficultyTierDef(snowdownHud.difficultyTier ?? difficultyTier).badgeHex }}
                  >
                    {getDifficultyTierDef(snowdownHud.difficultyTier ?? difficultyTier).label}
                  </span>
                  <span>DMG: {snowdownHud.damageDealt}</span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 pointer-events-auto">
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    toggleFullscreen();
                  }}
                  aria-label="Toggle Fullscreen"
                  className="flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-slate-950/88 hover:bg-slate-900 border border-slate-700/70 text-slate-100 shrink-0"
                >
                  {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleTouchControls();
                  }}
                  aria-label="Toggle Touch Pad"
                  className="px-2.5 h-8 sm:h-9 rounded-lg bg-slate-950/88 hover:bg-slate-900 border border-slate-700/70 text-[11px] sm:text-xs font-semibold text-slate-200 whitespace-nowrap shrink-0"
                >
                  {showTouchControls ? 'Hide Pad' : 'Pad'}
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleMute();
                  }}
                  aria-label={muted ? 'Unmute Audio [M]' : 'Mute Audio [M]'}
                  className="flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-slate-950/88 hover:bg-slate-900 border border-slate-700/70 text-slate-100 shrink-0"
                >
                  {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onRestartRun();
                  }}
                  aria-label="Restart Snowdown"
                  className="flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-slate-950/88 hover:bg-slate-900 border border-slate-700/70 text-slate-100 shrink-0"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onPauseToggle();
                  }}
                  aria-label="Pause Snowdown [P]"
                  className="flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-slate-950/88 hover:bg-slate-900 border border-slate-700/70 text-slate-100 shrink-0"
                >
                  <Pause className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Spectator Mode Banner when Player Eliminated while Match Continues */}
          {snowdownHud.canSpectate && (
            <div className="mx-auto pointer-events-auto bg-slate-950/92 border border-rose-400/60 rounded-2xl px-4 py-3 shadow-2xl flex flex-wrap items-center justify-center gap-3 z-20">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <Eye className="w-4 h-4 text-sky-400" />
                <span>
                  Eliminated · Spectating{' '}
                  <strong className="text-amber-300">
                    {snowdownHud.spectatingName || 'Arena'}
                  </strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  touchControlsRef.current.targetCycleQueued = true;
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-sky-200 border border-slate-600"
              >
                Next Rider [T]
              </button>
              <button
                type="button"
                data-testid="snowdown-spectate-finish"
                onClick={() => {
                  touchControlsRef.current.spectateFinishQueued = true;
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-xs font-extrabold text-white"
              >
                View Match Results
              </button>
            </div>
          )}

          {/* Bottom Combat Controls (Desktop Bar or Mobile Customizable Touch Controls) */}
          {!showTouchControls ? (
            <div className="flex items-center justify-center pb-4 px-4 pointer-events-none z-20">
              <div className="flex flex-wrap items-center justify-center gap-2 bg-slate-950/92 border border-slate-700/80 rounded-2xl px-4 py-2 shadow-xl text-[11px] font-bold text-white">
                <span className={snowdownHud.fireCooldownPct <= 0.05 ? 'text-sky-300' : 'text-slate-400'}>
                  [F] Bolt
                </span>
                <span className="text-slate-600">·</span>
                <span className={snowdownHud.powerCooldownPct <= 0.05 ? 'text-cyan-300' : 'text-slate-400'}>
                  [G] Lance {snowdownHud.powerCooldownPct <= 0.05 ? 'RDY' : `${Math.round((1 - snowdownHud.powerCooldownPct) * 100)}%`}
                </span>
                <span className="text-slate-600">·</span>
                <span className={snowdownHud.novaCooldownPct <= 0.05 ? 'text-amber-300' : 'text-slate-400'}>
                  [Q] Nova {snowdownHud.novaCooldownPct <= 0.05 ? 'RDY' : `${Math.round((1 - snowdownHud.novaCooldownPct) * 100)}%`}
                </span>
                <span className="text-slate-600">·</span>
                <span className={snowdownHud.specialCooldownPct <= 0.05 ? 'text-emerald-300' : 'text-slate-400'}>
                  [X] {snowdownHud.specialAbilityName}
                </span>
                <span className="text-slate-600">·</span>
                <span className={snowdownHud.superCharge >= 100 ? 'text-fuchsia-300' : 'text-slate-400'}>
                  [V] Super {snowdownHud.superCharge}%
                </span>
                <span className="text-slate-600">·</span>
                <span className={snowdownHud.blockActive ? 'text-sky-300' : 'text-slate-300'}>
                  [B] Block
                </span>
                <span className="text-slate-600">·</span>
                <span className={snowdownHud.dodgeCooldownPct <= 0.05 ? 'text-teal-300' : 'text-slate-400'}>
                  [C] Dodge
                </span>
                <span className="text-slate-600">·</span>
                <span className="text-rose-300">[Tab] Lock</span>
              </div>
            </div>
          ) : (
            <div
              style={{ opacity: touchOpacity }}
              className={`flex items-end justify-between p-2 sm:p-4 pointer-events-none z-20 ${
                leftHanded ? 'flex-row-reverse' : ''
              }`}
            >
              <div
                style={{
                  transform: `scale(${touchScale})`,
                  transformOrigin: leftHanded ? 'bottom right' : 'bottom left',
                }}
                className="flex flex-col gap-1.5 pointer-events-auto"
              >
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="touch-dodge"
                    onPointerDown={() => {
                      touchControlsRef.current.dodgeQueued = true;
                    }}
                    className={`px-1.5 sm:px-2 h-8 sm:h-9 rounded-xl border text-[10px] sm:text-[11px] font-bold shadow ${
                      snowdownHud.dodgeCooldownPct <= 0.05
                        ? 'bg-teal-500/90 text-slate-950 border-teal-200'
                        : 'bg-slate-950/85 text-slate-400 border-slate-700'
                    }`}
                  >
                    Dodge
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="touch-block"
                    onPointerDown={() => {
                      touchControlsRef.current.blockHeld = true;
                    }}
                    onPointerUp={() => {
                      touchControlsRef.current.blockHeld = false;
                    }}
                    onPointerLeave={() => {
                      touchControlsRef.current.blockHeld = false;
                    }}
                    className={`px-1.5 sm:px-2 h-8 sm:h-9 rounded-xl border text-[10px] sm:text-[11px] font-bold shadow ${
                      snowdownHud.blockActive
                        ? 'bg-sky-400 text-slate-950 border-sky-200'
                        : 'bg-slate-950/85 text-sky-200 border-slate-700'
                    }`}
                  >
                    Block
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="touch-lock-target"
                    onPointerDown={() => {
                      touchControlsRef.current.targetLockQueued = true;
                    }}
                    className={`px-1.5 sm:px-2 h-8 sm:h-9 rounded-xl border text-[10px] sm:text-[11px] font-bold shadow flex items-center gap-0.5 ${
                      snowdownHud.lockedTarget
                        ? 'bg-rose-500 text-white border-rose-300'
                        : 'bg-slate-950/85 text-rose-300 border-slate-600/80'
                    }`}
                  >
                    <Crosshair className="w-3 h-3" /> Lock
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="touch-cycle-target"
                    onPointerDown={() => {
                      touchControlsRef.current.targetCycleQueued = true;
                    }}
                    className="px-1.5 sm:px-2 h-8 sm:h-9 rounded-xl bg-slate-950/85 active:bg-amber-500 active:text-slate-950 border border-slate-600/80 text-amber-300 text-[10px] sm:text-[11px] font-bold shadow"
                  >
                    Next
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label="Steer Left"
                    onPointerDown={() => {
                      touchControlsRef.current.steer = -1;
                      touchControlsRef.current.tuck = true;
                    }}
                    onPointerUp={() => {
                      touchControlsRef.current.steer = 0;
                      touchControlsRef.current.tuck = false;
                    }}
                    onPointerLeave={() => {
                      touchControlsRef.current.steer = 0;
                      touchControlsRef.current.tuck = false;
                    }}
                    className={`${compactTouch ? 'w-11 h-11 sm:w-12 sm:h-12' : 'w-12 h-12 sm:w-14 sm:h-14'} rounded-2xl bg-slate-950/85 active:bg-amber-500 active:text-slate-950 border border-slate-600/80 text-white flex items-center justify-center shadow-lg`}
                  >
                    <ChevronLeft className="w-6 h-6 sm:w-7 sm:h-7" />
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label="Steer Right"
                    onPointerDown={() => {
                      touchControlsRef.current.steer = 1;
                      touchControlsRef.current.tuck = true;
                    }}
                    onPointerUp={() => {
                      touchControlsRef.current.steer = 0;
                      touchControlsRef.current.tuck = false;
                    }}
                    onPointerLeave={() => {
                      touchControlsRef.current.steer = 0;
                      touchControlsRef.current.tuck = false;
                    }}
                    className={`${compactTouch ? 'w-11 h-11 sm:w-12 sm:h-12' : 'w-12 h-12 sm:w-14 sm:h-14'} rounded-2xl bg-slate-950/85 active:bg-amber-500 active:text-slate-950 border border-slate-600/80 text-white flex items-center justify-center shadow-lg`}
                  >
                    <ChevronRight className="w-6 h-6 sm:w-7 sm:h-7" />
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="touch-snowdown-jump"
                    onPointerDown={() => {
                      touchControlsRef.current.jumpQueued = true;
                    }}
                    className={`${compactTouch ? 'px-2.5 h-11 sm:h-12' : 'px-3 h-12 sm:h-14'} rounded-2xl bg-amber-500 active:bg-amber-400 border border-amber-300 text-slate-950 text-[11px] font-extrabold shadow-lg`}
                  >
                    Jump
                  </button>
                </div>
              </div>

              <div
                style={{
                  transform: `scale(${touchScale})`,
                  transformOrigin: leftHanded ? 'bottom left' : 'bottom right',
                }}
                className="grid grid-cols-3 gap-1.5 pointer-events-auto"
              >
                <button
                  type="button"
                  onPointerDown={() => {
                    touchControlsRef.current.abilityQueued = true;
                  }}
                  className={`h-10 px-2 rounded-xl border text-[11px] font-extrabold shadow-lg truncate ${
                    snowdownHud.specialCooldownPct <= 0.05
                      ? 'bg-emerald-400 text-slate-950 border-emerald-200'
                      : 'bg-slate-950/85 text-slate-400 border-slate-700'
                  }`}
                >
                  {snowdownHud.specialAbilityName}
                </button>
                <button
                  type="button"
                  onPointerDown={() => {
                    touchControlsRef.current.powerQueued = true;
                  }}
                  className={`h-10 px-2 rounded-xl border text-[11px] font-extrabold shadow-lg ${
                    snowdownHud.powerCooldownPct <= 0.05
                      ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                      : 'bg-slate-950/85 text-slate-400 border-slate-700'
                  }`}
                >
                  Lance
                </button>
                <button
                  type="button"
                  onPointerDown={() => {
                    touchControlsRef.current.superQueued = true;
                  }}
                  className={`h-10 px-2 rounded-xl border text-[11px] font-black shadow-lg ${
                    snowdownHud.superCharge >= 100
                      ? 'bg-fuchsia-500 text-white border-fuchsia-200 animate-pulse'
                      : 'bg-slate-950/85 text-slate-500 border-slate-800'
                  }`}
                >
                  Super
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  onPointerDown={() => {
                    touchControlsRef.current.boost = true;
                    touchControlsRef.current.tuck = true;
                  }}
                  onPointerUp={() => {
                    touchControlsRef.current.boost = false;
                    touchControlsRef.current.tuck = false;
                  }}
                  onPointerLeave={() => {
                    touchControlsRef.current.boost = false;
                    touchControlsRef.current.tuck = false;
                  }}
                  className="h-11 px-1.5 sm:px-2 rounded-xl bg-rose-500 active:bg-rose-400 border border-rose-300 text-white text-[11px] sm:text-xs font-extrabold shadow-lg flex items-center justify-center gap-0.5 whitespace-nowrap"
                >
                  <Flame className="w-3.5 h-3.5 shrink-0" /> Ram
                </button>
                <button
                  type="button"
                  onPointerDown={() => {
                    touchControlsRef.current.novaQueued = true;
                  }}
                  className="h-11 px-2 rounded-xl bg-amber-500 active:bg-amber-400 border border-amber-300 text-slate-950 text-xs font-extrabold shadow-lg flex items-center justify-center gap-1"
                >
                  <Zap className="w-3.5 h-3.5" /> Nova
                </button>
                <button
                  type="button"
                  onPointerDown={() => {
                    touchControlsRef.current.fireQueued = true;
                  }}
                  className="h-11 px-2 rounded-xl bg-sky-400 active:bg-sky-300 border border-sky-200 text-slate-950 text-xs font-black shadow-lg"
                >
                  Bolt
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* DOWNHILL PLAYING HUD (Mountain Pack & Boss Duel) */}
      {gameState === 'playing' && raceMode !== 'snowdown' && (
        <>
          {/* Top Perimeter Clusters */}
          <div className="relative flex items-start justify-between p-3 sm:p-4 md:p-6 gap-2 sm:gap-4">
            {/* Top-Left: Speedometer, Surface & Active Zone, Finish Progress & Nitro Tank */}
            <div className="bg-slate-950/82 border border-slate-700/60 rounded-xl px-3 py-2 sm:px-4 sm:py-3 text-white shadow-lg min-w-[146px] max-w-[186px] sm:min-w-[208px] sm:max-w-[268px]">
              <div className="flex items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-1.5">
                  <span
                    data-testid="hud-speed"
                    className="font-mono-tabular text-2xl sm:text-3xl md:text-4xl font-bold leading-none"
                  >
                    {hud.speedKmh}
                  </span>
                  <span className="text-[11px] sm:text-xs font-bold text-slate-300">km/h</span>
                </div>
                <span className="text-[10px] font-mono-tabular font-extrabold text-amber-300">
                  Lv {hud.vehicleLevel}
                </span>
              </div>
              <div className={`text-[11px] sm:text-xs font-semibold mt-1 truncate ${surfaceAccent}`}>
                {hud.surfaceLabel} · <span className="text-emerald-300">{hud.activeZone}</span>
              </div>
              <div className="mt-2">
                <div className="flex justify-between text-[10px] sm:text-[11px] text-slate-300 font-mono-tabular mb-1">
                  <span>{(COURSE_LENGTH / 1000).toFixed(1)} km</span>
                  <span>{Math.round(hud.progress * 100)}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-transform duration-100 origin-left"
                    style={{ transform: `scaleX(${hud.progress})` }}
                  />
                </div>
              </div>
              <div className="mt-2">
                <div className="flex justify-between text-[10px] text-cyan-200 font-mono-tabular mb-0.5">
                  <span>Nitro [Shift]</span>
                  <span data-testid="hud-boost-pct">{hud.boostEnergyPct}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-cyan-400 transition-transform duration-100 origin-left"
                    style={{ transform: `scaleX(${Math.max(0, Math.min(1, hud.boostEnergyPct / 100))})` }}
                  />
                </div>
              </div>
              <div className="mt-1.5">
                <div className="flex justify-between text-[10px] text-emerald-300 font-mono-tabular mb-0.5">
                  <span>[X] {hud.abilityName}</span>
                  <span data-testid="hud-ability-status">
                    {hud.abilityActive
                      ? 'ACTIVE'
                      : hud.abilityReadyPct >= 1
                        ? 'READY'
                        : `${Math.round(hud.abilityReadyPct * 100)}%`}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-transform duration-100 origin-left ${
                      hud.abilityActive
                        ? 'bg-amber-400'
                        : hud.abilityReadyPct >= 1
                          ? 'bg-emerald-400'
                          : 'bg-emerald-700'
                    }`}
                    style={{ transform: `scaleX(${Math.max(0, Math.min(1, hud.abilityReadyPct))})` }}
                  />
                </div>
              </div>
              {hud.boostActive && (
                <div
                  data-testid="hud-booster"
                  className={`mt-2 flex items-center justify-between gap-2 px-2 py-1 rounded-md text-[10px] sm:text-[11px] font-bold font-mono-tabular border ${
                    hud.boostType === 'powder_shield' || hud.boostType === 'invincible_shield'
                      ? 'bg-amber-500/20 text-amber-200 border-amber-400/60'
                      : hud.boostType === 'air_geyser' || hud.boostType === 'warp_portal'
                        ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/60'
                        : hud.boostType === 'gravity_flip' || hud.boostType === 'shockwave_pulse'
                          ? 'bg-purple-500/20 text-purple-200 border-purple-400/60'
                          : hud.boostType === 'hyper_boost'
                            ? 'bg-rose-500/20 text-rose-200 border-rose-400/60'
                            : 'bg-sky-500/20 text-sky-200 border-sky-400/60'
                  }`}
                >
                  <span className="truncate">{hud.boostLabel || 'Boost Active'}</span>
                  {hud.boostTimeRemaining > 0 && (
                    <span className="shrink-0">{hud.boostTimeRemaining.toFixed(1)}s</span>
                  )}
                </div>
              )}
              {(hud.magnetActive || hud.lowGravActive) && (
                <div className="mt-1.5 flex items-center gap-1.5 text-[10px] font-bold font-mono-tabular">
                  {hud.magnetActive && (
                    <span className="px-1.5 py-0.5 rounded bg-blue-500/25 border border-blue-400/60 text-blue-200">
                      Magnet
                    </span>
                  )}
                  {hud.lowGravActive && (
                    <span className="px-1.5 py-0.5 rounded bg-purple-500/25 border border-purple-400/60 text-purple-200">
                      Zero-G
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Top-Right: Race Position, Clock, Stunt Score, Coins & Utility Icon Buttons */}
            <div className="flex flex-col items-end gap-1.5 sm:gap-2 shrink-0">
              <div className="bg-slate-950/82 border border-slate-700/60 rounded-xl px-3 py-2 sm:px-4 sm:py-2.5 text-right text-white shadow-lg">
                <div className="flex items-baseline justify-end gap-2.5">
                  <span
                    data-testid="hud-place"
                    className={`font-display text-base sm:text-lg font-black leading-none ${
                      hud.place === 1 ? 'text-amber-400' : 'text-sky-300'
                    }`}
                  >
                    {formatPlaceOrdinal(hud.place)}/{hud.totalRacers}
                  </span>
                  <span
                    data-testid="hud-time"
                    className="font-mono-tabular text-xl sm:text-2xl font-bold leading-none"
                  >
                    {formatRunTime(hud.elapsedTime)}
                  </span>
                </div>
                <div className="flex items-center justify-end gap-2 sm:gap-2.5 text-[11px] sm:text-xs text-slate-300 font-mono-tabular mt-1">
                  <span
                    data-testid="hud-tier-badge"
                    className="px-1.5 py-0.5 rounded text-[9px] font-extrabold text-slate-950"
                    style={{ backgroundColor: getDifficultyTierDef(hud.difficultyTier ?? difficultyTier).badgeHex }}
                  >
                    {getDifficultyTierDef(hud.difficultyTier ?? difficultyTier).label}
                  </span>
                  <span data-testid="hud-score">
                    Stunt: {hud.score}
                    {hud.comboCount > 1 && (
                      <span className="text-amber-300 font-bold ml-1">
                        {hud.comboCount}x
                      </span>
                    )}
                  </span>
                  <span className="flex items-center gap-1 text-amber-300">
                    <Coins className="w-3.5 h-3.5" />
                    {hud.coins}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 pointer-events-auto">
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    toggleFullscreen();
                  }}
                  aria-label="Toggle Fullscreen"
                  className="flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-slate-950/85 hover:bg-slate-900 border border-slate-700/70 text-slate-100 shrink-0"
                >
                  {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleTouchControls();
                  }}
                  aria-label="Toggle Touch Pad"
                  className="px-2.5 h-8 sm:h-9 rounded-lg bg-slate-950/85 hover:bg-slate-900 border border-slate-700/70 text-[11px] sm:text-xs font-semibold text-slate-200 whitespace-nowrap shrink-0"
                >
                  {showTouchControls ? 'Hide Pad' : 'Pad'}
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleMute();
                  }}
                  aria-label={muted ? 'Unmute Audio [M]' : 'Mute Audio [M]'}
                  className="flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-slate-950/85 hover:bg-slate-900 border border-slate-700/70 text-slate-100 shrink-0"
                >
                  {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onRestartRun();
                  }}
                  aria-label="Restart Run [R]"
                  className="flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-slate-950/85 hover:bg-slate-900 border border-slate-700/70 text-slate-100 shrink-0"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onPauseToggle();
                  }}
                  aria-label="Pause Game [P]"
                  className="flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-slate-950/85 hover:bg-slate-900 border border-slate-700/70 text-slate-100 shrink-0"
                >
                  <Pause className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Center Floating Boss Gap, Armor HP Bar, Intro Card, Telegraph Alert, Rival Callout, Trick & Wipeout Banner */}
            <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-44 sm:top-4 flex flex-col items-center gap-1.5 text-center max-w-[90vw]">
              {hud.bossActive && hud.bossName && hud.bossGapMeters !== null && (
                <div
                  data-testid="hud-boss-gap"
                  className="bg-slate-950/92 px-3 py-1.5 rounded-xl border border-amber-400/60 shadow-md flex flex-col gap-1 min-w-[215px]"
                >
                  <div className="flex items-center justify-between gap-2 whitespace-nowrap text-xs font-bold">
                    <span className="flex items-center gap-1.5 text-white">
                      <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      {hud.bossName}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {hud.bossPhase && (
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
                            hud.bossPhase === 2
                              ? 'bg-rose-500 text-white'
                              : 'bg-amber-400/20 text-amber-300'
                          }`}
                        >
                          P{hud.bossPhase}
                        </span>
                      )}
                      <span
                        className={`font-mono-tabular ${
                          hud.bossGapMeters >= 0 ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {hud.bossGapMeters >= 0
                          ? `+${hud.bossGapMeters}m`
                          : `${hud.bossGapMeters}m`}
                      </span>
                    </div>
                  </div>
                  {hud.bossMaxHp !== undefined && hud.bossHp !== undefined && (
                    <div data-testid="hud-boss-hp" className="w-full space-y-0.5">
                      <div className="flex items-center justify-between text-[9px] font-mono-tabular">
                        <span className={hud.bossArmorBroken ? 'text-emerald-300 font-extrabold' : 'text-amber-300'}>
                          {hud.bossArmorBroken ? 'ARMOR SHATTERED' : 'BOSS ARMOR'}
                        </span>
                        <span className="text-slate-300">
                          {Math.round(hud.bossHp)}/{hud.bossMaxHp}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full transition-transform duration-150 origin-left ${
                            hud.bossArmorBroken
                              ? 'bg-emerald-400'
                              : hud.bossPhase === 2
                                ? 'bg-rose-500'
                                : 'bg-amber-400'
                          }`}
                          style={{
                            transform: `scaleX(${Math.max(
                              0,
                              Math.min(1, hud.bossHp / Math.max(1, hud.bossMaxHp)),
                            )})`,
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {hud.bossIntroActive && hud.bossName && (
                <div
                  data-testid="boss-intro-banner"
                  className="bg-slate-950/92 border border-amber-400/80 rounded-xl px-4 py-2 shadow-xl max-w-sm"
                >
                  <div className="text-[10px] font-black tracking-widest text-amber-300 uppercase">
                    Summit Boss Duel
                  </div>
                  <div className="font-display text-base sm:text-lg font-black text-white leading-tight">
                    {hud.bossName}
                    {hud.bossTitle ? <span className="text-xs text-slate-300 font-semibold ml-1.5">· {hud.bossTitle}</span> : null}
                  </div>
                  {hud.bossSignatureAttack && (
                    <div className="text-[11px] font-bold text-rose-300 mt-0.5">
                      Signature Attack: {hud.bossSignatureAttack}
                    </div>
                  )}
                </div>
              )}

              {hud.bossActive && hud.bossAlert && (
                <div
                  data-testid="hud-boss-alert"
                  className="bg-rose-600/95 text-white px-3 py-1 rounded-lg border border-rose-300/70 shadow-lg text-[11px] font-extrabold tracking-wide animate-pulse"
                >
                  ! {hud.bossAlert}
                </div>
              )}

              {hud.bossActive && hud.bossCounterAlert && (
                <div
                  data-testid="hud-boss-counter"
                  className="bg-emerald-600/95 text-white px-3 py-1 rounded-lg border border-emerald-300/80 shadow-lg text-[11px] font-extrabold tracking-wide"
                >
                  {hud.bossCounterAlert}
                </div>
              )}

              {hud.bossActive && hud.bossWeaknessTip && !hud.bossCounterAlert && (
                <div
                  className={`px-2.5 py-0.5 rounded-lg text-[10px] font-bold border ${
                    hud.bossStunned
                      ? 'bg-emerald-600/90 text-white border-emerald-300'
                      : 'bg-slate-950/85 text-amber-200 border-slate-700/80'
                  }`}
                >
                  {hud.bossStunned ? 'BOSS STAGGERED!' : `Counter: ${hud.bossWeaknessTip}`}
                </div>
              )}

              {hud.ragdollActive && (
                <div className="bg-rose-600/95 text-white px-4 py-2 rounded-xl shadow-lg border border-rose-300/60 pointer-events-auto">
                  <div className="font-display text-lg font-extrabold tracking-tight">
                    WIPEOUT!
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      touchControlsRef.current.recoverQueued = true;
                    }}
                    className="text-xs font-semibold underline mt-0.5"
                  >
                    Press R or Tap to Recover
                  </button>
                </div>
              )}

              {!hud.ragdollActive && (hud.pendingTrickScore > 0 || hud.trickBanner) && (
                <div className="bg-slate-950/85 text-amber-300 px-4 py-1.5 rounded-xl border border-amber-400/50 shadow-md whitespace-nowrap">
                  <div className="font-display text-sm sm:text-base md:text-lg font-extrabold">
                    {hud.pendingTrickScore > 0
                      ? `${hud.trickBanner || 'Airborne'} +${hud.pendingTrickScore}`
                      : hud.trickBanner}
                  </div>
                </div>
              )}

              {!hud.ragdollActive && !hud.trickBanner && hud.rivalCallout && (
                <div
                  data-testid="hud-rival-callout"
                  className="bg-slate-950/85 text-sky-200 px-3 py-1 rounded-lg border border-sky-400/40 shadow text-xs font-semibold max-w-xs truncate"
                >
                  {hud.rivalCallout}
                </div>
              )}
            </div>
          </div>

          {/* Mobile Two-Thumb Controls */}
          {showTouchControls && (
            <div
              style={{ opacity: touchOpacity }}
              className={`flex items-end justify-between p-2 sm:p-4 md:p-6 pointer-events-none ${
                leftHanded ? 'flex-row-reverse' : ''
              }`}
            >
              <div
                style={{
                  transform: `scale(${touchScale})`,
                  transformOrigin: leftHanded ? 'bottom right' : 'bottom left',
                }}
                className="flex items-center gap-1.5 sm:gap-2.5 pointer-events-auto"
              >
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Carve Left"
                  onPointerDown={() => {
                    touchControlsRef.current.steer = -1;
                  }}
                  onPointerUp={() => {
                    touchControlsRef.current.steer = 0;
                  }}
                  onPointerLeave={() => {
                    touchControlsRef.current.steer = 0;
                  }}
                  className={`${compactTouch ? 'w-12 h-12 sm:w-14 sm:h-14' : 'w-12 h-12 sm:w-16 sm:h-16'} rounded-2xl bg-slate-950/80 active:bg-amber-500 active:text-slate-950 border border-slate-600/80 text-white flex items-center justify-center shadow-lg`}
                >
                  <ChevronLeft className="w-7 h-7 sm:w-8 sm:h-8" />
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Carve Right"
                  onPointerDown={() => {
                    touchControlsRef.current.steer = 1;
                  }}
                  onPointerUp={() => {
                    touchControlsRef.current.steer = 0;
                  }}
                  onPointerLeave={() => {
                    touchControlsRef.current.steer = 0;
                  }}
                  className={`${compactTouch ? 'w-12 h-12 sm:w-14 sm:h-14' : 'w-12 h-12 sm:w-16 sm:h-16'} rounded-2xl bg-slate-950/80 active:bg-amber-500 active:text-slate-950 border border-slate-600/80 text-white flex items-center justify-center shadow-lg`}
                >
                  <ChevronRight className="w-7 h-7 sm:w-8 sm:h-8" />
                </button>
              </div>

              <div
                style={{
                  transform: `scale(${touchScale})`,
                  transformOrigin: leftHanded ? 'bottom left' : 'bottom right',
                }}
                className="flex items-center gap-1 sm:gap-2 pointer-events-auto"
              >
                <button
                  type="button"
                  tabIndex={-1}
                  onPointerDown={() => {
                    touchControlsRef.current.abilityQueued = true;
                  }}
                  className={`px-2 sm:px-2.5 h-11 sm:h-13 rounded-2xl border text-[10px] sm:text-[11px] font-extrabold shadow-lg ${
                    hud.abilityReadyPct >= 1
                      ? 'bg-emerald-400 text-slate-950 border-emerald-200'
                      : 'bg-slate-950/80 text-slate-400 border-slate-700'
                  }`}
                >
                  {hud.abilityName}
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onPointerDown={() => {
                    touchControlsRef.current.brake = true;
                  }}
                  onPointerUp={() => {
                    touchControlsRef.current.brake = false;
                  }}
                  onPointerLeave={() => {
                    touchControlsRef.current.brake = false;
                  }}
                  className="px-2 sm:px-3 h-11 sm:h-13 rounded-2xl bg-slate-950/80 active:bg-rose-500 border border-slate-600/80 text-white text-[11px] sm:text-xs font-bold shadow-lg"
                >
                  Brake
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onPointerDown={() => {
                    touchControlsRef.current.boost = true;
                  }}
                  onPointerUp={() => {
                    touchControlsRef.current.boost = false;
                  }}
                  onPointerLeave={() => {
                    touchControlsRef.current.boost = false;
                  }}
                  className="px-2 sm:px-3 h-11 sm:h-13 rounded-2xl bg-cyan-500 active:bg-cyan-400 border border-cyan-300 text-slate-950 text-[11px] sm:text-xs font-extrabold shadow-lg"
                >
                  Boost
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onPointerDown={() => {
                    touchControlsRef.current.tuck = true;
                  }}
                  onPointerUp={() => {
                    touchControlsRef.current.tuck = false;
                  }}
                  onPointerLeave={() => {
                    touchControlsRef.current.tuck = false;
                  }}
                  className="px-2 sm:px-3 h-11 sm:h-13 rounded-2xl bg-slate-950/80 active:bg-emerald-500 border border-slate-600/80 text-white text-[11px] sm:text-xs font-bold shadow-lg"
                >
                  Tuck
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onPointerDown={() => {
                    touchControlsRef.current.jumpQueued = true;
                  }}
                  className={`${compactTouch ? 'w-11 h-12 sm:w-13 sm:h-14' : 'w-12 h-12 sm:w-15 sm:h-16'} rounded-2xl bg-amber-500 active:bg-amber-400 border border-amber-300 text-slate-950 text-[11px] sm:text-xs font-extrabold shadow-lg`}
                >
                  Jump
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* PAUSED + SETTINGS MODAL */}
      {gameState === 'paused' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4 pointer-events-auto">
          <div className="w-full max-w-sm max-h-[90vh] overflow-y-auto rounded-2xl bg-slate-900 border border-slate-700 p-5 sm:p-6 shadow-2xl space-y-4">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-white">
                {raceMode === 'snowdown' ? 'Snowdown Paused' : 'Run Paused'}
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                {RIDES[rideId].name} ·{' '}
                {formatRunTime(
                  raceMode === 'snowdown' ? snowdownHud.elapsedTime : hud.elapsedTime,
                )}{' '}
                elapsed
              </p>
            </div>

            {/* Live Gameplay, Graphics Quality, Touch Layout & Audio Settings */}
            <div className="rounded-xl bg-slate-950 border border-slate-800 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="pause-player-name" className="text-xs font-semibold text-slate-300">
                  Rider Name
                </label>
                <input
                  id="pause-player-name"
                  type="text"
                  maxLength={16}
                  value={settings.playerName ?? 'Rider'}
                  onChange={(e) => onUpdateSettings({ playerName: e.target.value })}
                  className="w-36 px-2.5 py-1 rounded-md bg-slate-900 border border-slate-700 text-xs font-bold text-white"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-300">Sky</span>
                <div className="flex items-center gap-1">
                  {ATMOSPHERE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onUpdateSettings({ atmosphere: opt.id })}
                      className={`px-2 py-1 rounded-md text-[11px] font-semibold ${
                        settings.atmosphere === opt.id
                          ? 'bg-sky-400 text-slate-950'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-300">Graphics</span>
                <div className="flex items-center gap-1">
                  {(['auto', 'low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => onUpdateSettings({ graphicsQuality: q })}
                      className={`px-2 py-1 rounded-md text-[11px] font-semibold capitalize ${
                        (settings.graphicsQuality ?? 'auto') === q
                          ? 'bg-emerald-400 text-slate-950'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-300 flex items-center gap-1">
                  <Smartphone className="w-3.5 h-3.5 text-slate-400" />
                  Pad Layout
                </span>
                <div className="flex items-center gap-1">
                  {(
                    [
                      { id: 'standard', label: 'Std' },
                      { id: 'compact', label: 'Compact' },
                      { id: 'left_handed', label: 'Lefty' },
                    ] as { id: TouchLayoutMode; label: string }[]
                  ).map((tl) => (
                    <button
                      key={tl.id}
                      type="button"
                      onClick={() => onUpdateSettings({ touchLayout: tl.id })}
                      className={`px-2 py-1 rounded-md text-[11px] font-semibold ${
                        touchLayout === tl.id
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {tl.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="touch-sens-range" className="font-semibold text-slate-300">
                    Touch Sensitivity
                  </label>
                  <span className="font-mono-tabular text-amber-300 font-bold">
                    {settings.touchSensitivity.toFixed(1)}x
                  </span>
                </div>
                <input
                  id="touch-sens-range"
                  type="range"
                  min={0.7}
                  max={1.6}
                  step={0.1}
                  value={settings.touchSensitivity}
                  onChange={(e) =>
                    onUpdateSettings({ touchSensitivity: Number(e.target.value) })
                  }
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor="touch-scale-range" className="font-semibold text-slate-300">
                      Pad Size
                    </label>
                    <span className="font-mono-tabular text-sky-300 font-bold">
                      {Math.round(touchScale * 100)}%
                    </span>
                  </div>
                  <input
                    id="touch-scale-range"
                    type="range"
                    min={0.8}
                    max={1.35}
                    step={0.05}
                    value={touchScale}
                    onChange={(e) =>
                      onUpdateSettings({ touchScale: Number(e.target.value) })
                    }
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor="touch-opacity-range" className="font-semibold text-slate-300">
                      Opacity
                    </label>
                    <span className="font-mono-tabular text-sky-300 font-bold">
                      {Math.round(touchOpacity * 100)}%
                    </span>
                  </div>
                  <input
                    id="touch-opacity-range"
                    type="range"
                    min={0.5}
                    max={1.0}
                    step={0.05}
                    value={touchOpacity}
                    onChange={(e) =>
                      onUpdateSettings({ touchOpacity: Number(e.target.value) })
                    }
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ cameraShake: !settings.cameraShake })
                  }
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border ${
                    settings.cameraShake
                      ? 'bg-slate-800 text-emerald-300 border-emerald-500/40'
                      : 'bg-slate-900 text-slate-400 border-slate-800'
                  }`}
                >
                  Cam Shake: {settings.cameraShake ? 'On' : 'Off'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ musicEnabled: !settings.musicEnabled })
                  }
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border ${
                    settings.musicEnabled
                      ? 'bg-slate-800 text-amber-300 border-amber-500/40'
                      : 'bg-slate-900 text-slate-400 border-slate-800'
                  }`}
                >
                  Music: {settings.musicEnabled ? 'On' : 'Off'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  className="flex-1 py-1.5 rounded-lg text-xs font-semibold border bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700 flex items-center justify-center gap-1.5"
                >
                  {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                </button>
                <PWAInstallButton compact />
              </div>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={onPauseToggle}
                className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
              >
                {raceMode === 'snowdown' ? 'Resume Match' : 'Resume Descent'}
              </button>
              <button
                type="button"
                onClick={onRestartRun}
                className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm border border-slate-700"
              >
                {raceMode === 'snowdown' ? 'Restart Snowdown' : 'Restart Time Trial'}
              </button>
              {raceMode === 'snowdown' && (
                <button
                  type="button"
                  onClick={() => {
                    onReturnToTitle();
                    onOpenSnowdownLobby();
                  }}
                  className="w-full py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-sm"
                >
                  Snowdown Lobby &amp; Rules
                </button>
              )}
              <button
                type="button"
                onClick={onOpenGarage}
                className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm"
              >
                Open 3D Garage
              </button>
              <button
                type="button"
                onClick={onOpenUnityKit}
                className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 font-semibold text-sm border border-slate-700"
              >
                Unity 6 C# Kit
              </button>
              <button
                type="button"
                onClick={onReturnToTitle}
                className="w-full py-2.5 rounded-xl bg-transparent hover:bg-slate-800 text-slate-300 font-medium text-sm"
              >
                Back to Summit Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SNOWDOWN MATCH RESULTS MODAL */}
      {gameState === 'gameover' && raceMode === 'snowdown' && snowdownResult && (
        <div
          data-testid="snowdown-results-modal"
          className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4 pointer-events-auto"
        >
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-slate-900 border border-slate-700 p-5 sm:p-6 shadow-2xl space-y-4">
            <div>
              <div className="text-xs font-extrabold tracking-widest text-rose-400">
                SNOWDOWN: LAST RIDER · #{snowdownResult.place} OF{' '}
                {snowdownResult.totalCombatants}
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-black text-white mt-0.5">
                {snowdownResult.victory
                  ? 'LAST RIDER STANDING!'
                  : `Eliminated · ${formatPlaceOrdinal(snowdownResult.place)} Place`}
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                {getDifficultyTierDef(snowdownResult.difficultyTier).shortLabel} ·{' '}
                {snowdownResult.ruleset.replace('_', ' ').toUpperCase()} · Storm Phase{' '}
                {snowdownResult.stormPhaseReached}
              </p>
            </div>

            {snowdownResult.unlockedNextTier && (
              <div
                data-testid="unlocked-tier-banner"
                className="rounded-xl border border-emerald-400/60 bg-emerald-950/40 p-3 flex items-center justify-between gap-2"
              >
                <div>
                  <div className="text-[10px] font-black tracking-widest text-emerald-300">NEW DIFFICULTY UNLOCKED</div>
                  <div className="text-xs font-extrabold text-white mt-0.5">
                    {getDifficultyTierDef(snowdownResult.unlockedNextTier).shortLabel} ({getDifficultyTierDef(snowdownResult.unlockedNextTier).rewardMult}x Rewards)
                  </div>
                </div>
                <span
                  className="px-2 py-1 rounded-lg text-[10px] font-black text-slate-950 shrink-0"
                  style={{ backgroundColor: getDifficultyTierDef(snowdownResult.unlockedNextTier).badgeHex }}
                >
                  READY
                </span>
              </div>
            )}

            {(snowdownResult.newlyUnlockedAchievements?.length ?? 0) > 0 && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 p-3">
                <div className="text-[10px] font-black tracking-widest text-amber-300">ACHIEVEMENTS UNLOCKED</div>
                <div className="mt-1 flex flex-wrap gap-2">
                  {snowdownResult.newlyUnlockedAchievements?.map((id) => (
                    <span key={id} className="rounded-lg bg-slate-950 px-2 py-1 text-xs font-bold text-white">
                      {achievementTitleById[id] ?? id}
                    </span>
                  ))}
                </div>
              </div>
            )}
            <div className="rounded-xl bg-slate-950 border border-slate-800 divide-y divide-slate-800/80">
              {snowdownResult.standings.map((row) => (
                <div
                  key={row.id}
                  className={`flex items-center justify-between px-3 py-2 text-xs ${
                    row.isPlayer
                      ? 'bg-rose-500/15 text-rose-200 font-bold'
                      : 'text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono-tabular w-7 text-amber-400 font-bold shrink-0">
                      #{row.place}
                    </span>
                    <span className="truncate">{row.name}</span>
                    <span className="text-[10px] text-slate-500 truncate hidden sm:inline">
                      · {RIDES[row.rideId].name}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 font-mono-tabular shrink-0 ml-2">
                    <span className="text-rose-300">{row.eliminations} KO</span>
                    <span className="text-slate-400">{row.damageDealt} DMG</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-[11px] text-slate-400">Eliminations / DMG</div>
                <div className="font-mono-tabular text-sm sm:text-base font-bold text-rose-300 mt-0.5">
                  {snowdownResult.eliminations} KOs · {snowdownResult.damageDealt} DMG
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-[11px] text-slate-400">Survival &amp; Reward</div>
                <div className="font-mono-tabular text-sm sm:text-base font-bold text-amber-300 mt-0.5">
                  {formatRunTime(snowdownResult.survivalTime)} · +{snowdownResult.rewardCoins} Coins
                  {(snowdownResult.careerXpReward ?? 0) > 0 && <span className="ml-1.5 text-sky-300">+{snowdownResult.careerXpReward} XP</span>}
                  {(snowdownResult.campaignStars ?? 0) > 0 && <span className="ml-1.5 text-amber-200">+{snowdownResult.campaignStars} medals</span>}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-start="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRestartRun();
                }}
                className="flex-1 py-3 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-display font-extrabold text-sm"
              >
                Play Again
              </button>
              <button
                type="button"
                onClick={() => {
                  onReturnToTitle();
                  onOpenSnowdownLobby();
                }}
                className="px-3.5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm border border-slate-700"
              >
                Lobby
              </button>
              <button
                type="button"
                onClick={onReturnToTitle}
                className="px-3.5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-sm border border-slate-700"
              >
                Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FINISH / VICTORY MODAL */}
      {gameState === 'gameover' && raceMode !== 'snowdown' && runSummary && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4 pointer-events-auto">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-slate-900 border border-slate-700 p-5 sm:p-6 shadow-2xl space-y-4">
            <div>
              <div className="text-xs font-bold tracking-widest text-amber-400">
                FROSTBITE VILLAGE FINISH · {formatPlaceOrdinal(runSummary.place)} OF {runSummary.totalRacers}
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-black text-white mt-0.5">
                {runSummary.bossDefeated
                  ? `Boss Defeated: ${runSummary.bossName}!`
                  : runSummary.place === 1
                    ? runSummary.isNewBest
                      ? '1st Place · New Record!'
                      : '1st Place Victory!'
                    : `${formatPlaceOrdinal(runSummary.place)} Place Finish`}
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                {RIDES[runSummary.rideId].name} · {getDifficultyTierDef(runSummary.difficultyTier).shortLabel}
              </p>
            </div>

            {runSummary.unlockedNextTier && (
              <div
                data-testid="unlocked-tier-banner"
                className="rounded-xl border border-emerald-400/60 bg-emerald-950/40 p-3 flex items-center justify-between gap-2"
              >
                <div>
                  <div className="text-[10px] font-black tracking-widest text-emerald-300">NEW DIFFICULTY UNLOCKED</div>
                  <div className="text-xs font-extrabold text-white mt-0.5">
                    {getDifficultyTierDef(runSummary.unlockedNextTier).shortLabel} ({getDifficultyTierDef(runSummary.unlockedNextTier).rewardMult}x Rewards)
                  </div>
                </div>
                <span
                  className="px-2 py-1 rounded-lg text-[10px] font-black text-slate-950 shrink-0"
                  style={{ backgroundColor: getDifficultyTierDef(runSummary.unlockedNextTier).badgeHex }}
                >
                  READY
                </span>
              </div>
            )}

            {runSummary.bossDefeated && runSummary.bossId && (
              <div
                data-testid="boss-victory-banner"
                className="rounded-xl bg-amber-500/15 border border-amber-400/60 p-3 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Trophy className="w-5 h-5 text-amber-300 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-amber-200 truncate">
                      Trophy Unlocked: {getMountainBoss(runSummary.bossId).trophyName}
                    </div>
                    <div className="text-[11px] text-amber-100/80">
                      Summit Crown Claimed · Boss Bounty Credited
                      {runSummary.bossArmorBroken ? ' · Armor Shattered!' : ''}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {runSummary.raceMode === 'boss' && !runSummary.bossDefeated && runSummary.bossName && (
              <div
                data-testid="boss-defeat-banner"
                className="rounded-xl bg-rose-950/50 border border-rose-500/50 p-3 space-y-1"
              >
                <div className="text-xs font-extrabold text-rose-200 flex items-center gap-1.5">
                  <Crown className="w-4 h-4 text-rose-400 shrink-0" />
                  DEFEATED BY {runSummary.bossName.toUpperCase()}
                </div>
                <div className="text-[11px] text-slate-300">
                  Place 1st ahead of the boss to claim their Mountain Trophy.
                </div>
                {runSummary.bossWeaknessHint && (
                  <div className="text-[11px] text-amber-300 font-semibold">
                    Tip: {runSummary.bossWeaknessHint}
                  </div>
                )}
              </div>
            )}

            {(runSummary.newlyUnlockedAchievements?.length ?? 0) > 0 && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 p-3">
                <div className="text-[10px] font-black tracking-widest text-amber-300">ACHIEVEMENTS UNLOCKED</div>
                <div className="mt-1 flex flex-wrap gap-2">
                  {runSummary.newlyUnlockedAchievements?.map((id) => (
                    <span key={id} className="rounded-lg bg-slate-950 px-2 py-1 text-xs font-bold text-white">
                      {achievementTitleById[id] ?? id}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {/* Race Standings Table */}
            <div className="rounded-xl bg-slate-950 border border-slate-800 divide-y divide-slate-800/80">
              {runSummary.standings.map((s) => (
                <div
                  key={s.id}
                  className={`flex items-center justify-between px-3 py-2 text-xs ${
                    s.isPlayer ? 'bg-amber-500/15 text-amber-200 font-bold' : 'text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono-tabular w-7 text-amber-400 font-bold shrink-0">
                      {formatPlaceOrdinal(s.place)}
                    </span>
                    {s.isBoss && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                    <span className="truncate">{s.name}</span>
                    {s.behaviorClass && (
                      <span className="text-[10px] text-sky-300/85 shrink-0 hidden sm:inline">
                        [{AI_BEHAVIOR_CLASSES[s.behaviorClass].label}]
                      </span>
                    )}
                    <span className="text-[11px] text-slate-500 truncate hidden md:inline">
                      · {RIDES[s.rideId].name}
                    </span>
                  </div>
                  <span className="font-mono-tabular shrink-0 ml-2">
                    {s.finishTime !== null
                      ? formatRunTime(s.finishTime)
                      : `${Math.round(s.progress * 100)}%`}
                  </span>
                </div>
              ))}
            </div>

            {/* Newly Completed Challenges */}
            {runSummary.newlyCompletedChallenges.length > 0 && (
              <div className="rounded-xl bg-emerald-950/50 border border-emerald-500/40 p-3 space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                  Challenges Completed
                </div>
                {runSummary.newlyCompletedChallenges.map((ch) => (
                  <div
                    key={ch.id}
                    className="flex items-center justify-between text-xs text-white"
                  >
                    <span className="font-semibold">{ch.title}</span>
                    <span className="font-mono-tabular text-amber-300 font-bold">
                      +{ch.rewardCoins} Coins
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-[11px] text-slate-400">Clear Time</div>
                <div className="font-mono-tabular text-sm sm:text-base font-bold text-white mt-0.5">
                  {formatRunTime(runSummary.clearTime)}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-[11px] text-slate-400">Best Time</div>
                <div className="font-mono-tabular text-sm sm:text-base font-bold text-amber-400 mt-0.5">
                  {formatRunTime(runSummary.bestTime)}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-[11px] text-slate-400">Top Speed</div>
                <div className="font-mono-tabular text-sm sm:text-base font-bold text-sky-300 mt-0.5">
                  {runSummary.topSpeedKmh} km/h
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-[11px] text-slate-400">Stunt Score</div>
                <div className="font-mono-tabular text-sm sm:text-base font-bold text-white mt-0.5">
                  {runSummary.stuntScore}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-[11px] text-slate-400">Wipeouts</div>
                <div className="font-mono-tabular text-sm sm:text-base font-bold text-white mt-0.5">
                  {runSummary.crashes}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-[11px] text-slate-400">Rewards Earned</div>
                <div className="font-mono-tabular text-sm sm:text-base font-bold text-amber-300 mt-0.5">
                  +{runSummary.totalCoinsReward} Coins
                  {(runSummary.energyCoresReward ?? 0) > 0 && (
                    <span className="text-cyan-300 text-xs ml-1.5">
                      +{runSummary.energyCoresReward} Core
                    </span>
                  )}
                  {(runSummary.legendTokensReward ?? 0) > 0 && (
                    <span className="text-yellow-300 text-xs ml-1.5">
                      +{runSummary.legendTokensReward} Token
                    </span>
                  )}
                  {(runSummary.careerXpReward ?? 0) > 0 && <span className="text-sky-300 text-xs ml-1.5">+{runSummary.careerXpReward} XP</span>}
                  {(runSummary.campaignStars ?? 0) > 0 && <span className="text-amber-200 text-xs ml-1.5">+{runSummary.campaignStars} Medals</span>}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                data-start="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRestartRun();
                }}
                className="flex-1 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold text-sm"
              >
                {runSummary.raceMode === 'boss' && !runSummary.bossDefeated
                  ? 'Retry Boss Duel'
                  : 'Ride Again'}
              </button>
              <button
                type="button"
                onClick={onReturnToTitle}
                className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm border border-slate-700"
              >
                Switch Ride
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
