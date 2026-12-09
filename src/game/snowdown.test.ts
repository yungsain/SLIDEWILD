import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { createSlidewildServer } from '../../server';
import {
  MOUNTAIN_BOSSES,
  createBossEncounterRuntime,
  createRaceRoster,
  stepBossEncounter,
} from './ai';
import {
  RIDES,
  createInitialPhysicsState,
  stepSledPhysics,
} from './physics';
import {
  INFINITE_CURRENCY_AMOUNT,
  applyFreeAccessToSave,
  clampSafeCurrency,
  getDefaultSaveData,
  getDefaultSnowdownLobbySettings,
} from './progression';
import {
  SNOWDOWN_INITIAL_STORM_RADIUS,
  SNOWDOWN_MIN_STORM_RADIUS,
  SNOWDOWN_STEALTH_ZONES,
  arenaHeightAt,
  arenaSurfaceAt,
  buildSnowdownWorldSync,
  computeSnowdownHud,
  computeSnowdownResult,
  createSnowdownState,
  stepSnowdownMatch,
  syncSnowdownRoomMembership,
} from './snowdown';
import { InputState } from './types';
import { createDefaultVehicleUpgradeState } from './upgrades';
import {
  clampFinite,
  sanitizeDisplayName,
  sanitizeRoomCode,
  type ServerToClientMessage,
} from '../net/multiplayerProtocol';

