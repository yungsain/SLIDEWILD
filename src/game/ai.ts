import { RIDES, createInitialPhysicsState, stepSledPhysics } from './physics';
import {
  COURSE_BOOSTERS,
  COURSE_FINISH_Z,
  COURSE_LENGTH,
  COURSE_OBSTACLES,
  COURSE_RAMPS,
  COURSE_SHORTCUTS,
  groundHeightAt,
  shortcutBranchCenterX,
  trailCenterX,
} from './terrain';
import {
  AiBehaviorClass,
  AiRacerProfile,
  AiRacerState,
  BossEncounterRuntime,
  BossHazardKind,
  BossId,
  DifficultyTierId,
  EffectiveRideStats,
  EvolutionLevel,
  InputState,
  MountainBossDef,
  PhysicsState,
  RaceMode,
  RacerStanding,
  RideId,
  RiderOutfitId,
} from './types';
import { getDifficultyTierDef, getZonePaceMultiplier, sanitizeDifficultyTierId } from './difficulty';
import { computeEffectiveRideStats, createDefaultVehicleUpgradeState } from './upgrades';
import { RIDER_OUTFITS } from './progression';
import type { NetCombatantTelemetry, NetRoomSnapshot } from '../net/multiplayerProtocol';

export interface AiBehaviorClassMeta {
  id: AiBehaviorClass;
  label: string;
  description: string;
  shortcutBias: number;
  nitroThreshold: number; // 0..1 boostEnergy fraction to trigger manual Nitro
  rampSeekRadius: number;
  aggression: number; // lateral blocking/drafting factor
  chaosAmp: number;
}

export const AI_BEHAVIOR_CLASSES: Record<AiBehaviorClass, AiBehaviorClassMeta> = {
  speedster: {
    id: 'speedster',
    label: 'Speedster',
    description: 'Chases apex lines, slams Nitro early, and targets speed pads.',
    shortcutBias: 0.55,
    nitroThreshold: 0.45,
    rampSeekRadius: 5.5,
    aggression: 0.2,
    chaosAmp: 0.0,
  },
  trickster: {
    id: 'trickster',
    label: 'Trickster',
    description: 'Hunts kickers and Mega Ramps to chain big air stunts.',
    shortcutBias: 0.65,
    nitroThreshold: 0.65,
    rampSeekRadius: 12.0,
    aggression: 0.15,
    chaosAmp: 0.3,
  },
  enforcer: {
    id: 'enforcer',
    label: 'Enforcer',
    description: 'Heavy defensive blocker who drifts across passing lanes.',
    shortcutBias: 0.35,
    nitroThreshold: 0.6,
    rampSeekRadius: 4.5,
    aggression: 0.9,
    chaosAmp: 0.1,
  },
  shortcut_hunter: {
    id: 'shortcut_hunter',
    label: 'Shortcut Hunter',
    description: 'Always breaks away into high-risk ridge and canyon shortcuts.',
    shortcutBias: 0.96,
    nitroThreshold: 0.55,
    rampSeekRadius: 7.5,
    aggression: 0.25,
    chaosAmp: 0.1,
  },
  tactical: {
    id: 'tactical',
    label: 'Tactical',
    description: 'Balanced pro racer who saves Nitro for exits and clean overtakes.',
    shortcutBias: 0.72,
    nitroThreshold: 0.78,
    rampSeekRadius: 8.5,
    aggression: 0.45,
    chaosAmp: 0.05,
  },
  chaotic: {
    id: 'chaotic',
    label: 'Chaotic',
    description: 'Unpredictable zig-zag carver who weaves wildly across the slope.',
    shortcutBias: 0.6,
    nitroThreshold: 0.3,
    rampSeekRadius: 9.5,
    aggression: 0.55,
    chaosAmp: 1.0,
  },
};

