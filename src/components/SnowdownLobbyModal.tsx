import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Radio,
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
import {
  EvolutionLevel,
  RideId,
  SnowdownCareerStats,
  SnowdownLobbySettings,
  SnowdownRuleset,
} from '../game/types';

interface SnowdownLobbyModalProps {
  open: boolean;
  rideId: RideId;
  rideLevel: EvolutionLevel;
  snowdownStats: SnowdownCareerStats;
  onUpdateSettings: (partial: Partial<SnowdownLobbySettings>) => void;
  onOpenGarage: () => void;
  onStartMatch: () => void;
  onClose: () => void;
}

interface LanPeerNotice {
  id: string;
  name: string;
  rideName: string;
  ts: number;
}

const RULESET_OPTIONS: {
  id: SnowdownRuleset;
  label: string;
  desc: string;
}[] = [
  {
    id: 'last_rider',
    label: 'Last Rider Standing',
    desc: 'Balanced arena combat with shrinking blizzard ring.',
  },
  {
    id: 'armor_brawl',
    label: 'Armor Brawl',
    desc: '+35% Hull, +40 Frost Armor, heavy ramming knockouts.',
  },
  {
    id: 'frostball_frenzy',
    label: 'Frostball Frenzy',
    desc: 'Rapid-fire Frost Bolts (30 DMG) & faster Nova recharge.',
  },
];

const AI_SLOT_NAMES = ['Mika', 'Valkyrie', 'Kestrel', 'Bramble', 'Baron', 'Sable', 'Toby'];

