import { createCareerProgress, sanitizeCareerProgress } from './campaign';
import type { CareerProgress } from './campaign';
import {
  ChallengeDef,
  GameSettings,
  INFINITE_CURRENCY_AMOUNT,
  RideId,
  RiderOutfitId,
  RunSummary,
  SnowdownCareerStats,
  SnowdownLobbySettings,
  TEST_FREE_ALL_MODE,
  VehicleUpgradeState,
} from './types';
import {
  ALL_RIDE_IDS,
  createDefaultVehicleUpgradesMap,
  sanitizeVehicleUpgradeState,
} from './upgrades';

export const ALL_OUTFIT_IDS: RiderOutfitId[] = ['crimson', 'cobalt', 'emerald', 'gold'];
export { TEST_FREE_ALL_MODE, INFINITE_CURRENCY_AMOUNT };

export interface RiderOutfit {
  id: RiderOutfitId;
  name: string;
  jacketColor: number;
  beanieColor: number;
  swatchHex: string;
  unlockCost: number;
}

export const RIDER_OUTFITS: Record<RiderOutfitId, RiderOutfit> = {
  crimson: {
    id: 'crimson',
    name: 'Alpine Crimson',
    jacketColor: 0xe63946,
    beanieColor: 0xf59e0b,
    swatchHex: '#e63946',
    unlockCost: 0,
  },
  cobalt: {
    id: 'cobalt',
    name: 'Glacier Cobalt',
    jacketColor: 0x0284c7,
    beanieColor: 0xe2e8f0,
    swatchHex: '#0284c7',
    unlockCost: 60,
  },
  emerald: {
    id: 'emerald',
    name: 'Spruce Ranger',
    jacketColor: 0x059669,
    beanieColor: 0xfde047,
    swatchHex: '#059669',
    unlockCost: 90,
  },
  gold: {
    id: 'gold',
    name: 'Summit Gold',
    jacketColor: 0xd97706,
    beanieColor: 0x1e293b,
    swatchHex: '#d97706',
    unlockCost: 140,
  },
};

export const MOUNTAIN_CHALLENGES: ChallengeDef[] = [
  {
    id: 'challenge_podium',
    title: 'Mountain Podium',
    description: 'Finish 1st or 2nd in the downhill race.',
    rewardCoins: 60,
  },
  {
    id: 'challenge_shortcut',
    title: 'Trailblazer',
    description: 'Carve through a mountain shortcut and reach Frostbite Village.',
    rewardCoins: 50,
  },
  {
    id: 'challenge_clean_run',
    title: 'Clean Descent',
    description: 'Complete the 2.2 km course with zero wipeouts.',
    rewardCoins: 75,
  },
  {
    id: 'challenge_stunt_ace',
    title: 'Airborne Ace',
    description: 'Score 1,000+ stunt points in a single run.',
    rewardCoins: 80,
  },
  {
    id: 'challenge_speed_demon',
    title: 'Downhill Rocket',
    description: 'Reach a top speed of 115+ km/h.',
    rewardCoins: 65,
  },
];

export const DEFAULT_SETTINGS: GameSettings = {
  atmosphere: 'morning',
  touchSensitivity: 1.0,
  cameraShake: true,
  musicEnabled: true,
  graphicsQuality: 'auto',
  touchScale: 1.0,
  touchOpacity: 0.9,
  touchLayout: 'standard',
  playerName: 'Pip',
};

export interface PlayerSaveData {
  bestTime: number | null;
  totalCoins: number;
  energyCores: number;
  legendTokens: number;
  selectedRideId: RideId;
  unlockedRides: RideId[];
  unlockedOutfits: RiderOutfitId[];
  selectedOutfit: RiderOutfitId;
  completedChallenges: string[];
  vehicleUpgrades: Record<RideId, VehicleUpgradeState>;
  savedLoadouts: Partial<Record<RideId, VehicleUpgradeState>>;
  bossTrophies: string[];
  settings: GameSettings;
  snowdown?: SnowdownCareerStats;
  career: CareerProgress;
}

const STORAGE_SAVE_KEY = 'sw_save_v2';
const LEGACY_BEST_TIME = 'sw_best_time_v1';
const LEGACY_TOTAL_COINS = 'sw_total_coins_v1';

export const TEST_INFINITE_TOKENS = TEST_FREE_ALL_MODE;
export const INFINITE_TOKENS_AMOUNT = INFINITE_CURRENCY_AMOUNT;

