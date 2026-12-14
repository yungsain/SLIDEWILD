import { RIDES } from './physics';
import { RIDER_OUTFITS } from './progression';
import {
  getDifficultyTierDef,
  getSnowdownEscalationMultiplier,
  sanitizeDifficultyTierId,
} from './difficulty';
import {
  BoosterType,
  DifficultyTierId,
  EvolutionLevel,
  InputState,
  LockedTargetHudInfo,
  RideId,
  RiderOutfitId,
  SnowdownAiPolicy,
  SnowdownCombatant,
  SnowdownDamagePopup,
  SnowdownHazard,
  SnowdownHudSnapshot,
  SnowdownIceBarrier,
  SnowdownLobbySettings,
  SnowdownMatchResult,
  SnowdownPickup,
  SnowdownStandingRow,
  SnowdownState,
  SnowdownStealthZone,
  SurfaceType,
  VehicleUpgradeState,
} from './types';
import { computeEffectiveRideStats, createDefaultVehicleUpgradeState } from './upgrades';
import type {
  NetCombatActionEvent,
  NetCombatantTelemetry,
  NetDamageEvent,
  NetRoomSnapshot,
  NetSnowdownWorldSync,
} from '../net/multiplayerProtocol';

export const SNOWDOWN_ARENA_RADIUS = 112;
export const SNOWDOWN_INITIAL_STORM_RADIUS = 104;
export const SNOWDOWN_MIN_STORM_RADIUS = 14;

export interface ArenaRampDef {
  id: string;
  x: number;
  z: number;
  width: number;
  length: number;
  height: number;
  yaw: number;
}

export interface ArenaPillarDef {
  id: string;
  x: number;
  z: number;
  radius: number;
  height: number;
  kind: 'basalt' | 'pine';
}

export const SNOWDOWN_RAMPS: ArenaRampDef[] = [
  { id: 'ar_north', x: 0, z: -34, width: 8.5, length: 9.5, height: 2.3, yaw: Math.PI },
  { id: 'ar_south', x: 0, z: 34, width: 8.5, length: 9.5, height: 2.3, yaw: 0 },
  { id: 'ar_east', x: 34, z: 0, width: 8.5, length: 9.5, height: 2.3, yaw: Math.PI * 0.5 },
  { id: 'ar_west', x: -34, z: 0, width: 8.5, length: 9.5, height: 2.3, yaw: -Math.PI * 0.5 },
];

export const SNOWDOWN_PILLARS: ArenaPillarDef[] = [
  { id: 'ap_1', x: -22, z: -22, radius: 2.3, height: 6.2, kind: 'basalt' },
  { id: 'ap_2', x: 22, z: -22, radius: 2.3, height: 6.2, kind: 'basalt' },
  { id: 'ap_3', x: -22, z: 22, radius: 2.3, height: 6.2, kind: 'basalt' },
  { id: 'ap_4', x: 22, z: 22, radius: 2.3, height: 6.2, kind: 'basalt' },
  { id: 'ap_5', x: -50, z: -18, radius: 2.1, height: 7.4, kind: 'pine' },
  { id: 'ap_6', x: 50, z: 18, radius: 2.1, height: 7.4, kind: 'pine' },
  { id: 'ap_7', x: 18, z: -50, radius: 2.1, height: 7.4, kind: 'pine' },
  { id: 'ap_8', x: -18, z: 50, radius: 2.1, height: 7.4, kind: 'pine' },
];

export const SNOWDOWN_ICE_BARRIERS_DEF: Omit<SnowdownIceBarrier, 'destroyed'>[] = [
  { id: 'ib_1', x: -14, z: 0, radius: 2.2, height: 2.8, hp: 80, maxHp: 80 },
  { id: 'ib_2', x: 14, z: 0, radius: 2.2, height: 2.8, hp: 80, maxHp: 80 },
  { id: 'ib_3', x: 0, z: -14, radius: 2.2, height: 2.8, hp: 80, maxHp: 80 },
  { id: 'ib_4', x: 0, z: 14, radius: 2.2, height: 2.8, hp: 80, maxHp: 80 },
  { id: 'ib_5', x: -34, z: -34, radius: 2.3, height: 3.0, hp: 80, maxHp: 80 },
  { id: 'ib_6', x: 34, z: -34, radius: 2.3, height: 3.0, hp: 80, maxHp: 80 },
  { id: 'ib_7', x: -34, z: 34, radius: 2.3, height: 3.0, hp: 80, maxHp: 80 },
  { id: 'ib_8', x: 34, z: 34, radius: 2.3, height: 3.0, hp: 80, maxHp: 80 },
];

export const SNOWDOWN_STEALTH_ZONES: SnowdownStealthZone[] = [
  { id: 'sz_nw', x: -46, z: -46, radius: 9.5 },
  { id: 'sz_ne', x: 46, z: -46, radius: 9.5 },
  { id: 'sz_sw', x: -46, z: 46, radius: 9.5 },
  { id: 'sz_se', x: 46, z: 46, radius: 9.5 },
];

export const SNOWDOWN_HAZARDS_DEF: Omit<SnowdownHazard, 'active' | 'telegraphing'>[] = [
  { id: 'hz_1', x: -24, z: 0, radius: 4.5, cyclePeriod: 9.5, phaseOffset: 0 },
  { id: 'hz_2', x: 24, z: 0, radius: 4.5, cyclePeriod: 9.5, phaseOffset: 4.75 },
  { id: 'hz_3', x: 0, z: -24, radius: 4.5, cyclePeriod: 11.0, phaseOffset: 2.5 },
  { id: 'hz_4', x: 0, z: 24, radius: 4.5, cyclePeriod: 11.0, phaseOffset: 8.0 },
];

const ARENA_PICKUP_SLOTS: { id: string; type: BoosterType; label: string; x: number; z: number }[] = [
  { id: 'sp_center', type: 'invincible_shield', label: 'Invincible Shield', x: 0, z: 0 },
  { id: 'sp_nw', type: 'hyper_boost', label: 'Hyper Boost', x: -42, z: -28 },
  { id: 'sp_ne', type: 'powder_shield', label: 'Frost Armor +40', x: 42, z: -28 },
  { id: 'sp_sw', type: 'shockwave_pulse', label: 'Shockwave Pulse', x: -42, z: 28 },
  { id: 'sp_se', type: 'turbo_pad', label: 'Turbo Surge', x: 42, z: 28 },
  { id: 'sp_n', type: 'heal_pack', label: 'Med Pack +45', x: 0, z: -62 },
  { id: 'sp_s', type: 'heal_pack', label: 'Med Pack +45', x: 0, z: 62 },
  { id: 'sp_w', type: 'energy_cell', label: 'Energy Cell +Super', x: -62, z: 0 },
  { id: 'sp_e', type: 'gravity_flip', label: 'Zero-G Float', x: 62, z: 0 },
];

interface AiFighterSeed {
  id: string;
  name: string;
  rideId: RideId;
  evolutionLevel: EvolutionLevel;
  jacketColor: number;
  beanieColor: number;
  aiPolicy: SnowdownAiPolicy;
}

const SNOWDOWN_AI_ROSTER: AiFighterSeed[] = [
  { id: 'sd_mika', name: 'Mika', rideId: 'rocket_sled', evolutionLevel: 3, jacketColor: 0x2563eb, beanieColor: 0x38bdf8, aiPolicy: 'brawler' },
  { id: 'sd_valkyrie', name: 'Valkyrie', rideId: 'sawblade_carver', evolutionLevel: 4, jacketColor: 0xdc2626, beanieColor: 0xf8fafc, aiPolicy: 'flanker' },
  { id: 'sd_kestrel', name: 'Kestrel', rideId: 'ice_drifter', evolutionLevel: 3, jacketColor: 0x0ea5e9, beanieColor: 0xfef08a, aiPolicy: 'sharpshooter' },
  { id: 'sd_bramble', name: 'Bramble', rideId: 'spring_jumper', evolutionLevel: 3, jacketColor: 0x059669, beanieColor: 0xfacc15, aiPolicy: 'scavenger' },
  { id: 'sd_baron', name: 'Baron', rideId: 'armoured_tank', evolutionLevel: 4, jacketColor: 0x334155, beanieColor: 0xfacc15, aiPolicy: 'brawler' },
  { id: 'sd_sable', name: 'Sable', rideId: 'hover_glider', evolutionLevel: 4, jacketColor: 0x0f766e, beanieColor: 0x67e8f9, aiPolicy: 'sharpshooter' },
  { id: 'sd_toby', name: 'Toby', rideId: 'snow_tube', evolutionLevel: 3, jacketColor: 0x7c3aed, beanieColor: 0xfb7185, aiPolicy: 'flanker' },
  { id: 'sd_ember', name: 'Ember', rideId: 'jet_snowmobile', evolutionLevel: 4, jacketColor: 0xdb2777, beanieColor: 0xfde047, aiPolicy: 'scavenger' },
  { id: 'sd_glacier', name: 'Glacier', rideId: 'anti_grav_pod', evolutionLevel: 5, jacketColor: 0x4f46e5, beanieColor: 0xa5f3fc, aiPolicy: 'sharpshooter' },
];

export function arenaBaseHeightAt(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const centerMound = 3.6 * Math.exp(-(r * r) / 190);
  const bowlRise = Math.pow(Math.max(0, r - 28) / 70, 2) * 8.5;
  const outerCliff = r > 94 ? Math.pow((r - 94) / 14, 2) * 14 : 0;
  const microWave = Math.sin(x * 0.09) * Math.cos(z * 0.09) * 0.28;
  return centerMound + bowlRise + outerCliff + microWave;
}

export function arenaHeightAt(x: number, z: number): number {
  let y = arenaBaseHeightAt(x, z);
  for (const r of SNOWDOWN_RAMPS) {
    const dx = x - r.x;
    const dz = z - r.z;
    const cos = Math.cos(-r.yaw);
    const sin = Math.sin(-r.yaw);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    if (Math.abs(lx) <= r.width * 0.5 && Math.abs(lz) <= r.length * 0.5) {
      const t = (r.length * 0.5 - lz) / r.length;
      const lift = Math.max(0, Math.min(1, t)) * r.height;
      y = Math.max(y, arenaBaseHeightAt(r.x, r.z) + lift);
    }
  }
  return y;
}

export function arenaSurfaceAt(x: number, z: number): SurfaceType {
  const r = Math.hypot(x, z);
  if (r < 32 && r > 12) return 'ice';
  if (r > 96) return 'rock';
  if (r > 76) return 'powder';
  return 'packed';
}