export const MOUNTAIN_BOSSES: MountainBossDef[] = [
  {
    id: 'boss_baron',
    name: 'Baron Frostbite',
    title: 'Glacier Ridge Guardian',
    zone: 'Frostbite Summit',
    behaviorClass: 'enforcer',
    rideId: 'armoured_tank',
    evolutionLevel: 3,
    jacketColor: 0x334155,
    beanieColor: 0xfacc15,
    accentHex: '#facc15',
    skillFactor: 0.99,
    rewardCoins: 140,
    rewardCores: 2,
    rewardTokens: 1,
    trophyName: 'Iron Treads Crest',
    introQuote: 'Hold the center line if you dare!',
    signatureAttackName: 'Glacial Mortar Slam',
    weaknessHint: 'Jump or Nitro-dash out of the amber mortar ring to overheat Baron’s treads!',
  },
  {
    id: 'boss_queen',
    name: 'Kestrel Velocity',
    title: 'Ice Canyon Speed Queen',
    zone: 'Timberline Slalom',
    behaviorClass: 'speedster',
    rideId: 'ice_drifter',
    evolutionLevel: 4,
    jacketColor: 0x0ea5e9,
    beanieColor: 0xfef08a,
    accentHex: '#38bdf8',
    skillFactor: 1.03,
    rewardCoins: 180,
    rewardCores: 2,
    rewardTokens: 1,
    trophyName: 'Cyan Apex Crown',
    introQuote: 'Catch my slipstream on the glacial hairpins!',
    signatureAttackName: 'Ice Lance Volley',
    weaknessHint: 'Carve wide outside the cyan lance ring to catch Kestrel’s slipstream surge!',
  },
  {
    id: 'boss_yeti',
    name: 'Yeti Shredder',
    title: 'Big-Air Ridge Legend',
    zone: 'Timberline Ridge',
    behaviorClass: 'trickster',
    rideId: 'spring_jumper',
    evolutionLevel: 4,
    jacketColor: 0x059669,
    beanieColor: 0xf97316,
    accentHex: '#34d399',
    skillFactor: 1.05,
    rewardCoins: 210,
    rewardCores: 3,
    rewardTokens: 1,
    trophyName: 'Skybound Fang',
    introQuote: 'Every kicker belongs to the Shredder!',
    signatureAttackName: 'Avalanche Boulder Quake',
    weaknessHint: 'Time a Jump right as the quake triggers to avoid stagger and counter-boost!',
  },
  {
    id: 'boss_phantom',
    name: 'Valkyrie Blade',
    title: 'Shortcut Phantom',
    zone: 'Glacier Chute',
    behaviorClass: 'shortcut_hunter',
    rideId: 'sawblade_carver',
    evolutionLevel: 5,
    jacketColor: 0xdc2626,
    beanieColor: 0xf8fafc,
    accentHex: '#fb7185',
    skillFactor: 1.08,
    rewardCoins: 260,
    rewardCores: 3,
    rewardTokens: 2,
    trophyName: 'Twin-Edge Emblem',
    introQuote: 'Only cowards stay on the groomed trail!',
    signatureAttackName: 'Sawblade Trap Line',
    weaknessHint: 'Use Overdrive or Vehicle Ability across her razor trap to shatter blades & slow her!',
  },
  {
    id: 'boss_king',
    name: 'Commander Zero',
    title: 'Summit Sovereign',
    zone: 'Frostbite Village Finale',
    behaviorClass: 'tactical',
    rideId: 'anti_grav_pod',
    evolutionLevel: 6,
    jacketColor: 0x7c3aed,
    beanieColor: 0xfde047,
    accentHex: '#c084fc',
    skillFactor: 1.12,
    rewardCoins: 340,
    rewardCores: 4,
    rewardTokens: 2,
    trophyName: 'Sovereign Halo Crown',
    introQuote: 'Show me your Legendary build on the 2.2 km descent!',
    signatureAttackName: 'Zero-G Plasma Barrage',
    weaknessHint: 'Evade plasma rings or trigger your Ability near Zero to overload his hover core!',
  },
];

export function getMountainBoss(bossId: BossId | null | undefined): MountainBossDef {
  return MOUNTAIN_BOSSES.find((b) => b.id === bossId) ?? MOUNTAIN_BOSSES[0];
}

export const AI_PROFILES: AiRacerProfile[] = [
  {
    id: 'ai_mika',
    name: 'Mika',
    rideId: 'rocket_sled',
    behaviorClass: 'speedster',
    jacketColor: 0x2563eb,
    beanieColor: 0x38bdf8,
    skillFactor: 1.01,
    shortcutPreference: 0.72,
    startOffsetX: -3.2,
    evolutionLevel: 2,
    calloutStart: 'Mika: Watch my afterburners!',
    calloutOvertake: 'Mika blasts past on the straight!',
    calloutFinishWin: 'Mika claims the summit sprint!',
  },
  {
    id: 'ai_bramble',
    name: 'Bramble',
    rideId: 'spring_jumper',
    behaviorClass: 'trickster',
    jacketColor: 0x059669,
    beanieColor: 0xfacc15,
    skillFactor: 0.98,
    shortcutPreference: 0.85,
    startOffsetX: 3.2,
    evolutionLevel: 2,
    calloutStart: 'Bramble: Let’s catch huge air!',
    calloutOvertake: 'Bramble vaults ahead off the snow!',
    calloutFinishWin: 'Bramble styles across the finish!',
  },
  {
    id: 'ai_toby',
    name: 'Toby',
    rideId: 'snow_tube',
    behaviorClass: 'chaotic',
    jacketColor: 0x7c3aed,
    beanieColor: 0xfb7185,
    skillFactor: 0.93,
    shortcutPreference: 0.6,
    startOffsetX: 6.0,
    evolutionLevel: 2,
    calloutStart: 'Toby: No brakes, all bounce!',
    calloutOvertake: 'Toby ricochets past your sled!',
    calloutFinishWin: 'Toby bounces to first!',
  },
  {
    id: 'ai_sable',
    name: 'Sable',
    rideId: 'ice_drifter',
    behaviorClass: 'shortcut_hunter',
    jacketColor: 0x0f766e,
    beanieColor: 0x67e8f9,
    skillFactor: 1.0,
    shortcutPreference: 0.95,
    startOffsetX: -6.2,
    evolutionLevel: 2,
    calloutStart: 'Sable: See you at the canyon merge!',
    calloutOvertake: 'Sable dives into the shortcut lead!',
    calloutFinishWin: 'Sable owns the secret chutes!',
  },
];