export function getDefaultSnowdownLobbySettings(): SnowdownLobbySettings {
  return {
    maxPlayers: 8,
    ruleset: 'last_rider',
    startingHp: 150,
    stormSpeed: 'standard',
    boostersEnabled: true,
    fairPlayStats: false,
    lanMode: 'solo_bots',
    lanRoomCode: 'SNOW-7777',
    lanServerUrl: '',
  };
}

export function getDefaultSnowdownStats(): SnowdownCareerStats {
  return {
    matchesPlayed: 0,
    wins: 0,
    totalEliminations: 0,
    bestSurvivalTime: null,
    lobbySettings: getDefaultSnowdownLobbySettings(),
  };
}

function sanitizeSnowdownStats(raw?: Partial<SnowdownCareerStats>): SnowdownCareerStats {
  const def = getDefaultSnowdownStats();
  if (!raw) return def;
  const rawSet = (raw.lobbySettings || {}) as Partial<SnowdownLobbySettings> & { maxPlayers?: number };
  const rawMax = rawSet.maxPlayers;
  const maxPlayers: 7 | 8 | 9 | 10 =
    rawMax === 7 || rawMax === 8 || rawMax === 9 || rawMax === 10
      ? rawMax
      : rawMax === 4 || rawMax === 6
        ? 7
        : 8;
  const startingHp =
    rawSet.startingHp === 100 || rawSet.startingHp === 150 || rawSet.startingHp === 200
      ? rawSet.startingHp
      : 150;
  const ruleset =
    rawSet.ruleset === 'last_rider' ||
    rawSet.ruleset === 'armor_brawl' ||
    rawSet.ruleset === 'frostball_frenzy'
      ? rawSet.ruleset
      : 'last_rider';
  const stormSpeed =
    rawSet.stormSpeed === 'standard' ||
    rawSet.stormSpeed === 'blitz' ||
    rawSet.stormSpeed === 'endurance'
      ? rawSet.stormSpeed
      : 'standard';
  const lanMode =
    rawSet.lanMode === 'solo_bots' ||
    rawSet.lanMode === 'host_lan' ||
    rawSet.lanMode === 'join_lan'
      ? rawSet.lanMode
      : 'solo_bots';

  return {
    matchesPlayed:
      typeof raw.matchesPlayed === 'number' && raw.matchesPlayed >= 0
        ? Math.floor(raw.matchesPlayed)
        : 0,
    wins: typeof raw.wins === 'number' && raw.wins >= 0 ? Math.floor(raw.wins) : 0,
    totalEliminations:
      typeof raw.totalEliminations === 'number' && raw.totalEliminations >= 0
        ? Math.floor(raw.totalEliminations)
        : 0,
    bestSurvivalTime:
      typeof raw.bestSurvivalTime === 'number' && raw.bestSurvivalTime > 0
        ? raw.bestSurvivalTime
        : null,
    lobbySettings: {
      maxPlayers,
      ruleset,
      startingHp,
      stormSpeed,
      boostersEnabled: typeof rawSet.boostersEnabled === 'boolean' ? rawSet.boostersEnabled : true,
      fairPlayStats: typeof rawSet.fairPlayStats === 'boolean' ? rawSet.fairPlayStats : false,
      lanMode,
      lanRoomCode:
        typeof rawSet.lanRoomCode === 'string' && rawSet.lanRoomCode.trim()
          ? rawSet.lanRoomCode.trim().toUpperCase().slice(0, 12)
          : 'SNOW-7777',
      lanServerUrl:
        typeof rawSet.lanServerUrl === 'string' ? rawSet.lanServerUrl.trim().slice(0, 128) : '',
    },
  };
}