export interface SnowdownStepEvents {
  snowballsFired: number;
  powerAttackFired: boolean;
  novaTriggered: boolean;
  specialTriggered: string | null;
  superTriggered: boolean;
  dodgeTriggered: boolean;
  blockTriggered: boolean;
  parryCounterTriggered: boolean;
  barrierShattered: boolean;
  playerHit: boolean;
  enemyHit: boolean;
  heavyHit: boolean;
  eliminatedName: string | null;
  pickupType: BoosterType | null;
  playerDied: boolean;
  victoryTriggered: boolean;
  emittedActions: Omit<NetCombatActionEvent, 'actorId'>[];
  emittedHitClaims: {
    eventId: string;
    targetId: string;
    amount: number;
    knockbackX: number;
    knockbackZ: number;
    reason: string;
  }[];
  emittedPickupClaims: string[];
  emittedBarrierDamages: { barrierId: string; amount: number }[];
}

function resolveCombatantStats(
  rideId: RideId,
  upgrade: VehicleUpgradeState,
  fairPlayStats: boolean,
) {
  const base = RIDES[rideId] ?? RIDES.wooden_sled;
  const effectiveUpg: VehicleUpgradeState = fairPlayStats
    ? { ...createDefaultVehicleUpgradeState(), evolutionLevel: 3 }
    : upgrade;
  return computeEffectiveRideStats(base, effectiveUpg);
}

function makeDefaultCombatantBase(params: {
  id: string;
  name: string;
  isPlayer: boolean;
  isLanPeer?: boolean;
  netClientId?: string;
  rideId: RideId;
  evolutionLevel: EvolutionLevel;
  jacketColor: number;
  beanieColor: number;
  aiPolicy: SnowdownAiPolicy;
  sx: number;
  sz: number;
  yaw: number;
  hp: number;
  shield: number;
  maxBoostEnergy: number;
  knockbackResist?: number;
  strafeSign: number;
  fireOffset?: number;
  novaOffset?: number;
}): SnowdownCombatant {
  return {
    id: params.id,
    name: params.name,
    isPlayer: params.isPlayer,
    isLanPeer: params.isLanPeer,
    netClientId: params.netClientId,
    rideId: params.rideId,
    evolutionLevel: params.evolutionLevel,
    jacketColor: params.jacketColor,
    beanieColor: params.beanieColor,
    aiPolicy: params.aiPolicy,
    x: params.sx,
    y: arenaHeightAt(params.sx, params.sz),
    z: params.sz,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: params.yaw,
    pitch: 0,
    roll: 0,
    grounded: true,
    hp: params.hp,
    maxHp: params.hp,
    shield: params.shield,
    alive: true,
    eliminatedOrder: null,
    koAnimTimer: 0,
    hitFlashTimer: 0,
    lastAttackerId: null,
    lastAttackedAt: -99,
    eliminations: 0,
    damageDealt: 0,
    boostEnergy: params.maxBoostEnergy,
    maxBoostEnergy: params.maxBoostEnergy,
    manualBoostActive: false,
    fireCooldown: params.fireOffset ?? 0,
    powerAttackCooldown: 0,
    novaCooldown: params.novaOffset ?? 0,
    specialCooldown: 0,
    specialActiveTimer: 0,
    superCharge: 0,
    superActiveTimer: 0,
    dodgeCooldown: 0,
    dodgeTimer: 0,
    blockActive: false,
    parryWindowTimer: 0,
    blockEnergy: 100,
    counterWindowTimer: 0,
    knockbackResist:
      params.knockbackResist ?? (params.rideId === 'armoured_tank' ? 0.34 : 0.1),
    stealthActive: false,
    lockedTargetId: null,
    invincibleTimer: 0,
    speedBoostTimer: 0,
    lowGravTimer: 0,
    decisionTimer: 0.4,
    targetId: null,
    strafeSign: params.strafeSign,
  };
}

export function createSnowdownState(
  playerRideId: RideId,
  playerUpgrade: VehicleUpgradeState,
  playerOutfitId: RiderOutfitId,
  settings: SnowdownLobbySettings,
  playerName = 'You',
  roomSnapshot?: NetRoomSnapshot | null,
  localClientId?: string | null,
  difficultyTier: DifficultyTierId = 'standard',
): SnowdownState {
  const cleanTier = sanitizeDifficultyTierId(difficultyTier);
  const tierDef = getDifficultyTierDef(cleanTier);
  const count = Math.max(7, Math.min(10, Math.round(settings.maxPlayers || 8)));
  const spawnR = 58;
  const outfit = RIDER_OUTFITS[playerOutfitId] ?? RIDER_OUTFITS.crimson;
  const playerStats = resolveCombatantStats(playerRideId, playerUpgrade, settings.fairPlayStats);

  const ruleHpMult = settings.ruleset === 'armor_brawl' ? 1.35 : 1.0;
  const makeMaxHp = (durability: number) =>
    Math.round(settings.startingHp * ruleHpMult * (0.85 + durability * 0.16));
  const makeKbResist = (durability: number, rId: RideId) =>
    Math.max(
      0.08,
      Math.min(
        0.78,
        0.08 +
          Math.max(0, durability - 1.0) * 0.42 +
          (rId === 'armoured_tank' ? 0.2 : 0) +
          (settings.ruleset === 'armor_brawl' ? 0.12 : 0),
      ),
    );
  const starterShield = settings.ruleset === 'armor_brawl' ? 40 : 0;

  const remoteMembers = roomSnapshot
    ? roomSnapshot.members.filter((m) => m.clientId !== localClientId)
    : [];

  const combatants: SnowdownCombatant[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.PI * 0.5;
    const sx = Math.cos(angle) * spawnR;
    const sz = Math.sin(angle) * spawnR;
    const yawToCenter = Math.atan2(sx, sz);

    if (i === 0) {
      const hp = makeMaxHp(playerStats.durability);
      combatants.push(
        makeDefaultCombatantBase({
          id: 'player',
          name: playerName.trim() || 'You',
          isPlayer: true,
          netClientId: localClientId ?? undefined,
          rideId: playerRideId,
          evolutionLevel: settings.fairPlayStats ? 3 : playerUpgrade.evolutionLevel,
          jacketColor: outfit.jacketColor,
          beanieColor: outfit.beanieColor,
          aiPolicy: 'brawler',
          sx,
          sz,
          yaw: yawToCenter,
          hp,
          shield: starterShield,
          maxBoostEnergy: playerStats.boostCapacity,
          knockbackResist: makeKbResist(playerStats.durability, playerRideId),
          strafeSign: 1,
        }),
      );
    } else if (i - 1 < remoteMembers.length) {
      const peer = remoteMembers[i - 1];
      const pRideId = (RIDES[peer.rideId as RideId] ? peer.rideId : 'wooden_sled') as RideId;
      const pOutfit = RIDER_OUTFITS[peer.outfitId as RiderOutfitId] ?? RIDER_OUTFITS.cobalt;
      const evo = (Math.max(1, Math.min(6, peer.evolutionLevel)) as EvolutionLevel) || 3;
      const peerUpg = { ...createDefaultVehicleUpgradeState(), evolutionLevel: evo };
      const peerStats = resolveCombatantStats(pRideId, peerUpg, settings.fairPlayStats);
      const hp = makeMaxHp(peerStats.durability);
      combatants.push(
        makeDefaultCombatantBase({
          id: `net_${peer.clientId}`,
          name: peer.name,
          isPlayer: false,
          isLanPeer: true,
          netClientId: peer.clientId,
          rideId: pRideId,
          evolutionLevel: settings.fairPlayStats ? 3 : evo,
          jacketColor: pOutfit.jacketColor,
          beanieColor: pOutfit.beanieColor,
          aiPolicy: 'brawler',
          sx,
          sz,
          yaw: yawToCenter,
          hp,
          shield: starterShield,
          maxBoostEnergy: peerStats.boostCapacity,
          knockbackResist: makeKbResist(peerStats.durability, pRideId),
          strafeSign: i % 2 === 0 ? 1 : -1,
        }),
      );
    } else {
      const seedIdx = i - 1 - remoteMembers.length;
      const seed = SNOWDOWN_AI_ROSTER[seedIdx % SNOWDOWN_AI_ROSTER.length];
      const uniqueId = seedIdx < SNOWDOWN_AI_ROSTER.length ? seed.id : `${seed.id}_${seedIdx}`;
      const span = Math.max(0, tierDef.aiEvoMax - tierDef.aiEvoFloor);
      const scaledEvo = Math.max(
        tierDef.aiEvoFloor,
        Math.min(6, tierDef.aiEvoFloor + (span > 0 ? seedIdx % (span + 1) : 0)),
      ) as EvolutionLevel;
      const effectiveAiEvo: EvolutionLevel = settings.fairPlayStats ? 3 : scaledEvo;
      const aiUpg: VehicleUpgradeState = {
        ...createDefaultVehicleUpgradeState(),
        evolutionLevel: effectiveAiEvo,
      };
      const aiStats = resolveCombatantStats(seed.rideId, aiUpg, settings.fairPlayStats);
      const hp = makeMaxHp(aiStats.durability);
      combatants.push(
        makeDefaultCombatantBase({
          id: uniqueId,
          name: seed.name,
          isPlayer: false,
          isLanPeer: false,
          rideId: seed.rideId,
          evolutionLevel: effectiveAiEvo,
          jacketColor: seed.jacketColor,
          beanieColor: seed.beanieColor,
          aiPolicy: seed.aiPolicy,
          sx,
          sz,
          yaw: yawToCenter,
          hp,
          shield: starterShield,
          maxBoostEnergy: aiStats.boostCapacity,
          knockbackResist: makeKbResist(aiStats.durability, seed.rideId),
          strafeSign: i % 2 === 0 ? 1 : -1,
          fireOffset: (0.4 + i * 0.14) * tierDef.snowdownCooldownMult,
          novaOffset: (1.5 + i * 0.35) * tierDef.snowdownCooldownMult,
        }),
      );
    }
  }

  const pickups: SnowdownPickup[] = settings.boostersEnabled
    ? ARENA_PICKUP_SLOTS.map((p) => ({ ...p, cooldown: 0 }))
    : [];

  return {
    settings: { ...settings, maxPlayers: count as 7 | 8 | 9 | 10 },
    difficultyTier: cleanTier,
    combatants,
    projectiles: [],
    pickups,
    iceBarriers: SNOWDOWN_ICE_BARRIERS_DEF.map((b) => ({ ...b, destroyed: false })),
    stealthZones: SNOWDOWN_STEALTH_ZONES.map((z) => ({ ...z })),
    hazards: SNOWDOWN_HAZARDS_DEF.map((h) => ({ ...h, active: false, telegraphing: false })),
    damagePopups: [],
    elapsedTime: 0,
    stormRadius: SNOWDOWN_INITIAL_STORM_RADIUS,
    stormMaxRadius: SNOWDOWN_INITIAL_STORM_RADIUS,
    stormMinRadius: SNOWDOWN_MIN_STORM_RADIUS,
    stormPhase: 1,
    stormDps: Math.round((6 + (tierDef.order - 1) * 1.1) * 10) / 10,
    novaFlashTimer: 0,
    novaFlashX: 0,
    novaFlashZ: 0,
    hitstopTimer: 0,
    killFeedText: `${count}-Rider ${tierDef.label} Snowdown — Block [B], Dodge [C], Lock [Tab], Super [V]!`,
    killFeedTimer: 4.0,
    nextProjId: 1,
    nextPopupId: 1,
    eliminatedCounter: 0,
    spectatingId: null,
    matchFinished: false,
    winnerId: null,
  };
}