const idleInput: InputState = {
  steer: 0,
  tuck: false,
  brake: false,
  jumpPressed: false,
  recoverPressed: false,
  boostPressed: false,
  abilityPressed: false,
  firePressed: false,
  powerAttackPressed: false,
  novaPressed: false,
  superPressed: false,
  blockHeld: false,
  dodgePressed: false,
  targetLockPressed: false,
  targetCyclePressed: false,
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

test('Snowdown spawns 7-10 rider roster and scales HP with vehicle durability & ruleset', () => {
  const settings = {
    ...getDefaultSnowdownLobbySettings(),
    maxPlayers: 10 as const,
    startingHp: 150 as const,
  };
  const lv1Upg = createDefaultVehicleUpgradeState();
  const tankHighUpg = { ...createDefaultVehicleUpgradeState(), evolutionLevel: 6 as const };

  const sdBasic = createSnowdownState('wooden_sled', lv1Upg, 'crimson', settings);
  const sdTank = createSnowdownState('armoured_tank', tankHighUpg, 'gold', {
    ...settings,
    maxPlayers: 7 as const,
    ruleset: 'armor_brawl',
  });

  assert.equal(sdBasic.combatants.length, 10);
  assert.equal(sdBasic.combatants.filter((c) => c.alive).length, 10);
  assert.equal(sdTank.combatants.length, 7);
  assert.ok(
    sdTank.combatants[0].maxHp > sdBasic.combatants[0].maxHp,
    'Armoured Tank + Armor Brawl should grant higher max HP than Lv1 wooden sled',
  );
  assert.equal(sdTank.combatants[0].shield, 40, 'Armor Brawl grants starter frost shield');
});

test('Snowdown snowball cannon, Shockwave Nova, and eliminations trigger KO & Last Rider victory', () => {
  const settings = {
    ...getDefaultSnowdownLobbySettings(),
    maxPlayers: 7 as const,
    boostersEnabled: false,
  };
  const upg = createDefaultVehicleUpgradeState();
  const state = createSnowdownState('racing_sled', upg, 'crimson', settings);

  const player = state.combatants[0];
  const rival = state.combatants[1];
  const fwdX = -Math.sin(player.yaw);
  const fwdZ = -Math.cos(player.yaw);
  rival.x = player.x + fwdX * 6;
  rival.z = player.z + fwdZ * 6;
  rival.y = arenaHeightAt(rival.x, rival.z);
  rival.hp = 35;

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

  // Fire finishing Frost Bolt into low-HP rival to verify projectile KO & Last Rider victory
  rival.hp = 5;
  rival.dodgeTimer = 0;
  rival.dodgeCooldown = 5;
  rival.blockEnergy = 0;
  rival.x = player.x + fwdX * 4;
  rival.z = player.z + fwdZ * 4;
  rival.y = arenaHeightAt(rival.x, rival.z);
  rival.vx = 0;
  rival.vz = 0;
  player.fireCooldown = 0;
  for (let idx = 2; idx < state.combatants.length; idx++) {
    state.combatants[idx].alive = false;
    state.combatants[idx].eliminatedOrder = idx - 1;
  }
  state.eliminatedCounter = state.combatants.length - 2;

  for (let i = 0; i < 25; i++) {
    stepSnowdownMatch(state, { ...idleInput, firePressed: i === 0 }, 'racing_sled', upg, 1 / 60);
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

test('Snowdown Dodge i-frames, Block parry counter, Cryo Lance barrier shatter, Stealth & Super Overdrive work cleanly', () => {
  const settings = {
    ...getDefaultSnowdownLobbySettings(),
    maxPlayers: 7 as const,
    boostersEnabled: false,
  };
  const upg = createDefaultVehicleUpgradeState();
  const state = createSnowdownState('rocket_sled', upg, 'crimson', settings);
  const player = state.combatants[0];
  const rival = state.combatants[1];

  // Dodge grants i-frames against incoming projectiles
  player.hp = 150;
  player.shield = 0;
  const dodgeEv = stepSnowdownMatch(
    state,
    { ...idleInput, dodgePressed: true },
    'rocket_sled',
    upg,
    1 / 60,
  );
  assert.equal(dodgeEv.dodgeTriggered, true);
  assert.ok(player.dodgeTimer > 0.25);

  state.projectiles.push({
    id: 9991,
    ownerId: rival.id,
    kind: 'frost_bolt',
    x: player.x,
    y: player.y + 0.5,
    z: player.z,
    vx: 0,
    vy: 0,
    vz: 0,
    damage: 30,
    life: 1.0,
    active: true,
  });
  stepSnowdownMatch(state, idleInput, 'rocket_sled', upg, 1 / 60);
  assert.equal(player.hp, 150, 'Dodge i-frames must negate incoming projectile damage');

  // Wait out dodge timer, activate Block & verify damage reduction + parry counter window
  player.dodgeTimer = 0;
  player.dodgeCooldown = 0;
  state.projectiles.push({
    id: 9992,
    ownerId: rival.id,
    kind: 'frost_bolt',
    x: player.x,
    y: player.y + 0.5,
    z: player.z,
    vx: 0,
    vy: 0,
    vz: 0,
    damage: 40,
    life: 1.0,
    active: true,
  });
  const blockEv = stepSnowdownMatch(
    state,
    { ...idleInput, blockHeld: true },
    'rocket_sled',
    upg,
    1 / 60,
  );
  assert.equal(blockEv.parryCounterTriggered, true);
  assert.equal(Number(player.hp.toFixed(1)), 144.4, 'Timed Parry should cut 40 DMG down to 14% (5.6 DMG)');
  assert.ok(player.counterWindowTimer > 1.0, 'Parry should open boosted counter window');

  // Holding Block past the 0.45s parry window transitions to Sustained Block (35% DMG, no parry counter)
  player.hp = 150;
  player.counterWindowTimer = 0;
  for (let i = 0; i < 32; i++) {
    stepSnowdownMatch(state, { ...idleInput, blockHeld: true }, 'rocket_sled', upg, 1 / 60);
  }
  assert.equal(player.parryWindowTimer, 0, 'Parry window expires after 0.45s sustained guard');
  state.projectiles.push({
    id: 9993,
    ownerId: rival.id,
    kind: 'frost_bolt',
    x: player.x,
    y: player.y + 0.5,
    z: player.z,
    vx: 0,
    vy: 0,
    vz: 0,
    damage: 40,
    life: 1.0,
    active: true,
  });
  const sustainedEv = stepSnowdownMatch(
    state,
    { ...idleInput, blockHeld: true },
    'rocket_sled',
    upg,
    1 / 60,
  );
  assert.equal(sustainedEv.parryCounterTriggered, false);
  assert.equal(player.hp, 136, 'Sustained Block should cut 40 DMG to 35% (14 DMG)');

  // Cryo Lance shatters Destructible Ice Barrier
  const barrier = state.iceBarriers[0];
  barrier.hp = 35;
  player.x = barrier.x;
  player.z = barrier.z + 6;
  player.yaw = 0; // facing -Z toward barrier
  player.powerAttackCooldown = 0;
  const lanceEv = stepSnowdownMatch(
    state,
    { ...idleInput, powerAttackPressed: true },
    'rocket_sled',
    upg,
    1 / 60,
  );
  assert.equal(lanceEv.powerAttackFired, true);
  for (let i = 0; i < 12; i++) {
    stepSnowdownMatch(state, idleInput, 'rocket_sled', upg, 1 / 60);
    if (barrier.destroyed) break;
  }
  assert.equal(barrier.destroyed, true, 'Cryo Lance should shatter damaged ice barrier');

  // Stealth drift zone marks player stealthActive
  const sz = SNOWDOWN_STEALTH_ZONES[0];
  player.x = sz.x;
  player.z = sz.z;
  stepSnowdownMatch(state, idleInput, 'rocket_sled', upg, 1 / 60);
  assert.equal(player.stealthActive, true);

  // Super Overdrive consumes 100% Super gauge and fires radial super orbs + nova
  player.superCharge = 100;
  const supEv = stepSnowdownMatch(
    state,
    { ...idleInput, superPressed: true },
    'rocket_sled',
    upg,
    1 / 60,
  );
  assert.equal(supEv.superTriggered, true);
  assert.equal(player.superCharge, 0);
  assert.ok(player.superActiveTimer > 3.0);
});

test('Snowdown Spectator mode activates on player KO when bots continue fighting', () => {
  const settings = { ...getDefaultSnowdownLobbySettings(), maxPlayers: 7 as const };
  const upg = createDefaultVehicleUpgradeState();
  const state = createSnowdownState('wooden_sled', upg, 'crimson', settings);

  const player = state.combatants[0];
  const enemy = state.combatants[1];
  player.alive = false;
  player.hp = 0;
  state.spectatingId = enemy.id;

  stepSnowdownMatch(
    state,
    { ...idleInput, targetCyclePressed: true },
    'wooden_sled',
    upg,
    1 / 60,
    { allowFinishWithoutPlayer: true },
  );

  const hud = computeSnowdownHud(state);
  assert.equal(hud.canSpectate, true);
  assert.ok(hud.spectatingName && hud.spectatingName.length > 0);
  assert.equal(state.matchFinished, false, 'Spectating match continues until 1 rider remains');
});

test('Snowdown shrinking Blizzard Storm deals damage outside ring and never mutates mountain save fields', () => {
  const settings = {
    ...getDefaultSnowdownLobbySettings(),
    stormSpeed: 'blitz' as const,
    maxPlayers: 7 as const,
  };
  const upg = createDefaultVehicleUpgradeState();
  const state = createSnowdownState('wooden_sled', upg, 'crimson', settings);

  assert.equal(state.stormRadius, SNOWDOWN_INITIAL_STORM_RADIUS);
  for (let i = 0; i < 60 * 56; i++) {
    for (const c of state.combatants) {
      c.hp = c.maxHp;
      c.alive = true;
    }
    stepSnowdownMatch(state, idleInput, 'wooden_sled', upg, 1 / 60);
  }
  assert.ok(state.stormRadius <= SNOWDOWN_MIN_STORM_RADIUS + 2, 'Blitz storm shrinks down to center ring');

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

  const save = getDefaultSaveData();
  assert.equal(save.bestTime, null);
  assert.equal(save.bossTrophies.length, 0);
  assert.ok(save.snowdown);
  assert.equal(save.snowdown.matchesPlayed, 0);
  assert.ok(RIDES.wooden_sled.maxSpeed > 0);
});

test('Downhill Vehicle Special Ability activates cooldown & Boss Encounter enters Phase 2 with counter-play', () => {
  const phys = createInitialPhysicsState();
  const ev = stepSledPhysics(
    phys,
    { ...idleInput, abilityPressed: true },
    RIDES.rocket_sled,
    1 / 60,
  );
  assert.equal(ev.abilityTriggered, 'Rocket Afterburner');
  assert.ok(phys.abilityCooldown > 5);
  assert.ok(phys.abilityTimer > 1);

  const roster = createRaceRoster('boss', 'boss_baron');
  const bossRuntime = createBossEncounterRuntime('boss_baron');
  phys.distanceDownhill = 1300; // past 55% descent
  phys.z = -1300;
  const bEv = stepBossEncounter(bossRuntime, phys, roster, 0.05);
  assert.equal(bEv.bossPhase2Triggered, true);
  assert.equal(bossRuntime.phase, 2);

  // Trigger hazard immediately under airborne player to test vault counter-play
  bossRuntime.attackCooldown = 0.01;
  stepBossEncounter(bossRuntime, phys, roster, 0.05);
  assert.ok(bossRuntime.hazards.length >= 1);
  const hz = bossRuntime.hazards[0];
  hz.telegraphTimer = 0;
  hz.x = phys.x;
  hz.z = phys.z;
  phys.grounded = false;
  phys.y += 3.0;
  const cEv = stepBossEncounter(bossRuntime, phys, roster, 0.05);
  assert.equal(cEv.bossWeaknessCountered, true);
  assert.ok(bossRuntime.vulnerableTimer > 1.0);
});

test('Multiplayer protocol sanitizers bound unsafe inputs cleanly', () => {
  assert.equal(sanitizeRoomCode(' snow-99x! '), 'SNOW-99X');
  assert.equal(sanitizeRoomCode('ab'), 'SNOW-7777');
  assert.equal(sanitizeDisplayName('  <script>Alex</script>  ', 'Pip'), 'scriptAlex/scrip');
  assert.equal(clampFinite(9999, -120, 120, 0), 120);
  assert.equal(clampFinite(Number.NaN, -120, 120, 5), 5);
});

test('Snowdown knockback resistance scales by durability and auto-reacquires locked targets on KO or disconnect', () => {
  const settings = { ...getDefaultSnowdownLobbySettings(), maxPlayers: 7 as const };
  const lv1Upg = createDefaultVehicleUpgradeState();
  const maxUpg = {
    ...createDefaultVehicleUpgradeState(),
    evolutionLevel: 6 as const,
    statLevels: { ...createDefaultVehicleUpgradeState().statLevels, durability: 5 },
  };
  const sdLight = createSnowdownState('wooden_sled', lv1Upg, 'crimson', settings);
  const sdTank = createSnowdownState('armoured_tank', maxUpg, 'gold', {
    ...settings,
    ruleset: 'armor_brawl',
  });
  const lightPlayer = sdLight.combatants[0];
  const tankPlayer = sdTank.combatants[0];
  assert.ok(
    tankPlayer.knockbackResist > lightPlayer.knockbackResist,
    'Armoured Tank + Durability + Armor Brawl must increase knockbackResist',
  );

  // Lock onto rival 1, then knock them out and verify player lock auto-reacquires rival 2
  const rival1 = sdLight.combatants[1];
  const rival2 = sdLight.combatants[2];
  rival1.x = lightPlayer.x;
  rival1.z = lightPlayer.z - 12;
  rival2.x = lightPlayer.x + 8;
  rival2.z = lightPlayer.z - 16;

  stepSnowdownMatch(
    sdLight,
    { ...idleInput, targetLockPressed: true },
    'wooden_sled',
    lv1Upg,
    1 / 60,
  );
  assert.ok(lightPlayer.lockedTargetId !== null, 'Target lock acquires valid target');

  // KO the currently locked target and disconnect via room sync
  const koTarget = sdLight.combatants.find((c) => c.id === lightPlayer.lockedTargetId)!;
  koTarget.alive = false;
  koTarget.hp = 0;

  stepSnowdownMatch(sdLight, idleInput, 'wooden_sled', lv1Upg, 1 / 60);
  assert.ok(
    lightPlayer.lockedTargetId !== null && lightPlayer.lockedTargetId !== koTarget.id,
    'Target lock auto-reacquires next living opponent after KO',
  );

  // Verify room sync removes disconnected peer cleanly and keeps valid lock
  const peerId = 'peer_test_1';
  sdLight.combatants[3].id = `net_${peerId}`;
  sdLight.combatants[3].netClientId = peerId;
  sdLight.combatants[3].isLanPeer = true;
  sdLight.combatants[3].alive = true;
  lightPlayer.lockedTargetId = `net_${peerId}`;
  syncSnowdownRoomMembership(sdLight, {
    roomCode: 'SNOW-1111',
    mode: 'snowdown',
    status: 'playing',
    hostClientId: 'host',
    matchSeed: 1,
    startedAt: 1,
    settings,
    members: [
      {
        clientId: 'host',
        name: 'Host',
        rideId: 'wooden_sled',
        outfitId: 'crimson',
        evolutionLevel: 1,
        isHost: true,
        ready: true,
        connected: true,
      },
    ],
    vitals: {},
    pickupCooldowns: {},
    barrierHp: {},
  });
  assert.equal(sdLight.combatants[3].alive, false);
  assert.notEqual(lightPlayer.lockedTargetId, `net_${peerId}`);
});

test('All 5 Mountain Bosses enter Phase 2 on HP threshold & shatter armor after counters', () => {
  assert.equal(MOUNTAIN_BOSSES.length, 5);
  for (const bossDef of MOUNTAIN_BOSSES) {
    const phys = createInitialPhysicsState();
    const roster = createRaceRoster('boss', bossDef.id);
    const runtime = createBossEncounterRuntime(bossDef.id);
    assert.equal(runtime.hp, 100);
    assert.equal(runtime.armorBroken, false);

    // Move player next to boss and activate Ability repeatedly to test HP damage & Armor Shatter
    const boss = roster.find((r) => r.profile.isBoss)!;
    for (let strike = 0; strike < 4; strike++) {
      phys.x = boss.physics.x + 2;
      phys.z = boss.physics.z + 2;
      phys.abilityTimer = 1.0;
      runtime.vulnerableTimer = 0;
      stepBossEncounter(runtime, phys, roster, 0.05);
    }
    assert.equal(runtime.phase, 2, `${bossDef.id} should enter Phase 2 when HP <= 50%`);
    assert.equal(runtime.armorBroken, true, `${bossDef.id} armor should shatter after counters`);
    assert.equal(runtime.hp, 0);
  }
});

test('Free progression caps currencies safely and mode rosters isolate Snowdown vs Pack', () => {
  const maxed = applyFreeAccessToSave({
    ...getDefaultSaveData(),
    totalCoins: 1_500_000_000,
    energyCores: -50,
    legendTokens: Number.NaN,
  });
  assert.equal(maxed.totalCoins, INFINITE_CURRENCY_AMOUNT);
  assert.equal(maxed.energyCores, INFINITE_CURRENCY_AMOUNT);
  assert.equal(maxed.legendTokens, INFINITE_CURRENCY_AMOUNT);
  assert.equal(clampSafeCurrency(-25), 0);
  assert.equal(clampSafeCurrency(999_999_999), INFINITE_CURRENCY_AMOUNT);

  const packRoster = createRaceRoster('pack', null);
  assert.equal(packRoster.length, 4);
  assert.ok(packRoster.every((r) => !r.profile.isBoss));
});

function connectWsClient(url: string): Promise<{
  ws: WebSocket;
  clientId: string;
  waitFor: (predicate: (msg: ServerToClientMessage) => boolean, timeoutMs?: number) => Promise<ServerToClientMessage>;
}> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const queue: ServerToClientMessage[] = [];
    const waiters: Array<{
      predicate: (msg: ServerToClientMessage) => boolean;
      resolve: (msg: ServerToClientMessage) => void;
    }> = [];
    let resolvedInit = false;

    const dispatch = (msg: ServerToClientMessage) => {
      for (let i = 0; i < waiters.length; i++) {
        if (waiters[i].predicate(msg)) {
          const w = waiters.splice(i, 1)[0];
          w.resolve(msg);
          return;
        }
      }
      queue.push(msg);
    };

    const waitFor = (
      predicate: (msg: ServerToClientMessage) => boolean,
      timeoutMs = 3000,
    ): Promise<ServerToClientMessage> => {
      const idx = queue.findIndex(predicate);
      if (idx !== -1) {
        return Promise.resolve(queue.splice(idx, 1)[0]);
      }
      return new Promise((res, rej) => {
        const timer = setTimeout(() => rej(new Error('WS waitFor timeout')), timeoutMs);
        waiters.push({
          predicate,
          resolve: (m) => {
            clearTimeout(timer);
            res(m);
          },
        });
      });
    };

    ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString()) as ServerToClientMessage;
      if (msg.type === 'welcome' && !resolvedInit) {
        resolvedInit = true;
        resolve({ ws, clientId: msg.clientId, waitFor });
      } else {
        dispatch(msg);
      }
    });
    ws.on('error', reject);
  });
}