function profileToEffectiveRide(
  profile: AiRacerProfile,
  adaptiveMult = 1.0,
): EffectiveRideStats {
  const base = RIDES[profile.rideId] ?? RIDES.wooden_sled;
  const lv: EvolutionLevel = profile.evolutionLevel ?? 1;
  const upg = {
    ...createDefaultVehicleUpgradeState(),
    evolutionLevel: lv,
  };
  const eff = computeEffectiveRideStats(base, upg, lv);
  return {
    ...eff,
    maxSpeed: eff.maxSpeed * profile.skillFactor * adaptiveMult,
    accelBoost: eff.accelBoost * profile.skillFactor * adaptiveMult,
  };
}

function spawnAiFromProfiles(profiles: AiRacerProfile[]): AiRacerState[] {
  return profiles.map((profile, idx) => {
    const eff = profileToEffectiveRide(profile);
    const physics = createInitialPhysicsState(eff.boostCapacity);
    physics.x = trailCenterX(-3.5) + profile.startOffsetX;
    physics.z = -3.5 - (idx % 2) * 1.4 - (profile.isBoss ? 1.5 : 0);
    physics.y = groundHeightAt(physics.x, physics.z);
    physics.vz = profile.isBoss ? -9.5 : -7.5;
    return {
      profile,
      physics,
      targetLaneOffset: (idx - 1) * 2.5,
      decisionTimer: 0.6 + idx * 0.4,
      finishTime: null,
    };
  });
}

export function createInitialAiRacers(): AiRacerState[] {
  return spawnAiFromProfiles(AI_PROFILES);
}

function scaleProfileForTier(
  profile: AiRacerProfile,
  idx: number,
  difficultyTier: DifficultyTierId,
): AiRacerProfile {
  const tierDef = getDifficultyTierDef(difficultyTier);
  const baseEvo = profile.evolutionLevel ?? 2;
  const span = Math.max(0, tierDef.aiEvoMax - tierDef.aiEvoFloor);
  const tierEvo = Math.max(
    tierDef.aiEvoFloor,
    Math.min(
      6,
      profile.isBoss
        ? Math.max(baseEvo, tierDef.aiEvoFloor + (tierDef.order >= 4 ? 1 : 0))
        : tierDef.aiEvoFloor + (span > 0 ? idx % (span + 1) : 0),
    ),
  ) as EvolutionLevel;

  return {
    ...profile,
    evolutionLevel: tierEvo,
    skillFactor: profile.isBoss
      ? profile.skillFactor * tierDef.bossSkillMult
      : profile.skillFactor * tierDef.aiSkillMult,
    shortcutPreference: Math.min(
      0.99,
      profile.shortcutPreference + tierDef.aiAggressionBonus * 0.45,
    ),
  };
}

