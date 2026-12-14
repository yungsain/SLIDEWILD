import {
  COURSE_BOOSTERS,
  COURSE_COINS,
  COURSE_FINISH_Z,
  COURSE_LENGTH,
  COURSE_OBSTACLES,
  VALLEY_HALF_WIDTH,
  activeShortcutAt,
  groundHeightAt,
  groundNormalAt,
  rampSurfaceAt,
  surfaceAt,
  trailCenterX,
} from './terrain';
import {
  BoosterType,
  EffectiveRideStats,
  InputState,
  PhysicsState,
  RideConfig,
  RideId,
  SurfaceModifiers,
  SurfaceType,
  TEST_FREE_ALL_MODE,
} from './types';
import { RIDE_BASE_META } from './upgrades';

export const RIDES: Record<RideId, RideConfig> = {
  wooden_sled: {
    id: 'wooden_sled',
    name: 'Classic Wooden Sled',
    tagline: 'Balanced ash runners · Reliable carving',
    accentColor: '#e07a38',
    unlockCost: 0,
    maxSpeed: 33,
    accelBoost: 11.5,
    steerRate: 2.35,
    lateralGrip: 0.86,
    brakePower: 18,
    jumpImpulse: 9.2,
    airSpinRate: 4.4,
    airFlipRate: 4.2,
    bounce: 0.25,
    crashTolerance: 1.05,
    trickMultiplier: 1.0,
    specialAbility: {
      id: 'carving_surge',
      name: 'Carving Surge',
      shortLabel: 'Surge',
      description: 'Crisp ash-runner snap turns and a downhill speed surge.',
      cooldownSec: 8.5,
      durationSec: 2.6,
      accentColor: '#f59e0b',
    },
  },
  racing_sled: {
    id: 'racing_sled',
    name: 'Apex Racing Sled',
    tagline: 'High top speed · Razor-sharp blades',
    accentColor: '#ef4444',
    unlockCost: 120,
    maxSpeed: 40,
    accelBoost: 15.0,
    steerRate: 2.7,
    lateralGrip: 0.93,
    brakePower: 20,
    jumpImpulse: 8.8,
    airSpinRate: 4.1,
    airFlipRate: 3.9,
    bounce: 0.18,
    crashTolerance: 0.92,
    trickMultiplier: 1.1,
    specialAbility: {
      id: 'apex_overdrive',
      name: 'Apex Overdrive',
      shortLabel: 'Overdrive',
      description: 'Aero nose vents open for peak straightaway speed.',
      cooldownSec: 9.5,
      durationSec: 3.0,
      accentColor: '#ef4444',
    },
  },
  snow_tube: {
    id: 'snow_tube',
    name: 'Bouncer Snow Tube',
    tagline: 'Wild drift · Extra bouncy landings',
    accentColor: '#0ea5e9',
    unlockCost: 60,
    maxSpeed: 34,
    accelBoost: 10.5,
    steerRate: 2.05,
    lateralGrip: 0.58,
    brakePower: 13,
    jumpImpulse: 10.4,
    airSpinRate: 5.5,
    airFlipRate: 4.8,
    bounce: 0.56,
    crashTolerance: 1.25,
    trickMultiplier: 1.25,
    specialAbility: {
      id: 'mega_bounce',
      name: 'Mega Bounce',
      shortLabel: 'Bounce',
      description: 'Inflates elastic cushion for high vault + radial bump wave.',
      cooldownSec: 8.5,
      durationSec: 2.8,
      accentColor: '#38bdf8',
    },
  },
  snowboard: {
    id: 'snowboard',
    name: 'Carver Snowboard',
    tagline: 'Stunt specialist · Fast spins & flips',
    accentColor: '#f59e0b',
    unlockCost: 180,
    rarity: 'rare',
    ridingStance: 'standing',
    maxSpeed: 35,
    accelBoost: 12.2,
    steerRate: 2.85,
    lateralGrip: 0.9,
    brakePower: 19,
    jumpImpulse: 10.8,
    airSpinRate: 6.4,
    airFlipRate: 5.8,
    bounce: 0.22,
    crashTolerance: 1.15,
    trickMultiplier: 1.4,
    specialAbility: {
      id: 'stunt_matrix',
      name: 'Stunt Matrix',
      shortLabel: 'Air Matrix',
      description: 'Zero-G trick boost with rapid edge snap recovery.',
      cooldownSec: 9.0,
      durationSec: 3.4,
      accentColor: '#fbbf24',
    },
  },
  spring_jumper: {
    id: 'spring_jumper',
    name: 'Giant Spring Jumper',
    tagline: 'Coil-pogo chassis · Huge launch & bounce',
    accentColor: '#10b981',
    unlockCost: 200,
    rarity: 'rare',
    ridingStance: 'seated',
    maxSpeed: 34.5,
    accelBoost: 12.5,
    steerRate: 2.55,
    lateralGrip: 0.84,
    brakePower: 17,
    jumpImpulse: 13.6,
    airSpinRate: 5.8,
    airFlipRate: 5.4,
    bounce: 0.64,
    crashTolerance: 1.32,
    trickMultiplier: 1.45,
    specialAbility: {
      id: 'coil_vault',
      name: 'Coil Vault',
      shortLabel: 'Vault',
      description: 'Hydraulic super-spring catapults high above obstacles.',
      cooldownSec: 8.5,
      durationSec: 2.8,
      accentColor: '#10b981',
    },
  },
  ice_drifter: {
    id: 'ice_drifter',
    name: 'Ice Drifter Cart',
    tagline: 'Quad-runner drift rig · Razor cornering',
    accentColor: '#38bdf8',
    unlockCost: 220,
    rarity: 'rare',
    ridingStance: 'seated',
    maxSpeed: 37.5,
    accelBoost: 13.8,
    steerRate: 3.15,
    lateralGrip: 0.72,
    brakePower: 22,
    jumpImpulse: 9.4,
    airSpinRate: 5.2,
    airFlipRate: 4.5,
    bounce: 0.2,
    crashTolerance: 1.16,
    trickMultiplier: 1.25,
    specialAbility: {
      id: 'cryo_whip',
      name: 'Cryo Drift Whip',
      shortLabel: 'Ice Glide',
      description: 'Freezes trail underneath for frictionless high-speed carving.',
      cooldownSec: 9.0,
      durationSec: 3.2,
      accentColor: '#22d3ee',
    },
  },
  rocket_sled: {
    id: 'rocket_sled',
    name: 'Rocket-Powered Sled',
    tagline: 'Twin thruster cones · Explosive thrust',
    accentColor: '#f97316',
    unlockCost: 260,
    rarity: 'epic',
    ridingStance: 'seated',
    maxSpeed: 43.5,
    accelBoost: 18.2,
    steerRate: 2.5,
    lateralGrip: 0.88,
    brakePower: 21,
    jumpImpulse: 9.8,
    airSpinRate: 4.5,
    airFlipRate: 4.3,
    bounce: 0.16,
    crashTolerance: 1.0,
    trickMultiplier: 1.18,
    specialAbility: {
      id: 'rocket_afterburner',
      name: 'Rocket Afterburner',
      shortLabel: 'Afterburn',
      description: 'Ignites twin rocket cones for blistering hyper-thrust.',
      cooldownSec: 10.0,
      durationSec: 2.8,
      accentColor: '#f97316',
    },
  },
  jet_snowmobile: {
    id: 'jet_snowmobile',
    name: 'Jet Snowmobile',
    tagline: 'Tracked turbine beast · Relentless climb & speed',
    accentColor: '#ec4899',
    unlockCost: 320,
    rarity: 'epic',
    ridingStance: 'seated',
    maxSpeed: 42.5,
    accelBoost: 17.0,
    steerRate: 2.65,
    lateralGrip: 0.94,
    brakePower: 25,
    jumpImpulse: 9.6,
    airSpinRate: 4.3,
    airFlipRate: 4.0,
    bounce: 0.14,
    crashTolerance: 1.28,
    trickMultiplier: 1.15,
    specialAbility: {
      id: 'turbine_drive',
      name: 'Turbine Overdrive',
      shortLabel: 'Turbine',
      description: 'Powers straight through powder/rock with armor shield.',
      cooldownSec: 10.0,
      durationSec: 3.2,
      accentColor: '#ec4899',
    },
  },
  sawblade_carver: {
    id: 'sawblade_carver',
    name: 'Twin Sawblade Carver',
    tagline: 'Rotary ice discs · Shreds powder & hardpack',
    accentColor: '#ef4444',
    unlockCost: 340,
    unlockCoreCost: 1,
    rarity: 'epic',
    ridingStance: 'seated',
    maxSpeed: 41.0,
    accelBoost: 15.8,
    steerRate: 3.05,
    lateralGrip: 0.96,
    brakePower: 26,
    jumpImpulse: 10.2,
    airSpinRate: 5.0,
    airFlipRate: 4.8,
    bounce: 0.18,
    crashTolerance: 1.24,
    trickMultiplier: 1.3,
    specialAbility: {
      id: 'sawblade_cyclone',
      name: 'Sawblade Cyclone',
      shortLabel: 'Cyclone',
      description: 'Emits shockwave pulse knocking nearby rivals off-line.',
      cooldownSec: 9.5,
      durationSec: 2.8,
      accentColor: '#f43f5e',
    },
  },
  hover_glider: {
    id: 'hover_glider',
    name: 'Hover Snow Glider',
    tagline: 'Anti-friction repulsor skis · Smooth float',
    accentColor: '#22d3ee',
    unlockCost: 380,
    unlockCoreCost: 2,
    rarity: 'legendary',
    ridingStance: 'seated',
    maxSpeed: 44.0,
    accelBoost: 16.5,
    steerRate: 2.95,
    lateralGrip: 0.89,
    brakePower: 22,
    jumpImpulse: 11.6,
    airSpinRate: 6.2,
    airFlipRate: 5.6,
    bounce: 0.26,
    crashTolerance: 1.26,
    trickMultiplier: 1.42,
    specialAbility: {
      id: 'repulsor_glide',
      name: 'Repulsor Glide',
      shortLabel: 'Repulsor',
      description: 'Anti-gravity hover surge + frictionless speed boost.',
      cooldownSec: 10.0,
      durationSec: 3.5,
      accentColor: '#22d3ee',
    },
  },
  armoured_tank: {
    id: 'armoured_tank',
    name: 'Armoured Snow Tank',
    tagline: 'Bulldozer treads · Extreme crash armor',
    accentColor: '#84cc16',
    unlockCost: 420,
    unlockCoreCost: 3,
    rarity: 'legendary',
    ridingStance: 'seated',
    maxSpeed: 39.5,
    accelBoost: 15.2,
    steerRate: 2.3,
    lateralGrip: 0.95,
    brakePower: 28,
    jumpImpulse: 8.6,
    airSpinRate: 3.6,
    airFlipRate: 3.4,
    bounce: 0.1,
    crashTolerance: 1.5,
    trickMultiplier: 1.05,
    specialAbility: {
      id: 'bulldozer_ram',
      name: 'Bulldozer Ram',
      shortLabel: 'Ram Armor',
      description: 'Heavy overdrive shield deflects boulders and slams rivals.',
      cooldownSec: 10.5,
      durationSec: 3.8,
      accentColor: '#84cc16',
    },
  },
  anti_grav_pod: {
    id: 'anti_grav_pod',
    name: 'Anti-Gravity Pod',
    tagline: 'Mythic plasma capsule · Ultimate speed & stunts',
    accentColor: '#a855f7',
    unlockCost: 550,
    unlockCoreCost: 4,
    unlockTokenCost: 1,
    rarity: 'mythic',
    ridingStance: 'pod',
    maxSpeed: 46.5,
    accelBoost: 19.0,
    steerRate: 3.25,
    lateralGrip: 0.95,
    brakePower: 27,
    jumpImpulse: 12.6,
    airSpinRate: 7.0,
    airFlipRate: 6.4,
    bounce: 0.24,
    crashTolerance: 1.38,
    trickMultiplier: 1.55,
    specialAbility: {
      id: 'plasma_surge',
      name: 'Plasma Warp Surge',
      shortLabel: 'Plasma',
      description: 'Ignites shield, Zero-G float, and hyper-plasma propulsion.',
      cooldownSec: 11.0,
      durationSec: 3.6,
      accentColor: '#c084fc',
    },
  },
};