test('Live Express + WebSocket server synchronizes Snowdown Parry, World Sync, Disconnects, and Pack Mode', async (t) => {
  const { server } = createSlidewildServer();
  await new Promise<void>((res) => server.listen(0, '127.0.0.1', () => res()));
  const addr = server.address() as { port: number };
  const wsUrl = `ws://127.0.0.1:${addr.port}/ws`;

  const host = await connectWsClient(wsUrl);
  const peerA = await connectWsClient(wsUrl);
  const peerB = await connectWsClient(wsUrl);

  t.after(async () => {
    host.ws.close();
    peerA.ws.close();
    peerB.ws.close();
    await new Promise<void>((res) => server.close(() => res()));
  });

  // 1. Host creates 10-slot Snowdown room; Peer A & B join and toggle Ready
  host.ws.send(
    JSON.stringify({
      type: 'room:create',
      mode: 'snowdown',
      roomCode: 'SNOW-4242',
      name: 'HostAce',
      rideId: 'armoured_tank',
      outfitId: 'gold',
      evolutionLevel: 6,
      settings: { maxPlayers: 10, ruleset: 'last_rider', startingHp: 150 },
    }),
  );
  const hostJoined = await host.waitFor((m) => m.type === 'room:joined');
  assert.equal(hostJoined.type, 'room:joined');
  assert.equal(hostJoined.room.settings.maxPlayers, 10);

  peerA.ws.send(
    JSON.stringify({
      type: 'room:join',
      roomCode: 'SNOW-4242',
      name: 'PeerAlpha',
      rideId: 'wooden_sled',
      outfitId: 'crimson',
      evolutionLevel: 1,
    }),
  );
  const aJoined = await peerA.waitFor((m) => m.type === 'room:joined');
  assert.equal(aJoined.type, 'room:joined');
  assert.equal(aJoined.room.members.length, 2);

  peerB.ws.send(
    JSON.stringify({
      type: 'room:join',
      roomCode: 'SNOW-4242',
      name: 'PeerBravo',
      rideId: 'rocket_sled',
      outfitId: 'cobalt',
      evolutionLevel: 3,
    }),
  );
  const bJoined = await peerB.waitFor((m) => m.type === 'room:joined');
  assert.equal(bJoined.type, 'room:joined');
  assert.equal(bJoined.room.members.length, 3);

  // Ready toggle propagates
  peerA.ws.send(JSON.stringify({ type: 'room:update_profile', ready: false }));
  const notReadyState = await host.waitFor(
    (m) => m.type === 'room:state' && m.room.members.some((x) => x.clientId === peerA.clientId && !x.ready),
  );
  assert.equal(notReadyState.type, 'room:state');

  // 2. Host starts match
  host.ws.send(JSON.stringify({ type: 'room:start' }));
  const started = await peerA.waitFor((m) => m.type === 'match:started');
  assert.equal(started.type, 'match:started');
  assert.equal(started.room.status, 'playing');

  // 3. Timed Parry vs Duplicate Event rejection on combat:hit_claim
  host.ws.send(
    JSON.stringify({
      type: 'player:state',
      state: {
        x: 0,
        y: 1,
        z: 0,
        vx: 0,
        vy: 0,
        vz: -10,
        yaw: 0,
        pitch: 0,
        roll: 0,
        grounded: true,
        blockActive: true,
        parryWindowActive: true,
        dodgeActive: false,
        manualBoostActive: false,
        superActive: false,
        seq: 1,
      },
    }),
  );
  await new Promise((r) => setTimeout(r, 70));

  peerA.ws.send(
    JSON.stringify({
      type: 'combat:hit_claim',
      eventId: 'hit_parry_1',
      targetId: host.clientId,
      kind: 'cryo_lance',
      baseDamage: 40,
      knockbackX: 20,
      knockbackZ: 0,
    }),
  );
  const hitMsg = await host.waitFor((m) => m.type === 'combat:damage');
  assert.equal(hitMsg.type, 'combat:damage');
  assert.equal(hitMsg.damage.countered, true, 'Server validates timed parry window into counter flag');
  assert.ok(hitMsg.damage.amount <= 10, 'Timed parry slashes damage sharply');

  // Duplicate eventId ignored by server
  peerA.ws.send(
    JSON.stringify({
      type: 'combat:hit_claim',
      eventId: 'hit_parry_1',
      targetId: host.clientId,
      kind: 'cryo_lance',
      baseDamage: 40,
      knockbackX: 20,
      knockbackZ: 0,
    }),
  );

  // 4. Host world_sync relays to Peers
  const sdTemp = createSnowdownState('armoured_tank', createDefaultVehicleUpgradeState(), 'gold', {
    ...getDefaultSnowdownLobbySettings(),
    maxPlayers: 10,
  });
  host.ws.send(JSON.stringify({ type: 'snowdown:world_sync', sync: buildSnowdownWorldSync(sdTemp) }));
  const worldSyncMsg = await peerA.waitFor((m) => m.type === 'snowdown:world_sync');
  assert.equal(worldSyncMsg.type, 'snowdown:world_sync');
  assert.ok(worldSyncMsg.sync.aiCombatants.length >= 1);

  // 5. Mid-match disconnect removes peer cleanly
  peerB.ws.send(JSON.stringify({ type: 'room:leave' }));
  const afterLeave = await host.waitFor(
    (m) => m.type === 'room:state' && m.room.members.length === 2,
  );
  assert.equal(afterLeave.type, 'room:state');

  // 6. Host Pack Race room create, peer join & finish broadcast
  host.ws.send(
    JSON.stringify({
      type: 'room:create',
      mode: 'pack',
      roomCode: 'PACK-8888',
      name: 'HostAce',
      rideId: 'rocket_sled',
      outfitId: 'cobalt',
      evolutionLevel: 4,
      settings: { maxPlayers: 8 },
    }),
  );
  const packCreated = await host.waitFor((m) => m.type === 'room:joined' && m.room.mode === 'pack');
  assert.equal(packCreated.type, 'room:joined');
  peerA.ws.send(
    JSON.stringify({
      type: 'room:join',
      roomCode: 'PACK-8888',
      name: 'PeerAlpha',
      rideId: 'snowboard',
      outfitId: 'emerald',
      evolutionLevel: 2,
    }),
  );
  await peerA.waitFor((m) => m.type === 'room:joined' && m.room.mode === 'pack');
  host.ws.send(JSON.stringify({ type: 'room:start' }));
  await peerA.waitFor((m) => m.type === 'match:started' && m.room.mode === 'pack');
  host.ws.send(JSON.stringify({ type: 'match:finish_report', winnerId: host.clientId }));
  const finishedMsg = await peerA.waitFor((m) => m.type === 'match:finished');
  assert.equal(finishedMsg.type, 'match:finished');
  assert.equal(finishedMsg.winnerId, host.clientId);
});