function pushDamagePopup(
  state: SnowdownState,
  x: number,
  y: number,
  z: number,
  amount: number,
  label: string,
  isCritOrCounter = false,
  isHeal = false,
): void {
  state.damagePopups.push({
    id: state.nextPopupId++,
    x,
    y: y + 1.85,
    z,
    amount: Math.round(amount),
    label,
    isCritOrCounter,
    isHeal,
    ttl: 0.95,
  });
  if (state.damagePopups.length > 18) {
    state.damagePopups.shift();
  }
}

function segmentIntersectsCircle2D(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  cx: number,
  cz: number,
  radius: number,
): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 0.0001) return Math.hypot(ax - cx, az - cz) <= radius;
  const t = Math.max(0, Math.min(1, ((cx - ax) * dx + (cz - az) * dz) / lenSq));
  const px = ax + dx * t;
  const pz = az + dz * t;
  return Math.hypot(px - cx, pz - cz) <= radius;
}

export function isTargetOccluded(
  state: SnowdownState,
  from: SnowdownCombatant,
  target: SnowdownCombatant,
): boolean {
  for (const p of SNOWDOWN_PILLARS) {
    if (segmentIntersectsCircle2D(from.x, from.z, target.x, target.z, p.x, p.z, p.radius * 0.92)) {
      return true;
    }
  }
  for (const b of state.iceBarriers) {
    if (b.destroyed) continue;
    if (segmentIntersectsCircle2D(from.x, from.z, target.x, target.z, b.x, b.z, b.radius * 0.9)) {
      return true;
    }
  }
  return false;
}

function isCombatantInStealth(state: SnowdownState, c: SnowdownCombatant): boolean {
  for (const z of state.stealthZones) {
    if (Math.hypot(c.x - z.x, c.z - z.z) <= z.radius) {
      return true;
    }
  }
  return false;
}

function findLockableTargets(state: SnowdownState, actor: SnowdownCombatant): SnowdownCombatant[] {
  const scored: { comp: SnowdownCombatant; score: number }[] = [];
  const fwdX = -Math.sin(actor.yaw);
  const fwdZ = -Math.cos(actor.yaw);

  for (const other of state.combatants) {
    if (!other.alive || other.id === actor.id) continue;
    const dx = other.x - actor.x;
    const dz = other.z - actor.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 68) continue;
    if (other.stealthActive && dist > 14) continue;
    if (isTargetOccluded(state, actor, other)) continue;
    const dot = dist > 0.01 ? (dx * fwdX + dz * fwdZ) / dist : 1;
    const score = dist - dot * 18;
    scored.push({ comp: other, score });
  }
  scored.sort((a, b) => a.score - b.score);
  return scored.map((s) => s.comp);
}

function applyCombatDamage(
  state: SnowdownState,
  victim: SnowdownCombatant,
  attacker: SnowdownCombatant | null,
  rawAmount: number,
  reasonLabel: string,
  events: SnowdownStepEvents,
  knockX = 0,
  knockZ = 0,
): void {
  if (!victim.alive || rawAmount <= 0) return;

  // Dodge i-frames avoid damage completely!
  if (victim.dodgeTimer > 0 && attacker !== null) {
    pushDamagePopup(state, victim.x, victim.y, victim.z, 0, 'DODGE!', false);
    return;
  }

  if (victim.invincibleTimer > 0 && attacker !== null) {
    pushDamagePopup(state, victim.x, victim.y, victim.z, 0, 'IMMUNE', false);
    return;
  }

  // If this victim is a remote human peer and WE are the local attacker, submit an authoritative hit claim
  if (victim.isLanPeer && victim.netClientId && attacker?.isPlayer) {
    events.emittedHitClaims.push({
      eventId: `hc_${Math.round(state.elapsedTime * 1000)}_${victim.netClientId}_${Math.random().toString(36).slice(2, 6)}`,
      targetId: victim.netClientId,
      amount: Math.round(rawAmount),
      knockbackX: knockX,
      knockbackZ: knockZ,
      reason: reasonLabel,
    });
  }

  const counterActive = Boolean(attacker && attacker.counterWindowTimer > 0);
  let scaledAmount = counterActive ? rawAmount * 1.45 : rawAmount;
  if (counterActive && attacker) {
    attacker.counterWindowTimer = 0;
  }

  let blocked = false;
  let parried = false;
  if (victim.blockActive && victim.blockEnergy > 4 && attacker !== null) {
    blocked = true;
    if (victim.parryWindowTimer > 0) {
      // Timed Parry Window: near-zero damage, counter damage boost, block energy refund!
      parried = true;
      victim.parryWindowTimer = 0;
      scaledAmount *= 0.14;
      victim.blockEnergy = Math.min(100, victim.blockEnergy + 12);
      victim.counterWindowTimer = 2.0;
      if (victim.isPlayer) {
        events.parryCounterTriggered = true;
        events.blockTriggered = true;
      }
      pushDamagePopup(state, victim.x, victim.y, victim.z, scaledAmount, 'PARRY!', true);
    } else {
      // Sustained Guard Block: strong mitigation & knockback damping, drains guard meter
      scaledAmount *= 0.35;
      victim.blockEnergy = Math.max(0, victim.blockEnergy - 18);
      if (victim.isPlayer) {
        events.blockTriggered = true;
      }
      pushDamagePopup(state, victim.x, victim.y, victim.z, scaledAmount, 'BLOCK', false);
    }
  }

  const kbMult =
    Math.max(0.14, 1 - victim.knockbackResist) *
    (parried ? 0.15 : blocked ? 0.4 : 1.0);
  victim.vx += knockX * kbMult;
  victim.vz += knockZ * kbMult;

  let dmg = scaledAmount;
  if (victim.shield > 0) {
    const absorbed = Math.min(victim.shield, dmg);
    victim.shield = Math.max(0, victim.shield - absorbed);
    dmg -= absorbed;
  }

  victim.hp = Math.max(0, victim.hp - dmg);
  victim.hitFlashTimer = 0.16;

  if (!blocked) {
    pushDamagePopup(
      state,
      victim.x,
      victim.y,
      victim.z,
      scaledAmount,
      counterActive ? 'COUNTER!' : reasonLabel === 'Blizzard Storm' ? 'STORM' : '',
      counterActive || scaledAmount >= 34,
    );
  }

  if (attacker && attacker.id !== victim.id) {
    victim.lastAttackerId = attacker.id;
    victim.lastAttackedAt = state.elapsedTime;
    attacker.damageDealt += Math.round(scaledAmount);
    attacker.superCharge = Math.min(100, attacker.superCharge + Math.min(26, scaledAmount * 0.65));
  }

  if (victim.isPlayer) events.playerHit = true;
  else if (attacker?.isPlayer) events.enemyHit = true;

  if (victim.hp <= 0) {
    victim.alive = false;
    victim.koAnimTimer = 0.55;
    state.eliminatedCounter += 1;
    victim.eliminatedOrder = state.eliminatedCounter;
    state.hitstopTimer = Math.max(state.hitstopTimer, 0.055);
    events.heavyHit = true;
    events.eliminatedName = victim.name;

    let killer: SnowdownCombatant | null = attacker;
    if (!killer && victim.lastAttackerId && state.elapsedTime - victim.lastAttackedAt <= 6.0) {
      killer = state.combatants.find((c) => c.id === victim.lastAttackerId) ?? null;
    }
    if (killer && killer.id !== victim.id) {
      killer.eliminations += 1;
      killer.superCharge = Math.min(100, killer.superCharge + 28);
      state.killFeedText = `${killer.name} eliminated ${victim.name}!`;
    } else {
      state.killFeedText = `${victim.name} fell to the ${reasonLabel}!`;
    }
    state.killFeedTimer = 3.2;

    if (victim.isPlayer) {
      events.playerDied = true;
      const nextAlive = state.combatants.find((c) => c.alive && !c.isPlayer);
      state.spectatingId = nextAlive ? nextAlive.id : null;
    }
  }
}

function getAimDirection(
  state: SnowdownState,
  shooter: SnowdownCombatant,
  spreadAngle = 0,
): { fx: number; fy: number; fz: number } {
  const baseYaw = shooter.yaw + spreadAngle;
  let fx = -Math.sin(baseYaw);
  let fz = -Math.cos(baseYaw);
  let fy = 0.05;

  if (shooter.lockedTargetId) {
    const tgt = state.combatants.find((c) => c.id === shooter.lockedTargetId && c.alive);
    if (tgt && !isTargetOccluded(state, shooter, tgt)) {
      const dx = tgt.x - shooter.x;
      const dy = tgt.y - shooter.y;
      const dz = tgt.z - shooter.z;
      const distXZ = Math.hypot(dx, dz) || 1;
      if (distXZ <= 68 && (!tgt.stealthActive || distXZ <= 14)) {
        const aimYaw = Math.atan2(-dx, -dz) + spreadAngle;
        fx = -Math.sin(aimYaw);
        fz = -Math.cos(aimYaw);
        fy = Math.max(-0.25, Math.min(0.45, dy / distXZ + 0.05));
      }
    }
  }
  return { fx, fy, fz };
}

