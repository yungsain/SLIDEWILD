import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AI_BEHAVIOR_CLASSES,
  MOUNTAIN_BOSSES,
  computeBossGapMeters,
  computeStandings,
  createInitialAiRacers,
  createRaceRoster,
  resolveRacerCollisions,
  stepAiRacers,
} from './ai';
import {
  RIDES,
  SURFACE_MODIFIERS,
  calculateTrickBonus,
  canUnlockRide,
  createInitialPhysicsState,
  recoverPlayerToTrail,
  stepSledPhysics,
} from './physics';
import {
  COURSE_BOOSTERS,
  COURSE_COINS,
  COURSE_FINISH_Z,
  COURSE_LENGTH,
  COURSE_OBSTACLES,
  COURSE_RAMPS,
  COURSE_SHORTCUTS,
  groundHeightAt,
  shortcutBranchCenterX,
  surfaceAt,
  trailCenterX,
} from './terrain';
import {
  ALL_OUTFIT_IDS,
  INFINITE_CURRENCY_AMOUNT,
  INFINITE_TOKENS_AMOUNT,
  MOUNTAIN_CHALLENGES,
  TEST_FREE_ALL_MODE,
  TEST_INFINITE_TOKENS,
  applyFreeAccessToSave,
  clampSafeCurrency,
  computeRunCurrencyRewards,
  evaluateRunChallenges,
  formatCurrencyCount,
  formatTokenCount,
  getDefaultSaveData,
} from './progression';
import {
  ALL_RIDE_IDS,
  ALL_STAT_KEYS,
  BUILD_PRESETS,
  COMPONENT_SLOTS,
  EVOLUTION_LEVELS,
  applyBuildPreset,
  canEvolveVehicle,
  computeEffectiveRideStats,
  computeStatBonuses,
  createDefaultVehicleUpgradeState,
  evolveVehiclePurchase,
  isVehicleMaxUpgraded,
  maxUpgradeVehicle,
  resetComponentsToBalanced,
  sanitizeVehicleUpgradeState,
  setComponentEquipped,
  upgradeComponentPurchase,
  upgradeStatPurchase,
} from './upgrades';
import { InputState } from './types';

const idleInput: InputState = {
  steer: 0,
  tuck: false,
  brake: false,
  jumpPressed: false,
  recoverPressed: false,
};

test('mountain terrain descends monotonically on average from start to finish', () => {
  const startY = groundHeightAt(trailCenterX(0), 0);
  const midY = groundHeightAt(trailCenterX(-240), -240);
  const finishY = groundHeightAt(trailCenterX(COURSE_FINISH_Z), COURSE_FINISH_Z);

  assert.ok(startY > midY, 'start elevation must be higher than midpoint');
  assert.ok(midY > finishY, 'midpoint elevation must be higher than finish');
});

test('surfaceAt distinguishes packed, powder, ice, and rock zones across wide free-roam mountain', () => {
  const zPacked = -80;
  const cx = trailCenterX(zPacked);
  assert.equal(surfaceAt(cx, zPacked), 'packed');
  assert.equal(surfaceAt(cx + 15.5, zPacked), 'powder');
  assert.equal(surfaceAt(cx + 54, zPacked), 'rock');

  const zIce = -395;
  assert.equal(surfaceAt(trailCenterX(zIce), zIce), 'ice');
  assert.ok(SURFACE_MODIFIERS.ice.friction < SURFACE_MODIFIERS.powder.friction);
});

test('sled accelerates downhill even without input and survives first 3 seconds', () => {
  const state = createInitialPhysicsState();
  const ride = RIDES.wooden_sled;
  const startZ = state.z;

  for (let i = 0; i < 180; i++) {
    stepSledPhysics(state, idleInput, ride, 1 / 60);
  }

  assert.ok(state.z < startZ - 20, 'sled should travel downhill automatically');
  assert.equal(state.crashCount, 0, 'spawn run should not crash without input');
  assert.ok(state.topSpeedKmh > 30, 'sled should gain downhill speed');
});