export function createRaceRoster(
  mode: RaceMode,
  bossId?: BossId | null,
  roomSnapshot?: NetRoomSnapshot | null,
  localClientId?: string | null,
  difficultyTier: DifficultyTierId = 'standard',
): AiRacerState[] {
  const cleanTier = sanitizeDifficultyTierId(difficultyTier);
  if (mode === 'boss') {
    const boss = getMountainBoss(bossId);
    const bossProfile: AiRacerProfile = scaleProfileForTier(
      {
        id: boss.id,
        name: `${boss.name}`,
        rideId: boss.rideId,
        behaviorClass: boss.behaviorClass,
        jacketColor: boss.jacketColor,
        beanieColor: boss.beanieColor,
        skillFactor: boss.skillFactor,
        shortcutPreference: AI_BEHAVIOR_CLASSES[boss.behaviorClass].shortcutBias,
        startOffsetX: 0,
        isBoss: true,
        bossId: boss.id,
        evolutionLevel: boss.evolutionLevel,
        calloutStart: `${boss.name}: "${boss.introQuote}"`,
        calloutOvertake: `${boss.name} surges into the Boss Lead!`,
        calloutFinishWin: `${boss.name} defends the summit crown!`,
      },
      0,
      cleanTier,
    );
    const escorts: AiRacerProfile[] = [
      scaleProfileForTier({ ...AI_PROFILES[0], startOffsetX: -4.2 }, 0, cleanTier),
      scaleProfileForTier({ ...AI_PROFILES[3], startOffsetX: 4.2 }, 1, cleanTier),
    ];
    return spawnAiFromProfiles([bossProfile, ...escorts]);
  }

  const remoteMembers =
    mode === 'pack' && roomSnapshot
      ? roomSnapshot.members.filter((m) => m.clientId !== localClientId)
      : [];

  if (remoteMembers.length === 0) {
    return spawnAiFromProfiles(
      AI_PROFILES.map((p, idx) => scaleProfileForTier(p, idx, cleanTier)),
    );
  }

  const packCapacity = Math.max(5, Math.min(10, roomSnapshot?.settings.maxPlayers ?? 8));
  const aiCountNeeded = Math.max(0, packCapacity - 1 - remoteMembers.length);

  const peerProfiles: AiRacerProfile[] = remoteMembers.map((peer, idx) => {
    const validRide = (RIDES[peer.rideId as RideId] ? peer.rideId : 'wooden_sled') as RideId;
    const outfit = RIDER_OUTFITS[peer.outfitId as RiderOutfitId] ?? RIDER_OUTFITS.cobalt;
    const evo = Math.max(1, Math.min(6, peer.evolutionLevel)) as EvolutionLevel;
    return {
      id: `net_${peer.clientId}`,
      name: peer.name,
      rideId: validRide,
      behaviorClass: 'tactical',
      jacketColor: outfit.jacketColor,
      beanieColor: outfit.beanieColor,
      skillFactor: 1.0,
      shortcutPreference: 0.5,
      startOffsetX: (idx % 2 === 0 ? -1 : 1) * (2.6 + Math.floor(idx / 2) * 2.2),
      evolutionLevel: evo,
      isLanPeer: true,
      netClientId: peer.clientId,
    } as AiRacerProfile & { isLanPeer?: boolean; netClientId?: string };
  });

  const aiSlice = AI_PROFILES.slice(0, aiCountNeeded).map((p, idx) =>
    scaleProfileForTier(p, idx, cleanTier),
  );
  return spawnAiFromProfiles([...peerProfiles, ...aiSlice]);
}

export function createBossEncounterRuntime(
  bossId: BossId,
  difficultyTier: DifficultyTierId = 'standard',
): BossEncounterRuntime {
  const tierDef = getDifficultyTierDef(difficultyTier);
  const maxHp = Math.round(100 * tierDef.bossHpMult);
  return {
    bossId,
    difficultyTier: tierDef.id,
    phase: 1,
    hp: maxHp,
    maxHp,
    armorBroken: false,
    countersLanded: 0,
    introTimer: 2.4,
    attackCooldown: 3.8 * tierDef.bossCooldownMult,
    vulnerableTimer: 0,
    telegraphAlert: '',
    weaknessCounterAlert: '',
    counterAlertTimer: 0,
    hazards: [],
  };
}

function bossHazardKindForBoss(bossId: BossId): BossHazardKind {
  switch (bossId) {
    case 'boss_baron':
      return 'mortar_ring';
    case 'boss_queen':
      return 'ice_lance';
    case 'boss_yeti':
      return 'boulder_quake';
    case 'boss_phantom':
      return 'sawblade_line';
    case 'boss_king':
    default:
      return 'plasma_orb';
  }
}

export interface BossStepEvents {
  telegraphStarted: boolean;
  bossPhase2Triggered: boolean;
  hazardHitPlayer: boolean;
  bossWeaknessCountered: boolean;
  bossArmorBroken: boolean;
}

function applyBossHpDamage(
  runtime: BossEncounterRuntime,
  bossMeta: MountainBossDef,
  dmg: number,
  out: BossStepEvents,
): void {
  if (runtime.armorBroken) return;
  runtime.countersLanded += 1;
  runtime.hp = Math.max(0, runtime.hp - dmg);
  if (runtime.hp <= 0) {
    runtime.armorBroken = true;
    runtime.vulnerableTimer = Math.max(runtime.vulnerableTimer, 4.5);
    out.bossArmorBroken = true;
    runtime.weaknessCounterAlert = `ARMOR SHATTERED! ${bossMeta.name} OVERLOADED!`;
    runtime.counterAlertTimer = 3.2;
  }
}