function spawnSnowball(
  state: SnowdownState,
  shooter: SnowdownCombatant,
  kind: 'frost_bolt' | 'cryo_lance' | 'super_orb' = 'frost_bolt',
  spreadAngle = 0,
  events?: SnowdownStepEvents,
): void {
  const { fx, fy, fz } = getAimDirection(state, shooter, spreadAngle);
  const tierDef = getDifficultyTierDef(state.difficultyTier);
  const esc = getSnowdownEscalationMultiplier(state.elapsedTime, state.stormPhase, tierDef.id);
  const isAiBot = !shooter.isPlayer && !shooter.isLanPeer;
  const speed = kind === 'cryo_lance' ? 74 : kind === 'super_orb' ? 62 : 54;
  const rawDamage =
    kind === 'cryo_lance'
      ? 40
      : kind === 'super_orb'
        ? 34
        : state.settings.ruleset === 'frostball_frenzy'
          ? 30
          : 24;
  const baseDamage = isAiBot ? Math.round(rawDamage * tierDef.snowdownDamageMult) : rawDamage;

  const px = shooter.x + fx * 1.65;
  const py = shooter.y + 0.95;
  const pz = shooter.z + fz * 1.65;
  const pvx = fx * speed + shooter.vx * 0.25;
  const pvy = kind === 'cryo_lance' ? fy * speed * 0.45 + 1.4 : fy * speed * 0.35 + 2.8;
  const pvz = fz * speed + shooter.vz * 0.25;

  state.projectiles.push({
    id: state.nextProjId++,
    ownerId: shooter.id,
    kind,
    x: px,
    y: py,
    z: pz,
    vx: pvx,
    vy: pvy,
    vz: pvz,
    damage: baseDamage,
    life: kind === 'cryo_lance' ? 1.35 : 1.55,
    active: true,
  });

  if (shooter.isPlayer && events) {
    events.emittedActions.push({
      eventId: `act_${Date.now()}_${state.nextProjId}`,
      kind: kind === 'cryo_lance' ? 'power_lance' : kind === 'super_orb' ? 'super' : 'snowball',
      x: px,
      y: py,
      z: pz,
      vx: pvx,
      vy: pvy,
      vz: pvz,
      yaw: shooter.yaw + spreadAngle,
      targetId: shooter.lockedTargetId,
      damage: baseDamage,
    });
  }

  const aiCdMult = isAiBot ? Math.max(0.52, tierDef.snowdownCooldownMult / Math.max(0.9, esc)) : 1.0;
  if (kind === 'cryo_lance') {
    shooter.powerAttackCooldown = 3.6 * aiCdMult;
  } else if (kind === 'frost_bolt') {
    const baseCd = state.settings.ruleset === 'frostball_frenzy' ? 0.34 : 0.56;
    shooter.fireCooldown = baseCd * aiCdMult;
  }
}

function triggerShockwaveNova(
  state: SnowdownState,
  caster: SnowdownCombatant,
  events: SnowdownStepEvents,
  radius = 14.0,
  damage = 24,
): void {
  caster.novaCooldown = state.settings.ruleset === 'frostball_frenzy' ? 4.2 : 6.0;
  state.novaFlashTimer = 0.45;
  state.novaFlashX = caster.x;
  state.novaFlashZ = caster.z;
  events.novaTriggered = true;

  if (caster.isPlayer) {
    events.emittedActions.push({
      eventId: `nova_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind: 'nova',
      x: caster.x,
      y: caster.y,
      z: caster.z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: caster.yaw,
    });
  }

  for (const barrier of state.iceBarriers) {
    if (barrier.destroyed) continue;
    if (Math.hypot(barrier.x - caster.x, barrier.z - caster.z) < radius) {
      damageBarrier(state, barrier, 45, caster.isPlayer ? events : undefined);
    }
  }

  for (const other of state.combatants) {
    if (!other.alive || other.id === caster.id) continue;
    const dx = other.x - caster.x;
    const dz = other.z - caster.z;
    const dist = Math.hypot(dx, dz);
    if (dist < radius) {
      const nx = dist > 0.01 ? dx / dist : 1;
      const nz = dist > 0.01 ? dz / dist : 0;
      const push = (1 - dist / radius) * 20 + 8;
      other.vy = Math.max(other.vy, 5.4);
      other.grounded = false;
      applyCombatDamage(
        state,
        other,
        caster,
        damage,
        'Shockwave Nova',
        events,
        nx * push,
        nz * push,
      );
    }
  }
}

function damageBarrier(
  state: SnowdownState,
  barrier: SnowdownIceBarrier,
  amount: number,
  events?: SnowdownStepEvents,
): void {
  if (barrier.destroyed) return;
  barrier.hp = Math.max(0, barrier.hp - amount);
  if (events) {
    events.emittedBarrierDamages.push({ barrierId: barrier.id, amount });
  }
  if (barrier.hp <= 0) {
    barrier.destroyed = true;
    if (events) events.barrierShattered = true;
    pushDamagePopup(state, barrier.x, arenaBaseHeightAt(barrier.x, barrier.z), barrier.z, 0, 'SHATTER!', true);
  }
}

function triggerVehicleSpecial(
  state: SnowdownState,
  c: SnowdownCombatant,
  events: SnowdownStepEvents,
): void {
  const ride = RIDES[c.rideId] ?? RIDES.wooden_sled;
  const sig = ride.specialAbility;
  if (!sig) return;

  c.specialCooldown = sig.cooldownSec;
  c.specialActiveTimer = sig.durationSec;
  c.boostEnergy = Math.min(c.maxBoostEnergy, c.boostEnergy + 35);
  const fwdX = -Math.sin(c.yaw);
  const fwdZ = -Math.cos(c.yaw);

  if (c.isPlayer) {
    events.specialTriggered = sig.name;
    events.emittedActions.push({
      eventId: `spc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind: 'special',
      x: c.x,
      y: c.y,
      z: c.z,
      vx: c.vx,
      vy: c.vy,
      vz: c.vz,
      yaw: c.yaw,
    });
  }

  switch (c.rideId) {
    case 'armoured_tank':
    case 'jet_snowmobile':
      c.shield = Math.min(100, c.shield + 35);
      c.invincibleTimer = Math.max(c.invincibleTimer, 2.2);
      c.vx += fwdX * 14;
      c.vz += fwdZ * 14;
      break;
    case 'spring_jumper':
    case 'snow_tube':
      c.vy = Math.max(c.vy, 14.5);
      c.grounded = false;
      triggerShockwaveNova(state, c, events, 12.5, 22);
      break;
    case 'sawblade_carver':
      triggerShockwaveNova(state, c, events, 14.5, 28);
      c.vx += fwdX * 13;
      c.vz += fwdZ * 13;
      break;
    case 'hover_glider':
    case 'snowboard':
      c.lowGravTimer = Math.max(c.lowGravTimer, 4.0);
      c.speedBoostTimer = Math.max(c.speedBoostTimer, 3.2);
      c.vx += fwdX * 15;
      c.vz += fwdZ * 15;
      break;
    case 'anti_grav_pod':
      c.invincibleTimer = Math.max(c.invincibleTimer, 2.5);
      c.speedBoostTimer = Math.max(c.speedBoostTimer, 3.4);
      spawnSnowball(state, c, 'super_orb', 0, events);
      break;
    default:
      c.speedBoostTimer = Math.max(c.speedBoostTimer, 3.0);
      c.vx += fwdX * 14;
      c.vz += fwdZ * 14;
      break;
  }
}