test('Apex Racing Sled reaches higher top speed than Classic Wooden Sled', () => {
  const sWood = createInitialPhysicsState();
  const sRace = createInitialPhysicsState();
  const tuckInput: InputState = { ...idleInput, tuck: true };

  for (let i = 0; i < 360; i++) {
    stepSledPhysics(sWood, tuckInput, RIDES.wooden_sled, 1 / 60);
    stepSledPhysics(sRace, tuckInput, RIDES.racing_sled, 1 / 60);
  }

  assert.ok(
    sRace.topSpeedKmh > sWood.topSpeedKmh,
    `Expected racing sled (${sRace.topSpeedKmh}) > wooden sled (${sWood.topSpeedKmh})`,
  );
});

test('jumping launches airborne and trick bonus rewards rotation and air time', () => {
  const state = createInitialPhysicsState();
  const ride = RIDES.snowboard;
  stepSledPhysics(
    state,
    { ...idleInput, jumpPressed: true },
    ride,
    1 / 60,
  );
  assert.equal(state.grounded, false, 'jump should lift player off snow');

  const bonus = calculateTrickBonus(1.2, Math.PI * 2.1, -Math.PI * 2.0, ride.trickMultiplier);
  assert.ok(bonus.points > 400, '360 spin + frontflip should award substantial stunt points');
  assert.ok(bonus.label.includes('Frontflip'));
  assert.ok(bonus.label.includes('360°'));
});

test('bad landing triggers ragdoll wipeout and recover snaps safely back to trail', () => {
  const state = createInitialPhysicsState();
  state.grounded = false;
  state.trick.airTime = 0.9;
  state.pitch = Math.PI * 0.85; // upside down!
  state.vy = -8;
  state.y = groundHeightAt(state.x, state.z) + 0.04;

  const events = stepSledPhysics(state, idleInput, RIDES.wooden_sled, 1 / 60);
  assert.equal(events.crashed, true);
  assert.ok(state.ragdollTimer > 0, 'ragdoll timer should activate on bad landing');
  assert.equal(state.crashCount, 1);

  recoverPlayerToTrail(state);
  assert.equal(state.ragdollTimer, 0);
  assert.equal(state.grounded, true);
  assert.equal(state.pitch, 0);
});

test('crossing COURSE_FINISH_Z marks run as finished', () => {
  const state = createInitialPhysicsState();
  state.z = COURSE_FINISH_Z + 0.3;
  state.x = trailCenterX(state.z);
  state.y = groundHeightAt(state.x, state.z);
  state.vz = -20;

  const events = stepSledPhysics(state, idleInput, RIDES.wooden_sled, 1 / 30);
  assert.equal(events.finished, true);
  assert.equal(state.finished, true);
});

test('ramps elevate groundHeightAt above base terrain', () => {
  const r = COURSE_RAMPS[0];
  const nearLipZ = r.z - r.length * 0.45;
  const h = groundHeightAt(r.x, nearLipZ);
  const hSide = groundHeightAt(r.x + r.width, nearLipZ);
  assert.ok(h > hSide + 1.0, 'ramp lip should elevate cleanly above surrounding trail');
});

test('all course ramps including mid-course kickers launch the sled cleanly into the air', () => {
  for (const r of COURSE_RAMPS) {
    const state = createInitialPhysicsState();
    state.x = r.x;
    state.z = r.z + r.length * 0.5 + 1.5;
    state.y = groundHeightAt(state.x, state.z);
    state.vz = -24;
    state.vx = 0;
    state.grounded = true;

    let launched = false;
    let maxVy = -999;
    for (let i = 0; i < 60; i++) {
      stepSledPhysics(state, idleInput, RIDES.wooden_sled, 1 / 60);
      if (!state.grounded && state.vy > 10) {
        launched = true;
      }
      if (state.vy > maxVy) maxVy = state.vy;
    }

    assert.ok(
      launched,
      `Ramp ${r.id} failed to launch cleanly (maxVy=${maxVy.toFixed(2)})`,
    );
  }
});