export function stepBossEncounter(
  runtime: BossEncounterRuntime,
  player: PhysicsState,
  aiRacers: AiRacerState[],
  dt: number,
): BossStepEvents {
  const out: BossStepEvents = {
    telegraphStarted: false,
    bossPhase2Triggered: false,
    hazardHitPlayer: false,
    bossWeaknessCountered: false,
    bossArmorBroken: false,
  };
  const boss = aiRacers.find((a) => a.profile.isBoss);
  if (!boss || player.finished || boss.physics.finished) return out;

  const bossMeta = getMountainBoss(runtime.bossId);
  const tierDef = getDifficultyTierDef(runtime.difficultyTier);

  if (runtime.introTimer > 0) {
    runtime.introTimer = Math.max(0, runtime.introTimer - dt);
  }
  if (runtime.counterAlertTimer > 0) {
    runtime.counterAlertTimer = Math.max(0, runtime.counterAlertTimer - dt);
    if (runtime.counterAlertTimer <= 0) {
      runtime.weaknessCounterAlert = '';
    }
  }
  if (runtime.vulnerableTimer > 0) {
    runtime.vulnerableTimer = Math.max(0, runtime.vulnerableTimer - dt);
  }

  // Phase 2 triggers past 55% descent OR when Boss HP drops below 50%
  const maxProgress = Math.max(
    player.distanceDownhill / COURSE_LENGTH,
    boss.physics.distanceDownhill / COURSE_LENGTH,
  );
  if (runtime.phase === 1 && (maxProgress >= 0.55 || runtime.hp <= runtime.maxHp * 0.5)) {
    runtime.phase = 2;
    out.bossPhase2Triggered = true;
    runtime.weaknessCounterAlert = `${bossMeta.name} ENRAGED — PHASE 2!`;
    runtime.counterAlertTimer = 3.2;
    boss.physics.boostTimer = Math.max(boss.physics.boostTimer, 2.2);
    boss.physics.activeBoostType = 'hyper_boost';
  }

  // Direct Ability / Shockwave Surge close-quarters Boss HP counter
  if (
    (player.shockwaveTimer > 1.2 || player.abilityTimer > 0) &&
    runtime.vulnerableTimer <= 0 &&
    Math.hypot(player.x - boss.physics.x, player.z - boss.physics.z) < 16
  ) {
    runtime.vulnerableTimer = 2.1;
    out.bossWeaknessCountered = true;
    player.score += 150;
    runtime.weaknessCounterAlert = `SURGE STRIKE! -26 Boss Armor`;
    runtime.counterAlertTimer = 2.4;
    applyBossHpDamage(runtime, bossMeta, 26, out);
  }

  // Spawn telegraphed boss attack ahead of player (frequency, telegraph & count scale by Difficulty Tier)
  runtime.attackCooldown -= dt;
  if (runtime.attackCooldown <= 0 && player.z > COURSE_FINISH_Z + 90) {
    runtime.attackCooldown = (runtime.phase === 2 ? 4.4 : 6.2) * tierDef.bossCooldownMult;
    const count = (runtime.phase === 2 ? 2 : 1) + tierDef.bossExtraHazards;
    const kind = bossHazardKindForBoss(runtime.bossId);
    for (let k = 0; k < count; k++) {
      const aheadDist = 28 + k * 14;
      const targetZ = Math.max(COURSE_FINISH_Z + 30, player.z - aheadDist);
      const laneJitter = k === 0 ? 0 : (k % 2 === 1 ? 6.2 : -6.2);
      const targetX = player.x * 0.55 + trailCenterX(targetZ) * 0.45 + laneJitter;
      runtime.hazards.push({
        id: `bh_${Math.round(player.elapsedTime * 100)}_${k}`,
        kind,
        x: targetX,
        z: targetZ,
        radius: kind === 'boulder_quake' ? 5.2 : 4.2,
        telegraphTimer: tierDef.bossTelegraphSec,
        maxTelegraph: tierDef.bossTelegraphSec,
        activeTimer: 1.6,
        triggered: false,
      });
    }
    runtime.telegraphAlert = `${bossMeta.name}: ${bossMeta.signatureAttackName}!`;
    out.telegraphStarted = true;
  }

  // Step hazards & check counter-play or impact
  const keep: BossEncounterRuntime['hazards'] = [];
  for (const h of runtime.hazards) {
    if (h.telegraphTimer > 0) {
      h.telegraphTimer = Math.max(0, h.telegraphTimer - dt);
      keep.push(h);
      continue;
    }

    h.activeTimer -= dt;
    const distXZ = Math.hypot(player.x - h.x, player.z - h.z);
    if (!h.triggered && distXZ <= h.radius + 1.1) {
      const airAvoid = !player.grounded && player.y - groundHeightAt(player.x, player.z) > 1.35;
      const shieldCounter = player.overdriveTimer > 0 || player.abilityTimer > 0;
      if (shieldCounter || airAvoid) {
        // Boss weakness countered cleanly -> damages Boss HP & staggers!
        h.triggered = true;
        runtime.vulnerableTimer = 2.6;
        out.bossWeaknessCountered = true;
        player.score += 180;
        player.boostEnergy = Math.min(player.maxBoostEnergy, player.boostEnergy + 35);
        const dirX = -Math.sin(player.yaw);
        const dirZ = -Math.cos(player.yaw);
        player.vx += dirX * 7.5;
        player.vz += dirZ * 7.5;
        runtime.weaknessCounterAlert = airAvoid
          ? `VAULT COUNTER! ${bossMeta.name} -34 Armor`
          : `ARMOR COUNTER! ${bossMeta.name} -34 Armor`;
        runtime.counterAlertTimer = 2.8;
        applyBossHpDamage(runtime, bossMeta, 34, out);
      } else {
        // Boss hazard hits player: speed jolt & lateral knock (stronger impact on Hard/Very Hard)
        h.triggered = true;
        out.hazardHitPlayer = true;
        const hitSlow = Math.max(0.54, 0.68 - (tierDef.order - 1) * 0.03);
        player.vx *= 0.65;
        player.vz *= hitSlow;
        player.vy = Math.max(player.vy, 4.2);
        player.grounded = false;
        player.boostTimer = 0;
        runtime.weaknessCounterAlert = `Hit by ${bossMeta.signatureAttackName}!`;
        runtime.counterAlertTimer = 2.0;
      }
    } else if (!h.triggered && player.z < h.z - 12 && distXZ < 18) {
      // Clean slipstream dodge reward when curving wide past hazard
      h.triggered = true;
      out.bossWeaknessCountered = true;
      runtime.vulnerableTimer = Math.max(runtime.vulnerableTimer, 1.5);
      player.score += 120;
      player.boostEnergy = Math.min(player.maxBoostEnergy, player.boostEnergy + 20);
      runtime.weaknessCounterAlert = `SLIPSTREAM COUNTER! -22 Boss Armor`;
      runtime.counterAlertTimer = 2.0;
      applyBossHpDamage(runtime, bossMeta, 22, out);
    }

    if (h.activeTimer > 0 && h.z < player.z + 35) {
      keep.push(h);
    }
  }
  runtime.hazards = keep;

  if (runtime.hazards.every((h) => h.telegraphTimer <= 0)) {
    runtime.telegraphAlert = '';
  }

  return out;
}

