import { RIDES, createInitialPhysicsState, stepSledPhysics } from './physics';
import {
  COURSE_BOOSTERS,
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
  BossId,
  EffectiveRideStats,
  EvolutionLevel,
  InputState,
  MountainBossDef,
  PhysicsState,
  RaceMode,
  RacerStanding,
  RideId,
} from './types';
import { computeEffectiveRideStats, createDefaultVehicleUpgradeState } from './upgrades';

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

function profileToEffectiveRide(profile: AiRacerProfile): EffectiveRideStats {
  const base = RIDES[profile.rideId] ?? RIDES.wooden_sled;
  const lv: EvolutionLevel = profile.evolutionLevel ?? 1;
  const upg = {
    ...createDefaultVehicleUpgradeState(),
    evolutionLevel: lv,
  };
  const eff = computeEffectiveRideStats(base, upg, lv);
  return {
    ...eff,
    maxSpeed: eff.maxSpeed * profile.skillFactor,
    accelBoost: eff.accelBoost * profile.skillFactor,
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

export function createRaceRoster(
  mode: RaceMode,
  bossId?: BossId | null,
): AiRacerState[] {
  if (mode === 'boss') {
    const boss = getMountainBoss(bossId);
    const bossProfile: AiRacerProfile = {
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
    };
    const escorts: AiRacerProfile[] = [
      {
        ...AI_PROFILES[0],
        startOffsetX: -4.2,
      },
      {
        ...AI_PROFILES[3],
        startOffsetX: 4.2,
      },
    ];
    return spawnAiFromProfiles([bossProfile, ...escorts]);
  }

  return spawnAiFromProfiles(AI_PROFILES);
}

function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function stepAiRacers(
  racers: AiRacerState[],
  dt: number,
  playerPhysics?: PhysicsState,
): void {
  for (let i = 0; i < racers.length; i++) {
    const ai = racers[i];
    const p = ai.physics;
    const classMeta = AI_BEHAVIOR_CLASSES[ai.profile.behaviorClass] ?? AI_BEHAVIOR_CLASSES.tactical;

    if (p.finished) {
      if (ai.finishTime === null) ai.finishTime = p.elapsedTime;
      continue;
    }

    ai.decisionTimer -= dt;
    if (ai.decisionTimer <= 0) {
      ai.decisionTimer =
        ai.profile.behaviorClass === 'chaotic'
          ? 0.65 + ((i * 0.21) % 0.4)
          : 1.3 + ((i * 0.37) % 1.0);
      const baseWave = Math.sin(p.elapsedTime * (0.85 + classMeta.chaosAmp * 1.4) + i * 2.1);
      ai.targetLaneOffset = baseWave * (3.8 + classMeta.chaosAmp * 4.2);
    }

    const lookZ = p.z - 16;
    let targetX = trailCenterX(lookZ) + ai.targetLaneOffset;

    // Enforcer class drifts slightly toward player's lane when ahead and close
    if (
      playerPhysics &&
      classMeta.aggression >= 0.7 &&
      playerPhysics.z > p.z &&
      playerPhysics.z - p.z < 18
    ) {
      targetX = targetX * 0.45 + playerPhysics.x * 0.55;
    }

    // Check if entering or inside a shortcut branch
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

    // Tricksters hunt ramps; Speedsters/Tacticals hunt boosters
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

    // Obstacle avoidance ray check ahead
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
      (ai.profile.behaviorClass === 'trickster' || Math.abs(p.z % 7) < 0.45);

    const energyRatio = p.boostEnergy / Math.max(1, p.maxBoostEnergy);
    const boostPressed =
      p.grounded &&
      Math.abs(yawError) < 0.25 &&
      (energyRatio >= classMeta.nitroThreshold ||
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

    const scaledRide = profileToEffectiveRide(ai.profile);
    stepSledPhysics(p, input, scaledRide, dt);
    if (p.finished && ai.finishTime === null) {
      ai.finishTime = p.elapsedTime;
    }
  }
}

/**
 * Resolves soft physical sled-to-sled bumps and shockwave_pulse knockbacks.
 */
export function resolveRacerCollisions(
  player: PhysicsState,
  aiRacers: AiRacerState[],
): number {
  const minDist = 1.45;
  let bumpIntensity = 0;

  // Shockwave pulse radial knockback while shockwaveTimer is freshly active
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
  // Positive = player is further downhill than boss
  return Math.round(player.distanceDownhill - boss.physics.distanceDownhill);
}

export function computeStandings(
  player: PhysicsState,
  playerRideId: RideId,
  aiRacers: AiRacerState[],
): RacerStanding[] {
  const entries: Omit<RacerStanding, 'place'>[] = [
    {
      id: 'player',
      name: 'Pip (You)',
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