test('course length is 2.2 km (2200m) and all 7 shortcuts rejoin center above and below', () => {
  assert.ok(COURSE_LENGTH >= 2200, `Expected COURSE_LENGTH >= 2200, got ${COURSE_LENGTH}`);
  assert.ok(COURSE_SHORTCUTS.length >= 7, `Expected >= 7 shortcuts, got ${COURSE_SHORTCUTS.length}`);
  assert.ok(COURSE_RAMPS.length >= 16, `Expected >= 16 ramps, got ${COURSE_RAMPS.length}`);
  assert.ok(COURSE_BOOSTERS.length >= 20, `Expected >= 20 boosters, got ${COURSE_BOOSTERS.length}`);

  for (const b of COURSE_SHORTCUTS) {
    const startX = shortcutBranchCenterX(b, b.zStart);
    const endX = shortcutBranchCenterX(b, b.zEnd);
    const midZ = (b.zStart + b.zEnd) * 0.5;
    const midX = shortcutBranchCenterX(b, midZ);

    assert.ok(
      Math.abs(startX - trailCenterX(b.zStart)) < 0.01,
      `Shortcut ${b.id} must join center trail above at zStart`,
    );
    assert.ok(
      Math.abs(endX - trailCenterX(b.zEnd)) < 0.01,
      `Shortcut ${b.id} must rejoin center trail below at zEnd`,
    );
    assert.ok(
      Math.abs(midX - trailCenterX(midZ)) > 15,
      `Shortcut ${b.id} should branch noticeably away from center in the middle`,
    );
  }
});

test('AI competitors race downhill, collide safely, and compute live standings', () => {
  const player = createInitialPhysicsState();
  const aiRacers = createInitialAiRacers();
  assert.equal(aiRacers.length, 4);

  for (let i = 0; i < 240; i++) {
    stepSledPhysics(player, { ...idleInput, tuck: true }, RIDES.wooden_sled, 1 / 60);
    stepAiRacers(aiRacers, 1 / 60, player);
    resolveRacerCollisions(player, aiRacers);
  }

  for (const ai of aiRacers) {
    assert.ok(ai.physics.z < -30, `AI ${ai.profile.name} should advance downhill (z=${ai.physics.z})`);
  }

  const standings = computeStandings(player, 'wooden_sled', aiRacers);
  assert.equal(standings.length, 5);
  assert.deepEqual(
    standings.map((s) => s.place),
    [1, 2, 3, 4, 5],
  );
  assert.equal(standings.filter((s) => s.isPlayer).length, 1);
});

test('sled aligns slopePitch to downhill terrain while grounded', () => {
  const state = createInitialPhysicsState();
  for (let i = 0; i < 45; i++) {
    stepSledPhysics(state, { ...idleInput, tuck: true }, RIDES.wooden_sled, 1 / 60);
  }
  assert.ok(
    state.slopePitch < -0.05 && state.slopePitch > -0.6,
    `Expected negative downhill slopePitch, got ${state.slopePitch}`,
  );
});

test('consecutive trick landings increment comboCount and maxCombo', () => {
  const state = createInitialPhysicsState();
  const ride = RIDES.snowboard;

  // Landing 1 within air threshold
  state.grounded = false;
  state.trick.airTime = 0.7;
  state.trick.cumSpinRad = Math.PI * 2.1;
  state.pitch = 0;
  state.vy = -6;
  state.y = groundHeightAt(state.x, state.z) + 0.04;
  const ev1 = stepSledPhysics(state, idleInput, ride, 1 / 60);
  assert.ok(ev1.landedTrickPoints > 0);
  assert.equal(state.trick.comboCount, 1);

  // Landing 2 shortly after should chain 2x combo
  state.grounded = false;
  state.trick.airTime = 0.7;
  state.trick.cumSpinRad = Math.PI * 2.1;
  state.pitch = 0;
  state.vy = -6;
  state.y = groundHeightAt(state.x, state.z) + 0.04;
  const ev2 = stepSledPhysics(state, idleInput, ride, 1 / 60);
  assert.ok(ev2.landedTrickPoints > ev1.landedTrickPoints);
  assert.equal(state.trick.comboCount, 2);
  assert.equal(state.maxCombo, 2);
});

test('entering a shortcut branch marks tookShortcut and awards +100 once', () => {
  const state = createInitialPhysicsState();
  const b = COURSE_SHORTCUTS[0];
  const midZ = (b.zStart + b.zEnd) * 0.5;
  state.x = shortcutBranchCenterX(b, midZ);
  state.z = midZ;
  state.y = groundHeightAt(state.x, state.z);
  state.grounded = true;
  const scoreBefore = state.score;

  stepSledPhysics(state, idleInput, RIDES.wooden_sled, 1 / 60);
  assert.equal(state.tookShortcut, true);
  assert.equal(state.score, scoreBefore + 100);

  // Staying in same branch does not re-award +100
  stepSledPhysics(state, idleInput, RIDES.wooden_sled, 1 / 60);
  assert.equal(state.score, scoreBefore + 100);
});