function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function applyRemotePackTelemetry(
  racers: AiRacerState[],
  telemetry: Record<string, NetCombatantTelemetry>,
  localClientId?: string | null,
): void {
  for (const [cid, t] of Object.entries(telemetry)) {
    if (localClientId && cid === localClientId) continue;
    const racer = racers.find((a) => a.profile.id === `net_${cid}`);
    if (!racer) continue;
    const p = racer.physics;
    p.x += (t.x - p.x) * 0.65;
    p.y += (t.y - p.y) * 0.65;
    p.z += (t.z - p.z) * 0.65;
    p.vx = t.vx;
    p.vy = t.vy;
    p.vz = t.vz;
    p.yaw = t.yaw;
    p.pitch = t.pitch;
    p.roll = t.roll;
    p.grounded = t.grounded;
    p.manualBoostActive = t.manualBoostActive;
    if (t.progress !== undefined) {
      p.distanceDownhill = Math.max(p.distanceDownhill, t.progress * COURSE_LENGTH);
    } else {
      p.distanceDownhill = Math.max(0, -p.z - 2);
    }
    if (t.elapsedTime !== undefined) p.elapsedTime = t.elapsedTime;
    if (t.finished) {
      p.finished = true;
      if (racer.finishTime === null) {
        racer.finishTime = t.elapsedTime ?? p.elapsedTime;
      }
    }
  }
}