export function canUnlockRide(
  wallet: { totalCoins: number; energyCores: number; legendTokens: number },
  ride: RideConfig,
  freeMode: boolean = TEST_FREE_ALL_MODE,
): boolean {
  if (freeMode) return true;
  return (
    wallet.totalCoins >= ride.unlockCost &&
    wallet.energyCores >= (ride.unlockCoreCost ?? 0) &&
    wallet.legendTokens >= (ride.unlockTokenCost ?? 0)
  );
}

export const SURFACE_MODIFIERS: Record<SurfaceType, SurfaceModifiers> = {
  packed: {
    id: 'packed',
    label: 'Packed Snow',
    friction: 0.14,
    grip: 1.0,
    topSpeedMultiplier: 1.0,
    bounceFactor: 1.0,
    bumpiness: 0.02,
    sprayColor: 0xffffff,
  },
  powder: {
    id: 'powder',
    label: 'Fresh Powder',
    friction: 0.42,
    grip: 0.78,
    topSpeedMultiplier: 0.82,
    bounceFactor: 0.72,
    bumpiness: 0.06,
    sprayColor: 0xe2f1ff,
  },
  ice: {
    id: 'ice',
    label: 'Glacial Ice',
    friction: 0.03,
    grip: 0.28,
    topSpeedMultiplier: 1.22,
    bounceFactor: 1.15,
    bumpiness: 0.01,
    sprayColor: 0xa5f3fc,
  },
  rock: {
    id: 'rock',
    label: 'Rocky Ridge',
    friction: 0.55,
    grip: 0.55,
    topSpeedMultiplier: 0.72,
    bounceFactor: 1.35,
    bumpiness: 0.22,
    sprayColor: 0xcbd5e1,
  },
};