test('progression challenges evaluate accurately and avoid duplicate rewards', () => {
  const defaults = getDefaultSaveData();
  assert.ok(defaults.unlockedRides.includes('wooden_sled'));
  assert.equal(defaults.unlockedRides.includes('snow_tube'), false);
  assert.equal(defaults.totalCoins, 0);

  const earned = evaluateRunChallenges(
    {
      place: 1,
      crashes: 0,
      stuntScore: 1250,
      topSpeedKmh: 122,
      tookShortcut: true,
    },
    [],
  );
  assert.equal(earned.length, MOUNTAIN_CHALLENGES.length);

  const secondPass = evaluateRunChallenges(
    {
      place: 1,
      crashes: 0,
      stuntScore: 1250,
      topSpeedKmh: 122,
      tookShortcut: true,
    },
    earned.map((c) => c.id),
  );
  assert.equal(secondPass.length, 0);
});

test('all 12 booster types trigger distinct physics boosts and Overdrive/Invincible shields protect obstacles', () => {
  const seenTypes = new Set<string>();
  for (const b of COURSE_BOOSTERS) {
    seenTypes.add(b.type);
    const state = createInitialPhysicsState();
    state.x = b.x;
    state.z = b.z + 0.4;
    state.y = groundHeightAt(state.x, state.z);
    state.vz = -18;
    state.grounded = true;

    const events = stepSledPhysics(state, idleInput, RIDES.wooden_sled, 1 / 60);
    assert.equal(events.boostTriggered, b.type, `Booster ${b.id} should trigger ${b.type}`);
    assert.ok(state.boostTimer > 0, `Booster ${b.id} should activate boostTimer`);
    assert.equal(state.activeBoostType, b.type);

    if (b.type === 'air_geyser' || b.type === 'mega_ramp') {
      assert.equal(state.grounded, false, `${b.type} should launch rider airborne`);
      assert.ok(state.vy >= 13, `${b.type} should launch upward cleanly (vy=${state.vy})`);
    }
    if (b.type === 'powder_shield' || b.type === 'invincible_shield') {
      assert.ok(state.overdriveTimer >= 2.5, `${b.type} should activate shield protection`);
    }
    if (b.type === 'magnet_field') {
      assert.ok(state.magnetTimer >= 5.0, 'magnet_field should activate coin magnet');
    }
    if (b.type === 'gravity_flip') {
      assert.ok(state.lowGravTimer >= 4.0, 'gravity_flip should activate low gravity');
    }
    if (b.type === 'ice_path') {
      assert.ok(state.icePathTimer >= 3.0, 'ice_path should activate slick ice glide');
    }
    if (b.type === 'shockwave_pulse') {
      assert.equal(events.shockwaveTriggered, true, 'shockwave_pulse should trigger shockwave event');
    }
    if (b.type === 'warp_portal') {
      assert.ok(events.warpedMeters >= 20, 'warp_portal should teleport sled forward downhill');
    }
  }

  assert.equal(
    seenTypes.size,
    12,
    `All 12 booster types must be represented on the course (got ${seenTypes.size})`,
  );

  // Verify Overdrive prevents crashing on obstacle collision
  const obs = COURSE_OBSTACLES[0];
  const shieldState = createInitialPhysicsState();
  shieldState.x = obs.x;
  shieldState.z = obs.z + obs.radius + 0.3;
  shieldState.y = groundHeightAt(shieldState.x, shieldState.z);
  shieldState.vz = -22;
  shieldState.overdriveTimer = 2.0;

  const ev = stepSledPhysics(shieldState, idleInput, RIDES.wooden_sled, 1 / 60);
  assert.equal(ev.crashed, false, 'Shield must protect against obstacle wipeout');
  assert.equal(shieldState.crashCount, 0);
});