function formatSurvival(sec: number | null): string {
  if (sec === null) return '--:--';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const SnowdownLobbyModal: React.FC<SnowdownLobbyModalProps> = ({
  open,
  rideId,
  rideLevel,
  snowdownStats,
  onUpdateSettings,
  onOpenGarage,
  onStartMatch,
  onClose,
}) => {
  const settings = snowdownStats.lobbySettings;
  const [lanPeers, setLanPeers] = useState<LanPeerNotice[]>([]);
  const [clientId] = useState(() => `rider-${Math.random().toString(36).slice(2, 7)}`);

  // Real same-device / browser-tab BroadcastChannel presence for local Snowdown LAN rooms
  useEffect(() => {
    if (!open || settings.lanMode === 'solo_bots' || typeof BroadcastChannel === 'undefined') {
      setLanPeers([]);
      return;
    }

    const ch = new BroadcastChannel(`slidewild_snowdown_${settings.lanRoomCode}`);
    const broadcastPing = () => {
      ch.postMessage({
        type: 'ping',
        id: clientId,
        name: settings.lanMode === 'host_lan' ? 'Host Rider' : 'LAN Rider',
        rideName: RIDES[rideId].name,
      });
    };

    ch.onmessage = (ev) => {
      const data = ev.data as { type?: string; id?: string; name?: string; rideName?: string };
      if (!data || data.id === clientId || !data.id) return;
      if (data.type === 'ping') {
        setLanPeers((prev) => {
          const filtered = prev.filter((p) => p.id !== data.id);
          return [
            ...filtered,
            {
              id: data.id!,
              name: data.name || 'LAN Rider',
              rideName: data.rideName || 'Sled',
              ts: Date.now(),
            },
          ];
        });
      }
    };

    broadcastPing();
    const interval = window.setInterval(() => {
      broadcastPing();
      setLanPeers((prev) => prev.filter((p) => Date.now() - p.ts < 4500));
    }, 1200);

    return () => {
      window.clearInterval(interval);
      ch.close();
    };
  }, [open, settings.lanMode, settings.lanRoomCode, clientId, rideId]);

  if (!open) return null;

  const activeRide = RIDES[rideId];
  const emptyAiSlots = Math.max(0, settings.maxPlayers - 1 - lanPeers.length);

  return (
    <div
      data-testid="snowdown-lobby-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/88 p-3 sm:p-5 pointer-events-auto"
    >
      <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl bg-slate-900 border border-slate-700 p-4 sm:p-6 shadow-2xl space-y-4">
        {/* Header + Career Stats */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2 text-xs font-extrabold tracking-widest text-rose-400">
              <Swords className="w-4 h-4" />
              ARENA BATTLE MODE · INDEPENDENT PROGRESSION
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-black text-white mt-0.5">
              SNOWDOWN: LAST RIDER
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close Snowdown Lobby"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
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

        {/* Two-Column Match Rules + Dedicated Wi-Fi LAN Lobby */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Left: Rules & Match Settings */}
          <div className="rounded-xl bg-slate-950 border border-slate-800 p-3.5 space-y-3">
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-amber-400" />
              Match Settings &amp; Rules
            </div>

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
                    onClick={() => onUpdateSettings({ ruleset: opt.id })}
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

            {/* Arena Size & Starting HP */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <div className="text-[11px] font-semibold text-slate-400 mb-1">Riders</div>
                <div className="grid grid-cols-3 gap-1">
                  {([4, 6, 8] as const).map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      data-testid={`snowdown-players-${cnt}`}
                      onClick={() => onUpdateSettings({ maxPlayers: cnt })}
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
                      onClick={() => onUpdateSettings({ startingHp: hp })}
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
                    onClick={() => onUpdateSettings({ stormSpeed: s.id })}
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
                  onUpdateSettings({ boostersEnabled: !settings.boostersEnabled })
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
                onClick={() => onUpdateSettings({ fairPlayStats: !settings.fairPlayStats })}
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
          </div>

          {/* Right: Dedicated Snowdown Local Wi-Fi LAN Lobby */}
          <div className="rounded-xl bg-slate-950 border border-slate-800 p-3.5 space-y-3 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                  Android Wi-Fi LAN Room
                </span>
                <span className="text-[10px] font-mono-tabular text-emerald-300 font-bold flex items-center gap-1">
                  <Radio className="w-3 h-3" />
                  UDP/7777
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'solo_bots', label: 'Solo + AI' },
                    { id: 'host_lan', label: 'Host Wi-Fi' },
                    { id: 'join_lan', label: 'Join Wi-Fi' },
                  ] as const
                ).map((lm) => (
                  <button
                    key={lm.id}
                    type="button"
                    data-testid={`snowdown-lan-${lm.id}`}
                    onClick={() => onUpdateSettings({ lanMode: lm.id })}
                    className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border ${
                      settings.lanMode === lm.id
                        ? 'bg-emerald-400 text-slate-950 border-emerald-200'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                    }`}
                  >
                    {lm.label}
                  </button>
                ))}
              </div>

              {settings.lanMode !== 'solo_bots' && (
                <div className="space-y-1.5 rounded-lg bg-slate-900 border border-slate-800 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="snowdown-room-code"
                      className="text-[11px] font-semibold text-slate-300"
                    >
                      Room Code
                    </label>
                    <input
                      id="snowdown-room-code"
                      type="text"
                      value={settings.lanRoomCode}
                      maxLength={16}
                      onChange={(e) =>
                        onUpdateSettings({ lanRoomCode: e.target.value.toUpperCase() })
                      }
                      className="w-32 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-xs font-mono-tabular font-bold text-amber-300 text-center"
                    />
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Shares SlidewildLanTransport room beacon across same-Wi-Fi Android builds
                    and open browser tabs. Unfilled slots auto-fill with AI riders.
                  </p>
                </div>
              )}

              {/* Live Lobby Roster */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400">
                  <span className="flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" />
                    Arena Roster
                  </span>
                  <span className="font-mono-tabular text-slate-300">
                    {settings.maxPlayers} Combatants
                  </span>
                </div>
                <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
                  <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-400/40 text-xs">
                    <span className="font-bold text-amber-200">
                      You ({settings.lanMode === 'host_lan' ? 'Host' : 'Player'}) ·{' '}
                      {activeRide.name}
                    </span>
                    <span className="text-[10px] font-bold text-emerald-300 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> Ready
                    </span>
                  </div>

                  {lanPeers.map((peer) => (
                    <div
                      key={peer.id}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-xs"
                    >
                      <span className="font-bold text-emerald-200">
                        {peer.name} · {peer.rideName}
                      </span>
                      <span className="text-[10px] font-mono-tabular text-emerald-300">
                        LAN Live
                      </span>
                    </div>
                  ))}

                  {Array.from({ length: emptyAiSlots }).map((_, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-300"
                    >
                      <span>{AI_SLOT_NAMES[idx % AI_SLOT_NAMES.length]} (Arena Bot)</span>
                      <span className="text-[10px] font-mono-tabular text-slate-400">
                        {settings.lanMode !== 'solo_bots' && idx === 0
                          ? 'Wi-Fi / Auto-Bot'
                          : 'AI Ready'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="text-[11px] text-slate-400 bg-slate-900/90 border border-slate-800 rounded-lg p-2.5">
              Controls: <strong className="text-slate-200">F</strong> Fire Frost Bolt ·{' '}
              <strong className="text-slate-200">Q</strong> Shockwave Nova ·{' '}
              <strong className="text-slate-200">Shift</strong> Nitro Ram ·{' '}
              <strong className="text-slate-200">Space</strong> Jump
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-slate-800">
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
            onClick={() => {
              onClose();
              onStartMatch();
            }}
            className="px-6 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-display font-extrabold text-sm shadow-lg"
          >
            Start Snowdown Match
          </button>
        </div>
      </div>
    </div>
  );
};
