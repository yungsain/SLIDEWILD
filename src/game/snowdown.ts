import { RIDES } from './physics';
import { RIDER_OUTFITS } from './progression';
import {
  BoosterType,
  EvolutionLevel,
  InputState,
  RideId,
  RiderOutfitId,
  SnowdownAiPolicy,
  SnowdownCombatant,
  SnowdownHudSnapshot,
  SnowdownLobbySettings,
  SnowdownMatchResult,
  SnowdownPickup,
  SnowdownProjectile,
  SnowdownStandingRow,
  SnowdownState,
  SurfaceType,
  VehicleUpgradeState,
} from './types';
import { computeEffectiveRideStats, createDefaultVehicleUpgradeState } from './upgrades';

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

const ARENA_PICKUP_SLOTS: { id: string; type: BoosterType; label: string; x: number; z: number }[] = [
  { id: 'sp_center', type: 'invincible_shield', label: 'Invincible Shield', x: 0, z: 0 },
  { id: 'sp_nw', type: 'hyper_boost', label: 'Hyper Boost', x: -42, z: -42 },
  { id: 'sp_ne', type: 'powder_shield', label: 'Frost Armor +40', x: 42, z: -42 },
  { id: 'sp_sw', type: 'shockwave_pulse', label: 'Shockwave Pulse', x: -42, z: 42 },
  { id: 'sp_se', type: 'turbo_pad', label: 'Turbo Surge', x: 42, z: 42 },
  { id: 'sp_n', type: 'gravity_flip', label: 'Zero-G Float', x: 0, z: -64 },
  { id: 'sp_s', type: 'powder_shield', label: 'Frost Armor +40', x: 0, z: 64 },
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
];