export interface PhysicsStepEvents {
  jumped: boolean;
  landed: boolean;
  landedTrickPoints: number;
  landedTrickLabel: string;
  crashed: boolean;
  recovered: boolean;
  coinsPickedUp: number;
  boostTriggered: BoosterType | null;
  abilityTriggered: string | null;
  shockwaveTriggered: boolean;
  warpedMeters: number;
  finished: boolean;
  impactIntensity: number;
}

const GRAVITY = 24.5;
const RAGDOLL_DURATION = 2.0;

export function createInitialPhysicsState(maxBoostEnergy = 100): PhysicsState {
  const startX = trailCenterX(0);
  const startZ = -2;
  const startY = groundHeightAt(startX, startZ);

  return {
    x: startX,
    y: startY,
    z: startZ,
    vx: 0,
    vy: 0,
    vz: -8.5, // gentle initial push out of the Summit Lodge gate
    yaw: 0,
    pitch: 0,
    slopePitch: -0.22,
    roll: 0,
    angularVelYaw: 0,
    angularVelPitch: 0,
    grounded: true,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    surface: 'packed',
    onRampId: null,
    ragdollTimer: 0,
    ragdollSpin: 0,
    ragdollTumble: 0,
    crashCount: 0,
    score: 0,
    coinsCollected: 0,
    collectedCoinIds: new Set<string>(),
    topSpeedKmh: 0,
    elapsedTime: 0,
    distanceDownhill: 0,
    tookShortcut: false,
    visitedShortcuts: new Set<string>(),
    maxCombo: 1,
    boostTimer: 0,
    activeBoostType: null,
    overdriveTimer: 0,
    magnetTimer: 0,
    lowGravTimer: 0,
    icePathTimer: 0,
    shockwaveTimer: 0,
    warpFlashTimer: 0,
    abilityTimer: 0,
    abilityCooldown: 0,
    activeAbilityName: '',
    boostEnergy: maxBoostEnergy,
    maxBoostEnergy,
    manualBoostActive: false,
    lastBoosterId: null,
    lastBoosterCooldown: 0,
    boostsHit: 0,
    finished: false,
    trick: {
      airTime: 0,
      cumSpinRad: 0,
      cumFlipRad: 0,
      comboCount: 1,
      comboTimer: 0,
      lastTrickLabel: '',
      lastTrickBannerTimer: 0,
      pendingScore: 0,
    },
  };
}

function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function calculateTrickBonus(
  airTime: number,
  cumSpinRad: number,
  cumFlipRad: number,
  multiplier: number,
): { points: number; label: string } {
  const spins = Math.floor((Math.abs(cumSpinRad) + 0.65) / (Math.PI * 1.75));
  const flips = Math.floor((Math.abs(cumFlipRad) + 0.65) / (Math.PI * 1.75));

  if (airTime < 0.35 && spins === 0 && flips === 0) {
    return { points: 0, label: '' };
  }

  const parts: string[] = [];
  let base = Math.round(airTime * 45);

  if (flips >= 1) {
    const dir = cumFlipRad < 0 ? 'Frontflip' : 'Backflip';
    parts.push(flips > 1 ? `${flips}x ${dir}` : dir);
    base += flips * 220;
  }
  if (spins >= 1) {
    parts.push(`${spins * 360}° Spin`);
    base += spins * 160;
  }
  if (parts.length === 0 && airTime >= 0.55) {
    parts.push('Big Air');
    base += 80;
  }

  const points = Math.round(base * multiplier);
  return { points, label: parts.join(' + ') };
}

export function recoverPlayerToTrail(state: PhysicsState): void {
  const safeZ = Math.min(-2, state.z);
  const safeX = trailCenterX(safeZ);
  const safeY = groundHeightAt(safeX, safeZ);

  state.x = safeX;
  state.y = safeY + 0.15;
  state.z = safeZ;
  state.vx = 0;
  state.vy = 0;
  state.vz = -7.5;
  state.yaw = 0;
  state.pitch = 0;
  state.slopePitch = -0.22;
  state.roll = 0;
  state.angularVelYaw = 0;
  state.angularVelPitch = 0;
  state.grounded = true;
  state.ragdollTimer = 0;
  state.ragdollSpin = 0;
  state.ragdollTumble = 0;
  state.trick.airTime = 0;
  state.trick.cumSpinRad = 0;
  state.trick.cumFlipRad = 0;
  state.trick.comboCount = 1;
  state.trick.comboTimer = 0;
  state.trick.pendingScore = 0;
  state.boostTimer = 0;
  state.activeBoostType = null;
  state.overdriveTimer = 0;
  state.magnetTimer = 0;
  state.lowGravTimer = 0;
  state.icePathTimer = 0;
  state.shockwaveTimer = 0;
  state.warpFlashTimer = 0;
  state.manualBoostActive = false;
}

