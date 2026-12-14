import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
const CampaignHub = lazy(() =>
  import('./components/CampaignHub').then((module) => ({ default: module.CampaignHub })),
);
const GarageModal = lazy(() =>
  import('./components/GarageModal').then((module) => ({ default: module.GarageModal })),
);
const SnowdownLobbyModal = lazy(() =>
  import('./components/SnowdownLobbyModal').then((module) => ({ default: module.SnowdownLobbyModal })),
);
const UnityKitModal = lazy(() =>
  import('./components/UnityKitModal').then((module) => ({ default: module.UnityKitModal })),
);
import { getMountainBoss } from './game/ai';
import { CAMPAIGN_EVENTS, applyCareerRun, applyCareerSnowdown, claimCareerChallenge, getPlayerLevel, isCampaignEventUnlocked, sanitizeCareerProgress } from './game/campaign';
import { isDifficultyTierUnlocked, sanitizeDifficultyTierId } from './game/difficulty';
import { RIDES, canUnlockRide } from './game/physics';
import {
  INFINITE_CURRENCY_AMOUNT,
  PlayerSaveData,
  RIDER_OUTFITS,
  TEST_FREE_ALL_MODE,
  applyFreeAccessToSave,
  clampSafeCurrency,
  evaluateRunChallenges,
  getDefaultSnowdownStats,
  loadPlayerSave,
  persistPlayerSave,
} from './game/progression';
import { SlidewildScene, TouchControlState } from './game/SlidewildScene';
import {
  BossId,
  BuildPresetId,
  ComponentSlot,
  DifficultyTierId,
  EvolutionLevel,
  GameSettings,
  GameState,
  HudSnapshot,
  RaceMode,
  RideId,
  RiderOutfitId,
  RunSummary,
  SnowdownHudSnapshot,
  SnowdownLobbySettings,
  SnowdownMatchResult,
  VehicleStatKey,
} from './game/types';
import {
  ALL_RIDE_IDS,
  applyBuildPreset,
  evolveVehiclePurchase,
  maxUpgradeVehicle,
  resetComponentsToBalanced,
  sanitizeVehicleUpgradeState,
  setComponentEquipped,
  upgradeComponentPurchase,
  upgradeStatPurchase,
} from './game/upgrades';
import { sharedMultiplayerClient } from './net/multiplayerClient';
import { NetRoomSnapshot, sanitizeRoomCode } from './net/multiplayerProtocol';

const INITIAL_HUD: HudSnapshot = {
  speedKmh: 0,
  surface: 'packed',
  surfaceLabel: 'Packed Snow',
  elapsedTime: 0,
  progress: 0,
  place: 1,
  totalRacers: 5,
  activeZone: 'Frostbite Summit',
  score: 0,
  comboCount: 1,
  coins: 0,
  crashes: 0,
  grounded: true,
  airTime: 0,
  pendingTrickScore: 0,
  trickBanner: '',
  ragdollActive: false,
  ragdollProgress: 0,
  boostActive: false,
  boostType: null,
  boostLabel: '',
  boostTimeRemaining: 0,
  boostEnergyPct: 100,
  abilityName: 'Surge',
  abilityReadyPct: 1,
  abilityActive: false,
  magnetActive: false,
  lowGravActive: false,
  vehicleLevel: 1,
  bossActive: false,
  bossName: null,
  bossPhase: null,
  bossGapMeters: null,
  bossAlert: '',
  bossWeaknessTip: '',
  bossStunned: false,
  rivalCallout: '',
  difficultyTier: 'standard',
  finished: false,
  topSpeedKmh: 0,
  bestTime: null,
};

const INITIAL_SNOWDOWN_HUD: SnowdownHudSnapshot = {
  aliveCount: 8,
  totalCombatants: 8,
  playerHp: 150,
  playerMaxHp: 150,
  playerShield: 0,
  playerAlive: true,
  eliminations: 0,
  damageDealt: 0,
  speedKmh: 0,
  boostEnergyPct: 100,
  fireCooldownPct: 0,
  powerCooldownPct: 0,
  novaCooldownPct: 0,
  specialCooldownPct: 0,
  dodgeCooldownPct: 0,
  superCharge: 0,
  blockActive: false,
  blockEnergyPct: 100,
  counterReady: false,
  stealthActive: false,
  lockedTarget: null,
  specialAbilityName: 'Special',
  stormRadius: 104,
  outsideStorm: false,
  stormPhase: 1,
  elapsedTime: 0,
  activeBuffLabel: '',
  killFeedText: '',
  ruleset: 'last_rider',
  canSpectate: false,
  spectatingName: null,
  damagePopups: [],
  difficultyTier: 'standard',
  livePlayerCount: 1,
};