export function arenaBaseHeightAt(x: number, z: number): number {
  const r = Math.hypot(x, z);
  // Central frost mound (+3.6m peak) sloping smoothly into glacial crater bowl, then rising rim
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
      // Ramp rises smoothly toward local -Z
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
  playerHit: boolean;
  enemyHit: boolean;
  heavyHit: boolean;
  novaTriggered: boolean;
  eliminatedName: string | null;
  pickupType: BoosterType | null;
  playerDied: boolean;
  victoryTriggered: boolean;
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

export function createSnowdownState(
  playerRideId: RideId,
  playerUpgrade: VehicleUpgradeState,
  playerOutfitId: RiderOutfitId,
  settings: SnowdownLobbySettings,
): SnowdownState {
  const count = settings.maxPlayers;
  const spawnR = 58;
  const outfit = RIDER_OUTFITS[playerOutfitId] ?? RIDER_OUTFITS.crimson;
  const playerStats = resolveCombatantStats(playerRideId, playerUpgrade, settings.fairPlayStats);

  const ruleHpMult = settings.ruleset === 'armor_brawl' ? 1.35 : 1.0;
  const makeMaxHp = (durability: number) =>
    Math.round(settings.startingHp * ruleHpMult * (0.85 + durability * 0.16));

  const combatants: SnowdownCombatant[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.PI * 0.5; // player at i=0 spawns at (0, +58) facing -Z center
    const sx = Math.cos(angle) * spawnR;
    const sz = Math.sin(angle) * spawnR;
    const yawToCenter = Math.atan2(-sx, -sz); // forward vector in Three.js is (-sin(yaw), -cos(yaw)) -> yaw = atan2(-dx, -dz)

    if (i === 0) {
      const hp = makeMaxHp(playerStats.durability);
      combatants.push({
        id: 'player',
        name: 'You',
        isPlayer: true,
        rideId: playerRideId,
        evolutionLevel: settings.fairPlayStats ? 3 : playerUpgrade.evolutionLevel,
        jacketColor: outfit.jacketColor,
        beanieColor: outfit.beanieColor,
        aiPolicy: 'brawler',
        x: sx,
        y: arenaHeightAt(sx, sz),
        z: sz,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: yawToCenter,
        pitch: 0,
        roll: 0,
        grounded: true,
        hp,
        maxHp: hp,
        shield: settings.ruleset === 'armor_brawl' ? 40 : 0,
        alive: true,
        eliminatedOrder: null,
        koAnimTimer: 0,
        hitFlashTimer: 0,
        lastAttackerId: null,
        lastAttackedAt: -99,
        eliminations: 0,
        damageDealt: 0,
        boostEnergy: playerStats.boostCapacity,
        maxBoostEnergy: playerStats.boostCapacity,
        manualBoostActive: false,
        fireCooldown: 0,
        novaCooldown: 0,
        invincibleTimer: 0,
        speedBoostTimer: 0,
        lowGravTimer: 0,
        decisionTimer: 0,
        targetId: null,
        strafeSign: 1,
      });
    } else {
      const seed = SNOWDOWN_AI_ROSTER[(i - 1) % SNOWDOWN_AI_ROSTER.length];
      const aiUpg: VehicleUpgradeState = {
        ...createDefaultVehicleUpgradeState(),
        evolutionLevel: settings.fairPlayStats ? 3 : seed.evolutionLevel,
      };
      const aiStats = resolveCombatantStats(seed.rideId, aiUpg, settings.fairPlayStats);
      const hp = makeMaxHp(aiStats.durability);
      combatants.push({
        id: seed.id,
        name: seed.name,
        isPlayer: false,
        isLanPeer: settings.lanMode !== 'solo_bots' && i <= 2,
        rideId: seed.rideId,
        evolutionLevel: settings.fairPlayStats ? 3 : seed.evolutionLevel,
        jacketColor: seed.jacketColor,
        beanieColor: seed.beanieColor,
        aiPolicy: seed.aiPolicy,
        x: sx,
        y: arenaHeightAt(sx, sz),
        z: sz,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: yawToCenter,
        pitch: 0,
        roll: 0,
        grounded: true,
        hp,
        maxHp: hp,
        shield: settings.ruleset === 'armor_brawl' ? 40 : 0,
        alive: true,
        eliminatedOrder: null,
        koAnimTimer: 0,
        hitFlashTimer: 0,
        lastAttackerId: null,
        lastAttackedAt: -99,
        eliminations: 0,
        damageDealt: 0,
        boostEnergy: aiStats.boostCapacity,
        maxBoostEnergy: aiStats.boostCapacity,
        manualBoostActive: false,
        fireCooldown: 0.4 + i * 0.15,
        novaCooldown: 1.5 + i * 0.4,
        invincibleTimer: 0,
        speedBoostTimer: 0,
        lowGravTimer: 0,
        decisionTimer: 0.4 + i * 0.25,
        targetId: null,
        strafeSign: i % 2 === 0 ? 1 : -1,
      });
    }
  }

  const pickups: SnowdownPickup[] = settings.boostersEnabled
    ? ARENA_PICKUP_SLOTS.map((p) => ({ ...p, cooldown: 0 }))
    : [];

  return {
    settings,
    combatants,
    projectiles: [],
    pickups,
    elapsedTime: 0,
    stormRadius: SNOWDOWN_INITIAL_STORM_RADIUS,
    stormMaxRadius: SNOWDOWN_INITIAL_STORM_RADIUS,
    stormMinRadius: SNOWDOWN_MIN_STORM_RADIUS,
    stormPhase: 1,
    stormDps: 7,
    novaFlashTimer: 0,
    novaFlashX: 0,
    novaFlashZ: 0,
    hitstopTimer: 0,
    killFeedText: 'Snowdown: Last Rider Standing — Eliminate all rivals!',
    killFeedTimer: 3.5,
    nextProjId: 1,
    eliminatedCounter: 0,
    matchFinished: false,
    winnerId: null,
  };
}

function applyCombatDamage(
  state: SnowdownState,
  victim: SnowdownCombatant,
  attacker: SnowdownCombatant | null,
  rawAmount: number,
  reasonLabel: string,
  events: SnowdownStepEvents,
): void {
  if (!victim.alive || rawAmount <= 0) return;
  if (victim.invincibleTimer > 0 && attacker !== null) return;

  let dmg = rawAmount;
  if (victim.shield > 0) {
    const absorbed = Math.min(victim.shield, dmg);
    victim.shield = Math.max(0, victim.shield - absorbed);
    dmg -= absorbed;
  }

  victim.hp = Math.max(0, victim.hp - dmg);
  victim.hitFlashTimer = 0.16;

  if (attacker && attacker.id !== victim.id) {
    victim.lastAttackerId = attacker.id;
    victim.lastAttackedAt = state.elapsedTime;
    attacker.damageDealt += Math.round(rawAmount);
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
      state.killFeedText = `${killer.name} eliminated ${victim.name}!`;
    } else {
      state.killFeedText = `${victim.name} fell to the ${reasonLabel}!`;
    }
    state.killFeedTimer = 3.2;

    if (victim.isPlayer) {
      events.playerDied = true;
    }
  }
}