test('Milestone 1: 6 evolution tiers boost all 10 stats and Lv 6 wooden sled rivals stock racing sled', () => {
  const stockUpgrade = createDefaultVehicleUpgradeState();
  const lv1Stats = computeEffectiveRideStats(RIDES.wooden_sled, stockUpgrade, 1);
  const lv6Stats = computeEffectiveRideStats(RIDES.wooden_sled, stockUpgrade, 6);
  const stockRace = computeEffectiveRideStats(RIDES.racing_sled, stockUpgrade, 1);

  assert.equal(ALL_STAT_KEYS.length, 10, 'Must expose all 10 vehicle stats');
  assert.equal(Object.keys(EVOLUTION_LEVELS).length, 6, 'Must define Levels 1..6');

  assert.ok(lv6Stats.maxSpeed > lv1Stats.maxSpeed);
  assert.ok(lv6Stats.accelBoost > lv1Stats.accelBoost);
  assert.ok(lv6Stats.steerRate > lv1Stats.steerRate);
  assert.ok(lv6Stats.stability > lv1Stats.stability);
  assert.ok(lv6Stats.brakePower > lv1Stats.brakePower);
  assert.ok(lv6Stats.jumpImpulse > lv1Stats.jumpImpulse);
  assert.ok(lv6Stats.airSpinRate > lv1Stats.airSpinRate);
  assert.ok(lv6Stats.boostCapacity > lv1Stats.boostCapacity);
  assert.ok(lv6Stats.boostRecharge > lv1Stats.boostRecharge);
  assert.ok(lv6Stats.durability > lv1Stats.durability);

  assert.ok(
    lv6Stats.maxSpeed > stockRace.maxSpeed,
    `Expected Legendary wooden sled (${lv6Stats.maxSpeed}) to outpace stock racing sled (${stockRace.maxSpeed})`,
  );
});

test('Milestone 1: standard economy mode deducts exact multi-currency balances and rejects unaffordable buys when freeMode=false', () => {
  let wallet = { totalCoins: 100, energyCores: 2, legendTokens: 0 };
  let upgrade = createDefaultVehicleUpgradeState();

  // Evolve Lv 1 -> Lv 2 (75 coins)
  const check2 = canEvolveVehicle(wallet, upgrade, false);
  assert.equal(check2.ok, true);
  assert.equal(check2.nextLevel, 2);

  const evo2 = evolveVehiclePurchase(wallet, upgrade, false);
  assert.equal(evo2.evolved, true);
  assert.equal(evo2.upgrade.evolutionLevel, 2);
  assert.equal(evo2.wallet.totalCoins, 25);

  // Cannot evolve Lv 2 -> Lv 3 (needs 140 coins, 1 core)
  const check3 = canEvolveVehicle(evo2.wallet, evo2.upgrade, false);
  assert.equal(check3.ok, false);
  const fail3 = evolveVehiclePurchase(evo2.wallet, evo2.upgrade, false);
  assert.equal(fail3.evolved, false);

  // Legend Token required for Lv 6
  const richNoToken = { totalCoins: 2000, energyCores: 20, legendTokens: 0 };
  const lv5Upgrade = { ...upgrade, evolutionLevel: 5 as const };
  const check6Fail = canEvolveVehicle(richNoToken, lv5Upgrade, false);
  assert.equal(check6Fail.ok, false);

  const richWithToken = { totalCoins: 2000, energyCores: 20, legendTokens: 1 };
  const evo6 = evolveVehiclePurchase(richWithToken, lv5Upgrade, false);
  assert.equal(evo6.evolved, true);
  assert.equal(evo6.upgrade.evolutionLevel, 6);
  assert.equal(evo6.wallet.legendTokens, 0);

  // Stat fine tuning & component level upgrade
  wallet = { totalCoins: 200, energyCores: 2, legendTokens: 0 };
  const statBuy = upgradeStatPurchase(wallet, upgrade, 'maxSpeed', false);
  assert.equal(statBuy.upgraded, true);
  assert.equal(statBuy.upgrade.statLevels.maxSpeed, 1);
  assert.equal(statBuy.wallet.totalCoins, 165);

  const compBuy = upgradeComponentPurchase(statBuy.wallet, statBuy.upgrade, 'engine', false);
  assert.equal(compBuy.upgraded, true);
  assert.equal(compBuy.upgrade.componentLevels.engine, 2);
});

