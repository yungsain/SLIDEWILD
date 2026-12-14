import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Crown,
  QrCode,
  Radio,
  RefreshCw,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Wifi,
  Wrench,
  X,
} from 'lucide-react';
import { RIDES } from '../game/physics';
import { getPlayerLevel, type CareerProgress } from '../game/campaign';
import {
  DIFFICULTY_TIER_ORDER,
  DIFFICULTY_TIERS,
  isDifficultyTierUnlocked,
} from '../game/difficulty';
import {
  DifficultyTierId,
  EvolutionLevel,
  RideId,
  RiderOutfitId,
  SnowdownCareerStats,
  SnowdownLobbySettings,
  SnowdownRuleset,
} from '../game/types';
import { sharedMultiplayerClient } from '../net/multiplayerClient';
import type { MultiplayerMode, NetRoomSnapshot } from '../net/multiplayerProtocol';

interface SnowdownLobbyModalProps {
  open: boolean;
  mode?: MultiplayerMode;
  rideId: RideId;
  rideLevel: EvolutionLevel;
  outfitId: RiderOutfitId;
  playerName: string;
  difficultyTier?: DifficultyTierId;
  career?: CareerProgress;
  snowdownStats: SnowdownCareerStats;
  networkRoom: NetRoomSnapshot | null;
  networkStatus: {
    connected: boolean;
    clientId: string | null;
    pingMs: number | null;
    error: string | null;
  };
  onUpdatePlayerName: (name: string) => void;
  onUpdateSettings: (partial: Partial<SnowdownLobbySettings>) => void;
  onSelectDifficulty?: (tier: DifficultyTierId) => void;
  onOpenGarage: () => void;
  onStartMatch: () => void;
  onClose: () => void;
}

const RULESET_OPTIONS: {
  id: SnowdownRuleset;
  label: string;
  desc: string;
}[] = [
  {
    id: 'last_rider',
    label: 'Last Rider Standing',
    desc: 'Balanced arena combat with shrinking blizzard ring & ice barriers.',
  },
  {
    id: 'armor_brawl',
    label: 'Armor Brawl',
    desc: '+35% Hull, +40 Frost Armor, heavy ramming & Cryo Lance knockouts.',
  },
  {
    id: 'frostball_frenzy',
    label: 'Frostball Frenzy',
    desc: 'Rapid-fire Frost Bolts (30 DMG) & faster Nova / pickup recharge.',
  },
];

const AI_SLOT_NAMES = [
  'Mika',
  'Valkyrie',
  'Kestrel',
  'Bramble',
  'Baron',
  'Sable',
  'Toby',
  'Ember',
  'Glacier',
];