function spawnSnowball(
  state: SnowdownState,
  shooter: SnowdownCombatant,
): void {
  const fwdX = -Math.sin(shooter.yaw);
  const fwdZ = -Math.cos(shooter.yaw);
  const speed = 52;
  const baseDamage = state.settings.ruleset === 'frostball_frenzy' ? 30 : 24;
  state.projectiles.push({
    id: state.nextProjId++,
    ownerId: shooter.id,
    x: shooter.x + fwdX * 1.6,
    y: shooter.y + 0.95,
    z: shooter.z + fwdZ * 1.6,
    vx: fwdX * speed + shooter.vx * 0.3,
    vy: 2.8,
    vz: fwdZ * speed + shooter.vz * 0.3,
    damage: baseDamage,
    life: 1.55,
    active: true,
  });
  shooter.fireCooldown = state.settings.ruleset === 'frostball_frenzy' ? 0.34 : 0.58;
}

function triggerShockwaveNova(
  state: SnowdownState,
  caster: SnowdownCombatant,
  events: SnowdownStepEvents,
): void {
  caster.novaCooldown = state.settings.ruleset === 'frostball_frenzy' ? 4.2 : 6.2;
  state.novaFlashTimer = 0.45;
  state.novaFlashX = caster.x;
  state.novaFlashZ = caster.z;
  events.novaTriggered = true;

  for (const other of state.combatants) {
    if (!other.alive || other.id === caster.id) continue;
    const dx = other.x - caster.x;
    const dz = other.z - caster.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 13.5) {
      const nx = dist > 0.01 ? dx / dist : 1;
      const nz = dist > 0.01 ? dz / dist : 0;
      const push = (1 - dist / 13.5) * 18 + 8;
      other.vx += nx * push;
      other.vz += nz * push;
      other.vy = Math.max(other.vy, 5.2);
      other.grounded = false;
      applyCombatDamage(state, other, caster, 22, 'Shockwave Nova', events);
    }
  }
}