function triggerSuperAbility(
  state: SnowdownState,
  c: SnowdownCombatant,
  events: SnowdownStepEvents,
): void {
  c.superCharge = 0;
  c.superActiveTimer = 4.5;
  c.invincibleTimer = Math.max(c.invincibleTimer, 2.8);
  c.speedBoostTimer = Math.max(c.speedBoostTimer, 4.2);
  c.shield = Math.min(100, c.shield + 45);
  events.superTriggered = true;

  if (c.isPlayer) {
    state.killFeedText = `${c.name} unleashed APEX FROST OVERDRIVE!`;
    state.killFeedTimer = 3.0;
    events.emittedActions.push({
      eventId: `sup_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind: 'super',
      x: c.x,
      y: c.y,
      z: c.z,
      vx: c.vx,
      vy: c.vy,
      vz: c.vz,
      yaw: c.yaw,
    });
  }

  triggerShockwaveNova(state, c, events, 17.5, 34);
  spawnSnowball(state, c, 'super_orb', -0.22, events);
  spawnSnowball(state, c, 'super_orb', 0, events);
  spawnSnowball(state, c, 'super_orb', 0.22, events);
}

function computeAiCombatInput(
  state: SnowdownState,
  ai: SnowdownCombatant,
  dt: number,
): InputState {
  const tierDef = getDifficultyTierDef(state.difficultyTier);
  const esc = getSnowdownEscalationMultiplier(state.elapsedTime, state.stormPhase, tierDef.id);
  ai.decisionTimer -= dt;
  const distFromCenter = Math.hypot(ai.x, ai.z);
  const stormDanger = distFromCenter > state.stormRadius * 0.86;

  if (ai.decisionTimer <= 0 || !ai.targetId) {
    const reactFactor = Math.max(0.55, 1 / (tierDef.aiReactionMult * Math.max(0.9, esc)));
    ai.decisionTimer = (0.45 + Math.random() * 0.35) * reactFactor;
    if (Math.random() < 0.25) ai.strafeSign *= -1;
    let bestTarget: SnowdownCombatant | null = null;
    let bestScore = Infinity;
    for (const other of state.combatants) {
      if (!other.alive || other.id === ai.id) continue;
      const d = Math.hypot(other.x - ai.x, other.z - ai.z);
      if (other.stealthActive && d > 16) continue;
      const hpBias = ai.aiPolicy === 'scavenger' || tierDef.order >= 3 ? other.hp * 0.35 : 0;
      const score = d + hpBias;
      if (score < bestScore) {
        bestScore = score;
        bestTarget = other;
      }
    }
    ai.targetId = bestTarget ? bestTarget.id : null;
  }

  const target = state.combatants.find((c) => c.id === ai.targetId && c.alive) ?? null;

  let goalX = 0;
  let goalZ = 0;
  if (stormDanger) {
    goalX = 0;
    goalZ = 0;
  } else if (ai.aiPolicy === 'scavenger') {
    const availPickup = state.pickups.find(
      (p) => p.cooldown <= 0 && Math.hypot(p.x, p.z) < state.stormRadius * 0.88,
    );
    if (availPickup && Math.hypot(availPickup.x - ai.x, availPickup.z - ai.z) < 42) {
      goalX = availPickup.x;
      goalZ = availPickup.z;
    } else if (target) {
      goalX = target.x;
      goalZ = target.z;
    }
  } else if (target) {
    const dx = target.x - ai.x;
    const dz = target.z - ai.z;
    const dist = Math.hypot(dx, dz) || 1;
    if (ai.aiPolicy === 'sharpshooter' && dist < 24) {
      const perpX = (-dz / dist) * ai.strafeSign;
      const perpZ = (dx / dist) * ai.strafeSign;
      goalX = ai.x + perpX * 18;
      goalZ = ai.z + perpZ * 18;
    } else if (ai.aiPolicy === 'flanker') {
      const perpX = (-dz / dist) * ai.strafeSign * 11;
      const perpZ = (dx / dist) * ai.strafeSign * 11;
      goalX = target.x + perpX;
      goalZ = target.z + perpZ;
    } else {
      goalX = target.x;
      goalZ = target.z;
    }
  }

  const desiredYaw = Math.atan2(-(goalX - ai.x), -(goalZ - ai.z));
  let yawErr = desiredYaw - ai.yaw;
  while (yawErr > Math.PI) yawErr -= Math.PI * 2;
  while (yawErr < -Math.PI) yawErr += Math.PI * 2;

  const steer = Math.max(-1, Math.min(1, -yawErr * (1.95 + tierDef.order * 0.15)));

  let firePressed = false;
  let powerAttackPressed = false;
  let novaPressed = false;
  let abilityPressed = false;
  let boostPressed = false;
  let dodgePressed = false;
  let blockHeld = false;
  let superPressed = false;

  if (target) {
    const tDist = Math.hypot(target.x - ai.x, target.z - ai.z);
    const shotYaw = Math.atan2(-(target.x - ai.x), -(target.z - ai.z));
    let shotErr = shotYaw - ai.yaw;
    while (shotErr > Math.PI) shotErr -= Math.PI * 2;
    while (shotErr < -Math.PI) shotErr += Math.PI * 2;
    const aimTol = tierDef.snowdownAimTol;

    if (ai.superCharge >= 100 && tDist < 28 + tierDef.order * 2) {
      superPressed = true;
    } else if (ai.powerAttackCooldown <= 0 && tDist < 46 && Math.abs(shotErr) < aimTol * 0.92) {
      powerAttackPressed = true;
    } else if (ai.fireCooldown <= 0 && tDist < 56 && Math.abs(shotErr) < aimTol) {
      firePressed = true;
    }
    if (ai.novaCooldown <= 0 && tDist < 10.5 + tierDef.order * 0.6) {
      novaPressed = true;
    }
    if (tierDef.order >= 3 && ai.specialCooldown <= 0 && tDist < 24) {
      abilityPressed = true;
    }
    if (
      (ai.aiPolicy === 'brawler' || tierDef.order >= 3) &&
      tDist < 26 &&
      Math.abs(shotErr) < aimTol &&
      ai.boostEnergy > ai.maxBoostEnergy * 0.25
    ) {
      boostPressed = true;
    }
    if (ai.hitFlashTimer > (tierDef.order >= 3 ? 0.02 : 0.05) && ai.dodgeCooldown <= 0) {
      dodgePressed = true;
    }
    if (
      ai.hitFlashTimer > 0.01 &&
      ai.blockEnergy > 28 &&
      (tierDef.order >= 3 || ai.hp < ai.maxHp * (0.45 + tierDef.order * 0.05))
    ) {
      blockHeld = true;
    }
  }

  return {
    steer,
    tuck: true,
    brake: false,
    jumpPressed: false,
    recoverPressed: false,
    abilityPressed,
    boostPressed: boostPressed || (stormDanger && ai.boostEnergy > ai.maxBoostEnergy * 0.4),
    firePressed,
    powerAttackPressed,
    novaPressed,
    superPressed,
    dodgePressed,
    blockHeld,
  };
}

export function stepSnowdownMatch(
  state: SnowdownState,
  playerInput: InputState,
  playerRideId: RideId,
  playerUpgrade: VehicleUpgradeState,
  rawDt: number,
  options?: { allowFinishWithoutPlayer?: boolean },
): SnowdownStepEvents {
  const events: SnowdownStepEvents = {
    snowballsFired: 0,
    powerAttackFired: false,
    novaTriggered: false,
    specialTriggered: null,
    superTriggered: false,
    dodgeTriggered: false,
    blockTriggered: false,
    parryCounterTriggered: false,
    barrierShattered: false,
    playerHit: false,
    enemyHit: false,
    heavyHit: false,
    eliminatedName: null,
    pickupType: null,
    playerDied: false,
    victoryTriggered: false,
    emittedActions: [],
    emittedHitClaims: [],
    emittedPickupClaims: [],
    emittedBarrierDamages: [],
  };

  if (state.matchFinished) return events;

  const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

  if (state.killFeedTimer > 0) state.killFeedTimer = Math.max(0, state.killFeedTimer - dt);
  if (state.novaFlashTimer > 0) state.novaFlashTimer = Math.max(0, state.novaFlashTimer - dt);

  for (let i = state.damagePopups.length - 1; i >= 0; i--) {
    state.damagePopups[i].ttl -= dt;
    state.damagePopups[i].y += dt * 1.4;
    if (state.damagePopups[i].ttl <= 0) {
      state.damagePopups.splice(i, 1);
    }
  }

  for (const c of state.combatants) {
    if (c.hitFlashTimer > 0) c.hitFlashTimer = Math.max(0, c.hitFlashTimer - dt);
    if (!c.alive && c.koAnimTimer > 0) {
      c.koAnimTimer = Math.max(0, c.koAnimTimer - dt);
    }
  }

  if (state.hitstopTimer > 0) {
    state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
    return events;
  }

  state.elapsedTime += dt;

  // Shrink Blizzard Storm Ring (faster collapse & fiercer storm damage on higher Difficulty Tiers)
  const tierDef = getDifficultyTierDef(state.difficultyTier);
  const baseShrinkDuration =
    state.settings.stormSpeed === 'blitz'
      ? 55
      : state.settings.stormSpeed === 'endurance'
        ? 130
        : 90;
  const shrinkDuration = baseShrinkDuration / tierDef.stormSpeedMult;
  const shrinkFrac = Math.min(1, state.elapsedTime / shrinkDuration);
  state.stormRadius =
    state.stormMaxRadius -
    (state.stormMaxRadius - state.stormMinRadius) * shrinkFrac;
  state.stormPhase = Math.min(4, 1 + Math.floor(shrinkFrac * 3.99));
  state.stormDps = (6 + (state.stormPhase - 1) * 3.2) * (0.95 + (tierDef.order - 1) * 0.12);

  for (const p of state.pickups) {
    if (p.cooldown > 0) p.cooldown = Math.max(0, p.cooldown - dt);
  }

  // Step Cryo Geyser Hazards
  for (const h of state.hazards) {
    const cycleT = (state.elapsedTime + h.phaseOffset) % h.cyclePeriod;
    h.telegraphing = cycleT >= h.cyclePeriod - 2.2 && cycleT < h.cyclePeriod - 1.0;
    h.active = cycleT >= h.cyclePeriod - 1.0;
  }

  // Player spectator target cycling if eliminated
  const playerObj = state.combatants.find((c) => c.isPlayer);
  if (playerObj && !playerObj.alive && (playerInput.targetCyclePressed || playerInput.targetLockPressed)) {
    const aliveOthers = state.combatants.filter((c) => c.alive);
    if (aliveOthers.length > 0) {
      const currIdx = aliveOthers.findIndex((c) => c.id === state.spectatingId);
      state.spectatingId = aliveOthers[(currIdx + 1) % aliveOthers.length].id;
    }
  }

  // Step each living combatant
  for (const c of state.combatants) {
    if (!c.alive) continue;

    c.fireCooldown = Math.max(0, c.fireCooldown - dt);
    c.powerAttackCooldown = Math.max(0, c.powerAttackCooldown - dt);
    c.novaCooldown = Math.max(0, c.novaCooldown - dt);
    c.specialCooldown = Math.max(0, c.specialCooldown - dt);
    c.specialActiveTimer = Math.max(0, c.specialActiveTimer - dt);
    c.superActiveTimer = Math.max(0, c.superActiveTimer - dt);
    c.dodgeCooldown = Math.max(0, c.dodgeCooldown - dt);
    c.dodgeTimer = Math.max(0, c.dodgeTimer - dt);
    c.parryWindowTimer = Math.max(0, c.parryWindowTimer - dt);
    c.counterWindowTimer = Math.max(0, c.counterWindowTimer - dt);
    c.invincibleTimer = Math.max(0, c.invincibleTimer - dt);
    c.speedBoostTimer = Math.max(0, c.speedBoostTimer - dt);
    c.lowGravTimer = Math.max(0, c.lowGravTimer - dt);

    // Passive slow Super gain
    c.superCharge = Math.min(100, c.superCharge + dt * 2.2);

    // Stealth zone status
    c.stealthActive = isCombatantInStealth(state, c);

    // Remote LAN human peers are driven by incoming server telemetry (do not run AI on them!)
    if (c.isLanPeer) {
      c.x += c.vx * dt * 0.4;
      c.z += c.vz * dt * 0.4;
      c.y = Math.max(c.y, arenaHeightAt(c.x, c.z));
      continue;
    }

    const input = c.isPlayer ? playerInput : computeAiCombatInput(state, c, dt);

    const upg: VehicleUpgradeState = c.isPlayer
      ? playerUpgrade
      : { ...createDefaultVehicleUpgradeState(), evolutionLevel: c.evolutionLevel };
    const stats = resolveCombatantStats(
      c.isPlayer ? playerRideId : c.rideId,
      upg,
      state.settings.fairPlayStats,
    );

    // Target Lock-On, Auto-Reacquire on KO/Range Loss & Explicit Cycling
    if (c.isPlayer) {
      if (c.lockedTargetId) {
        const curr = state.combatants.find((o) => o.id === c.lockedTargetId && o.alive);
        if (
          !curr ||
          Math.hypot(curr.x - c.x, curr.z - c.z) > 72 ||
          (curr.stealthActive && Math.hypot(curr.x - c.x, curr.z - c.z) > 15)
        ) {
          const fallbackCandidates = findLockableTargets(state, c);
          c.lockedTargetId = fallbackCandidates[0]?.id ?? null;
        }
      }
      if (input.targetLockPressed) {
        if (c.lockedTargetId) {
          c.lockedTargetId = null;
        } else {
          const candidates = findLockableTargets(state, c);
          c.lockedTargetId = candidates[0]?.id ?? null;
        }
      } else if (input.targetCyclePressed) {
        const candidates = findLockableTargets(state, c);
        if (candidates.length > 0) {
          const idx = candidates.findIndex((t) => t.id === c.lockedTargetId);
          c.lockedTargetId = candidates[(idx + 1) % candidates.length].id;
        } else {
          c.lockedTargetId = null;
        }
      }
    }

    // Block / Shield + Rising-Edge Timed Parry State
    const wantsBlock = Boolean(input.blockHeld) && c.blockEnergy > 5 && c.dodgeTimer <= 0;
    if (wantsBlock && !c.blockActive) {
      c.parryWindowTimer = 0.45;
      if (c.isPlayer) events.blockTriggered = true;
    }
    if (!wantsBlock) {
      c.parryWindowTimer = 0;
    }
    c.blockActive = wantsBlock;
    if (c.blockActive) {
      c.blockEnergy = Math.max(0, c.blockEnergy - 22 * dt);
    } else {
      c.blockEnergy = Math.min(100, c.blockEnergy + 18 * dt);
    }

    // Dash / Dodge (i-frames + directional burst)
    if (input.dodgePressed && c.dodgeCooldown <= 0) {
      c.dodgeCooldown = 2.4;
      c.dodgeTimer = 0.34;
      c.blockActive = false;
      const fwdX = -Math.sin(c.yaw);
      const fwdZ = -Math.cos(c.yaw);
      const rightX = Math.cos(c.yaw);
      const rightZ = -Math.sin(c.yaw);
      const dashX = Math.abs(input.steer) > 0.2 ? rightX * Math.sign(input.steer) : fwdX;
      const dashZ = Math.abs(input.steer) > 0.2 ? rightZ * Math.sign(input.steer) : fwdZ;
      c.vx += dashX * 22;
      c.vz += dashZ * 22;
      if (c.isPlayer) {
        events.dodgeTriggered = true;
        events.emittedActions.push({
          eventId: `ddg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          kind: 'dodge',
          x: c.x,
          y: c.y,
          z: c.z,
          vx: c.vx,
          vy: c.vy,
          vz: c.vz,
          yaw: c.yaw,
        });
      }
    }

    // Combat Actions
    if (input.superPressed && c.superCharge >= 100) {
      triggerSuperAbility(state, c, events);
    }
    if (input.abilityPressed && c.specialCooldown <= 0) {
      triggerVehicleSpecial(state, c, events);
    }
    if (input.powerAttackPressed && c.powerAttackCooldown <= 0) {
      spawnSnowball(state, c, 'cryo_lance', 0, events);
      if (c.isPlayer) events.powerAttackFired = true;
    } else if (input.firePressed && c.fireCooldown <= 0) {
      spawnSnowball(state, c, 'frost_bolt', 0, events);
      events.snowballsFired += 1;
    }
    if (input.novaPressed && c.novaCooldown <= 0) {
      triggerShockwaveNova(state, c, events);
    }

    // Manual Nitro Ramming
    const wantsBoost = Boolean(input.boostPressed) && c.boostEnergy > 4 && !c.blockActive;
    c.manualBoostActive = wantsBoost;
    if (wantsBoost) {
      c.boostEnergy = Math.max(0, c.boostEnergy - 40 * dt);
    } else {
      c.boostEnergy = Math.min(c.maxBoostEnergy, c.boostEnergy + stats.boostRecharge * dt);
    }

    if (c.isPlayer && input.recoverPressed) {
      c.x *= 0.6;
      c.z *= 0.6;
      c.y = arenaHeightAt(c.x, c.z) + 0.5;
      c.vx = 0;
      c.vz = 0;
      c.vy = 0;
    }

    // Full 360 Arena Steering & Velocity
    const speed = Math.hypot(c.vx, c.vz);
    const turnScale = 0.72 + 0.35 * Math.min(1, speed / 12);
    c.yaw -= input.steer * stats.steerRate * 1.18 * turnScale * dt;

    const fwdX = -Math.sin(c.yaw);
    const fwdZ = -Math.cos(c.yaw);
    const rightX = Math.cos(c.yaw);
    const rightZ = -Math.sin(c.yaw);

    const boostMult =
      (c.manualBoostActive ? 1.38 : 1.0) *
      (c.speedBoostTimer > 0 ? 1.32 : 1.0) *
      (c.blockActive ? 0.68 : 1.0);
    const topSpeed = stats.maxSpeed * 0.92 * boostMult;

    if (c.grounded) {
      if (input.tuck) {
        const accel = stats.accelBoost * 1.25 * boostMult;
        c.vx += fwdX * accel * dt;
        c.vz += fwdZ * accel * dt;
      } else if (input.brake) {
        const fwdDot = c.vx * fwdX + c.vz * fwdZ;
        if (fwdDot > 2.0) {
          const decel = Math.min(fwdDot, stats.brakePower * dt);
          c.vx -= fwdX * decel;
          c.vz -= fwdZ * decel;
        } else {
          c.vx -= fwdX * 14 * dt;
          c.vz -= fwdZ * 14 * dt;
        }
      } else {
        const drag = Math.exp(-1.15 * dt);
        c.vx *= drag;
        c.vz *= drag;
      }

      const latVel = c.vx * rightX + c.vz * rightZ;
      const grip = Math.min(0.98, stats.lateralGrip * 0.92);
      c.vx -= rightX * latVel * grip * Math.min(1, dt * 11);
      c.vz -= rightZ * latVel * grip * Math.min(1, dt * 11);
    }

    const newSpd = Math.hypot(c.vx, c.vz);
    if (newSpd > topSpeed && c.dodgeTimer <= 0) {
      const s = topSpeed / newSpd;
      c.vx *= s;
      c.vz *= s;
    }

    if (input.jumpPressed && c.grounded) {
      c.vy = stats.jumpImpulse * (c.lowGravTimer > 0 ? 1.25 : 1.0);
      c.grounded = false;
    }

    const prevY = c.y;
    const prevGroundY = arenaHeightAt(c.x, c.z);

    c.x += c.vx * dt;
    c.z += c.vz * dt;

    // Outer Crater Rim Bounce
    const radialDist = Math.hypot(c.x, c.z);
    if (radialDist > SNOWDOWN_ARENA_RADIUS - 6) {
      const nx = c.x / radialDist;
      const nz = c.z / radialDist;
      c.x = nx * (SNOWDOWN_ARENA_RADIUS - 6);
      c.z = nz * (SNOWDOWN_ARENA_RADIUS - 6);
      const outDot = c.vx * nx + c.vz * nz;
      if (outDot > 0) {
        c.vx -= 1.4 * outDot * nx;
        c.vz -= 1.4 * outDot * nz;
      }
    }

    // Pillar Collisions
    for (const p of SNOWDOWN_PILLARS) {
      const dx = c.x - p.x;
      const dz = c.z - p.z;
      const minR = p.radius + 1.05;
      const dist = Math.hypot(dx, dz);
      if (dist < minR && dist > 0.0001) {
        const nx = dx / dist;
        const nz = dz / dist;
        c.x = p.x + nx * minR;
        c.z = p.z + nz * minR;
        const vn = c.vx * nx + c.vz * nz;
        if (vn < 0) {
          c.vx -= 1.35 * vn * nx;
          c.vz -= 1.35 * vn * nz;
          c.vx *= 0.85;
          c.vz *= 0.85;
        }
      }
    }

    // Destructible Ice Barrier Collisions (Boost ram shatters them!)
    for (const b of state.iceBarriers) {
      if (b.destroyed) continue;
      const dx = c.x - b.x;
      const dz = c.z - b.z;
      const minR = b.radius + 1.05;
      const dist = Math.hypot(dx, dz);
      if (dist < minR && dist > 0.0001) {
        const ramSpd = Math.hypot(c.vx, c.vz);
        if (c.manualBoostActive || c.invincibleTimer > 0 || ramSpd > 28) {
          damageBarrier(state, b, 80, c.isPlayer ? events : undefined);
          c.vx *= 0.82;
          c.vz *= 0.82;
        } else {
          const nx = dx / dist;
          const nz = dz / dist;
          c.x = b.x + nx * minR;
          c.z = b.z + nz * minR;
          const vn = c.vx * nx + c.vz * nz;
          if (vn < 0) {
            c.vx -= 1.35 * vn * nx;
            c.vz -= 1.35 * vn * nz;
          }
          damageBarrier(state, b, 24, c.isPlayer ? events : undefined);
        }
      }
    }

    // Terrain Height & Ramp Launch
    const groundY = arenaHeightAt(c.x, c.z);
    const grav = c.lowGravTimer > 0 ? -12.5 : -24.0;
    if (!c.grounded) {
      c.vy += grav * dt;
      c.y += c.vy * dt;
      if (c.y <= groundY) {
        c.y = groundY;
        c.vy = 0;
        c.grounded = true;
      }
    } else {
      const stepDelta = groundY - prevY;
      if (stepDelta < -0.25 && prevGroundY - arenaBaseHeightAt(c.x - c.vx * dt, c.z - c.vz * dt) > 0.45) {
        c.grounded = false;
        c.vy = Math.max(5.5, newSpd * 0.28);
      } else {
        c.y = groundY;
        c.vy = 0;
      }
    }

    const targetRoll = -input.steer * 0.28 * Math.min(1, newSpd / 14);
    c.roll += (targetRoll - c.roll) * Math.min(1, dt * 10);
    const aheadY = arenaHeightAt(c.x + fwdX * 1.4, c.z + fwdZ * 1.4);
    const targetPitch = Math.atan2(aheadY - c.y, 1.4) * 0.65;
    c.pitch += (targetPitch - c.pitch) * Math.min(1, dt * 10);

    // Pickup Collection
    for (const p of state.pickups) {
      if (p.cooldown > 0) continue;
      if (Math.hypot(c.x - p.x, c.z - p.z) < 2.8) {
        p.cooldown = state.settings.ruleset === 'frostball_frenzy' ? 7.0 : 11.0;
        if (c.isPlayer) {
          events.pickupType = p.type;
          events.emittedPickupClaims.push(p.id);
        }
        if (p.type === 'invincible_shield') {
          c.invincibleTimer = 5.0;
          c.shield = Math.min(100, c.shield + 35);
        } else if (p.type === 'powder_shield') {
          c.shield = Math.min(100, c.shield + 40);
          c.hp = Math.min(c.maxHp, c.hp + 15);
        } else if (p.type === 'heal_pack') {
          const heal = 45;
          c.hp = Math.min(c.maxHp, c.hp + heal);
          pushDamagePopup(state, c.x, c.y, c.z, heal, 'HEAL', false, true);
        } else if (p.type === 'energy_cell') {
          c.superCharge = Math.min(100, c.superCharge + 40);
          c.boostEnergy = c.maxBoostEnergy;
          c.specialCooldown = Math.max(0, c.specialCooldown - 3.0);
          pushDamagePopup(state, c.x, c.y, c.z, 40, '+ENERGY', false, true);
        } else if (p.type === 'shockwave_pulse') {
          triggerShockwaveNova(state, c, events);
        } else if (p.type === 'gravity_flip') {
          c.lowGravTimer = 5.5;
        } else {
          c.speedBoostTimer = 3.5;
          c.boostEnergy = c.maxBoostEnergy;
        }
      }
    }

    // Active Cryo Geyser Hazard damage + launch
    for (const h of state.hazards) {
      if (!h.active) continue;
      const dist = Math.hypot(c.x - h.x, c.z - h.z);
      if (dist < h.radius) {
        const nx = dist > 0.01 ? (c.x - h.x) / dist : 1;
        const nz = dist > 0.01 ? (c.z - h.z) / dist : 0;
        c.vy = Math.max(c.vy, 7.5);
        c.grounded = false;
        applyCombatDamage(state, c, null, 28 * dt, 'Cryo Geyser', events, nx * 14 * dt, nz * 14 * dt);
      }
    }

    // Blizzard Storm Ring damage
    if (Math.hypot(c.x, c.z) > state.stormRadius) {
      applyCombatDamage(state, c, null, state.stormDps * dt, 'Blizzard Storm', events);
    }
  }

  // Step Snowball / Cryo Lance / Super Orb Projectiles
  for (const proj of state.projectiles) {
    if (!proj.active) continue;
    proj.life -= dt;
    proj.vy -= (proj.kind === 'cryo_lance' ? 2.5 : 7.5) * dt;
    proj.x += proj.vx * dt;
    proj.y += proj.vy * dt;
    proj.z += proj.vz * dt;

    if (proj.life <= 0 || proj.y < arenaHeightAt(proj.x, proj.z) - 0.1) {
      proj.active = false;
      continue;
    }

    // Pillar collision
    for (const p of SNOWDOWN_PILLARS) {
      if (Math.hypot(proj.x - p.x, proj.z - p.z) < p.radius + 0.4 && proj.y < arenaBaseHeightAt(p.x, p.z) + p.height) {
        proj.active = false;
        break;
      }
    }
    if (!proj.active) continue;

    // Ice Barrier collision
    for (const b of state.iceBarriers) {
      if (b.destroyed) continue;
      if (Math.hypot(proj.x - b.x, proj.z - b.z) < b.radius + 0.45 && proj.y < arenaBaseHeightAt(b.x, b.z) + b.height) {
        proj.active = false;
        const shooter = state.combatants.find((c) => c.id === proj.ownerId);
        const dmg = proj.kind === 'cryo_lance' ? 80 : proj.damage;
        damageBarrier(state, b, dmg, shooter?.isPlayer ? events : undefined);
        break;
      }
    }
    if (!proj.active) continue;

    // Hit combatants
    for (const target of state.combatants) {
      if (!target.alive || target.id === proj.ownerId) continue;
      const distSq =
        (proj.x - target.x) * (proj.x - target.x) +
        (proj.z - target.z) * (proj.z - target.z);
      if (distSq < 2.35 && Math.abs(proj.y - (target.y + 0.85)) < 1.55) {
        proj.active = false;
        const attacker = state.combatants.find((c) => c.id === proj.ownerId) ?? null;
        const pSpd = Math.hypot(proj.vx, proj.vz) || 1;
        const kbStrength = proj.kind === 'cryo_lance' ? 14.5 : 7.5;
        const reason =
          proj.kind === 'cryo_lance'
            ? 'Cryo Lance'
            : proj.kind === 'super_orb'
              ? 'Frost Overdrive'
              : 'Frost Bolt';
        applyCombatDamage(
          state,
          target,
          attacker,
          proj.damage,
          reason,
          events,
          (proj.vx / pSpd) * kbStrength,
          (proj.vz / pSpd) * kbStrength,
        );
        break;
      }
    }
  }
  state.projectiles = state.projectiles.filter((p) => p.active);

  // Vehicle-to-Vehicle Ramming & Bumps
  for (let i = 0; i < state.combatants.length; i++) {
    const a = state.combatants[i];
    if (!a.alive) continue;
    for (let j = i + 1; j < state.combatants.length; j++) {
      const b = state.combatants[j];
      if (!b.alive) continue;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const dist = Math.hypot(dx, dz);
      const minD = 2.4;
      if (dist < minD && dist > 0.0001) {
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = (minD - dist) * 0.5;
        a.x -= nx * overlap;
        a.z -= nz * overlap;
        b.x += nx * overlap;
        b.z += nz * overlap;

        const rvx = a.vx - b.vx;
        const rvz = a.vz - b.vz;
        const approach = rvx * nx + rvz * nz;
        if (approach > 0) {
          const impulse = approach * 1.15 + 3.2;
          a.vx -= nx * impulse * 0.55;
          a.vz -= nz * impulse * 0.55;
          b.vx += nx * impulse * 0.55;
          b.vz += nz * impulse * 0.55;

          const spdA = Math.hypot(a.vx, a.vz);
          const spdB = Math.hypot(b.vx, b.vz);
          if (approach > 8.5 || a.manualBoostActive || b.manualBoostActive || a.invincibleTimer > 0 || b.invincibleTimer > 0) {
            const brawlMult = state.settings.ruleset === 'armor_brawl' ? 1.45 : 1.0;
            const ramWeightA = (a.rideId === 'armoured_tank' || a.rideId === 'sawblade_carver' ? 1.35 : 1.0) * (a.manualBoostActive || a.invincibleTimer > 0 ? 1.45 : 1.0);
            const ramWeightB = (b.rideId === 'armoured_tank' || b.rideId === 'sawblade_carver' ? 1.35 : 1.0) * (b.manualBoostActive || b.invincibleTimer > 0 ? 1.45 : 1.0);
            const dmgToB = Math.min(42, Math.max(10, approach * 1.15) * ramWeightA * brawlMult);
            const dmgToA = Math.min(42, Math.max(10, approach * 1.15) * ramWeightB * brawlMult);

            if (spdA * ramWeightA >= spdB * ramWeightB) {
              applyCombatDamage(state, b, a, dmgToB, 'Ram Bash', events, nx * 8, nz * 8);
            } else {
              applyCombatDamage(state, a, b, dmgToA, 'Ram Bash', events, -nx * 8, -nz * 8);
            }
            if (a.isPlayer || b.isPlayer) {
              state.hitstopTimer = Math.max(state.hitstopTimer, 0.035);
              events.heavyHit = true;
            }
          }
        }
      }
    }
  }

  // Last Rider Standing Check (with spectator mode when player falls and >= 2 fighters remain!)
  const aliveList = state.combatants.filter((c) => c.alive);
  const player = state.combatants.find((c) => c.isPlayer);
  if (aliveList.length <= 1) {
    state.matchFinished = true;
    state.winnerId = aliveList[0]?.id ?? null;
    if (player && player.alive) {
      events.victoryTriggered = true;
    }
  } else if (player && !player.alive && !state.spectatingId) {
    state.spectatingId = aliveList[0]?.id ?? null;
    if (options?.allowFinishWithoutPlayer) {
      state.matchFinished = true;
    }
  }

  return events;
}