function triggerCrash(state: PhysicsState, impactSpeed: number, durability = 1.0): void {
  if (state.ragdollTimer > 0) return;
  state.ragdollTimer = Math.max(1.0, RAGDOLL_DURATION / Math.max(0.85, Math.sqrt(durability)));
  state.crashCount += 1;
  state.ragdollSpin = (Math.random() > 0.5 ? 1 : -1) * (6 + impactSpeed * 0.18);
  state.ragdollTumble = (Math.random() > 0.5 ? 1 : -1) * (5 + impactSpeed * 0.15);
  state.vy = Math.max(state.vy, 5.5 + Math.min(4, impactSpeed * 0.12));
  state.vx *= 0.45;
  state.vz *= 0.45;
  state.grounded = false;
  state.trick.pendingScore = 0;
  state.trick.cumSpinRad = 0;
  state.trick.cumFlipRad = 0;
  state.trick.comboCount = 1;
  state.trick.comboTimer = 0;
  state.boostTimer = 0;
  state.activeBoostType = null;
  state.overdriveTimer = 0;
  state.icePathTimer = 0;
  state.manualBoostActive = false;
  state.trick.lastTrickLabel = 'WIPEOUT!';
  state.trick.lastTrickBannerTimer = 1.6;
}

export function stepSledPhysics(
  state: PhysicsState,
  input: InputState,
  rideInput: RideConfig | EffectiveRideStats,
  rawDt: number,
): PhysicsStepEvents {
  const dt = Math.min(Math.max(rawDt, 0.0001), 0.05);
  const ride = rideInput as RideConfig & Partial<EffectiveRideStats>;
  const baseMeta = RIDE_BASE_META[ride.id];
  const stability = ride.stability ?? baseMeta.stability;
  const boostCapacity = ride.boostCapacity ?? baseMeta.boostCapacity;
  const boostRecharge = ride.boostRecharge ?? baseMeta.boostRecharge;
  const durability = ride.durability ?? baseMeta.durability;
  state.maxBoostEnergy = boostCapacity;
  state.boostEnergy = Math.min(boostCapacity, state.boostEnergy);
  const events: PhysicsStepEvents = {
    jumped: false,
    landed: false,
    landedTrickPoints: 0,
    landedTrickLabel: '',
    crashed: false,
    recovered: false,
    coinsPickedUp: 0,
    boostTriggered: null,
    abilityTriggered: null,
    shockwaveTriggered: false,
    warpedMeters: 0,
    finished: false,
    impactIntensity: 0,
  };

  if (state.finished) {
    // Gentle coast after crossing finish arch
    state.vx *= Math.exp(-2.2 * dt);
    state.vz *= Math.exp(-2.2 * dt);
    state.x += state.vx * dt;
    state.z += state.vz * dt;
    state.y = groundHeightAt(state.x, state.z);
    return events;
  }

  state.elapsedTime += dt;
  if (state.boostTimer > 0) {
    state.boostTimer = Math.max(0, state.boostTimer - dt);
    if (state.boostTimer <= 0) {
      state.activeBoostType = null;
    }
  }
  if (state.overdriveTimer > 0) {
    state.overdriveTimer = Math.max(0, state.overdriveTimer - dt);
  }
  if (state.magnetTimer > 0) {
    state.magnetTimer = Math.max(0, state.magnetTimer - dt);
  }
  if (state.lowGravTimer > 0) {
    state.lowGravTimer = Math.max(0, state.lowGravTimer - dt);
  }
  if (state.icePathTimer > 0) {
    state.icePathTimer = Math.max(0, state.icePathTimer - dt);
  }
  if (state.shockwaveTimer > 0) {
    state.shockwaveTimer = Math.max(0, state.shockwaveTimer - dt);
  }
  if (state.warpFlashTimer > 0) {
    state.warpFlashTimer = Math.max(0, state.warpFlashTimer - dt);
  }
  if (state.abilityTimer > 0) {
    state.abilityTimer = Math.max(0, state.abilityTimer - dt);
    if (state.abilityTimer <= 0) state.activeAbilityName = '';
  }
  if (state.abilityCooldown > 0) {
    state.abilityCooldown = Math.max(0, state.abilityCooldown - dt);
  }
  if (state.lastBoosterCooldown > 0) {
    state.lastBoosterCooldown = Math.max(0, state.lastBoosterCooldown - dt);
    if (state.lastBoosterCooldown <= 0) {
      state.lastBoosterId = null;
    }
  }
  if (state.trick.lastTrickBannerTimer > 0) {
    state.trick.lastTrickBannerTimer = Math.max(
      0,
      state.trick.lastTrickBannerTimer - dt,
    );
  }
  if (state.trick.comboTimer > 0 && state.grounded) {
    state.trick.comboTimer = Math.max(0, state.trick.comboTimer - dt);
    if (state.trick.comboTimer <= 0) {
      state.trick.comboCount = 1;
    }
  }

  // Vehicle Signature Special Active Ability Trigger
  const sig = RIDES[ride.id]?.specialAbility;
  if (input.abilityPressed && state.abilityCooldown <= 0 && state.ragdollTimer <= 0 && sig) {
    state.abilityCooldown = sig.cooldownSec;
    state.abilityTimer = sig.durationSec;
    state.activeAbilityName = sig.name;
    events.abilityTriggered = sig.name;
    const dirX = -Math.sin(state.yaw);
    const dirZ = -Math.cos(state.yaw);
    state.trick.lastTrickLabel = `${sig.name}!`;
    state.trick.lastTrickBannerTimer = 1.6;
    state.boostEnergy = Math.min(boostCapacity, state.boostEnergy + 30);

    switch (ride.id) {
      case 'rocket_sled':
      case 'racing_sled':
        state.boostTimer = Math.max(state.boostTimer, sig.durationSec);
        state.activeBoostType = 'hyper_boost';
        state.vx += dirX * 15.5;
        state.vz += dirZ * 15.5;
        break;
      case 'spring_jumper':
      case 'snow_tube':
        state.grounded = false;
        state.coyoteTimer = 0;
        state.vy = Math.max(state.vy, ride.id === 'spring_jumper' ? 16.5 : 13.5);
        state.shockwaveTimer = 1.4;
        events.jumped = true;
        events.shockwaveTriggered = true;
        break;
      case 'snowboard':
      case 'hover_glider':
        state.lowGravTimer = Math.max(state.lowGravTimer, sig.durationSec);
        state.boostTimer = Math.max(state.boostTimer, sig.durationSec);
        state.activeBoostType = 'gravity_flip';
        state.vx += dirX * 10;
        state.vz += dirZ * 10;
        break;
      case 'ice_drifter':
        state.icePathTimer = Math.max(state.icePathTimer, sig.durationSec);
        state.boostTimer = Math.max(state.boostTimer, sig.durationSec);
        state.activeBoostType = 'ice_path';
        state.vx += dirX * 12;
        state.vz += dirZ * 12;
        break;
      case 'sawblade_carver':
        state.shockwaveTimer = 1.6;
        state.boostTimer = Math.max(state.boostTimer, sig.durationSec);
        state.activeBoostType = 'shockwave_pulse';
        events.shockwaveTriggered = true;
        state.vx += dirX * 11;
        state.vz += dirZ * 11;
        break;
      case 'armoured_tank':
      case 'jet_snowmobile':
        state.overdriveTimer = Math.max(state.overdriveTimer, sig.durationSec);
        state.boostTimer = Math.max(state.boostTimer, sig.durationSec);
        state.activeBoostType = 'invincible_shield';
        state.vx += dirX * 12;
        state.vz += dirZ * 12;
        break;
      case 'anti_grav_pod':
        state.overdriveTimer = Math.max(state.overdriveTimer, sig.durationSec);
        state.lowGravTimer = Math.max(state.lowGravTimer, sig.durationSec);
        state.boostTimer = Math.max(state.boostTimer, sig.durationSec);
        state.activeBoostType = 'hyper_boost';
        state.shockwaveTimer = 1.5;
        events.shockwaveTriggered = true;
        state.vx += dirX * 16;
        state.vz += dirZ * 16;
        break;
      default:
        state.boostTimer = Math.max(state.boostTimer, sig.durationSec);
        state.activeBoostType = 'turbo_pad';
        state.vx += dirX * 12;
        state.vz += dirZ * 12;
        break;
    }
  }

  // Manual Nitro Burst powered by Boost Capacity & Boost Recharge
  const canContinueManual = state.manualBoostActive && state.boostEnergy > 1.5;
  const canStartManual = !state.manualBoostActive && state.boostEnergy >= 18;
  if (input.boostPressed && !input.brake && state.ragdollTimer <= 0 && (canContinueManual || canStartManual)) {
    state.manualBoostActive = true;
    state.boostEnergy = Math.max(0, state.boostEnergy - 32 * dt);
  } else {
    state.manualBoostActive = false;
    state.boostEnergy = Math.min(
      boostCapacity,
      state.boostEnergy + boostRecharge * dt,
    );
  }

  // Handle manual recover or ragdoll countdown
  if (state.ragdollTimer > 0) {
    if (input.recoverPressed) {
      recoverPlayerToTrail(state);
      events.recovered = true;
      return events;
    }

    state.ragdollTimer = Math.max(0, state.ragdollTimer - dt);
    state.vy -= GRAVITY * dt;
    state.x += state.vx * dt;
    state.y += state.vy * dt;
    state.z += state.vz * dt;
    state.yaw += state.ragdollSpin * dt;
    state.pitch += state.ragdollTumble * dt;

    const gh = groundHeightAt(state.x, state.z);
    if (state.y <= gh) {
      state.y = gh;
      if (state.vy < -3) {
        state.vy = -state.vy * 0.42;
      } else {
        state.vy = 0;
      }
      state.vx *= Math.exp(-3.2 * dt);
      state.vz *= Math.exp(-3.2 * dt);
    }

    if (state.ragdollTimer <= 0) {
      recoverPlayerToTrail(state);
      events.recovered = true;
    }
    return events;
  }

  if (input.recoverPressed) {
    recoverPlayerToTrail(state);
    events.recovered = true;
    return events;
  }

  // Input buffering for jump
  if (input.jumpPressed) {
    state.jumpBufferTimer = 0.13;
  } else {
    state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - dt);
  }

  const prevGrounded = state.grounded;
  const prevRampId = state.onRampId;
  const surface = surfaceAt(state.x, state.z);
  state.surface = surface;
  const mod = SURFACE_MODIFIERS[surface];
  const rampInfo = rampSurfaceAt(state.x, state.z);
  state.onRampId = rampInfo.rampId;

  const [nx, ny, nz] = groundNormalAt(state.x, state.z);

  // Forward unit vector along XZ plane (yaw = 0 faces -Z)
  const fwdX = -Math.sin(state.yaw);
  const fwdZ = -Math.cos(state.yaw);
  const rightX = Math.cos(state.yaw);
  const rightZ = -Math.sin(state.yaw);

  if (state.grounded) {
    state.coyoteTimer = 0.14;

    // Steering rotates heading; reduced grip on ice
    const speedXZ = Math.hypot(state.vx, state.vz);
    const steerAuthority = Math.min(1, 0.35 + speedXZ / 14);
    const effectiveSteer =
      input.steer *
      ride.steerRate *
      steerAuthority *
      (0.55 + 0.45 * mod.grip);
    state.yaw = normalizeAngle(state.yaw - effectiveSteer * dt);

    // Visual carving roll & forward terrain slope inclination
    const targetRoll = -input.steer * 0.38 * Math.min(1, speedXZ / 16);
    state.roll += (targetRoll - state.roll) * (1 - Math.exp(-10 * dt));

    const fwdSlopeAhead = groundHeightAt(state.x + fwdX * 0.75, state.z + fwdZ * 0.75);
    const fwdSlopeBehind = groundHeightAt(state.x - fwdX * 0.75, state.z - fwdZ * 0.75);
    const targetSlopePitch = Math.max(
      -0.55,
      Math.min(0.65, Math.atan2(fwdSlopeAhead - fwdSlopeBehind, 1.5)),
    );
    state.slopePitch += (targetSlopePitch - state.slopePitch) * (1 - Math.exp(-14 * dt));
    state.pitch += (state.slopePitch - state.pitch) * (1 - Math.exp(-14 * dt));

    // Gravity projected onto slope tangent
    // Slope acceleration vector = (0, -G, 0) - dot((0,-G,0), N) * N
    const dotGN = -GRAVITY * ny;
    const slopeAccX = -dotGN * nx;
    const slopeAccZ = -dotGN * nz;

    state.vx += slopeAccX * dt;
    state.vz += slopeAccZ * dt;

    // Tuck acceleration along forward vector + active booster drive + manual Nitro Burst
    if (input.tuck) {
      state.vx += fwdX * ride.accelBoost * dt;
      state.vz += fwdZ * ride.accelBoost * dt;
    }
    if (state.boostTimer > 0 && !input.brake) {
      const boostDrive =
        state.activeBoostType === 'hyper_boost'
          ? 18.0
          : state.activeBoostType === 'powder_shield' || state.activeBoostType === 'invincible_shield'
            ? 15.0
            : state.activeBoostType === 'ice_path'
              ? 14.0
              : 10.8;
      state.vx += fwdX * boostDrive * dt;
      state.vz += fwdZ * boostDrive * dt;
    }
    if (state.manualBoostActive && !input.brake) {
      const manualDrive = 13.5 * (0.9 + Math.min(0.35, (boostCapacity - 100) / 300));
      state.vx += fwdX * manualDrive * dt;
      state.vz += fwdZ * manualDrive * dt;
    }

    // Gentle auto-glide assist if stuck on a flat spot
    if (speedXZ < 7.5 && !input.brake) {
      state.vx += fwdX * 6.5 * dt;
      state.vz += fwdZ * 6.5 * dt;
    }

    // Decompose into forward & lateral velocity for carving physics
    const newFwdX = -Math.sin(state.yaw);
    const newFwdZ = -Math.cos(state.yaw);
    const newRightX = Math.cos(state.yaw);
    const newRightZ = -Math.sin(state.yaw);

    let vFwd = state.vx * newFwdX + state.vz * newFwdZ;
    let vLat = state.vx * newRightX + state.vz * newRightZ;

    // Lateral grip + Stability redirects lateral slip into carving or dampens drift
    const gripDecay = Math.exp(-ride.lateralGrip * mod.grip * (0.78 + stability * 0.25) * 7.5 * dt);
    vLat *= gripDecay;

    // Surface rolling friction + optional brake (Hover/Anti-Grav/Sawblade/Overdrive/IcePath cut rough terrain drag!)
    const brakeDrag = input.brake ? ride.brakePower : 0;
    const isTerrainSkimmer =
      ride.id === 'hover_glider' || ride.id === 'anti_grav_pod' || ride.id === 'sawblade_carver';
    const stabilitySurfaceMitigation =
      mod.id === 'rock' || mod.id === 'powder'
        ? Math.max(isTerrainSkimmer ? 0.42 : 0.62, 1.15 - stability * 0.28)
        : 1.0;
    const effectiveFriction =
      state.icePathTimer > 0
        ? 0.02
        : state.overdriveTimer > 0
          ? Math.min(mod.friction, 0.08)
          : mod.friction * stabilitySurfaceMitigation;
    const frictionDrag = effectiveFriction * (1.8 + Math.abs(vFwd) * 0.06);
    if (vFwd > 0) {
      vFwd = Math.max(0, vFwd - (frictionDrag + brakeDrag) * dt);
    } else {
      vFwd = Math.min(0, vFwd + (frictionDrag + brakeDrag) * dt);
    }

    // Cap to ride + surface top speed (temporarily lifted while boosting!)
    const padMult =
      state.boostTimer > 0
        ? state.activeBoostType === 'hyper_boost'
          ? 1.56
          : state.activeBoostType === 'powder_shield' || state.activeBoostType === 'invincible_shield'
            ? 1.48
            : state.activeBoostType === 'ice_path' || state.icePathTimer > 0
              ? 1.44
              : state.activeBoostType === 'turbo_pad' || state.activeBoostType === 'warp_portal'
                ? 1.38
                : 1.34
        : state.icePathTimer > 0
          ? 1.44
          : 1.0;
    const manualMult = state.manualBoostActive ? 1.26 : 1.0;
    const boostTopMult = Math.max(padMult, manualMult);
    const maxSpd =
      ride.maxSpeed *
      (state.overdriveTimer > 0 || state.icePathTimer > 0
        ? Math.max(1.0, mod.topSpeedMultiplier)
        : mod.topSpeedMultiplier) *
      boostTopMult;
    if (vFwd > maxSpd) {
      vFwd -= (vFwd - maxSpd) * (1 - Math.exp(-3.5 * dt));
    }

    state.vx = newFwdX * vFwd + newRightX * vLat;
    state.vz = newFwdZ * vFwd + newRightZ * vLat;

    // Keep vertical velocity aligned with slope tangent while grounded
    const slopeTangentVy = -(state.vx * nx + state.vz * nz) / Math.max(0.25, ny);
    state.vy = slopeTangentVy;
  } else {
    // Airborne physics (Gravity Inversion Zone reduces effective gravity for mega air)
    state.coyoteTimer = Math.max(0, state.coyoteTimer - dt);
    const effGravity = state.lowGravTimer > 0 ? GRAVITY * 0.58 : GRAVITY;
    state.vy -= effGravity * dt;

    // Air tricks: Steer spins yaw, Tuck/Brake flips pitch
    const spinRate = input.steer * ride.airSpinRate;
    const flipInput = (input.tuck ? -1 : 0) + (input.brake ? 1 : 0);
    const flipRate = flipInput * ride.airFlipRate;

    state.yaw = normalizeAngle(state.yaw - spinRate * dt);
    state.pitch += flipRate * dt;
    state.roll += (-input.steer * 0.25 - state.roll) * (1 - Math.exp(-5 * dt));

    state.trick.airTime += dt;
    state.trick.cumSpinRad += spinRate * dt;
    state.trick.cumFlipRad += flipRate * dt;

    const preview = calculateTrickBonus(
      state.trick.airTime,
      state.trick.cumSpinRad,
      state.trick.cumFlipRad,
      ride.trickMultiplier,
    );
    state.trick.pendingScore = preview.points;
    if (preview.label) {
      state.trick.lastTrickLabel = preview.label;
    }
  }

  // Trigger jump if buffered and grounded/coyote
  let justJumped = false;
  if (state.jumpBufferTimer > 0 && state.coyoteTimer > 0) {
    state.jumpBufferTimer = 0;
    state.coyoteTimer = 0;
    state.grounded = false;
    state.vy = Math.max(state.vy, 0) + ride.jumpImpulse;
    events.jumped = true;
    justJumped = true;
  }

  // Integrate position
  state.x += state.vx * dt;
  state.y += state.vy * dt;
  state.z += state.vz * dt;

  // Keep rider inside mountain valley corridor
  const cx = trailCenterX(state.z);
  const offsetFromCenter = state.x - cx;
  if (Math.abs(offsetFromCenter) > VALLEY_HALF_WIDTH) {
    state.x = cx + Math.sign(offsetFromCenter) * VALLEY_HALF_WIDTH;
    state.vx *= -0.35;
  }

  // Check if sled just exited a ramp lip at speed -> launch cleanly upward!
  const postRampInfo = rampSurfaceAt(state.x, state.z);
  state.onRampId = postRampInfo.rampId;
  const speedAfterStep = Math.hypot(state.vx, state.vz);
  if (
    prevGrounded &&
    !justJumped &&
    (prevRampId !== null || rampInfo.rampId !== null) &&
    postRampInfo.rampId === null &&
    speedAfterStep > 8
  ) {
    state.grounded = false;
    state.coyoteTimer = 0;
    state.vy = Math.max(state.vy, 7.6 + speedAfterStep * 0.28);
    events.jumped = true;
  }

  // Ground collision & ramp deck tracking
  const gh = groundHeightAt(state.x, state.z);
  const heightAboveGround = state.y - gh;
  const snapThreshold =
    prevGrounded && !justJumped && state.grounded ? 0.34 : 0.08;

  if (heightAboveGround <= snapThreshold) {
    const impactDownSpeed = Math.max(0, -state.vy);
    state.y = gh;

    if (!prevGrounded && state.trick.airTime > 0.18) {
      events.landed = true;
      events.impactIntensity = Math.min(1, impactDownSpeed / 16);

      // Check landing angle alignment (pitch near 0 mod 2PI)
      const wrappedPitch = Math.abs(normalizeAngle(state.pitch));
      if (wrappedPitch > ride.crashTolerance) {
        triggerCrash(state, Math.hypot(state.vx, state.vz) + impactDownSpeed, durability);
        events.crashed = true;
        return events;
      }

      // Clean landing! Award stunt score with combo multiplier, Nitro refill and speed boost
      const bonus = calculateTrickBonus(
        state.trick.airTime,
        state.trick.cumSpinRad,
        state.trick.cumFlipRad,
        ride.trickMultiplier,
      );
      if (bonus.points > 0) {
        if (state.trick.comboTimer > 0) {
          state.trick.comboCount = Math.min(4, state.trick.comboCount + 1);
        } else {
          state.trick.comboCount = 1;
        }
        state.trick.comboTimer = 5.5;
        if (state.trick.comboCount > state.maxCombo) {
          state.maxCombo = state.trick.comboCount;
        }
        const comboMult = 1 + (state.trick.comboCount - 1) * 0.25;
        const finalPoints = Math.round(bonus.points * comboMult);
        state.score += finalPoints;
        state.boostEnergy = Math.min(boostCapacity, state.boostEnergy + Math.min(35, finalPoints * 0.04));
        events.landedTrickPoints = finalPoints;
        events.landedTrickLabel = bonus.label;
        const comboTag = state.trick.comboCount > 1 ? ` · ${state.trick.comboCount}x` : '';
        state.trick.lastTrickLabel = `${bonus.label}${comboTag} +${finalPoints}`;
        state.trick.lastTrickBannerTimer = 1.9;
        // Landing momentum boost
        state.vx += fwdX * 2.8;
        state.vz += fwdZ * 2.8;
      }

      // Snow tube bouncy landing hop if impact is big
      if (ride.bounce > 0.4 && impactDownSpeed > 7.5) {
        state.vy = impactDownSpeed * ride.bounce * 0.45;
        state.grounded = false;
      } else {
        state.grounded = true;
      }
    } else {
      state.grounded = true;
    }

    state.trick.airTime = 0;
    state.trick.cumSpinRad = 0;
    state.trick.cumFlipRad = 0;
    state.trick.pendingScore = 0;
    state.pitch = state.slopePitch + normalizeAngle(state.pitch - state.slopePitch) * 0.4;
  } else if (heightAboveGround > 0.42) {
    // Naturally launched off a ramp lip or crest
    state.grounded = false;
  }

  // Obstacle collision checks (boulders and pines) — Durability increases safe glancing impact threshold!
  const crashSpeedThreshold = 13.5 * Math.max(0.95, 0.8 + durability * 0.2);
  const playerRadius = 0.65;
  for (let i = 0; i < COURSE_OBSTACLES.length; i++) {
    const obs = COURSE_OBSTACLES[i];
    if (Math.abs(obs.z - state.z) > 6) continue;
    const dx = state.x - obs.x;
    const dz = state.z - obs.z;
    const minDist = obs.radius + playerRadius;
    const distSq = dx * dx + dz * dz;
    if (distSq < minDist * minDist) {
      const obsBaseY = groundHeightAt(obs.x, obs.z);
      if (state.y < obsBaseY + obs.height) {
        const dist = Math.sqrt(distSq) || 0.01;
        const pushX = dx / dist;
        const pushZ = dz / dist;
        state.x = obs.x + pushX * (minDist + 0.15);
        state.z = obs.z + pushZ * (minDist + 0.15);

        const speed = Math.hypot(state.vx, state.vz);
        if (speed > crashSpeedThreshold && state.overdriveTimer <= 0) {
          triggerCrash(state, speed, durability);
          events.crashed = true;
          events.impactIntensity = 1;
          return events;
        } else {
          // Glancing bump (or Overdrive shield deflection!)
          state.vx = pushX * 5 + state.vx * (state.overdriveTimer > 0 ? 0.78 : 0.35);
          state.vz = pushZ * 5 + state.vz * (state.overdriveTimer > 0 ? 0.78 : 0.35);
          events.impactIntensity = 0.45;
        }
      }
    }
  }

  // Booster pads, gates, geysers, and all 8 Extreme Evolution boosters
  for (let i = 0; i < COURSE_BOOSTERS.length; i++) {
    const b = COURSE_BOOSTERS[i];
    if (state.lastBoosterId === b.id && state.lastBoosterCooldown > 0) continue;
    if (Math.abs(b.z - state.z) > b.length * 0.65 + 2.2) continue;

    const dx = state.x - b.x;
    const dz = state.z - b.z;
    const cos = Math.cos(-b.yaw);
    const sin = Math.sin(-b.yaw);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    const ghBooster = groundHeightAt(b.x, b.z);
    const maxAirHeight =
      b.type === 'nitro_gate' ||
      b.type === 'powder_shield' ||
      b.type === 'invincible_shield' ||
      b.type === 'warp_portal' ||
      b.type === 'gravity_flip'
        ? 5.8
        : 2.8;

    if (
      Math.abs(lx) <= b.width * 0.55 &&
      Math.abs(lz) <= b.length * 0.55 &&
      state.y <= ghBooster + maxAirHeight
    ) {
      state.lastBoosterId = b.id;
      state.lastBoosterCooldown = 1.4;
      state.boostsHit += 1;
      state.activeBoostType = b.type;
      state.boostEnergy = Math.min(boostCapacity, state.boostEnergy + 24);
      events.boostTriggered = b.type;

      const dirX = -Math.sin(state.yaw);
      const dirZ = -Math.cos(state.yaw);

      if (b.type === 'turbo_pad') {
        state.boostTimer = Math.max(state.boostTimer, 1.8);
        state.vx += dirX * 13.0;
        state.vz += dirZ * 13.0;
        state.score += 40;
        state.trick.lastTrickLabel = 'Turbo Pad +40';
      } else if (b.type === 'nitro_gate') {
        state.boostTimer = Math.max(state.boostTimer, 2.6);
        state.vx += dirX * 11.0;
        state.vz += dirZ * 11.0;
        state.score += 50;
        state.trick.lastTrickLabel = 'Nitro Stream +50';
      } else if (b.type === 'air_geyser') {
        state.boostTimer = Math.max(state.boostTimer, 1.9);
        state.grounded = false;
        state.coyoteTimer = 0;
        state.vy = Math.max(state.vy, 13.8);
        state.vx += dirX * 8.5;
        state.vz += dirZ * 8.5;
        state.score += 60;
        state.trick.lastTrickLabel = 'Air Geyser +60';
        events.jumped = true;
      } else if (b.type === 'powder_shield') {
        state.boostTimer = Math.max(state.boostTimer, 3.0);
        state.overdriveTimer = Math.max(state.overdriveTimer, 3.0);
        state.vx += dirX * 12.0;
        state.vz += dirZ * 12.0;
        state.score += 75;
        state.trick.lastTrickLabel = 'Overdrive Shield +75';
      } else if (b.type === 'hyper_boost') {
        state.boostTimer = Math.max(state.boostTimer, 2.8);
        state.vx += dirX * 19.0;
        state.vz += dirZ * 19.0;
        state.score += 90;
        state.trick.lastTrickLabel = 'Hyper Boost +90';
      } else if (b.type === 'mega_ramp') {
        state.boostTimer = Math.max(state.boostTimer, 2.4);
        state.grounded = false;
        state.coyoteTimer = 0;
        state.vy = Math.max(state.vy, 18.2);
        state.vx += dirX * 12.0;
        state.vz += dirZ * 12.0;
        state.score += 110;
        state.trick.lastTrickLabel = 'Mega Cannon +110';
        events.jumped = true;
      } else if (b.type === 'magnet_field') {
        state.boostTimer = Math.max(state.boostTimer, 2.0);
        state.magnetTimer = Math.max(state.magnetTimer, 5.5);
        state.vx += dirX * 8.0;
        state.vz += dirZ * 8.0;
        state.score += 65;
        state.trick.lastTrickLabel = 'Magnet Field +65';
      } else if (b.type === 'shockwave_pulse') {
        state.boostTimer = Math.max(state.boostTimer, 2.2);
        state.shockwaveTimer = Math.max(state.shockwaveTimer, 1.4);
        state.vx += dirX * 12.0;
        state.vz += dirZ * 12.0;
        state.score += 85;
        state.trick.lastTrickLabel = 'Shockwave Pulse +85';
        events.shockwaveTriggered = true;
      } else if (b.type === 'invincible_shield') {
        state.boostTimer = Math.max(state.boostTimer, 3.6);
        state.overdriveTimer = Math.max(state.overdriveTimer, 5.0);
        state.vx += dirX * 13.5;
        state.vz += dirZ * 13.5;
        state.score += 95;
        state.trick.lastTrickLabel = 'Invincible Shield +95';
      } else if (b.type === 'gravity_flip') {
        state.boostTimer = Math.max(state.boostTimer, 2.4);
        state.lowGravTimer = Math.max(state.lowGravTimer, 4.6);
        state.grounded = false;
        state.coyoteTimer = 0;
        state.vy = Math.max(state.vy, 10.5);
        state.vx += dirX * 9.0;
        state.vz += dirZ * 9.0;
        state.score += 80;
        state.trick.lastTrickLabel = 'Zero-G Zone +80';
        events.jumped = true;
      } else if (b.type === 'ice_path') {
        state.boostTimer = Math.max(state.boostTimer, 3.2);
        state.icePathTimer = Math.max(state.icePathTimer, 3.5);
        state.vx += dirX * 14.0;
        state.vz += dirZ * 14.0;
        state.score += 75;
        state.trick.lastTrickLabel = 'Ice Path Surge +75';
      } else {
        // warp_portal
        const targetZ = Math.max(COURSE_FINISH_Z + 12, state.z - 36);
        const warpedDist = Math.max(0, state.z - targetZ);
        state.z = targetZ;
        state.x = trailCenterX(targetZ);
        state.y = groundHeightAt(state.x, state.z) + 0.55;
        state.boostTimer = Math.max(state.boostTimer, 2.4);
        state.overdriveTimer = Math.max(state.overdriveTimer, 1.8);
        state.warpFlashTimer = 0.85;
        state.vx = dirX * 12;
        state.vz = Math.min(state.vz, -34);
        state.score += 120;
        state.trick.lastTrickLabel = `Warp +${Math.round(warpedDist)}m!`;
        events.warpedMeters = warpedDist;
      }
      state.trick.lastTrickBannerTimer = 1.8;
      break;
    }
  }

  // Collectible pickups (Magnet Field pulls coins within 14m cleanly!)
  const pickupRadius = state.magnetTimer > 0 ? 14.0 : 2.25;
  for (let i = 0; i < COURSE_COINS.length; i++) {
    const coin = COURSE_COINS[i];
    if (state.collectedCoinIds.has(coin.id)) continue;
    if (Math.abs(coin.z - state.z) > pickupRadius + 1.5) continue;
    const coinY = groundHeightAt(coin.x, coin.z) + coin.yOffset;
    const d = Math.hypot(
      state.x - coin.x,
      state.y + 0.6 - coinY,
      state.z - coin.z,
    );
    if (d < pickupRadius) {
      state.collectedCoinIds.add(coin.id);
      state.coinsCollected += 1;
      state.score += coin.value;
      events.coinsPickedUp += 1;
    }
  }

  // Shortcut branch discovery bonus
  const sc = activeShortcutAt(state.x, state.z);
  if (sc && sc.distFromBranchCenter <= sc.branch.halfWidth * 0.8) {
    state.tookShortcut = true;
    if (!state.visitedShortcuts.has(sc.branch.id)) {
      state.visitedShortcuts.add(sc.branch.id);
      state.score += 100;
      state.trick.lastTrickLabel = `${sc.branch.name} +100`;
      state.trick.lastTrickBannerTimer = 1.7;
    }
  }

  // Telemetry & finish gate check
  const currentSpeedMs = Math.hypot(state.vx, state.vz);
  const currentSpeedKmh = currentSpeedMs * 3.6;
  if (currentSpeedKmh > state.topSpeedKmh) {
    state.topSpeedKmh = currentSpeedKmh;
  }

  state.distanceDownhill = Math.max(
    0,
    Math.min(COURSE_LENGTH, -state.z),
  );

  if (state.z <= COURSE_FINISH_Z && !state.finished) {
    state.finished = true;
    events.finished = true;
  }

  return events;
}