test('Milestone 1: 8 component slots, 5 build presets, equip/unequip, reset, and save sanitization work cleanly', () => {
  assert.equal(COMPONENT_SLOTS.length, 8);
  assert.equal(Object.keys(BUILD_PRESETS).length, 5);

  let u = createDefaultVehicleUpgradeState();
  const speedPreset = applyBuildPreset(u, 'speed');
  assert.equal(speedPreset.activePreset, 'speed');
  const speedBonuses = computeStatBonuses(speedPreset);

  const stuntPreset = applyBuildPreset(u, 'stunt');
  assert.equal(stuntPreset.activePreset, 'stunt');
  const stuntBonuses = computeStatBonuses(stuntPreset);

  assert.ok(speedBonuses.maxSpeed > stuntBonuses.maxSpeed);
  assert.ok(stuntBonuses.airControl > speedBonuses.airControl);

  u = setComponentEquipped(speedPreset, 'aero', null);
  assert.equal(u.activePreset, 'custom');
  assert.equal(u.equippedComponents.aero, null);

  u = resetComponentsToBalanced(u);
  assert.equal(u.activePreset, 'balanced');
  assert.equal(u.equippedComponents.aero, BUILD_PRESETS.balanced.components.aero);

  const sanitized = sanitizeVehicleUpgradeState({
    evolutionLevel: 99 as never,
    statLevels: { maxSpeed: 99 } as never,
    componentLevels: { engine: 99 } as never,
  });
  assert.equal(sanitized.evolutionLevel, 1);
  assert.equal(sanitized.statLevels.maxSpeed, 5);
  assert.equal(sanitized.componentLevels.engine, 4);
});

test('Milestone 1: manual Nitro Burst, boostCapacity/Recharge, and durability work in stepSledPhysics', () => {
  const baseStats = computeEffectiveRideStats(
    RIDES.wooden_sled,
    createDefaultVehicleUpgradeState(),
    1,
  );
  const boostedUpgrade = applyBuildPreset(
    { ...createDefaultVehicleUpgradeState(), evolutionLevel: 6 },
    'extreme_boost',
  );
  const eliteStats = computeEffectiveRideStats(RIDES.wooden_sled, boostedUpgrade, 6);

  const sIdle = createInitialPhysicsState(eliteStats.boostCapacity);
  const sNitro = createInitialPhysicsState(eliteStats.boostCapacity);

  for (let i = 0; i < 90; i++) {
    stepSledPhysics(sIdle, { ...idleInput, tuck: true }, eliteStats, 1 / 60);
    stepSledPhysics(
      sNitro,
      { ...idleInput, tuck: true, boostPressed: true },
      eliteStats,
      1 / 60,
    );
  }

  assert.ok(sNitro.boostEnergy < eliteStats.boostCapacity, 'Manual Nitro Burst drains boostEnergy');
  assert.ok(
    sNitro.topSpeedKmh > sIdle.topSpeedKmh + 4,
    `Manual Nitro Burst (${sNitro.topSpeedKmh}) should exceed non-boost tuck (${sIdle.topSpeedKmh})`,
  );

  // Release boost -> boostRecharge refills energy
  const energyAfterBurst = sNitro.boostEnergy;
  for (let i = 0; i < 60; i++) {
    stepSledPhysics(sNitro, idleInput, eliteStats, 1 / 60);
  }
  assert.ok(sNitro.boostEnergy > energyAfterBurst, 'boostRecharge must refill tank when boost is released');

  // Rewards helper checks Energy Cores & Legend Tokens
  const rewards = computeRunCurrencyRewards({ place: 1, crashes: 0, stuntScore: 900 });
  assert.equal(rewards.energyCores, 3);
  assert.equal(rewards.legendTokens, 1);
  assert.ok(eliteStats.durability > baseStats.durability);
});

test('Milestone 2 & 3: all 12 vehicles are defined, upgradeable, and gated accurately by multi-currency unlocks', () => {
  const allIds = Object.keys(RIDES);
  assert.equal(allIds.length, 12, 'Must include original 4 + 8 new crazy vehicles');

  // In standard economy mode (freeMode=false), Anti-Gravity Pod requires Coins + Energy Cores + Legend Token
  assert.equal(
    canUnlockRide({ totalCoins: 1000, energyCores: 10, legendTokens: 0 }, RIDES.anti_grav_pod, false),
    false,
    'Anti-Gravity Pod requires at least 1 Legend Token when freeMode=false',
  );
  assert.equal(
    canUnlockRide({ totalCoins: 600, energyCores: 4, legendTokens: 1 }, RIDES.anti_grav_pod, false),
    true,
  );
  // Under active TEST_FREE_ALL_MODE, even a zero-balance wallet can unlock every vehicle immediately
  assert.equal(
    canUnlockRide({ totalCoins: 0, energyCores: 0, legendTokens: 0 }, RIDES.anti_grav_pod, true),
    true,
  );

  // Rocket-Powered Sled reaches higher top speed than Giant Spring Jumper while Spring Jumper launches higher
  const sRocket = createInitialPhysicsState();
  const sSpring = createInitialPhysicsState();
  for (let i = 0; i < 240; i++) {
    stepSledPhysics(sRocket, { ...idleInput, tuck: true }, RIDES.rocket_sled, 1 / 60);
    stepSledPhysics(sSpring, { ...idleInput, tuck: true }, RIDES.spring_jumper, 1 / 60);
  }
  assert.ok(sRocket.topSpeedKmh > sSpring.topSpeedKmh);
  assert.ok(RIDES.spring_jumper.jumpImpulse > RIDES.rocket_sled.jumpImpulse);
});