export default function App() {
  const autostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [saveData, setSaveData] = useState<PlayerSaveData>(() => loadPlayerSave());

  const [gameState, setGameState] = useState<GameState>(
    autostart ? 'playing' : 'title',
  );
  const [rideId, setRideId] = useState<RideId>(() => saveData.selectedRideId);
  const [raceMode, setRaceMode] = useState<RaceMode>('pack');
  const [selectedBossId, setSelectedBossId] = useState<BossId>('boss_baron');
  const [muted, setMuted] = useState(false);
  const [runNonce, setRunNonce] = useState(0);
  const [unityKitOpen, setUnityKitOpen] = useState(false);
  const [challengesOpen, setChallengesOpen] = useState(false);
  const [garageOpen, setGarageOpen] = useState(false);
  const [snowdownLobbyOpen, setSnowdownLobbyOpen] = useState(false);
  const [campaignOpen, setCampaignOpen] = useState(false);
  const [activeCampaignEventId, setActiveCampaignEventId] = useState<string | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [snowdownHud, setSnowdownHud] = useState<SnowdownHudSnapshot>(INITIAL_SNOWDOWN_HUD);
  const [snowdownResult, setSnowdownResult] = useState<SnowdownMatchResult | null>(null);
  const [networkRoom, setNetworkRoom] = useState<NetRoomSnapshot | null>(null);
  const [networkStatus, setNetworkStatus] = useState<{
    connected: boolean;
    clientId: string | null;
    pingMs: number | null;
    error: string | null;
  }>({
    connected: false,
    clientId: null,
    pingMs: null,
    error: null,
  });
  const [showTouchControls, setShowTouchControls] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
  });

  useEffect(() => {
    const syncTouchOnResize = () => {
      if (window.innerWidth < 768) {
        setShowTouchControls(true);
      }
    };
    window.addEventListener('resize', syncTouchOnResize);
    return () => window.removeEventListener('resize', syncTouchOnResize);
  }, []);

  const touchControlsRef = useRef<TouchControlState>({
    steer: 0,
    tuck: false,
    brake: false,
    boost: false,
    jumpQueued: false,
    recoverQueued: false,
    abilityQueued: false,
    fireQueued: false,
    powerQueued: false,
    novaQueued: false,
    superQueued: false,
    blockHeld: false,
    dodgeQueued: false,
    targetLockQueued: false,
    targetCycleQueued: false,
    spectateFinishQueued: false,
  });

  useEffect(() => {
    document.body.dataset.state = gameState;
  }, [gameState]);

  const updateSave = useCallback((updater: (prev: PlayerSaveData) => PlayerSaveData) => {
    setSaveData((prev) => {
      const nextRaw = updater(prev);
      const next = applyFreeAccessToSave(nextRaw);
      persistPlayerSave(next);
      return next;
    });
  }, []);

  const handleSelectOrUnlockRide = useCallback(
    (id: RideId) => {
      if (saveData.unlockedRides.includes(id)) {
        setRideId(id);
        updateSave((prev) => ({ ...prev, selectedRideId: id }));
        return;
      }
      const ride = RIDES[id];
      const wallet = {
        totalCoins: saveData.totalCoins,
        energyCores: saveData.energyCores,
        legendTokens: saveData.legendTokens,
      };
      if (!canUnlockRide(wallet, ride)) return;
      updateSave((prev) => {
        const prevWallet = {
          totalCoins: prev.totalCoins,
          energyCores: prev.energyCores,
          legendTokens: prev.legendTokens,
        };
        if (prev.unlockedRides.includes(id)) {
          return { ...prev, selectedRideId: id };
        }
        if (!canUnlockRide(prevWallet, ride)) {
          return prev;
        }
        return {
          ...prev,
          totalCoins: TEST_FREE_ALL_MODE ? prev.totalCoins : Math.max(0, prev.totalCoins - ride.unlockCost),
          energyCores: TEST_FREE_ALL_MODE ? prev.energyCores : Math.max(0, prev.energyCores - (ride.unlockCoreCost ?? 0)),
          legendTokens: TEST_FREE_ALL_MODE ? prev.legendTokens : Math.max(0, prev.legendTokens - (ride.unlockTokenCost ?? 0)),
          unlockedRides: [...prev.unlockedRides, id],
          selectedRideId: id,
        };
      });
      setRideId(id);
    },
    [
      saveData.unlockedRides,
      saveData.totalCoins,
      saveData.energyCores,
      saveData.legendTokens,
      updateSave,
    ],
  );

  const handleSelectOrUnlockOutfit = useCallback(
    (id: RiderOutfitId) => {
      if (TEST_FREE_ALL_MODE || saveData.unlockedOutfits.includes(id)) {
        updateSave((prev) => ({
          ...prev,
          unlockedOutfits: prev.unlockedOutfits.includes(id)
            ? prev.unlockedOutfits
            : [...prev.unlockedOutfits, id],
          selectedOutfit: id,
        }));
        return;
      }
      const cost = RIDER_OUTFITS[id].unlockCost;
      if (saveData.totalCoins < cost) return;
      updateSave((prev) => {
        if (prev.unlockedOutfits.includes(id) || prev.totalCoins < cost) return prev;
        return {
          ...prev,
          totalCoins: Math.max(0, prev.totalCoins - cost),
          unlockedOutfits: [...prev.unlockedOutfits, id],
          selectedOutfit: id,
        };
      });
    },
    [saveData.unlockedOutfits, saveData.totalCoins, updateSave],
  );

  const handleEvolveRide = useCallback(
    (id: RideId) => {
      updateSave((prev) => {
        const res = evolveVehiclePurchase(
          {
            totalCoins: prev.totalCoins,
            energyCores: prev.energyCores,
            legendTokens: prev.legendTokens,
          },
          prev.vehicleUpgrades[id],
        );
        if (!res.evolved) return prev;
        return {
          ...prev,
          totalCoins: res.wallet.totalCoins,
          energyCores: res.wallet.energyCores,
          legendTokens: res.wallet.legendTokens,
          vehicleUpgrades: {
            ...prev.vehicleUpgrades,
            [id]: res.upgrade,
          },
        };
      });
    },
    [updateSave],
  );

  const handleUpgradeStat = useCallback(
    (id: RideId, statKey: VehicleStatKey) => {
      updateSave((prev) => {
        const res = upgradeStatPurchase(
          {
            totalCoins: prev.totalCoins,
            energyCores: prev.energyCores,
            legendTokens: prev.legendTokens,
          },
          prev.vehicleUpgrades[id],
          statKey,
        );
        if (!res.upgraded) return prev;
        return {
          ...prev,
          totalCoins: res.wallet.totalCoins,
          vehicleUpgrades: {
            ...prev.vehicleUpgrades,
            [id]: res.upgrade,
          },
        };
      });
    },
    [updateSave],
  );

  const handleUpgradeComponent = useCallback(
    (id: RideId, slot: ComponentSlot) => {
      updateSave((prev) => {
        const res = upgradeComponentPurchase(
          {
            totalCoins: prev.totalCoins,
            energyCores: prev.energyCores,
            legendTokens: prev.legendTokens,
          },
          prev.vehicleUpgrades[id],
          slot,
        );
        if (!res.upgraded) return prev;
        return {
          ...prev,
          totalCoins: res.wallet.totalCoins,
          vehicleUpgrades: {
            ...prev.vehicleUpgrades,
            [id]: res.upgrade,
          },
        };
      });
    },
    [updateSave],
  );

  const handleMaxUpgradeRide = useCallback(
    (id: RideId) => {
      if (!TEST_FREE_ALL_MODE) return;
      updateSave((prev) => ({
        ...prev,
        unlockedRides: prev.unlockedRides.includes(id)
          ? prev.unlockedRides
          : [...prev.unlockedRides, id],
        vehicleUpgrades: {
          ...prev.vehicleUpgrades,
          [id]: maxUpgradeVehicle(prev.vehicleUpgrades[id]),
        },
      }));
    },
    [updateSave],
  );

  const handleEquipComponent = useCallback(
    (id: RideId, slot: ComponentSlot, optionId: string | null) => {
      updateSave((prev) => ({
        ...prev,
        vehicleUpgrades: {
          ...prev.vehicleUpgrades,
          [id]: setComponentEquipped(prev.vehicleUpgrades[id], slot, optionId),
        },
      }));
    },
    [updateSave],
  );

  const handleApplyPreset = useCallback(
    (id: RideId, preset: BuildPresetId) => {
      updateSave((prev) => ({
        ...prev,
        vehicleUpgrades: {
          ...prev.vehicleUpgrades,
          [id]: applyBuildPreset(prev.vehicleUpgrades[id], preset),
        },
      }));
    },
    [updateSave],
  );

  const handleSetPaint = useCallback(
    (id: RideId, hex: string | null) => {
      updateSave((prev) => ({
        ...prev,
        vehicleUpgrades: {
          ...prev.vehicleUpgrades,
          [id]: {
            ...prev.vehicleUpgrades[id],
            paintHex: hex,
          },
        },
      }));
    },
    [updateSave],
  );

  const handleSaveLoadout = useCallback(
    (id: RideId) => {
      updateSave((prev) => ({
        ...prev,
        savedLoadouts: {
          ...prev.savedLoadouts,
          [id]: sanitizeVehicleUpgradeState(prev.vehicleUpgrades[id]),
        },
      }));
    },
    [updateSave],
  );

  const handleLoadSavedLoadout = useCallback(
    (id: RideId) => {
      updateSave((prev) => {
        const saved = prev.savedLoadouts[id];
        if (!saved) return prev;
        return {
          ...prev,
          vehicleUpgrades: {
            ...prev.vehicleUpgrades,
            [id]: {
              ...prev.vehicleUpgrades[id],
              equippedComponents: { ...saved.equippedComponents },
              activePreset: saved.activePreset,
              paintHex: saved.paintHex,
            },
          },
        };
      });
    },
    [updateSave],
  );

  const handleResetLoadout = useCallback(
    (id: RideId) => {
      updateSave((prev) => ({
        ...prev,
        vehicleUpgrades: {
          ...prev.vehicleUpgrades,
          [id]: resetComponentsToBalanced(prev.vehicleUpgrades[id]),
        },
      }));
    },
    [updateSave],
  );

  const handleUpdateSettings = useCallback(
    (partial: Partial<GameSettings>) => {
      updateSave((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          ...partial,
        },
      }));
    },
    [updateSave],
  );

  const handleUpdateSnowdownSettings = useCallback(
    (partial: Partial<SnowdownLobbySettings>) => {
      updateSave((prev) => {
        const currSd = prev.snowdown ?? getDefaultSnowdownStats();
        return {
          ...prev,
          snowdown: {
            ...currSd,
            lobbySettings: {
              ...currSd.lobbySettings,
              ...partial,
            },
          },
        };
      });
    },
    [updateSave],
  );

  const handleStartGame = useCallback(() => {
    setActiveCampaignEventId(null);
    setCampaignOpen(false);
    setChallengesOpen(false);
    setGarageOpen(false);
    setSnowdownLobbyOpen(false);
    setRunSummary(null);
    setSnowdownResult(null);
    setRunNonce((n) => n + 1);
    document.body.dataset.state = 'playing';
    setGameState('playing');
  }, []);

  const handleStartCampaignEvent = useCallback((eventId: string) => {
    const event = CAMPAIGN_EVENTS.find((item) => item.id === eventId);
    if (!event || networkRoom || !isCampaignEventUnlocked(saveData.career, eventId)) return;
    setActiveCampaignEventId(eventId);
    setRaceMode(event.kind === 'snowdown' ? 'snowdown' : event.kind === 'champion' ? 'boss' : 'pack');
    if (event.bossId) setSelectedBossId(event.bossId);
    setCampaignOpen(false);
    setRunSummary(null);
    setSnowdownResult(null);
    setRunNonce((n) => n + 1);
    document.body.dataset.state = 'playing';
    setGameState('playing');
  }, [saveData.career, networkRoom]);

  const handleOpenCampaign = useCallback(() => {
    setChallengesOpen(false);
    setGarageOpen(false);
    setSnowdownLobbyOpen(false);
    setUnityKitOpen(false);
    updateSave((prev) => ({ ...prev, career: sanitizeCareerProgress(prev.career) }));
    setCampaignOpen(true);
  }, [updateSave]);

  const handleClaimCareerChallenge = useCallback((period: 'daily' | 'weekly', challengeId: string) => {
    updateSave((prev) => {
      const claimed = claimCareerChallenge(prev.career, period, challengeId);
      if (!claimed) return prev;
      return {
        ...prev,
        career: claimed.career,
        totalCoins: clampSafeCurrency(prev.totalCoins + claimed.coins),
      };
    });
  }, [updateSave]);

  const handleSelectDifficulty = useCallback(
    (tierId: DifficultyTierId) => {
      updateSave((prev) => {
        const clean = sanitizeDifficultyTierId(tierId);
        const unlocked = isDifficultyTierUnlocked(clean, {
          tierWins: prev.career.tierWins,
          completedEventsCount: prev.career.completedEventIds.length,
          playerLevel: getPlayerLevel(prev.career.xp),
        });
        if (!unlocked) return prev;
        return {
          ...prev,
          career: {
            ...prev.career,
            selectedDifficulty: clean,
          },
        };
      });
    },
    [updateSave],
  );

  const handleToggleAutoAscend = useCallback(() => {
    updateSave((prev) => ({
      ...prev,
      career: {
        ...prev.career,
        autoAscendDifficulty: !prev.career.autoAscendDifficulty,
      },
    }));
  }, [updateSave]);

  useEffect(() => {
    sharedMultiplayerClient.setHandlers({
      onRoomUpdated: (room) => {
        setNetworkRoom(room);
      },
      onStatusChange: (status) => {
        setNetworkStatus(status);
      },
      onMatchStarted: (room) => {
        setNetworkRoom(room);
        setRaceMode(room.mode);
        handleUpdateSnowdownSettings({
          maxPlayers: room.settings.maxPlayers,
          ruleset: room.settings.ruleset,
          startingHp: room.settings.startingHp,
          stormSpeed: room.settings.stormSpeed,
          boostersEnabled: room.settings.boostersEnabled,
          fairPlayStats: room.settings.fairPlayStats,
          lanRoomCode: room.roomCode,
        });
        setChallengesOpen(false);
        setGarageOpen(false);
        setSnowdownLobbyOpen(false);
        setRunSummary(null);
        setSnowdownResult(null);
        setRunNonce((n) => n + 1);
        document.body.dataset.state = 'playing';
        setGameState('playing');
      },
    });
    return () => {
      sharedMultiplayerClient.setHandlers({});
    };
  }, [handleUpdateSnowdownSettings]);

  const deepLinkHandledRef = useRef(false);
  useEffect(() => {
    if (deepLinkHandledRef.current || typeof window === 'undefined') return;
    deepLinkHandledRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const joinCodeRaw = params.get('joinRoom');
    if (!joinCodeRaw) return;
    const cleanCode = sanitizeRoomCode(joinCodeRaw);
    const serverParam = (params.get('server') || '').trim();
    const modeParam: RaceMode = params.get('mode') === 'pack' ? 'pack' : 'snowdown';
    setRaceMode(modeParam);
    handleUpdateSnowdownSettings({
      lanMode: 'join_lan',
      lanRoomCode: cleanCode,
      lanServerUrl: serverParam,
    });
    if (!autostart) {
      setSnowdownLobbyOpen(true);
    }
    sharedMultiplayerClient.joinRoom({
      roomCode: cleanCode,
      name: saveData.settings.playerName || 'LAN Rider',
      rideId,
      outfitId: saveData.selectedOutfit,
      evolutionLevel: saveData.vehicleUpgrades[rideId]?.evolutionLevel ?? 1,
      serverUrl: serverParam,
    });
  }, [
    autostart,
    handleUpdateSnowdownSettings,
    rideId,
    saveData.selectedOutfit,
    saveData.settings.playerName,
    saveData.vehicleUpgrades,
  ]);

  const handleRestartRun = useCallback(() => {
    setRunSummary(null);
    setSnowdownResult(null);
    setRunNonce((n) => n + 1);
    document.body.dataset.state = 'playing';
    setGameState('playing');
  }, []);

  const handleReturnToTitle = useCallback(() => {
    setActiveCampaignEventId(null);
    setCampaignOpen(false);
    setRunSummary(null);
    setSnowdownResult(null);
    setRunNonce((n) => n + 1);
    document.body.dataset.state = 'title';
    setGameState('title');
  }, []);

  const handlePauseToggle = useCallback(() => {
    setGameState((prev) => {
      if (prev === 'playing') return 'paused';
      if (prev === 'paused') return 'playing';
      return prev;
    });
  }, []);

  const activeCampaignEvent = useMemo(
    () =>
      activeCampaignEventId
        ? CAMPAIGN_EVENTS.find((item) => item.id === activeCampaignEventId) ?? null
        : null,
    [activeCampaignEventId],
  );

  const activeDifficultyTier: DifficultyTierId = activeCampaignEvent
    ? activeCampaignEvent.difficultyTier
    : saveData.career.selectedDifficulty;

  const handleSnowdownFinish = useCallback((result: SnowdownMatchResult) => {
    setSaveData((prev) => {
      const latestCareerReward = applyCareerSnowdown(
        prev.career,
        { ...result, difficultyTier: result.difficultyTier ?? activeDifficultyTier },
        activeCampaignEventId,
      );
      const currSd = prev.snowdown ?? getDefaultSnowdownStats();
      const nextBestSurvival =
        currSd.bestSurvivalTime === null
          ? result.survivalTime
          : Math.max(currSd.bestSurvivalTime, result.survivalTime);

      setSnowdownResult({
        ...result,
        difficultyTier: result.difficultyTier ?? activeDifficultyTier,
        unlockedNextTier: latestCareerReward.unlockedNextTier,
        careerXpReward: latestCareerReward.xpEarned,
        campaignStars: latestCareerReward.newStars,
        newlyUnlockedAchievements: latestCareerReward.newlyUnlockedAchievements,
      });
      setGameState('gameover');
      document.body.dataset.state = 'gameover';

      const nextSave = applyFreeAccessToSave({
        ...prev,
        totalCoins: TEST_FREE_ALL_MODE
          ? INFINITE_CURRENCY_AMOUNT
          : clampSafeCurrency(prev.totalCoins + result.rewardCoins + latestCareerReward.coinsEarned),
        career: latestCareerReward.career,
        snowdown: {
          ...currSd,
          matchesPlayed: currSd.matchesPlayed + 1,
          wins: currSd.wins + (result.victory ? 1 : 0),
          totalEliminations: currSd.totalEliminations + result.eliminations,
          bestSurvivalTime: nextBestSurvival,
        },
      });
      persistPlayerSave(nextSave);
      return nextSave;
    });
  }, [activeCampaignEventId, activeDifficultyTier]);

  const handleRunFinish = useCallback((summary: RunSummary) => {
    setSaveData((prev) => {
      const newlyCompleted = evaluateRunChallenges(summary, prev.completedChallenges);
      const challengeBonus = newlyCompleted.reduce((acc, ch) => acc + ch.rewardCoins, 0);

      let bossCoinBonus = 0;
      let bossCoreBonus = 0;
      let bossTokenBonus = 0;
      let nextTrophies = prev.bossTrophies;

      if (summary.bossDefeated && summary.bossId) {
        const bossMeta = getMountainBoss(summary.bossId);
        bossCoinBonus = bossMeta.rewardCoins;
        bossCoreBonus = bossMeta.rewardCores;
        bossTokenBonus = bossMeta.rewardTokens;
        if (!prev.bossTrophies.includes(summary.bossId)) {
          nextTrophies = [...prev.bossTrophies, summary.bossId];
        }
      }

      const resolvedTier = summary.difficultyTier ?? activeDifficultyTier;
      const careerReward = applyCareerRun(
        prev.career,
        { ...summary, difficultyTier: resolvedTier },
        activeCampaignEventId,
      );
      const totalCoinsReward = summary.totalCoinsReward + challengeBonus + bossCoinBonus + careerReward.coinsEarned;
      const coresGain = (summary.energyCoresReward ?? 1) + bossCoreBonus;
      const tokensGain = (summary.legendTokensReward ?? 0) + bossTokenBonus;

      const enrichedSummary: RunSummary = {
        ...summary,
        difficultyTier: resolvedTier,
        unlockedNextTier: careerReward.unlockedNextTier,
        newlyCompletedChallenges: newlyCompleted,
        totalCoinsReward,
        energyCoresReward: coresGain,
        legendTokensReward: tokensGain,
        careerXpReward: careerReward.xpEarned,
        campaignStars: careerReward.newStars,
        newlyUnlockedAchievements: careerReward.newlyUnlockedAchievements,
      };

      setRunSummary(enrichedSummary);
      setGameState('gameover');
      document.body.dataset.state = 'gameover';

      const nextSave = applyFreeAccessToSave({
        ...prev,
        bestTime: summary.bestTime,
        career: careerReward.career,
        totalCoins: TEST_FREE_ALL_MODE
          ? INFINITE_CURRENCY_AMOUNT
          : clampSafeCurrency(prev.totalCoins + totalCoinsReward),
        energyCores: TEST_FREE_ALL_MODE
          ? INFINITE_CURRENCY_AMOUNT
          : clampSafeCurrency(prev.energyCores + coresGain),
        legendTokens: TEST_FREE_ALL_MODE
          ? INFINITE_CURRENCY_AMOUNT
          : clampSafeCurrency(prev.legendTokens + tokensGain),
        bossTrophies: nextTrophies,
        completedChallenges: [
          ...prev.completedChallenges,
          ...newlyCompleted.map((c) => c.id),
        ],
      });
      persistPlayerSave(nextSave);
      return nextSave;
    });
  }, [activeCampaignEventId, activeDifficultyTier]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (campaignOpen) {
        if (e.code === 'Escape') setCampaignOpen(false);
        return;
      }
      if (unityKitOpen) {
        if (e.code === 'Escape') {
          setUnityKitOpen(false);
        }
        return;
      }

      if (garageOpen) {
        if (e.code === 'Escape') {
          setGarageOpen(false);
        }
        return;
      }

      if (snowdownLobbyOpen) {
        if (e.code === 'Escape') {
          setSnowdownLobbyOpen(false);
        }
        return;
      }

      if (challengesOpen) {
        if (e.code === 'Escape') {
          setChallengesOpen(false);
        }
        return;
      }

      if (gameState === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        handleStartGame();
        return;
      }

      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (gameState === 'playing' || gameState === 'paused') {
          e.preventDefault();
          handlePauseToggle();
        }
        return;
      }

      if (e.code === 'KeyM') {
        setMuted((m) => !m);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    gameState,
    campaignOpen,
    unityKitOpen,
    garageOpen,
    snowdownLobbyOpen,
    challengesOpen,
    handleStartGame,
    handlePauseToggle,
  ]);

  const rideLevels = useMemo(() => {
    const out = {} as Record<RideId, EvolutionLevel>;
    for (const rId of ALL_RIDE_IDS) {
      out[rId] = saveData.vehicleUpgrades[rId]?.evolutionLevel ?? 1;
    }
    return out;
  }, [saveData.vehicleUpgrades]);

  const snowdownStats = saveData.snowdown ?? getDefaultSnowdownStats();

  return (
    <main className="relative w-full h-full overflow-hidden bg-sky-200">
      <SlidewildScene
        gameState={gameState}
        rideId={rideId}
        vehicleUpgrade={saveData.vehicleUpgrades[rideId]}
        outfitId={saveData.selectedOutfit}
        raceMode={raceMode}
        difficultyTier={activeDifficultyTier}
        activeBossId={selectedBossId}
        snowdownSettings={snowdownStats.lobbySettings}
        networkRoom={networkRoom}
        localClientId={networkStatus.clientId}
        settings={saveData.settings}
        muted={muted}
        runNonce={runNonce}
        bestTime={saveData.bestTime}
        touchControlsRef={touchControlsRef}
        onHudUpdate={setHud}
        onRunFinish={handleRunFinish}
        onSnowdownHudUpdate={setSnowdownHud}
        onSnowdownFinish={handleSnowdownFinish}
      />

      <GameHud
        gameState={gameState}
        rideId={rideId}
        unlockedRides={saveData.unlockedRides}
        rideLevels={rideLevels}
        selectedOutfit={saveData.selectedOutfit}
        unlockedOutfits={saveData.unlockedOutfits}
        completedChallenges={saveData.completedChallenges}
        bossTrophies={saveData.bossTrophies}
        raceMode={raceMode}
        difficultyTier={activeDifficultyTier}
        career={saveData.career}
        selectedBossId={selectedBossId}
        challengesOpen={challengesOpen}
        overlayModalOpen={campaignOpen || garageOpen || snowdownLobbyOpen || unityKitOpen}
        settings={saveData.settings}
        muted={muted}
        totalCoins={saveData.totalCoins}
        energyCores={saveData.energyCores}
        legendTokens={saveData.legendTokens}
        bestTime={saveData.bestTime}
        hud={hud}
        runSummary={runSummary}
        snowdownStats={snowdownStats}
        snowdownHud={snowdownHud}
        snowdownResult={snowdownResult}
        showTouchControls={showTouchControls}
        touchControlsRef={touchControlsRef}
        onSelectRide={handleSelectOrUnlockRide}
        onSelectOutfit={handleSelectOrUnlockOutfit}
        onSelectRaceMode={setRaceMode}
        onSelectDifficulty={handleSelectDifficulty}
        onToggleAutoAscend={handleToggleAutoAscend}
        onSelectBoss={setSelectedBossId}
        onUpdateSettings={handleUpdateSettings}
        onToggleChallenges={() => {
          setCampaignOpen(false);
          setGarageOpen(false);
          setSnowdownLobbyOpen(false);
          setUnityKitOpen(false);
          setChallengesOpen((v) => !v);
        }}
        onOpenGarage={() => {
          setCampaignOpen(false);
          setChallengesOpen(false);
          setSnowdownLobbyOpen(false);
          setUnityKitOpen(false);
          setGarageOpen(true);
        }}
        onOpenSnowdownLobby={() => {
          setCampaignOpen(false);
          setChallengesOpen(false);
          setGarageOpen(false);
          setUnityKitOpen(false);
          setSnowdownLobbyOpen(true);
        }}
        onStartGame={handleStartGame}
        onPauseToggle={handlePauseToggle}
        onRestartRun={handleRestartRun}
        onReturnToTitle={handleReturnToTitle}
        onToggleMute={() => setMuted((m) => !m)}
        onToggleTouchControls={() => setShowTouchControls((v) => !v)}
        onOpenUnityKit={() => {
          setCampaignOpen(false);
          setChallengesOpen(false);
          setGarageOpen(false);
          setSnowdownLobbyOpen(false);
          setUnityKitOpen(true);
        }}
        onOpenCampaign={handleOpenCampaign}
      />

      <Suspense
        fallback={
          <div
            className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/60 p-4 backdrop-blur-sm"
            role="status"
            aria-live="polite"
          >
            <div className="flex items-center gap-3 rounded-2xl border border-cyan-200/20 bg-slate-900/95 px-5 py-4 text-sm font-semibold text-white shadow-2xl">
              <span
                aria-hidden="true"
                className="h-4 w-4 animate-spin rounded-full border-2 border-cyan-300/30 border-t-cyan-300"
              />
              Loading screen…
            </div>
          </div>
        }
      >
      {campaignOpen && (
        <CampaignHub
          career={saveData.career}
          networkRoomActive={Boolean(networkRoom)}
          onClose={() => setCampaignOpen(false)}
          onStartEvent={handleStartCampaignEvent}
          onClaimChallenge={handleClaimCareerChallenge}
        />
      )}

      {snowdownLobbyOpen && (
        <SnowdownLobbyModal
          open={snowdownLobbyOpen}
          mode={raceMode === 'pack' ? 'pack' : 'snowdown'}
          rideId={rideId}
          rideLevel={rideLevels[rideId]}
          outfitId={saveData.selectedOutfit}
          playerName={saveData.settings.playerName ?? 'Pip'}
          difficultyTier={activeDifficultyTier}
          career={saveData.career}
          snowdownStats={snowdownStats}
          networkRoom={networkRoom}
          networkStatus={networkStatus}
          onUpdatePlayerName={(name) => handleUpdateSettings({ playerName: name })}
          onUpdateSettings={handleUpdateSnowdownSettings}
          onSelectDifficulty={handleSelectDifficulty}
          onOpenGarage={() => {
            setSnowdownLobbyOpen(false);
            setGarageOpen(true);
          }}
          onStartMatch={handleStartGame}
          onClose={() => setSnowdownLobbyOpen(false)}
        />
      )}

      {garageOpen && (
        <GarageModal
          open={garageOpen}
          equippedRideId={rideId}
          saveData={saveData}
          onClose={() => setGarageOpen(false)}
          onSelectOrUnlockRide={handleSelectOrUnlockRide}
          onSelectOutfit={handleSelectOrUnlockOutfit}
          onEvolveRide={handleEvolveRide}
          onMaxUpgradeRide={handleMaxUpgradeRide}
          onUpgradeStat={handleUpgradeStat}
          onUpgradeComponent={handleUpgradeComponent}
          onEquipComponent={handleEquipComponent}
          onApplyPreset={handleApplyPreset}
          onSetPaint={handleSetPaint}
          onSaveLoadout={handleSaveLoadout}
          onLoadSavedLoadout={handleLoadSavedLoadout}
          onResetLoadout={handleResetLoadout}
        />
      )}

      {unityKitOpen && (
        <UnityKitModal
          open={unityKitOpen}
          onClose={() => setUnityKitOpen(false)}
        />
      )}
      </Suspense>
    </main>
  );
}