// =========================================================================
// Multiplayer Synchronization Helpers
// =========================================================================
export function applyRemoteTelemetry(
  state: SnowdownState,
  telemetry: Record<string, NetCombatantTelemetry>,
  localClientId?: string | null,
): void {
  for (const [cid, t] of Object.entries(telemetry)) {
    if (localClientId && cid === localClientId) continue;
    const comp = state.combatants.find((c) => c.netClientId === cid);
    if (!comp || !comp.alive) continue;
    comp.x += (t.x - comp.x) * 0.55;
    comp.y += (t.y - comp.y) * 0.55;
    comp.z += (t.z - comp.z) * 0.55;
    comp.vx = t.vx;
    comp.vy = t.vy;
    comp.vz = t.vz;
    comp.yaw = t.yaw;
    comp.pitch = t.pitch;
    comp.roll = t.roll;
    comp.grounded = t.grounded;
    comp.blockActive = t.blockActive;
    comp.dodgeTimer = t.dodgeActive ? 0.15 : 0;
    comp.manualBoostActive = t.manualBoostActive;
    comp.superActiveTimer = t.superActive ? 0.5 : 0;
  }
}

export function applyRemoteCombatAction(
  state: SnowdownState,
  action: NetCombatActionEvent,
): void {
  const actor = state.combatants.find((c) => c.netClientId === action.actorId);
  const ownerId = actor?.id ?? `net_${action.actorId}`;
  if (action.kind === 'snowball' || action.kind === 'power_lance' || action.kind === 'super') {
    state.projectiles.push({
      id: state.nextProjId++,
      ownerId,
      kind:
        action.kind === 'power_lance'
          ? 'cryo_lance'
          : action.kind === 'super'
            ? 'super_orb'
            : 'frost_bolt',
      x: action.x,
      y: action.y,
      z: action.z,
      vx: action.vx,
      vy: action.vy,
      vz: action.vz,
      damage: action.damage ?? (action.kind === 'power_lance' ? 40 : 24),
      life: 1.45,
      active: true,
    });
  } else if (action.kind === 'nova') {
    state.novaFlashTimer = 0.45;
    state.novaFlashX = action.x;
    state.novaFlashZ = action.z;
  }
}