test('Milestone 2 & 3: Magnet Field pulls distant coins and Shockwave Pulse knocks nearby AI aside', () => {
  const coin = COURSE_COINS[0];
  const sMagnet = createInitialPhysicsState();
  sMagnet.x = coin.x + 11.5; // outside normal 2.4m pickup radius, inside 14m magnet radius
  sMagnet.z = coin.z;
  sMagnet.y = groundHeightAt(sMagnet.x, sMagnet.z);
  sMagnet.magnetTimer = 5.0;

  const ev = stepSledPhysics(sMagnet, idleInput, RIDES.wooden_sled, 1 / 60);
  assert.ok(ev.coinsPickedUp >= 1, 'Magnet Field should pull coin from 11.5m away');

  // Shockwave knocks nearby AI racer laterally
  const player = createInitialPhysicsState();
  player.shockwaveTimer = 1.4;
  const aiRacers = createInitialAiRacers();
  aiRacers[0].physics.x = player.x + 3.0;
  aiRacers[0].physics.z = player.z;
  const vxBefore = aiRacers[0].physics.vx;
  const intensity = resolveRacerCollisions(player, aiRacers);
  assert.ok(intensity > 0.5, 'Shockwave should register strong collision pulse');
  assert.ok(aiRacers[0].physics.vx > vxBefore + 3, 'Shockwave should push AI racer outward');
});

test('Milestone 2 & 3: 6 Elite AI classes and 5 Mountain Bosses spawn cleanly with Boss Gap telemetry', () => {
  assert.equal(Object.keys(AI_BEHAVIOR_CLASSES).length, 6);
  assert.equal(MOUNTAIN_BOSSES.length, 5);

  const player = createInitialPhysicsState();
  const bossRoster = createRaceRoster('boss', 'boss_king');
  const boss = bossRoster.find((r) => r.profile.isBoss);
  assert.ok(boss, 'Boss roster must contain a flagged Mountain Boss');
  assert.equal(boss.profile.bossId, 'boss_king');
  assert.equal(boss.profile.evolutionLevel, 6);

  const gapAtStart = computeBossGapMeters(player, bossRoster);
  assert.notEqual(gapAtStart, null);

  for (let i = 0; i < 120; i++) {
    stepSledPhysics(player, { ...idleInput, tuck: true }, RIDES.anti_grav_pod, 1 / 60);
    stepAiRacers(bossRoster, 1 / 60, player);
  }
  assert.ok(boss.physics.z < -20, 'Mountain Boss should race downhill actively');
  const standings = computeStandings(player, 'anti_grav_pod', bossRoster);
  assert.ok(standings.some((s) => s.isBoss && s.behaviorClass === 'tactical'));
});

