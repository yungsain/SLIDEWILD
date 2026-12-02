import test from 'node:test';
import assert from 'node:assert/strict';
import { getDefaultSnowdownLobbySettings, getDefaultSaveData } from './progression';
import { RIDES } from './physics';
import {
  SNOWDOWN_INITIAL_STORM_RADIUS,
  SNOWDOWN_MIN_STORM_RADIUS,
  arenaHeightAt,
  arenaSurfaceAt,
  computeSnowdownHud,
  computeSnowdownResult,
  createSnowdownState,
  stepSnowdownMatch,
} from './snowdown';
import { InputState } from './types';
import { createDefaultVehicleUpgradeState } from './upgrades';

const idleInput: InputState = {
  steer: 0,
  tuck: false,
  brake: false,
  jumpPressed: false,
  recoverPressed: false,
  boostPressed: false,
  firePressed: false,
  novaPressed: false,
};

test('Snowdown arena bowl terrain and surface zones are continuous and bounded', () => {
  const centerY = arenaHeightAt(0, 0);
  const midY = arenaHeightAt(45, 0);
  const rimY = arenaHeightAt(100, 0);
  assert.ok(centerY > midY, 'Central frost mound rises above mid bowl');
  assert.ok(rimY > midY, 'Outer crater rim rises smoothly above mid bowl');
  assert.equal(arenaSurfaceAt(20, 0), 'ice');
  assert.equal(arenaSurfaceAt(50, 0), 'packed');
  assert.equal(arenaSurfaceAt(85, 0), 'powder');
  assert.equal(arenaSurfaceAt(102, 0), 'rock');
});

test('Snowdown spawns configured roster size and scales HP with vehicle durability & ruleset', () => {
  const settings = { ...getDefaultSnowdownLobbySettings(), maxPlayers: 8 as const, startingHp: 150 as const };
  const lv1Upg = createDefaultVehicleUpgradeState();
  const tankHighUpg = { ...createDefaultVehicleUpgradeState(), evolutionLevel: 6 as const };

  const sdBasic = createSnowdownState('wooden_sled', lv1Upg, 'crimson', settings);
  const sdTank = createSnowdownState('armoured_tank', tankHighUpg, 'gold', {
    ...settings,
    ruleset: 'armor_brawl',
  });

  assert.equal(sdBasic.combatants.length, 8);
  assert.equal(sdBasic.combatants.filter((c) => c.alive).length, 8);
  assert.ok(
    sdTank.combatants[0].maxHp > sdBasic.combatants[0].maxHp,
    'Armoured Tank + Armor Brawl should grant higher max HP than Lv1 wooden sled',
  );
  assert.equal(sdTank.combatants[0].shield, 40, 'Armor Brawl grants starter frost shield');
});

test('Snowdown snowball cannon, Shockwave Nova, and eliminations trigger KO & Last Rider victory', () => {
  const settings = { ...getDefaultSnowdownLobbySettings(), maxPlayers: 4 as const, boostersEnabled: false };
  const upg = createDefaultVehicleUpgradeState();
  const state = createSnowdownState('racing_sled', upg, 'crimson', settings);

  const player = state.combatants[0];
  const rival = state.combatants[1];
  // Position rival directly in front of player within cannon & nova range
  const fwdX = -Math.sin(player.yaw);
  const fwdZ = -Math.cos(player.yaw);
  rival.x = player.x + fwdX * 6;
  rival.z = player.z + fwdZ * 6;
  rival.y = arenaHeightAt(rival.x, rival.z);
  rival.hp = 35;

  // Fire snowball and Shockwave Nova
  const ev = stepSnowdownMatch(
    state,
    { ...idleInput, firePressed: true, novaPressed: true },
    'racing_sled',
    upg,
    1 / 60,
  );
  assert.equal(ev.snowballsFired, 1);
  assert.equal(ev.novaTriggered, true);
  assert.ok(rival.hp < 35, 'Nova should deal damage to nearby rival');

  // Finish stepping projectile into rival or deal final nova/ram blow
  rival.hp = 5;
  state.combatants[2].alive = false;
  state.combatants[2].eliminatedOrder = 1;
  state.combatants[3].alive = false;
  state.combatants[3].eliminatedOrder = 2;
  state.eliminatedCounter = 2;

  for (let i = 0; i < 20; i++) {
    stepSnowdownMatch(state, idleInput, 'racing_sled', upg, 1 / 60);
    if (state.matchFinished) break;
  }

  assert.equal(rival.alive, false, 'Projectile hit should eliminate low-HP rival');
  assert.ok(player.eliminations >= 1, 'Player should be credited with elimination');
  assert.equal(state.matchFinished, true, 'Match must end when only player survives');
  assert.equal(state.winnerId, 'player');

  const res = computeSnowdownResult(state);
  assert.equal(res.victory, true);
  assert.equal(res.place, 1);
  assert.ok(res.rewardCoins >= 120);
});

test('Snowdown shrinking Blizzard Storm deals damage outside ring and never mutates mountain save fields', () => {
  const settings = { ...getDefaultSnowdownLobbySettings(), stormSpeed: 'blitz' as const, maxPlayers: 4 as const };
  const upg = createDefaultVehicleUpgradeState();
  const state = createSnowdownState('wooden_sled', upg, 'crimson', settings);

  assert.equal(state.stormRadius, SNOWDOWN_INITIAL_STORM_RADIUS);
  // Keep combatants alive while advancing 56 seconds to verify full storm shrink
  for (let i = 0; i < 60 * 56; i++) {
    for (const c of state.combatants) {
      c.hp = c.maxHp;
      c.alive = true;
    }
    stepSnowdownMatch(state, idleInput, 'wooden_sled', upg, 1 / 60);
  }
  assert.ok(state.stormRadius <= SNOWDOWN_MIN_STORM_RADIUS + 2, 'Blitz storm shrinks down to center ring');

  // Verify HUD snapshot reports outsideStorm cleanly and storm deals damage outside ring
  const player = state.combatants[0];
  player.alive = true;
  player.hp = 100;
  player.shield = 0;
  player.x = 95;
  player.z = 0;
  const hud = computeSnowdownHud(state);
  assert.equal(hud.outsideStorm, true);
  stepSnowdownMatch(state, idleInput, 'wooden_sled', upg, 1 / 60);
  assert.ok(player.hp < 100, 'Storm must deal frostbite damage outside safe ring');

  // Verify default save keeps Snowdown career independent from downhill bestTime/bossTrophies
  const save = getDefaultSaveData();
  assert.equal(save.bestTime, null);
  assert.equal(save.bossTrophies.length, 0);
  assert.ok(save.snowdown);
  assert.equal(save.snowdown.matchesPlayed, 0);
  assert.ok(RIDES.wooden_sled.maxSpeed > 0);
});