function sanitizeSettings(raw?: Partial<GameSettings>): GameSettings {
  const s = raw || {};
  return {
    atmosphere:
      s.atmosphere === 'morning' || s.atmosphere === 'sunset' || s.atmosphere === 'twilight'
        ? s.atmosphere
        : DEFAULT_SETTINGS.atmosphere,
    touchSensitivity:
      typeof s.touchSensitivity === 'number' && Number.isFinite(s.touchSensitivity)
        ? Math.max(0.7, Math.min(1.6, s.touchSensitivity))
        : DEFAULT_SETTINGS.touchSensitivity,
    cameraShake: typeof s.cameraShake === 'boolean' ? s.cameraShake : DEFAULT_SETTINGS.cameraShake,
    musicEnabled: typeof s.musicEnabled === 'boolean' ? s.musicEnabled : DEFAULT_SETTINGS.musicEnabled,
    graphicsQuality:
      s.graphicsQuality === 'auto' ||
      s.graphicsQuality === 'low' ||
      s.graphicsQuality === 'medium' ||
      s.graphicsQuality === 'high'
        ? s.graphicsQuality
        : DEFAULT_SETTINGS.graphicsQuality,
    touchScale:
      typeof s.touchScale === 'number' && Number.isFinite(s.touchScale)
        ? Math.max(0.8, Math.min(1.35, s.touchScale))
        : DEFAULT_SETTINGS.touchScale,
    touchOpacity:
      typeof s.touchOpacity === 'number' && Number.isFinite(s.touchOpacity)
        ? Math.max(0.5, Math.min(1.0, s.touchOpacity))
        : DEFAULT_SETTINGS.touchOpacity,
    touchLayout:
      s.touchLayout === 'standard' || s.touchLayout === 'compact' || s.touchLayout === 'left_handed'
        ? s.touchLayout
        : DEFAULT_SETTINGS.touchLayout,
    playerName:
      typeof s.playerName === 'string' && s.playerName.trim()
        ? s.playerName.replace(/[<>`"'\\]/g, '').trim().slice(0, 16)
        : DEFAULT_SETTINGS.playerName,
  };
}

export function clampSafeCurrency(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.min(Math.floor(value), INFINITE_CURRENCY_AMOUNT);
}

export function formatCurrencyCount(amount: number): string {
  return TEST_FREE_ALL_MODE || amount >= INFINITE_CURRENCY_AMOUNT
    ? '∞'
    : String(clampSafeCurrency(amount));
}

export function formatTokenCount(tokens: number): string {
  return TEST_INFINITE_TOKENS || tokens >= INFINITE_TOKENS_AMOUNT
    ? '∞'
    : String(clampSafeCurrency(tokens));
}

export function applyFreeAccessToSave(
  save: PlayerSaveData,
  freeMode: boolean = TEST_FREE_ALL_MODE,
): PlayerSaveData {
  if (!freeMode) {
    return {
      ...save,
      totalCoins: clampSafeCurrency(save.totalCoins),
      energyCores: clampSafeCurrency(save.energyCores),
      legendTokens: clampSafeCurrency(save.legendTokens),
    };
  }
  return {
    ...save,
    totalCoins: INFINITE_CURRENCY_AMOUNT,
    energyCores: INFINITE_CURRENCY_AMOUNT,
    legendTokens: INFINITE_CURRENCY_AMOUNT,
    unlockedRides: [...ALL_RIDE_IDS],
    unlockedOutfits: [...ALL_OUTFIT_IDS],
  };
}

export function getDefaultSaveData(): PlayerSaveData {
  const base: PlayerSaveData = {
    bestTime: null,
    totalCoins: 100,
    energyCores: 2,
    legendTokens: 0,
    selectedRideId: 'wooden_sled',
    unlockedRides: ['wooden_sled', 'snow_tube'],
    unlockedOutfits: ['crimson'],
    selectedOutfit: 'crimson',
    completedChallenges: [],
    vehicleUpgrades: createDefaultVehicleUpgradesMap(ALL_RIDE_IDS),
    savedLoadouts: {},
    bossTrophies: [],
    settings: { ...DEFAULT_SETTINGS },
    snowdown: getDefaultSnowdownStats(),
    career: createCareerProgress(),
  };
  return applyFreeAccessToSave(base);
}

export function loadPlayerSave(): PlayerSaveData {
  const fallback = getDefaultSaveData();
  if (typeof window === 'undefined') return fallback;

  try {
    const raw = window.localStorage.getItem(STORAGE_SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerSaveData>;
      const validRideSet = new Set<RideId>(ALL_RIDE_IDS);
      const parsedRides = Array.isArray(parsed.unlockedRides)
        ? parsed.unlockedRides.filter((r): r is RideId => validRideSet.has(r))
        : [];
      const unlockedRides = Array.from(new Set<RideId>(['wooden_sled', 'snow_tube', ...parsedRides]));

      const selectedRideId: RideId =
        parsed.selectedRideId && unlockedRides.includes(parsed.selectedRideId)
          ? parsed.selectedRideId
          : 'wooden_sled';

      const vehicleUpgrades = createDefaultVehicleUpgradesMap(ALL_RIDE_IDS);
      if (parsed.vehicleUpgrades) {
        for (const rId of ALL_RIDE_IDS) {
          vehicleUpgrades[rId] = sanitizeVehicleUpgradeState(parsed.vehicleUpgrades[rId]);
        }
      }

      const savedLoadouts: Partial<Record<RideId, VehicleUpgradeState>> = {};
      if (parsed.savedLoadouts) {
        for (const rId of ALL_RIDE_IDS) {
          if (parsed.savedLoadouts[rId]) {
            savedLoadouts[rId] = sanitizeVehicleUpgradeState(parsed.savedLoadouts[rId]);
          }
        }
      }

      const loaded: PlayerSaveData = {
        bestTime:
          typeof parsed.bestTime === 'number' && parsed.bestTime > 0 ? parsed.bestTime : null,
        totalCoins:
          typeof parsed.totalCoins === 'number' && parsed.totalCoins >= 0
            ? clampSafeCurrency(parsed.totalCoins)
            : 0,
        energyCores:
          typeof parsed.energyCores === 'number' && parsed.energyCores >= 0
            ? clampSafeCurrency(parsed.energyCores)
            : 1,
        legendTokens: TEST_INFINITE_TOKENS
          ? INFINITE_TOKENS_AMOUNT
          : typeof parsed.legendTokens === 'number' && parsed.legendTokens >= 0
            ? clampSafeCurrency(parsed.legendTokens)
            : 0,
        selectedRideId:
          parsed.selectedRideId && validRideSet.has(parsed.selectedRideId)
            ? TEST_FREE_ALL_MODE || unlockedRides.includes(parsed.selectedRideId)
              ? parsed.selectedRideId
              : 'wooden_sled'
            : selectedRideId,
        unlockedRides,
        unlockedOutfits: Array.isArray(parsed.unlockedOutfits)
          ? Array.from(new Set(['crimson', ...parsed.unlockedOutfits]))
          : fallback.unlockedOutfits,
        selectedOutfit:
          parsed.selectedOutfit && RIDER_OUTFITS[parsed.selectedOutfit]
            ? parsed.selectedOutfit
            : 'crimson',
        completedChallenges: Array.isArray(parsed.completedChallenges)
          ? parsed.completedChallenges
          : [],
        vehicleUpgrades,
        savedLoadouts,
        bossTrophies: Array.isArray(parsed.bossTrophies) ? parsed.bossTrophies : [],
        settings: sanitizeSettings(parsed.settings),
        snowdown: sanitizeSnowdownStats(parsed.snowdown),
        career: sanitizeCareerProgress(parsed.career),
      };
      return applyFreeAccessToSave(loaded);
    }

    const legacyBest = Number(window.localStorage.getItem(LEGACY_BEST_TIME));
    const legacyCoins = Number(window.localStorage.getItem(LEGACY_TOTAL_COINS));
    if (Number.isFinite(legacyBest) && legacyBest > 0) {
      fallback.bestTime = legacyBest;
    }
    if (Number.isFinite(legacyCoins) && legacyCoins > 0) {
      fallback.totalCoins = clampSafeCurrency(legacyCoins);
    }
  } catch {
    // Ignore malformed storage
  }
  return applyFreeAccessToSave(fallback);
}

export function persistPlayerSave(data: PlayerSaveData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_SAVE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function computeRunCurrencyRewards(
  summary: Pick<RunSummary, 'place' | 'crashes' | 'stuntScore'>,
): { energyCores: number; legendTokens: number } {
  const energyCores =
    (summary.place <= 1 ? 2 : 1) + (summary.crashes === 0 ? 1 : 0);
  const legendTokens =
    summary.place === 1 && summary.stuntScore >= 800 ? 1 : 0;
  return { energyCores, legendTokens };
}

export function evaluateRunChallenges(
  summary: Pick<
    RunSummary,
    'place' | 'crashes' | 'stuntScore' | 'topSpeedKmh' | 'tookShortcut'
  >,
  alreadyCompletedIds: string[],
): ChallengeDef[] {
  const completedSet = new Set(alreadyCompletedIds);
  const newlyEarned: ChallengeDef[] = [];

  for (const ch of MOUNTAIN_CHALLENGES) {
    if (completedSet.has(ch.id)) continue;
    let passed = false;
    switch (ch.id) {
      case 'challenge_podium':
        passed = summary.place <= 2;
        break;
      case 'challenge_shortcut':
        passed = summary.tookShortcut;
        break;
      case 'challenge_clean_run':
        passed = summary.crashes === 0;
        break;
      case 'challenge_stunt_ace':
        passed = summary.stuntScore >= 1000;
        break;
      case 'challenge_speed_demon':
        passed = summary.topSpeedKmh >= 115;
        break;
    }
    if (passed) {
      newlyEarned.push(ch);
    }
  }

  return newlyEarned;
}