test('Fresh-Start Progression: zero starting currency, starter-only unlocks, and real currency deduction', () => {
  const def = getDefaultSaveData();
  assert.equal(TEST_FREE_ALL_MODE, false);
  assert.equal(TEST_INFINITE_TOKENS, false);

  // 1. Currencies start at zero and clamp safely
  assert.equal(def.totalCoins, 0);
  assert.equal(def.energyCores, 0);
  assert.equal(def.legendTokens, 0);
  assert.equal(formatCurrencyCount(def.totalCoins), '0');
  assert.equal(formatCurrencyCount(def.energyCores), '0');
  assert.equal(formatTokenCount(def.legendTokens), '0');
  assert.equal(clampSafeCurrency(-250), 0);
  assert.equal(clampSafeCurrency(Number.MAX_SAFE_INTEGER), INFINITE_CURRENCY_AMOUNT);

  // 2. Only Classic Wooden Sled & Alpine Crimson start unlocked; Bouncer Snow Tube requires 60 coins
  assert.deepEqual(def.unlockedRides, ['wooden_sled']);
  assert.deepEqual(def.unlockedOutfits, ['crimson']);
  assert.equal(RIDES.wooden_sled.unlockCost, 0);
  assert.ok(RIDES.snow_tube.unlockCost > 0);
  assert.equal(canUnlockRide({ totalCoins: 0, energyCores: 0, legendTokens: 0 }, RIDES.wooden_sled), true);
  assert.equal(canUnlockRide({ totalCoins: 0, energyCores: 0, legendTokens: 0 }, RIDES.snow_tube), false);
  assert.equal(canUnlockRide({ totalCoins: RIDES.snow_tube.unlockCost, energyCores: 0, legendTokens: 0 }, RIDES.snow_tube), true);

  // 3. Evolution, stats, and components require & deduct real currencies
  const zeroWallet = { totalCoins: 0, energyCores: 0, legendTokens: 0 };
  let upg = createDefaultVehicleUpgradeState();
  assert.equal(canEvolveVehicle(zeroWallet, upg).ok, false);
  assert.equal(upgradeStatPurchase(zeroWallet, upg, 'maxSpeed').upgraded, false);
  assert.equal(upgradeComponentPurchase(zeroWallet, upg, 'engine').upgraded, false);

  const fundedWallet = { totalCoins: 500, energyCores: 3, legendTokens: 1 };
  const evoCheck = canEvolveVehicle(fundedWallet, upg);
  assert.equal(evoCheck.ok, true);
  assert.equal(evoCheck.nextLevel, 2);

  const evoRes = evolveVehiclePurchase(fundedWallet, upg);
  assert.equal(evoRes.evolved, true);
  assert.equal(evoRes.upgrade.evolutionLevel, 2);
  assert.ok(evoRes.wallet.totalCoins < fundedWallet.totalCoins);

  const statRes = upgradeStatPurchase(evoRes.wallet, evoRes.upgrade, 'maxSpeed');
  assert.equal(statRes.upgraded, true);
  assert.equal(statRes.upgrade.statLevels.maxSpeed, 1);
  assert.ok(statRes.wallet.totalCoins < evoRes.wallet.totalCoins);

  const compRes = upgradeComponentPurchase(statRes.wallet, statRes.upgrade, 'engine');
  assert.equal(compRes.upgraded, true);
  assert.equal(compRes.upgrade.componentLevels.engine, 2);
  assert.ok(compRes.wallet.totalCoins < statRes.wallet.totalCoins);

  // 4. Explicit freeMode=true helper flag still supports maxing and infinite clamping cleanly
  assert.equal(isVehicleMaxUpgraded(compRes.upgrade), false);
  const maxed = maxUpgradeVehicle(compRes.upgrade);
  assert.equal(isVehicleMaxUpgraded(maxed), true);
  assert.equal(maxed.evolutionLevel, 6);
  for (const k of ALL_STAT_KEYS) {
    assert.equal(maxed.statLevels[k], 5);
  }
  for (const slot of COMPONENT_SLOTS) {
    assert.equal(maxed.componentLevels[slot.slot], 4);
  }

  // 5. Existing earned save progress is preserved cleanly without inflating to infinite currencies
  const existingSave = {
    ...def,
    bestTime: 58.4,
    totalCoins: 120,
    energyCores: 1,
    legendTokens: 0,
    bossTrophies: ['boss_baron', 'boss_queen'],
    completedChallenges: ['challenge_podium'],
    vehicleUpgrades: {
      ...def.vehicleUpgrades,
      anti_grav_pod: maxed,
    },
  };
  const preserved = applyFreeAccessToSave(existingSave);
  assert.equal(preserved.bestTime, 58.4);
  assert.deepEqual(preserved.bossTrophies, ['boss_baron', 'boss_queen']);
  assert.deepEqual(preserved.completedChallenges, ['challenge_podium']);
  assert.equal(preserved.vehicleUpgrades.anti_grav_pod.evolutionLevel, 6);
  assert.equal(preserved.totalCoins, 120);
  assert.equal(preserved.energyCores, 1);
  assert.equal(preserved.legendTokens, 0);
});