export function stepAiRacers(
  racers: AiRacerState[],
  dt: number,
  playerPhysics?: PhysicsState,
  bossRuntime?: BossEncounterRuntime,
  difficultyTier: DifficultyTierId = 'standard',
): void {
  const tierDef = getDifficultyTierDef(difficultyTier ?? bossRuntime?.difficultyTier);
  for (let i = 0; i < racers.length; i++) {
    const ai = racers[i];
    const p = ai.physics;
    // Skip local AI autopilot for live Wi-Fi human peers
    if ((ai.profile as AiRacerProfile & { isLanPeer?: boolean }).isLanPeer) {
      if (!p.finished) {
        p.x += p.vx * dt * 0.35;
        p.z += p.vz * dt * 0.35;
        p.y = Math.max(groundHeightAt(p.x, p.z), p.y);
      }
      continue;
    }
    const classMeta = AI_BEHAVIOR_CLASSES[ai.profile.behaviorClass] ?? AI_BEHAVIOR_CLASSES.tactical;

    if (p.finished) {
      if (ai.finishTime === null) ai.finishTime = p.elapsedTime;
      continue;
    }

    ai.decisionTimer -= dt;
    if (ai.decisionTimer <= 0) {
      const baseDecision =
        ai.profile.behaviorClass === 'chaotic'
          ? 0.65 + ((i * 0.21) % 0.4)
          : 1.3 + ((i * 0.37) % 1.0);
      ai.decisionTimer = baseDecision / tierDef.aiReactionMult;
      const baseWave = Math.sin(p.elapsedTime * (0.85 + classMeta.chaosAmp * 1.4) + i * 2.1);
      ai.targetLaneOffset = baseWave * (3.8 + classMeta.chaosAmp * 4.2);
    }

    const lookZ = p.z - 16;
    let targetX = trailCenterX(lookZ) + ai.targetLaneOffset;

    const effectiveAggression = classMeta.aggression + tierDef.aiAggressionBonus;
    if (
      playerPhysics &&
      effectiveAggression >= 0.7 &&
      playerPhysics.z > p.z &&
      playerPhysics.z - p.z < 18
    ) {
      targetX = targetX * 0.45 + playerPhysics.x * 0.55;
    }

    const shortcutChance = Math.max(ai.profile.shortcutPreference, classMeta.shortcutBias);
    for (let s = 0; s < COURSE_SHORTCUTS.length; s++) {
      const b = COURSE_SHORTCUTS[s];
      if (lookZ <= b.zStart + 12 && lookZ >= b.zEnd) {
        const hash = Math.abs(Math.sin((i + 1) * 12.9898 + s * 78.233));
        if (hash < shortcutChance) {
          targetX = shortcutBranchCenterX(b, Math.min(b.zStart, Math.max(b.zEnd, lookZ)));
          break;
        }
      }
    }

    let pickedFeature = false;
    if (ai.profile.behaviorClass === 'trickster' || ai.profile.behaviorClass === 'chaotic') {
      for (let rIdx = 0; rIdx < COURSE_RAMPS.length; rIdx++) {
        const ramp = COURSE_RAMPS[rIdx];
        if (
          ramp.z < p.z &&
          ramp.z > p.z - 28 &&
          Math.abs(ramp.x - targetX) < classMeta.rampSeekRadius
        ) {
          targetX = ramp.x;
          pickedFeature = true;
          break;
        }
      }
    }
    if (!pickedFeature) {
      for (let bIdx = 0; bIdx < COURSE_BOOSTERS.length; bIdx++) {
        const booster = COURSE_BOOSTERS[bIdx];
        if (booster.z < p.z && booster.z > p.z - 30 && Math.abs(booster.x - targetX) < 9.5) {
          targetX = booster.x;
          pickedFeature = true;
          break;
        }
      }
    }
    if (!pickedFeature) {
      for (let rIdx = 0; rIdx < COURSE_RAMPS.length; rIdx++) {
        const ramp = COURSE_RAMPS[rIdx];
        if (
          ramp.z < p.z &&
          ramp.z > p.z - 26 &&
          Math.abs(ramp.x - targetX) < classMeta.rampSeekRadius
        ) {
          targetX = ramp.x;
          break;
        }
      }
    }

    for (let oIdx = 0; oIdx < COURSE_OBSTACLES.length; oIdx++) {
      const obs = COURSE_OBSTACLES[oIdx];
      if (obs.z < p.z && obs.z > p.z - 18) {
        const dx = obs.x - p.x;
        if (Math.abs(dx) < obs.radius + 2.4) {
          targetX += dx >= 0 ? -4.5 : 4.5;
        }
      }
    }

    const desiredDx = targetX - p.x;
    const desiredDz = lookZ - p.z;
    const desiredYaw = Math.atan2(-desiredDx, -desiredDz);
    const yawError = normalizeAngle(desiredYaw - p.yaw);

    const steer = Math.max(-1, Math.min(1, -yawError * 1.95));
    const tuck = p.grounded && Math.abs(yawError) < 0.4 && p.surface !== 'rock';
    const onRamp = p.onRampId !== null;
    const jumpPressed =
      onRamp &&
      (ai.profile.behaviorClass === 'trickster' ||
        tierDef.order >= 3 ||
        Math.abs(p.z % 7) < 0.45);

    const energyRatio = p.boostEnergy / Math.max(1, p.maxBoostEnergy);
    const nitroGate = Math.max(0.16, classMeta.nitroThreshold - (tierDef.order - 1) * 0.06);
    const boostPressed =
      p.grounded &&
      Math.abs(yawError) < 0.25 &&
      (energyRatio >= nitroGate ||
        (playerPhysics !== undefined &&
          playerPhysics.z < p.z - 6 &&
          energyRatio > 0.22));

    const input: InputState = {
      steer,
      tuck,
      brake: false,
      boostPressed,
      jumpPressed,
      recoverPressed: p.ragdollTimer > 0 && p.ragdollTimer < 0.5,
    };

    // Progressive mid-run zone escalation + subtle fair adaptive pacing
    let adaptiveMult = getZonePaceMultiplier(p.distanceDownhill / COURSE_LENGTH, tierDef.id);
    if (playerPhysics) {
      const gap = playerPhysics.distanceDownhill - p.distanceDownhill; // + means player ahead
      if (gap > 45) adaptiveMult *= 1.05 + (tierDef.order - 1) * 0.015;
      else if (gap < -55) adaptiveMult *= 0.94;
    }
    if (ai.profile.isBoss && bossRuntime) {
      if (bossRuntime.armorBroken) {
        adaptiveMult *= 0.62;
      } else if (bossRuntime.vulnerableTimer > 0) {
        adaptiveMult *= 0.74;
      }
    }

    const scaledRide = profileToEffectiveRide(ai.profile, adaptiveMult);
    stepSledPhysics(p, input, scaledRide, dt);
    if (p.finished && ai.finishTime === null) {
      ai.finishTime = p.elapsedTime;
    }
  }
}