export function applyRemoteDamageEvent(
  state: SnowdownState,
  damage: NetDamageEvent,
  vitals: NetRoomSnapshot['vitals'],
  eliminatedName: string | null,
  localClientId?: string | null,
): void {
  for (const [cid, v] of Object.entries(vitals)) {
    const comp =
      localClientId && cid === localClientId
        ? state.combatants.find((c) => c.isPlayer)
        : state.combatants.find((c) => c.netClientId === cid);
    if (!comp) continue;
    comp.hp = v.hp;
    comp.maxHp = v.maxHp;
    comp.shield = v.shield;
    comp.alive = v.alive;
    comp.eliminations = v.eliminations;
    comp.damageDealt = v.damageDealt;
    comp.superCharge = v.superCharge;
    if (!v.alive && comp.eliminatedOrder === null) {
      comp.eliminatedOrder = v.eliminatedOrder ?? ++state.eliminatedCounter;
      comp.koAnimTimer = 0.55;
      if (comp.isPlayer) {
        const nextAlive = state.combatants.find((c) => c.alive);
        state.spectatingId = nextAlive ? nextAlive.id : null;
      }
    }
  }
  const targetComp =
    localClientId && damage.targetId === localClientId
      ? state.combatants.find((c) => c.isPlayer)
      : state.combatants.find((c) => c.netClientId === damage.targetId);
  if (targetComp) {
    targetComp.vx += damage.knockbackX;
    targetComp.vz += damage.knockbackZ;
    targetComp.hitFlashTimer = 0.16;
    if (damage.countered && targetComp.isPlayer) {
      targetComp.counterWindowTimer = 2.0;
    }
    pushDamagePopup(
      state,
      targetComp.x,
      targetComp.y,
      targetComp.z,
      damage.amount,
      damage.countered ? 'PARRY!' : damage.blocked ? 'BLOCK' : '',
      damage.countered || damage.amount >= 30,
    );
  }
  if (eliminatedName) {
    state.killFeedText = `${eliminatedName} eliminated!`;
    state.killFeedTimer = 3.2;
  }
}