function computeAiCombatInput(
  state: SnowdownState,
  ai: SnowdownCombatant,
  dt: number,
): InputState {
  ai.decisionTimer -= dt;
  const distFromCenter = Math.hypot(ai.x, ai.z);
  const stormDanger = distFromCenter > state.stormRadius * 0.86;

  // Choose target rival or booster pickup
  if (ai.decisionTimer <= 0 || !ai.targetId) {
    ai.decisionTimer = 0.45 + Math.random() * 0.35;
    if (Math.random() < 0.25) ai.strafeSign *= -1;
    let bestTarget: SnowdownCombatant | null = null;
    let bestScore = Infinity;
    for (const other of state.combatants) {
      if (!other.alive || other.id === ai.id) continue;
      const d = Math.hypot(other.x - ai.x, other.z - ai.z);
      const hpBias = ai.aiPolicy === 'scavenger' ? other.hp * 0.4 : 0;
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
    // Steer firmly back inside the safe ring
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
    if (ai.aiPolicy === 'sharpshooter' && dist < 22) {
      // Orbit at medium range while firing frost bolts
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

  const steer = Math.max(-1, Math.min(1, -yawErr * 2.1));

  // Aim check toward target for snowball shot & nova
  let firePressed = false;
  let novaPressed = false;
  let boostPressed = false;
  if (target) {
    const tDist = Math.hypot(target.x - ai.x, target.z - ai.z);
    const shotYaw = Math.atan2(-(target.x - ai.x), -(target.z - ai.z));
    let shotErr = shotYaw - ai.yaw;
    while (shotErr > Math.PI) shotErr -= Math.PI * 2;
    while (shotErr < -Math.PI) shotErr += Math.PI * 2;

    if (ai.fireCooldown <= 0 && tDist < 54 && Math.abs(shotErr) < 0.24) {
      firePressed = true;
    }
    if (ai.novaCooldown <= 0 && tDist < 10.5) {
      novaPressed = true;
    }
    if (
      ai.aiPolicy === 'brawler' &&
      tDist < 26 &&
      Math.abs(shotErr) < 0.22 &&
      ai.boostEnergy > ai.maxBoostEnergy * 0.25
    ) {
      boostPressed = true;
    }
  }

  return {
    steer,
    tuck: true,
    brake: false,
    jumpPressed: false,
    recoverPressed: false,
    boostPressed: boostPressed || (stormDanger && ai.boostEnergy > ai.maxBoostEnergy * 0.4),
    firePressed,
    novaPressed,
  };
}

export function stepSnowdownMatch(
  state: SnowdownState,
  playerInput: InputState,
  playerRideId: RideId,
  playerUpgrade: VehicleUpgradeState,
  rawDt: number,
): SnowdownStepEvents {
  const events: SnowdownStepEvents = {
    snowballsFired: 0,
    playerHit: false,
    enemyHit: false,
    heavyHit: false,
    novaTriggered: false,
    eliminatedName: null,
    pickupType: null,
    playerDied: false,
    victoryTriggered: false,
  };

  if (state.matchFinished) return events;

  const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

  if (state.killFeedTimer > 0) {
    state.killFeedTimer = Math.max(0, state.killFeedTimer - dt);
  }
  if (state.novaFlashTimer > 0) {
    state.novaFlashTimer = Math.max(0, state.novaFlashTimer - dt);
  }

  // Advance KO topple animations smoothly even during brief hitstop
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

  // Shrink Blizzard Storm Ring
  const shrinkDuration =
    state.settings.stormSpeed === 'blitz'
      ? 55
      : state.settings.stormSpeed === 'endurance'
        ? 130
        : 90;
  const shrinkFrac = Math.min(1, state.elapsedTime / shrinkDuration);
  state.stormRadius =
    state.stormMaxRadius -
    (state.stormMaxRadius - state.stormMinRadius) * shrinkFrac;
  state.stormPhase = Math.min(4, 1 + Math.floor(shrinkFrac * 3.99));
  state.stormDps = 6 + (state.stormPhase - 1) * 3.2;

  // Respawn arena pickups
  for (const p of state.pickups) {
    if (p.cooldown > 0) {
      p.cooldown = Math.max(0, p.cooldown - dt);
    }
  }

  // Step each living combatant
  for (const c of state.combatants) {
    if (!c.alive) continue;

    c.fireCooldown = Math.max(0, c.fireCooldown - dt);
    c.novaCooldown = Math.max(0, c.novaCooldown - dt);
    c.invincibleTimer = Math.max(0, c.invincibleTimer - dt);
    c.speedBoostTimer = Math.max(0, c.speedBoostTimer - dt);
    c.lowGravTimer = Math.max(0, c.lowGravTimer - dt);

    const input = c.isPlayer
      ? playerInput
      : computeAiCombatInput(state, c, dt);

    const upg: VehicleUpgradeState = c.isPlayer
      ? playerUpgrade
      : { ...createDefaultVehicleUpgradeState(), evolutionLevel: c.evolutionLevel };
    const stats = resolveCombatantStats(
      c.isPlayer ? playerRideId : c.rideId,
      upg,
      state.settings.fairPlayStats,
    );

    if (input.firePressed && c.fireCooldown <= 0) {
      spawnSnowball(state, c);
      events.snowballsFired += 1;
    }
    if (input.novaPressed && c.novaCooldown <= 0) {
      triggerShockwaveNova(state, c, events);
    }

    // Manual Nitro Ramming
    const wantsBoost = Boolean(input.boostPressed) && c.boostEnergy > 4;
    c.manualBoostActive = wantsBoost;
    if (wantsBoost) {
      c.boostEnergy = Math.max(0, c.boostEnergy - 40 * dt);
    } else {
      c.boostEnergy = Math.min(c.maxBoostEnergy, c.boostEnergy + stats.boostRecharge * dt);
    }

    // Recover back inside safe zone if player hits R
    if (c.isPlayer && input.recoverPressed) {
      c.x *= 0.6;
      c.z *= 0.6;
      c.y = arenaHeightAt(c.x, c.z) + 0.5;
      c.vx = 0;
      c.vz = 0;
      c.vy = 0;
    }

    // Full 360° Arena Steering & Velocity
    const speed = Math.hypot(c.vx, c.vz);
    const turnScale = 0.72 + 0.35 * Math.min(1, speed / 12);
    c.yaw -= input.steer * stats.steerRate * 1.18 * turnScale * dt;

    const fwdX = -Math.sin(c.yaw);
    const fwdZ = -Math.cos(c.yaw);
    const rightX = Math.cos(c.yaw);
    const rightZ = -Math.sin(c.yaw);

    const boostMult =
      (c.manualBoostActive ? 1.38 : 1.0) * (c.speedBoostTimer > 0 ? 1.32 : 1.0);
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
        // Gentle coast drag
        const drag = Math.exp(-1.15 * dt);
        c.vx *= drag;
        c.vz *= drag;
      }

      // Lateral carving grip
      const latVel = c.vx * rightX + c.vz * rightZ;
      const grip = Math.min(0.98, stats.lateralGrip * 0.92);
      c.vx -= rightX * latVel * grip * Math.min(1, dt * 11);
      c.vz -= rightZ * latVel * grip * Math.min(1, dt * 11);
    }

    // Clamp max arena speed
    const newSpd = Math.hypot(c.vx, c.vz);
    if (newSpd > topSpeed) {
      const s = topSpeed / newSpd;
      c.vx *= s;
      c.vz *= s;
    }

    // Jump
    if (input.jumpPressed && c.grounded) {
      c.vy = stats.jumpImpulse * (c.lowGravTimer > 0 ? 1.25 : 1.0);
      c.grounded = false;
    }

    const prevY = c.y;
    const prevGroundY = arenaHeightAt(c.x, c.z);

    c.x += c.vx * dt;
    c.z += c.vz * dt;

    // Keep inside crater outer rim (natural steep alpine rim bounce)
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

    // Pillar obstacle collisions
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

    // Terrain height & ramp launch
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
      // Launch cleanly off arena kicker lips!
      if (stepDelta < -0.25 && prevGroundY - arenaBaseHeightAt(c.x - c.vx * dt, c.z - c.vz * dt) > 0.45) {
        c.grounded = false;
        c.vy = Math.max(5.5, newSpd * 0.28);
      } else {
        c.y = groundY;
        c.vy = 0;
      }
    }

    // Visual roll & pitch tilt
    const targetRoll = -input.steer * 0.28 * Math.min(1, newSpd / 14);
    c.roll += (targetRoll - c.roll) * Math.min(1, dt * 10);
    const aheadY = arenaHeightAt(c.x + fwdX * 1.4, c.z + fwdZ * 1.4);
    const targetPitch = Math.atan2(aheadY - c.y, 1.4) * 0.65;
    c.pitch += (targetPitch - c.pitch) * Math.min(1, dt * 10);

    // Pickup collection
    for (const p of state.pickups) {
      if (p.cooldown > 0) continue;
      if (Math.hypot(c.x - p.x, c.z - p.z) < 2.8) {
        p.cooldown = state.settings.ruleset === 'frostball_frenzy' ? 7.0 : 11.0;
        if (c.isPlayer) events.pickupType = p.type;
        if (p.type === 'invincible_shield') {
          c.invincibleTimer = 5.0;
          c.shield = Math.min(100, c.shield + 35);
        } else if (p.type === 'powder_shield') {
          c.shield = Math.min(100, c.shield + 40);
          c.hp = Math.min(c.maxHp, c.hp + 15);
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

    // Blizzard Storm Ring damage
    if (Math.hypot(c.x, c.z) > state.stormRadius) {
      applyCombatDamage(state, c, null, state.stormDps * dt, 'Blizzard Storm', events);
    }
  }

  // Step Snowball / Frost Bolt Projectiles
  for (const proj of state.projectiles) {
    if (!proj.active) continue;
    proj.life -= dt;
    proj.vy -= 7.5 * dt;
    proj.x += proj.vx * dt;
    proj.y += proj.vy * dt;
    proj.z += proj.vz * dt;

    if (proj.life <= 0 || proj.y < arenaHeightAt(proj.x, proj.z) - 0.1) {
      proj.active = false;
      continue;
    }

    // Pillar block
    for (const p of SNOWDOWN_PILLARS) {
      if (Math.hypot(proj.x - p.x, proj.z - p.z) < p.radius + 0.4 && proj.y < arenaBaseHeightAt(p.x, p.z) + p.height) {
        proj.active = false;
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
      if (distSq < 2.25 && Math.abs(proj.y - (target.y + 0.85)) < 1.5) {
        proj.active = false;
        const attacker = state.combatants.find((c) => c.id === proj.ownerId) ?? null;
        const pSpd = Math.hypot(proj.vx, proj.vz) || 1;
        target.vx += (proj.vx / pSpd) * 7.5;
        target.vz += (proj.vz / pSpd) * 7.5;
        applyCombatDamage(state, target, attacker, proj.damage, 'Frost Bolt', events);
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
              applyCombatDamage(state, b, a, dmgToB, 'Ram Bash', events);
            } else {
              applyCombatDamage(state, a, b, dmgToA, 'Ram Bash', events);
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

  // Check Last Rider Standing Victory or Player Elimination End
  const aliveList = state.combatants.filter((c) => c.alive);
  const player = state.combatants.find((c) => c.isPlayer);
  if (aliveList.length <= 1) {
    state.matchFinished = true;
    state.winnerId = aliveList[0]?.id ?? null;
    if (player && player.alive) {
      events.victoryTriggered = true;
    }
  } else if (player && !player.alive && player.koAnimTimer <= 0) {
    state.matchFinished = true;
    state.winnerId = null;
  }

  return events;
}

export function computeSnowdownHud(state: SnowdownState): SnowdownHudSnapshot {
  const player = state.combatants.find((c) => c.isPlayer) ?? state.combatants[0];
  const aliveCount = state.combatants.filter((c) => c.alive).length;
  const fireMax = state.settings.ruleset === 'frostball_frenzy' ? 0.34 : 0.58;
  const novaMax = state.settings.ruleset === 'frostball_frenzy' ? 4.2 : 6.2;

  let buff = '';
  if (player.invincibleTimer > 0) buff = 'Invincible Shield';
  else if (player.speedBoostTimer > 0) buff = 'Turbo Surge';
  else if (player.lowGravTimer > 0) buff = 'Zero-G Float';
  else if (player.manualBoostActive) buff = 'Nitro Ram';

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
    novaCooldownPct: Math.min(1, Math.max(0, player.novaCooldown / novaMax)),
    stormRadius: Math.round(state.stormRadius),
    outsideStorm: Math.hypot(player.x, player.z) > state.stormRadius,
    stormPhase: state.stormPhase,
    elapsedTime: state.elapsedTime,
    activeBuffLabel: buff,
    killFeedText: state.killFeedTimer > 0 ? state.killFeedText : '',
    ruleset: state.settings.ruleset,
  };
}

export function computeSnowdownResult(state: SnowdownState): SnowdownMatchResult {
  const total = state.combatants.length;
  const sorted = [...state.combatants].sort((a, b) => {
    if (a.alive !== b.alive) return a.alive ? -1 : 1;
    if (a.eliminatedOrder !== null && b.eliminatedOrder !== null) {
      return b.eliminatedOrder - a.eliminatedOrder; // eliminated later = better place
    }
    if (a.eliminations !== b.eliminations) return b.eliminations - a.eliminations;
    return b.damageDealt - a.damageDealt;
  });

  const standings: SnowdownStandingRow[] = sorted.map((c, idx) => ({
    id: c.id,
    name: c.name,
    rideId: c.rideId,
    isPlayer: c.isPlayer,
    place: idx + 1,
    alive: c.alive,
    eliminations: c.eliminations,
    damageDealt: c.damageDealt,
  }));

  const playerRow = standings.find((r) => r.isPlayer) ?? standings[0];
  const playerComp = state.combatants.find((c) => c.isPlayer) ?? state.combatants[0];
  const victory = playerRow.place === 1 && playerComp.alive;
  const placeReward = victory ? 120 : playerRow.place === 2 ? 75 : playerRow.place === 3 ? 50 : 30;
  const rewardCoins = placeReward + playerComp.eliminations * 25;

  return {
    victory,
    place: playerRow.place,
    totalCombatants: total,
    eliminations: playerComp.eliminations,
    damageDealt: playerComp.damageDealt,
    survivalTime: state.elapsedTime,
    stormPhaseReached: state.stormPhase,
    ruleset: state.settings.ruleset,
    standings,
    rewardCoins,
  };
}