export function resolveRacerCollisions(
  player: PhysicsState,
  aiRacers: AiRacerState[],
): number {
  const minDist = 1.45;
  let bumpIntensity = 0;

  if (player.shockwaveTimer > 1.25) {
    for (const ai of aiRacers) {
      const ap = ai.physics;
      const dx = ap.x - player.x;
      const dz = ap.z - player.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.05 && dist < 10.5) {
        const push = ((10.5 - dist) / 10.5) * 14;
        ap.vx += (dx / dist) * push;
        ap.vz *= 0.72;
        bumpIntensity = Math.max(bumpIntensity, 0.75);
      }
    }
  }

  const all: PhysicsState[] = [player, ...aiRacers.map((a) => a.physics)];
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i];
      const b = all[j];
      if (Math.abs(a.z - b.z) > 2.2) continue;
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const dz = a.z - b.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > 0.001 && dist < minDist) {
        const overlap = (minDist - dist) * 0.5;
        const nx = dx / dist;
        const nz = dz / dist;
        a.x += nx * overlap;
        a.z += nz * overlap;
        b.x -= nx * overlap;
        b.z -= nz * overlap;

        const relVx = a.vx - b.vx;
        const relVz = a.vz - b.vz;
        const impulse = (relVx * nx + relVz * nz) * 0.45;
        if (impulse < 0) {
          a.vx -= nx * impulse;
          a.vz -= nz * impulse;
          b.vx += nx * impulse;
          b.vz += nz * impulse;
          if (i === 0) {
            bumpIntensity = Math.max(bumpIntensity, Math.min(1, Math.abs(impulse) / 10));
          }
        }
      }
    }
  }
  return bumpIntensity;
}

export function computeBossGapMeters(
  player: PhysicsState,
  aiRacers: AiRacerState[],
): number | null {
  const boss = aiRacers.find((a) => a.profile.isBoss);
  if (!boss) return null;
  return Math.round(player.distanceDownhill - boss.physics.distanceDownhill);
}

export function computeStandings(
  player: PhysicsState,
  playerRideId: RideId,
  aiRacers: AiRacerState[],
  playerName = 'Pip (You)',
): RacerStanding[] {
  const entries: Omit<RacerStanding, 'place'>[] = [
    {
      id: 'player',
      name: playerName,
      rideId: playerRideId,
      isPlayer: true,
      finishTime: player.finished ? player.elapsedTime : null,
      progress: Math.max(0, Math.min(1, player.distanceDownhill / COURSE_LENGTH)),
    },
    ...aiRacers.map((ai) => ({
      id: ai.profile.id,
      name: ai.profile.name,
      rideId: ai.profile.rideId,
      behaviorClass: ai.profile.behaviorClass,
      isBoss: ai.profile.isBoss,
      isLanPeer: (ai.profile as AiRacerProfile & { isLanPeer?: boolean }).isLanPeer,
      isPlayer: false,
      finishTime: ai.finishTime,
      progress: Math.max(0, Math.min(1, ai.physics.distanceDownhill / COURSE_LENGTH)),
    })),
  ];

  entries.sort((a, b) => {
    if (a.finishTime !== null && b.finishTime !== null) {
      return a.finishTime - b.finishTime;
    }
    if (a.finishTime !== null) return -1;
    if (b.finishTime !== null) return 1;
    return b.progress - a.progress;
  });

  return entries.map((e, idx) => ({
    ...e,
    place: idx + 1,
  }));
}