export function applyRemotePickupClaim(
  state: SnowdownState,
  pickupId: string,
): void {
  const p = state.pickups.find((x) => x.id === pickupId);
  if (p) {
    p.cooldown = state.settings.ruleset === 'frostball_frenzy' ? 7.0 : 11.0;
  }
}

export function applyRemoteBarrierUpdate(
  state: SnowdownState,
  barrierId: string,
  hp: number,
): void {
  const b = state.iceBarriers.find((x) => x.id === barrierId);
  if (b) {
    b.hp = hp;
    b.destroyed = hp <= 0;
  }
}

export function buildSnowdownWorldSync(state: SnowdownState): NetSnowdownWorldSync {
  return {
    elapsedTime: state.elapsedTime,
    stormRadius: state.stormRadius,
    stormPhase: state.stormPhase,
    aiCombatants: state.combatants
      .filter((c) => !c.isPlayer && !c.isLanPeer)
      .map((c) => ({
        id: c.id,
        x: c.x,
        y: c.y,
        z: c.z,
        vx: c.vx,
        vz: c.vz,
        yaw: c.yaw,
        hp: c.hp,
        shield: c.shield,
        alive: c.alive,
        eliminations: c.eliminations,
      })),
  };
}

export function applyRemoteWorldSync(
  state: SnowdownState,
  sync: NetSnowdownWorldSync,
): void {
  state.stormRadius = sync.stormRadius;
  state.stormPhase = sync.stormPhase;
  if (Math.abs(state.elapsedTime - sync.elapsedTime) > 0.45) {
    state.elapsedTime = sync.elapsedTime;
  }
  for (const snap of sync.aiCombatants) {
    const comp = state.combatants.find((c) => c.id === snap.id && !c.isPlayer && !c.isLanPeer);
    if (!comp) continue;
    comp.x += (snap.x - comp.x) * 0.6;
    comp.y += (snap.y - comp.y) * 0.6;
    comp.z += (snap.z - comp.z) * 0.6;
    comp.vx = snap.vx;
    comp.vz = snap.vz;
    comp.yaw = snap.yaw;
    comp.hp = snap.hp;
    comp.shield = snap.shield;
    comp.eliminations = snap.eliminations;
    if (!snap.alive && comp.alive) {
      comp.alive = false;
      comp.koAnimTimer = 0.55;
      if (comp.eliminatedOrder === null) {
        comp.eliminatedOrder = ++state.eliminatedCounter;
      }
    }
  }
}

export function syncSnowdownRoomMembership(
  state: SnowdownState,
  room: NetRoomSnapshot | null,
): void {
  if (!room) return;
  const activeIds = new Set(room.members.map((m) => m.clientId));
  const player = state.combatants.find((c) => c.isPlayer);
  for (const comp of state.combatants) {
    if (comp.isLanPeer && comp.netClientId && !activeIds.has(comp.netClientId) && comp.alive) {
      comp.alive = false;
      comp.hp = 0;
      comp.shield = 0;
      comp.koAnimTimer = 0.45;
      if (comp.eliminatedOrder === null) {
        comp.eliminatedOrder = ++state.eliminatedCounter;
      }
      state.killFeedText = `${comp.name} disconnected`;
      state.killFeedTimer = 3.0;
      if (player && player.lockedTargetId === comp.id) {
        const nextCandidates = findLockableTargets(state, player);
        player.lockedTargetId = nextCandidates[0]?.id ?? null;
      }
    }
  }
}

export function computeSnowdownHud(state: SnowdownState): SnowdownHudSnapshot {
  const player = state.combatants.find((c) => c.isPlayer) ?? state.combatants[0];
  const aliveCount = state.combatants.filter((c) => c.alive).length;
  const fireMax = state.settings.ruleset === 'frostball_frenzy' ? 0.34 : 0.56;
  const powerMax = 3.6;
  const novaMax = state.settings.ruleset === 'frostball_frenzy' ? 4.2 : 6.0;
  const specialMax = RIDES[player.rideId]?.specialAbility?.cooldownSec ?? 9.5;
  const dodgeMax = 2.4;

  let buff = '';
  if (player.superActiveTimer > 0) buff = 'FROST OVERDRIVE';
  else if (player.invincibleTimer > 0) buff = 'Invincible Shield';
  else if (player.specialActiveTimer > 0) buff = RIDES[player.rideId]?.specialAbility?.shortLabel ?? 'Special';
  else if (player.speedBoostTimer > 0) buff = 'Turbo Surge';
  else if (player.lowGravTimer > 0) buff = 'Zero-G Float';
  else if (player.manualBoostActive) buff = 'Nitro Ram';
  else if (player.stealthActive) buff = 'Snowdrift Stealth';

  let lockedTarget: LockedTargetHudInfo | null = null;
  if (player.lockedTargetId) {
    const tgt = state.combatants.find((c) => c.id === player.lockedTargetId && c.alive);
    if (tgt) {
      lockedTarget = {
        id: tgt.id,
        name: tgt.name,
        hp: Math.ceil(tgt.hp),
        maxHp: tgt.maxHp,
        shield: Math.ceil(tgt.shield),
        distanceMeters: Math.round(Math.hypot(tgt.x - player.x, tgt.z - player.z)),
        occluded: isTargetOccluded(state, player, tgt),
      };
    }
  }

  const specComp = state.spectatingId
    ? state.combatants.find((c) => c.id === state.spectatingId && c.alive) ?? null
    : null;

  return {
    aliveCount,
    totalCombatants: state.combatants.length,
    playerHp: Math.ceil(player.hp),
    playerMaxHp: player.maxHp,
    playerShield: Math.ceil(player.shield),
    playerAlive: player.alive,
    eliminations: player.eliminations,
    damageDealt: player.damageDealt,
    speedKmh: Math.round(Math.hypot(player.vx, player.vz) * 3.6),
    boostEnergyPct: Math.round((player.boostEnergy / Math.max(1, player.maxBoostEnergy)) * 100),
    fireCooldownPct: Math.min(1, Math.max(0, player.fireCooldown / fireMax)),
    powerCooldownPct: Math.min(1, Math.max(0, player.powerAttackCooldown / powerMax)),
    novaCooldownPct: Math.min(1, Math.max(0, player.novaCooldown / novaMax)),
    specialCooldownPct: Math.min(1, Math.max(0, player.specialCooldown / specialMax)),
    dodgeCooldownPct: Math.min(1, Math.max(0, player.dodgeCooldown / dodgeMax)),
    superCharge: Math.round(player.superCharge),
    blockActive: player.blockActive,
    blockEnergyPct: Math.round(player.blockEnergy),
    counterReady: player.counterWindowTimer > 0,
    stealthActive: player.stealthActive,
    lockedTarget,
    specialAbilityName: RIDES[player.rideId]?.specialAbility?.shortLabel ?? 'Special',
    stormRadius: Math.round(state.stormRadius),
    outsideStorm: Math.hypot(player.x, player.z) > state.stormRadius,
    stormPhase: state.stormPhase,
    elapsedTime: state.elapsedTime,
    activeBuffLabel: buff,
    killFeedText: state.killFeedTimer > 0 ? state.killFeedText : '',
    ruleset: state.settings.ruleset,
    canSpectate: !player.alive && aliveCount > 1,
    spectatingName: specComp ? specComp.name : null,
    damagePopups: [],
    difficultyTier: sanitizeDifficultyTierId(state.difficultyTier),
    livePlayerCount: state.combatants.filter((c) => c.isPlayer || c.isLanPeer).length,
  };
}

export function computeSnowdownResult(state: SnowdownState): SnowdownMatchResult {
  const total = state.combatants.length;
  const tierDef = getDifficultyTierDef(state.difficultyTier);
  const sorted = [...state.combatants].sort((a, b) => {
    if (a.alive !== b.alive) return a.alive ? -1 : 1;
    if (a.eliminatedOrder !== null && b.eliminatedOrder !== null) {
      return b.eliminatedOrder - a.eliminatedOrder;
    }
    if (a.eliminations !== b.eliminations) return b.eliminations - a.eliminations;
    return b.damageDealt - a.damageDealt;
  });

  const standings: SnowdownStandingRow[] = sorted.map((c, idx) => ({
    id: c.id,
    name: c.name,
    rideId: c.rideId,
    isPlayer: c.isPlayer,
    isLanPeer: c.isLanPeer,
    place: idx + 1,
    alive: c.alive,
    eliminations: c.eliminations,
    damageDealt: c.damageDealt,
  }));

  const playerRow = standings.find((r) => r.isPlayer) ?? standings[0];
  const playerComp = state.combatants.find((c) => c.isPlayer) ?? state.combatants[0];
  const victory = playerRow.place === 1 && playerComp.alive;
  const placeReward = victory ? 120 : playerRow.place === 2 ? 75 : playerRow.place === 3 ? 50 : 30;
  const rewardCoins = Math.round((placeReward + playerComp.eliminations * 25) * tierDef.rewardMult);

  return {
    victory,
    place: playerRow.place,
    totalCombatants: total,
    eliminations: playerComp.eliminations,
    damageDealt: playerComp.damageDealt,
    survivalTime: state.elapsedTime,
    stormPhaseReached: state.stormPhase,
    ruleset: state.settings.ruleset,
    difficultyTier: tierDef.id,
    standings,
    rewardCoins,
  };
}