function formatSurvival(sec: number | null): string {
  if (sec === null) return '--:--';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const SnowdownLobbyModal: React.FC<SnowdownLobbyModalProps> = ({
  open,
  mode = 'snowdown',
  rideId,
  rideLevel,
  outfitId,
  playerName,
  difficultyTier = 'standard',
  career,
  snowdownStats,
  networkRoom,
  networkStatus,
  onUpdatePlayerName,
  onUpdateSettings,
  onSelectDifficulty,
  onOpenGarage,
  onStartMatch,
  onClose,
}) => {
  const isPackMode = mode === 'pack';
  const settings = snowdownStats.lobbySettings;
  const difficultyUnlockInput = {
    tierWins: career?.tierWins ?? {},
    completedEventsCount: career?.completedEventIds.length ?? 0,
    playerLevel: career ? getPlayerLevel(career.xp) : 1,
  };
  const [lanUrls, setLanUrls] = useState<string[]>([]);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);

  // Discover LAN IPv4 addresses served by our Node/Express backend
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch('/api/network-info')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { urls?: string[] } | null) => {
        if (!cancelled && data?.urls) {
          setLanUrls(data.urls);
        }
      })
      .catch(() => {
        // Offline / preview fallback silently keeps window.location.origin
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const bestShareOrigin = (() => {
    const custom = (settings.lanServerUrl || '').trim();
    if (custom) return custom.replace(/\/$/, '');
    if (
      typeof window !== 'undefined' &&
      !/^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname)
    ) {
      return window.location.origin;
    }
    return lanUrls[0] ?? (typeof window !== 'undefined' ? window.location.origin : '');
  })();

  const activeRoomCode = networkRoom?.roomCode || settings.lanRoomCode;
  const shareJoinUrl = bestShareOrigin
    ? `${bestShareOrigin}/?joinRoom=${encodeURIComponent(activeRoomCode)}&mode=${encodeURIComponent(mode)}&server=${encodeURIComponent(bestShareOrigin)}`
    : '';

  // Generate QR code data URL for fast Android mobile scan-to-join
  useEffect(() => {
    if (!open || settings.lanMode === 'solo_bots' || !shareJoinUrl) {
      setQrDataUrl('');
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(shareJoinUrl, {
      width: 156,
      margin: 1,
      color: { dark: '#0f172a', light: '#f8fafc' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [open, settings.lanMode, shareJoinUrl]);

  // Keep server room profile synchronized when connected
  useEffect(() => {
    if (!open || !networkRoom) return;
    sharedMultiplayerClient.updateProfile({
      name: playerName || 'Rider',
      rideId,
      outfitId,
      evolutionLevel: rideLevel,
    });
  }, [open, Boolean(networkRoom), playerName, rideId, outfitId, rideLevel]);

  if (!open) return null;

  const activeRide = RIDES[rideId];
  const isHost = Boolean(
    networkRoom && networkStatus.clientId && networkRoom.hostClientId === networkStatus.clientId,
  );
  const localMember = networkRoom?.members.find((m) => m.clientId === networkStatus.clientId) ?? null;
  const localReady = localMember ? localMember.ready : true;
  const remoteMembers = (networkRoom?.members ?? []).filter(
    (m) => m.clientId !== networkStatus.clientId,
  );
  const effectiveMaxPlayers = networkRoom?.settings.maxPlayers ?? settings.maxPlayers;
  const connectedHumans = networkRoom
    ? Math.max(1, networkRoom.members.filter((m) => m.connected).length)
    : 1;
  const emptyAiSlots = isPackMode
    ? Math.max(0, 5 - connectedHumans)
    : Math.max(0, effectiveMaxPlayers - connectedHumans);
  const availableSlots = Math.max(
    0,
    (isPackMode ? Math.max(5, effectiveMaxPlayers) : effectiveMaxPlayers) - connectedHumans,
  );
  const hostStatusLabel = networkRoom
    ? isHost
      ? 'Host'
      : 'Connected Peer'
    : 'Local Host';
  const connectionStatusLabel = networkStatus.connected
    ? `Connected · ${networkStatus.pingMs ?? '--'}ms`
    : settings.lanMode === 'solo_bots'
      ? 'Offline (Solo + AI)'
      : 'Connecting...';

  const handleConnectHost = () => {
    onUpdateSettings({ lanMode: 'host_lan' });
    sharedMultiplayerClient.createRoom({
      roomCode: settings.lanRoomCode,
      mode,
      name: playerName || 'Host Rider',
      rideId,
      outfitId,
      evolutionLevel: rideLevel,
      serverUrl: settings.lanServerUrl,
      settings: {
        maxPlayers: settings.maxPlayers,
        ruleset: settings.ruleset,
        startingHp: settings.startingHp,
        stormSpeed: settings.stormSpeed,
        boostersEnabled: settings.boostersEnabled,
        fairPlayStats: settings.fairPlayStats,
      },
    });
  };

  const handleJoinRoom = () => {
    onUpdateSettings({ lanMode: 'join_lan' });
    sharedMultiplayerClient.joinRoom({
      roomCode: settings.lanRoomCode,
      name: playerName || 'LAN Rider',
      rideId,
      outfitId,
      evolutionLevel: rideLevel,
      serverUrl: settings.lanServerUrl,
    });
  };

  const handleSwitchSolo = () => {
    onUpdateSettings({ lanMode: 'solo_bots' });
    sharedMultiplayerClient.disconnect(true);
  };

  const handleToggleReady = () => {
    if (!networkRoom) return;
    sharedMultiplayerClient.updateProfile({ ready: !localReady });
  };

  const handleCopyShareLink = () => {
    if (!shareJoinUrl || typeof navigator === 'undefined' || !navigator.clipboard) return;
    void navigator.clipboard.writeText(shareJoinUrl).then(() => {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    });
  };

  const handleLaunchMatch = () => {
    if (settings.lanMode !== 'solo_bots' && networkRoom && isHost) {
      sharedMultiplayerClient.startMatch();
      return;
    }
    onClose();
    onStartMatch();
  };

  const updateRoomOrLocalSettings = (partial: Partial<SnowdownLobbySettings>) => {
    onUpdateSettings(partial);
    if (networkRoom && isHost) {
      sharedMultiplayerClient.updateSettings({
        maxPlayers: partial.maxPlayers,
        ruleset: partial.ruleset,
        startingHp: partial.startingHp,
        stormSpeed: partial.stormSpeed,
        boostersEnabled: partial.boostersEnabled,
        fairPlayStats: partial.fairPlayStats,
      });
    }
  };

  return (
    <div
      data-testid={isPackMode ? 'pack-lobby-modal' : 'snowdown-lobby-modal'}
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/88 p-3 sm:p-5 pointer-events-auto"
    >
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl bg-slate-900 border border-slate-700 p-4 sm:p-6 shadow-2xl space-y-4">
        {/* Header + Career Stats */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-800">
          <div>
            <div className={`flex items-center gap-2 text-xs font-extrabold tracking-widest ${isPackMode ? 'text-amber-400' : 'text-rose-400'}`}>
              <Swords className="w-4 h-4" />
              {isPackMode
                ? 'DOWNHILL PACK RACE · 2.2 KM DESCENT · WI-FI MULTIPLAYER'
                : 'ARENA BATTLE MODE · 7–10 RIDERS · WI-FI MULTIPLAYER'}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-black text-white mt-0.5">
              {isPackMode ? 'MOUNTAIN PACK: WI-FI LOBBY' : 'SNOWDOWN: LAST RIDER'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close Lobby"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Explicit Capacity, Host, Ready & Connection Readout Strip */}
        <div
          data-testid="lobby-status-metrics"
          className="grid grid-cols-3 sm:grid-cols-6 gap-2"
        >
          <div className="rounded-xl bg-slate-950 border border-slate-800 px-2.5 py-2 text-center">
            <div className="text-[10px] text-slate-400">Max Players</div>
            <div data-testid="lobby-max-players" className="font-mono-tabular text-sm font-black text-white mt-0.5">
              {isPackMode ? Math.max(5, effectiveMaxPlayers) : effectiveMaxPlayers}
            </div>
          </div>
          <div className="rounded-xl bg-slate-950 border border-slate-800 px-2.5 py-2 text-center">
            <div className="text-[10px] text-slate-400">Human Players</div>
            <div data-testid="lobby-human-players" className="font-mono-tabular text-sm font-black text-emerald-300 mt-0.5">
              {connectedHumans}
            </div>
          </div>
          <div className="rounded-xl bg-slate-950 border border-slate-800 px-2.5 py-2 text-center">
            <div className="text-[10px] text-slate-400">AI Opponents</div>
            <div data-testid="lobby-ai-players" className="font-mono-tabular text-sm font-black text-sky-300 mt-0.5">
              {emptyAiSlots}
            </div>
          </div>
          <div className="rounded-xl bg-slate-950 border border-slate-800 px-2.5 py-2 text-center">
            <div className="text-[10px] text-slate-400">Available Slots</div>
            <div data-testid="lobby-available-slots" className="font-mono-tabular text-sm font-black text-amber-300 mt-0.5">
              {availableSlots}
            </div>
          </div>
          <div className="rounded-xl bg-slate-950 border border-slate-800 px-2.5 py-2 text-center">
            <div className="text-[10px] text-slate-400">Host Status</div>
            <div data-testid="lobby-host-status" className="text-xs font-extrabold text-amber-200 mt-0.5 truncate">
              {hostStatusLabel}
            </div>
          </div>
          <div className="rounded-xl bg-slate-950 border border-slate-800 px-2.5 py-2 text-center">
            <div className="text-[10px] text-slate-400">Connection</div>
            <div
              data-testid="lobby-connection-status"
              className={`text-xs font-extrabold mt-0.5 truncate ${networkStatus.connected ? 'text-emerald-300' : 'text-slate-300'}`}
            >
              {connectionStatusLabel}
            </div>
          </div>
        </div>

        {/* Career Telemetry & Equipped Ride Strip */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-slate-400">
                Equipped Arena Vehicle
              </div>
              <div className="text-sm font-extrabold text-white truncate">
                {activeRide.name}{' '}
                <span className="text-amber-400 font-mono-tabular">Lv {rideLevel}</span>
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {settings.fairPlayStats
                  ? 'Balanced L3 Arena Tuning Active'
                  : 'Using Your 3D Garage Upgrades'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenGarage();
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs shrink-0"
            >
              <Wrench className="w-3.5 h-3.5" />
              3D Garage
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-slate-950 border border-slate-800 p-2.5 text-center">
              <div className="text-[10px] text-slate-400 flex items-center justify-center gap-1">
                <Trophy className="w-3 h-3 text-amber-400" /> Wins
              </div>
              <div className="font-mono-tabular text-base font-black text-white mt-0.5">
                {snowdownStats.wins}/{snowdownStats.matchesPlayed}
              </div>
            </div>
            <div className="rounded-xl bg-slate-950 border border-slate-800 p-2.5 text-center">
              <div className="text-[10px] text-slate-400 flex items-center justify-center gap-1">
                <Skull className="w-3 h-3 text-rose-400" /> Total KOs
              </div>
              <div className="font-mono-tabular text-base font-black text-white mt-0.5">
                {snowdownStats.totalEliminations}
              </div>
            </div>
            <div className="rounded-xl bg-slate-950 border border-slate-800 p-2.5 text-center">
              <div className="text-[10px] text-slate-400">Best Survival</div>
              <div className="font-mono-tabular text-base font-black text-cyan-300 mt-0.5">
                {formatSurvival(snowdownStats.bestSurvivalTime)}
              </div>
            </div>
          </div>
        </div>

        {/* Two-Column Match Rules + Real WebSocket Wi-Fi Room */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Left: Rules & Match Settings (Snowdown Arena Rules or Pack Race Summary) */}
          <div className="rounded-xl bg-slate-950 border border-slate-800 p-3.5 space-y-3">
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-amber-400" />
              {isPackMode ? 'Downhill Pack Race Settings' : 'Match Settings & Rules'}
            </div>

            {isPackMode ? (
              <div className="space-y-2.5">
                <div className="rounded-lg bg-slate-900 border border-slate-800 p-3 text-xs text-slate-300 space-y-1.5">
                  <div className="font-bold text-amber-300">
                    2.2 km Alpine Descent · Real Wi-Fi Pack Racing
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Race connected Android/browser friends side-by-side down Frostbite Summit through 7 mountain shortcuts, stunts, and 12 course boosters. Snowdown combat weapons and the blizzard storm stay disabled here.
                  </p>
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-slate-400 mb-1">
                    Room Capacity (7–10 Racers Max)
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {([7, 8, 9, 10] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        data-testid={`snowdown-players-${cnt}`}
                        onClick={() => updateRoomOrLocalSettings({ maxPlayers: cnt })}
                        className={`py-1.5 rounded-lg text-xs font-bold border ${
                          settings.maxPlayers === cnt
                            ? 'bg-amber-500 text-slate-950 border-amber-300'
                            : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                        }`}
                      >
                        {cnt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <>
                {/* Ruleset */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-400">Combat Ruleset</div>
                  {RULESET_OPTIONS.map((opt) => {
                    const active = settings.ruleset === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`snowdown-rule-${opt.id}`}
                        onClick={() => updateRoomOrLocalSettings({ ruleset: opt.id })}
                        className={`w-full text-left px-3 py-2 rounded-lg border transition-colors ${
                          active
                            ? 'bg-rose-500/20 border-rose-400 text-white'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        <div className="text-xs font-bold">{opt.label}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">{opt.desc}</div>
                      </button>
                    );
                  })}
                </div>

                {/* Arena Size (7-10 Riders) & Starting HP */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <div className="text-[11px] font-semibold text-slate-400 mb-1">
                      Riders (7–10)
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {([7, 8, 9, 10] as const).map((cnt) => (
                        <button
                          key={cnt}
                          type="button"
                          data-testid={`snowdown-players-${cnt}`}
                          onClick={() => updateRoomOrLocalSettings({ maxPlayers: cnt })}
                          className={`py-1.5 rounded-lg text-xs font-bold border ${
                            settings.maxPlayers === cnt
                              ? 'bg-amber-500 text-slate-950 border-amber-300'
                              : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                          }`}
                        >
                          {cnt}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] font-semibold text-slate-400 mb-1">Starting HP</div>
                    <div className="grid grid-cols-3 gap-1">
                      {([100, 150, 200] as const).map((hp) => (
                        <button
                          key={hp}
                          type="button"
                          onClick={() => updateRoomOrLocalSettings({ startingHp: hp })}
                          className={`py-1.5 rounded-lg text-xs font-bold border ${
                            settings.startingHp === hp
                              ? 'bg-emerald-400 text-slate-950 border-emerald-200'
                              : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                          }`}
                        >
                          {hp}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Blizzard Storm Pace */}
                <div>
                  <div className="text-[11px] font-semibold text-slate-400 mb-1">
                    Blizzard Storm Ring Pace
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'blitz', label: 'Blitz 55s' },
                        { id: 'standard', label: 'Standard 90s' },
                        { id: 'endurance', label: 'Endure 130s' },
                      ] as const
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => updateRoomOrLocalSettings({ stormSpeed: s.id })}
                        className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border ${
                          settings.stormSpeed === s.id
                            ? 'bg-sky-400 text-slate-950 border-sky-200'
                            : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Toggles */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      updateRoomOrLocalSettings({ boostersEnabled: !settings.boostersEnabled })
                    }
                    className={`py-2 px-2.5 rounded-lg text-[11px] font-bold border flex items-center justify-center gap-1.5 ${
                      settings.boostersEnabled
                        ? 'bg-slate-800 text-cyan-300 border-cyan-500/40'
                        : 'bg-slate-900 text-slate-400 border-slate-800'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Boosters: {settings.boostersEnabled ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateRoomOrLocalSettings({ fairPlayStats: !settings.fairPlayStats })
                    }
                    className={`py-2 px-2.5 rounded-lg text-[11px] font-bold border flex items-center justify-center gap-1.5 ${
                      settings.fairPlayStats
                        ? 'bg-slate-800 text-amber-300 border-amber-500/40'
                        : 'bg-slate-900 text-slate-300 border-slate-800'
                    }`}
                  >
                    <Cpu className="w-3.5 h-3.5" />
                    {settings.fairPlayStats ? 'Fair-Play L3' : 'Garage Stats'}
                  </button>
                </div>
              </>
            )}

            {onSelectDifficulty && (
              <div className="pt-2 border-t border-slate-800 space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-400">
                  AI &amp; Storm Difficulty Tier
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {DIFFICULTY_TIER_ORDER.map((tid) => {
                    const tier = DIFFICULTY_TIERS[tid];
                    const unlocked = isDifficultyTierUnlocked(tid, difficultyUnlockInput);
                    const selected = difficultyTier === tid;
                    const shortLabel =
                      tid === 'standard'
                        ? 'Std'
                        : tid === 'mid_range'
                          ? 'Mid'
                          : tid === 'pro'
                            ? 'Pro'
                            : tid === 'hard'
                              ? 'Hard'
                              : 'V.Hard';
                    return (
                      <button
                        key={tid}
                        type="button"
                        disabled={!unlocked}
                        title={unlocked ? tier.tagline : `Locked: ${tier.unlockHint}`}
                        onClick={() => onSelectDifficulty(tid)}
                        className={`py-1 px-1 rounded-lg text-[10px] font-bold border ${
                          selected
                            ? 'text-slate-950 border-white/80 font-extrabold'
                            : unlocked
                              ? 'bg-slate-900 text-slate-200 border-slate-800 hover:bg-slate-800'
                              : 'bg-slate-950 text-slate-600 border-slate-800 cursor-not-allowed'
                        }`}
                        style={selected ? { backgroundColor: tier.badgeHex } : undefined}
                      >
                        {shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right: Dedicated Snowdown Real-Time Wi-Fi WebSocket Lobby */}
          <div className="rounded-xl bg-slate-950 border border-slate-800 p-3.5 space-y-3 flex flex-col justify-between">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                  Live Wi-Fi Room
                </span>
                <span className="text-[10px] font-mono-tabular font-bold flex items-center gap-1">
                  <Radio
                    className={`w-3 h-3 ${
                      networkStatus.connected ? 'text-emerald-400' : 'text-slate-500'
                    }`}
                  />
                  {networkStatus.connected
                    ? `WS ${networkStatus.pingMs ?? '--'}ms`
                    : 'Offline / AI Ready'}
                </span>
              </div>

              {/* Player Callsign + Room Mode Selector */}
              <div className="flex items-center gap-2">
                <label
                  htmlFor="snowdown-player-name"
                  className="text-[11px] font-semibold text-slate-400 shrink-0"
                >
                  Rider Name
                </label>
                <input
                  id="snowdown-player-name"
                  type="text"
                  maxLength={16}
                  value={playerName}
                  onChange={(e) => onUpdatePlayerName(e.target.value)}
                  className="flex-1 min-w-0 px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-xs font-bold text-white"
                  placeholder="Rider"
                />
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  data-testid="snowdown-lan-solo_bots"
                  onClick={handleSwitchSolo}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border ${
                    settings.lanMode === 'solo_bots'
                      ? 'bg-emerald-400 text-slate-950 border-emerald-200'
                      : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                  }`}
                >
                  Solo + AI
                </button>
                <button
                  type="button"
                  data-testid="snowdown-lan-host_lan"
                  onClick={handleConnectHost}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border ${
                    settings.lanMode === 'host_lan'
                      ? 'bg-emerald-400 text-slate-950 border-emerald-200'
                      : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                  }`}
                >
                  Host Wi-Fi
                </button>
                <button
                  type="button"
                  data-testid="snowdown-lan-join_lan"
                  onClick={handleJoinRoom}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border ${
                    settings.lanMode === 'join_lan'
                      ? 'bg-emerald-400 text-slate-950 border-emerald-200'
                      : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                  }`}
                >
                  Join Wi-Fi
                </button>
              </div>

              {settings.lanMode !== 'solo_bots' && (
                <div className="space-y-2 rounded-lg bg-slate-900 border border-slate-800 p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <label
                        htmlFor="snowdown-room-code"
                        className="text-[11px] font-semibold text-slate-300"
                      >
                        Room
                      </label>
                      <input
                        id="snowdown-room-code"
                        type="text"
                        value={settings.lanRoomCode}
                        maxLength={12}
                        onChange={(e) =>
                          onUpdateSettings({ lanRoomCode: e.target.value.toUpperCase() })
                        }
                        className="w-28 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-xs font-mono-tabular font-bold text-amber-300 text-center"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={
                        settings.lanMode === 'host_lan' ? handleConnectHost : handleJoinRoom
                      }
                      className="flex items-center gap-1 px-2.5 py-1 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-[11px]"
                    >
                      <RefreshCw className="w-3 h-3" />
                      {networkRoom ? 'Sync' : settings.lanMode === 'host_lan' ? 'Open Room' : 'Connect'}
                    </button>
                  </div>

                  {settings.lanMode === 'join_lan' && (
                    <div className="flex items-center gap-1.5">
                      <label
                        htmlFor="snowdown-server-url"
                        className="text-[10px] font-semibold text-slate-400 shrink-0"
                      >
                        Host IP
                      </label>
                      <input
                        id="snowdown-server-url"
                        type="text"
                        value={settings.lanServerUrl ?? ''}
                        onChange={(e) => onUpdateSettings({ lanServerUrl: e.target.value })}
                        placeholder={bestShareOrigin || 'http://192.168.1.x:3000'}
                        className="flex-1 min-w-0 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[11px] font-mono-tabular text-sky-200"
                      />
                    </div>
                  )}

                  {networkStatus.error && (
                    <div className="text-[10px] font-semibold text-amber-300 bg-amber-500/10 border border-amber-500/40 rounded px-2 py-1">
                      {networkStatus.error}
                    </div>
                  )}

                  {qrDataUrl && (
                    <div className="flex items-center gap-2.5 pt-1 border-t border-slate-800/80">
                      <img
                        src={qrDataUrl}
                        alt="Scan QR on Android to join Snowdown room"
                        className="w-20 h-20 rounded-lg border border-slate-700 bg-white p-0.5 shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="text-[10px] font-bold text-emerald-300 flex items-center gap-1">
                          <QrCode className="w-3 h-3 shrink-0" />
                          Scan to Join on Same Wi-Fi
                        </div>
                        <div className="text-[10px] font-mono-tabular text-slate-400 truncate">
                          {shareJoinUrl}
                        </div>
                        <button
                          type="button"
                          onClick={handleCopyShareLink}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-slate-200"
                        >
                          {copiedLink ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" /> Copy Join Link
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Live Lobby Roster */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400">
                  <span className="flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" />
                    {isPackMode ? 'Pack Roster' : 'Arena Roster'}
                  </span>
                  <span className="font-mono-tabular text-slate-300">
                    {connectedHumans} Human · {emptyAiSlots} AI · {availableSlots} Free
                  </span>
                </div>
                <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
                  <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-400/40 text-xs">
                    <span className="font-bold text-amber-200 flex items-center gap-1 truncate">
                      {(isHost || !networkRoom) && <Crown className="w-3 h-3 text-amber-300 shrink-0" />}
                      {playerName || 'You'} · {activeRide.name}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {networkRoom ? (
                        <button
                          type="button"
                          data-testid="lobby-ready-toggle"
                          onClick={handleToggleReady}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 border ${
                            localReady
                              ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                              : 'bg-slate-800 border-slate-600 text-slate-300'
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          {localReady ? 'Ready' : 'Not Ready'}
                        </button>
                      ) : (
                        <span className="text-[10px] font-bold text-emerald-300 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> Ready
                        </span>
                      )}
                    </div>
                  </div>

                  {remoteMembers.map((peer) => (
                    <div
                      key={peer.clientId}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-xs"
                    >
                      <span className="font-bold text-emerald-200 flex items-center gap-1 truncate">
                        {peer.isHost && <Crown className="w-3 h-3 text-amber-300 shrink-0" />}
                        {peer.name} · {RIDES[peer.rideId as RideId]?.name ?? peer.rideId}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0 text-[10px] font-mono-tabular">
                        <span className={peer.ready ? 'text-emerald-300 font-bold' : 'text-amber-300'}>
                          {peer.ready ? 'Ready' : 'Waiting'}
                        </span>
                        <span className="text-slate-500">·</span>
                        <span className={peer.connected ? 'text-sky-300' : 'text-rose-300'}>
                          {peer.connected ? 'Connected' : 'Reconnecting'}
                        </span>
                      </div>
                    </div>
                  ))}

                  {Array.from({ length: emptyAiSlots }).map((_, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-300"
                    >
                      <span>{AI_SLOT_NAMES[idx % AI_SLOT_NAMES.length]} (AI Opponent)</span>
                      <span className="text-[10px] font-mono-tabular text-slate-400">
                        AI Fill
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="text-[10px] sm:text-[11px] text-slate-400 bg-slate-900/90 border border-slate-800 rounded-lg p-2.5 leading-relaxed">
              {isPackMode ? (
                <>
                  <strong className="text-slate-200">W/↑</strong> Tuck ·{' '}
                  <strong className="text-slate-200">A/D</strong> Carve ·{' '}
                  <strong className="text-slate-200">Space</strong> Jump &amp; Flip ·{' '}
                  <strong className="text-slate-200">Shift</strong> Nitro ·{' '}
                  <strong className="text-slate-200">X</strong> Vehicle Special
                </>
              ) : (
                <>
                  <strong className="text-slate-200">F</strong> Bolt ·{' '}
                  <strong className="text-slate-200">G/RMB</strong> Cryo Lance ·{' '}
                  <strong className="text-slate-200">Q</strong> Nova ·{' '}
                  <strong className="text-slate-200">X</strong> Special ·{' '}
                  <strong className="text-slate-200">V</strong> Super ·{' '}
                  <strong className="text-slate-200">B</strong> Block/Parry ·{' '}
                  <strong className="text-slate-200">C</strong> Dodge ·{' '}
                  <strong className="text-slate-200">Tab/T</strong> Lock/Cycle
                </>
              )}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-800">
          <div className="text-[11px] text-slate-400">
            {networkRoom && !isHost
              ? 'Connected to room — waiting for Host to start (or launch Solo).'
              : 'Empty slots auto-fill with AI opponents so matches start immediately.'}
          </div>
          <div className="flex flex-wrap items-center gap-2.5 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm border border-slate-700"
            >
              Back to Menu
            </button>
            <button
              type="button"
              data-testid="snowdown-lobby-start"
              data-start="true"
              onClick={handleLaunchMatch}
              className={`px-6 py-2.5 rounded-xl text-white font-display font-extrabold text-sm shadow-lg ${
                isPackMode
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                  : 'bg-rose-500 hover:bg-rose-400'
              }`}
            >
              {networkRoom && !isHost
                ? 'Play Local Now'
                : isPackMode
                  ? 'Start Pack Race'
                  : 'Start Snowdown Match'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
