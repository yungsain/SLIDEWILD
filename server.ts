import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocket, WebSocketServer } from 'ws';
import {
  clampFinite,
  sanitizeDisplayName,
  sanitizeRoomCode,
  type ClientToServerMessage,
  type MultiplayerMode,
  type NetAuthoritativeVital,
  type NetCombatantTelemetry,
  type NetLobbySettings,
  type NetRoomMember,
  type NetRoomSnapshot,
  type ServerToClientMessage,
} from './src/net/multiplayerProtocol.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const VALID_RIDES = new Set([
  'wooden_sled',
  'racing_sled',
  'snow_tube',
  'snowboard',
  'rocket_sled',
  'jet_snowmobile',
  'hover_glider',
  'ice_drifter',
  'spring_jumper',
  'sawblade_carver',
  'armoured_tank',
  'anti_grav_pod',
]);

const VALID_OUTFITS = new Set(['crimson', 'cobalt', 'emerald', 'gold']);
const VALID_RULESETS = new Set(['last_rider', 'armor_brawl', 'frostball_frenzy']);
const VALID_STORM_SPEEDS = new Set(['standard', 'blitz', 'endurance']);

interface ConnectedClient {
  id: string;
  ws: WebSocket;
  roomCode: string | null;
  msgWindowStart: number;
  msgCount: number;
  lastHitAt: number;
}

interface ServerRoom {
  roomCode: string;
  mode: MultiplayerMode;
  status: 'lobby' | 'playing' | 'finished';
  hostClientId: string;
  matchSeed: number;
  startedAt: number | null;
  settings: NetLobbySettings;
  members: Map<string, NetRoomMember>;
  telemetry: Map<string, NetCombatantTelemetry>;
  blockStartedAt: Map<string, number>;
  vitals: Map<string, NetAuthoritativeVital>;
  pickupCooldowns: Map<string, number>;
  barrierHp: Map<string, number>;
  processedEvents: Set<string>;
  eliminatedCounter: number;
  telemetryDirty: boolean;
  lastEmptyAt: number | null;
}

const DEFAULT_SETTINGS: NetLobbySettings = {
  maxPlayers: 8,
  ruleset: 'last_rider',
  startingHp: 150,
  stormSpeed: 'standard',
  boostersEnabled: true,
  fairPlayStats: false,
};

function sanitizeSettings(raw?: Partial<NetLobbySettings>): NetLobbySettings {
  const maxP = raw?.maxPlayers;
  const maxPlayers: 7 | 8 | 9 | 10 =
    maxP === 7 || maxP === 8 || maxP === 9 || maxP === 10 ? maxP : 8;
  const hpRaw = raw?.startingHp;
  const startingHp: 100 | 150 | 200 =
    hpRaw === 100 || hpRaw === 150 || hpRaw === 200 ? hpRaw : 150;
  const ruleset =
    typeof raw?.ruleset === 'string' && VALID_RULESETS.has(raw.ruleset)
      ? (raw.ruleset as NetLobbySettings['ruleset'])
      : 'last_rider';
  const stormSpeed =
    typeof raw?.stormSpeed === 'string' && VALID_STORM_SPEEDS.has(raw.stormSpeed)
      ? (raw.stormSpeed as NetLobbySettings['stormSpeed'])
      : 'standard';

  return {
    maxPlayers,
    ruleset,
    startingHp,
    stormSpeed,
    boostersEnabled: typeof raw?.boostersEnabled === 'boolean' ? raw.boostersEnabled : true,
    fairPlayStats: typeof raw?.fairPlayStats === 'boolean' ? raw.fairPlayStats : false,
  };
}

function getLocalLanUrls(): string[] {
  const urls: string[] = [];
  const ifaces = os.networkInterfaces();
  for (const entries of Object.values(ifaces)) {
    if (!entries) continue;
    for (const entry of entries) {
      if (entry.family === 'IPv4' && !entry.internal) {
        urls.push(`http://${entry.address}:${PORT}`);
      }
    }
  }
  return urls;
}

function randomId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function generateRoomCode(): string {
  const num = Math.floor(1000 + Math.random() * 8999);
  return `SNOW-${num}`;
}

export function createSlidewildServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  const clients = new Map<string, ConnectedClient>();
  const rooms = new Map<string, ServerRoom>();

  function sendToClient(client: ConnectedClient, msg: ServerToClientMessage): void {
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(JSON.stringify(msg));
    }
  }

  function snapshotRoom(room: ServerRoom): NetRoomSnapshot {
    return {
      roomCode: room.roomCode,
      mode: room.mode,
      status: room.status,
      hostClientId: room.hostClientId,
      matchSeed: room.matchSeed,
      startedAt: room.startedAt,
      settings: room.settings,
      members: Array.from(room.members.values()),
      vitals: Object.fromEntries(room.vitals.entries()),
      pickupCooldowns: Object.fromEntries(room.pickupCooldowns.entries()),
      barrierHp: Object.fromEntries(room.barrierHp.entries()),
    };
  }

  function broadcastToRoom(room: ServerRoom, msg: ServerToClientMessage, excludeId?: string): void {
    const payload = JSON.stringify(msg);
    for (const memberId of room.members.keys()) {
      if (excludeId && memberId === excludeId) continue;
      const client = clients.get(memberId);
      if (client && client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(payload);
      }
    }
  }

  function initRoomMatchState(room: ServerRoom): void {
    room.vitals.clear();
    room.pickupCooldowns.clear();
    room.barrierHp.clear();
    room.processedEvents.clear();
    room.eliminatedCounter = 0;

    const ruleMult = room.settings.ruleset === 'armor_brawl' ? 1.35 : 1.0;
    const baseHp = Math.round(room.settings.startingHp * ruleMult);
    const starterShield = room.settings.ruleset === 'armor_brawl' ? 40 : 0;

    for (const member of room.members.values()) {
      room.vitals.set(member.clientId, {
        clientId: member.clientId,
        hp: baseHp,
        maxHp: baseHp,
        shield: starterShield,
        alive: true,
        eliminations: 0,
        damageDealt: 0,
        superCharge: 0,
        eliminatedOrder: null,
      });
    }

    for (let i = 1; i <= 8; i++) {
      room.barrierHp.set(`ib_${i}`, 80);
    }
  }

  function removeClientFromRoom(client: ConnectedClient): void {
    if (!client.roomCode) return;
    const room = rooms.get(client.roomCode);
    client.roomCode = null;
    if (!room) return;

    room.members.delete(client.id);
    room.telemetry.delete(client.id);
    room.blockStartedAt.delete(client.id);

    if (room.members.size === 0) {
      room.lastEmptyAt = Date.now();
      rooms.delete(room.roomCode);
      return;
    }

    if (room.hostClientId === client.id) {
      const nextHost = room.members.values().next().value as NetRoomMember | undefined;
      if (nextHost) {
        room.hostClientId = nextHost.clientId;
        nextHost.isHost = true;
        broadcastToRoom(room, {
          type: 'room:host_migrated',
          newHostClientId: nextHost.clientId,
          newHostName: nextHost.name,
        });
      }
    }

    broadcastToRoom(room, {
      type: 'room:state',
      room: snapshotRoom(room),
    });
  }

  // REST Health & Network Discovery Endpoints
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      rooms: rooms.size,
      clients: clients.size,
      uptimeSec: Math.round(process.uptime()),
    });
  });

  app.get('/api/network-info', (req, res) => {
    const lanUrls = getLocalLanUrls();
    const hostHeader = typeof req.headers.host === 'string' ? req.headers.host : `localhost:${PORT}`;
    const proto =
      req.headers['x-forwarded-proto'] === 'https' || req.secure ? 'https' : 'http';
    res.json({
      port: PORT,
      originUrl: `${proto}://${hostHeader}`,
      lanUrls,
      activeRooms: Array.from(rooms.values()).map((r) => ({
        roomCode: r.roomCode,
        mode: r.mode,
        status: r.status,
        players: r.members.size,
        maxPlayers: r.settings.maxPlayers,
      })),
    });
  });

  const server = http.createServer(app);
  const allowedOrigins = new Set(
    (process.env.WS_ALLOWED_ORIGINS ?? '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  );
  const wss = new WebSocketServer({ noServer: true, maxPayload: 8192, perMessageDeflate: false });

  server.on('upgrade', (req, socket, head) => {
    const originHeader = req.headers.origin;
    if (typeof originHeader === 'string') {
      try {
        const origin = new URL(originHeader).origin;
        const requestOrigin = `https://${req.headers.host}`;
        const requestHttpOrigin = `http://${req.headers.host}`;
        if (!allowedOrigins.has(origin) && origin !== requestOrigin && origin !== requestHttpOrigin) {
          socket.write('HTTP/1.1 403 Forbidden\\r\\nConnection: close\\r\\n\\r\\n');
          socket.destroy();
          return;
        }
      } catch {
        socket.destroy();
        return;
      }
    }
    let pathname = '/';
    try {
      pathname = new URL(req.url || '/', 'http://localhost').pathname;
    } catch {
      socket.destroy();
      return;
    }
    if (pathname === '/ws') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on('connection', (ws) => {
    ws.on('error', () => {
      // Ignore transient client socket resets
    });
    const clientId = randomId('p');
    const client: ConnectedClient = {
      id: clientId,
      ws,
      roomCode: null,
      msgWindowStart: Date.now(),
      msgCount: 0,
      lastHitAt: 0,
    };
    clients.set(clientId, client);
    sendToClient(client, { type: 'welcome', clientId });

    ws.on('message', (rawBuf) => {
      const now = Date.now();
      if (now - client.msgWindowStart > 1000) {
        client.msgWindowStart = now;
        client.msgCount = 0;
      }
      client.msgCount += 1;
      if (client.msgCount > 80) {
        return; // Rate-limit burst protection
      }

      let msg: ClientToServerMessage;
      try {
        const str = typeof rawBuf === 'string' ? rawBuf : rawBuf.toString('utf8');
        if (str.length > 8192) return;
        msg = JSON.parse(str) as ClientToServerMessage;
      } catch {
        return;
      }

      if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return;

      if (msg.type === 'ping') {
        sendToClient(client, { type: 'pong', t: Number(msg.t) || now, serverTime: now });
        return;
      }

      if (msg.type === 'room:create') {
        removeClientFromRoom(client);
        const requestedCode = msg.roomCode ? sanitizeRoomCode(msg.roomCode) : generateRoomCode();
        const code = rooms.has(requestedCode) ? generateRoomCode() : requestedCode;
        const mode: MultiplayerMode = msg.mode === 'pack' ? 'pack' : 'snowdown';
        const rideId = VALID_RIDES.has(msg.rideId) ? msg.rideId : 'wooden_sled';
        const outfitId = VALID_OUTFITS.has(msg.outfitId) ? msg.outfitId : 'crimson';
        const evo = Math.round(clampFinite(msg.evolutionLevel, 1, 6, 1));
        const member: NetRoomMember = {
          clientId,
          name: sanitizeDisplayName(msg.name, 'Host Rider'),
          rideId,
          outfitId,
          evolutionLevel: evo,
          isHost: true,
          ready: true,
          connected: true,
        };
        const room: ServerRoom = {
          roomCode: code,
          mode,
          status: 'lobby',
          hostClientId: clientId,
          matchSeed: Math.floor(Math.random() * 1_000_000),
          startedAt: null,
          settings: sanitizeSettings(msg.settings ?? DEFAULT_SETTINGS),
          members: new Map([[clientId, member]]),
          telemetry: new Map(),
          blockStartedAt: new Map(),
          vitals: new Map(),
          pickupCooldowns: new Map(),
          barrierHp: new Map(),
          processedEvents: new Set(),
          eliminatedCounter: 0,
          telemetryDirty: false,
          lastEmptyAt: null,
        };
        rooms.set(code, room);
        client.roomCode = code;
        sendToClient(client, { type: 'room:joined', room: snapshotRoom(room) });
        return;
      }

      if (msg.type === 'room:join') {
        const code = sanitizeRoomCode(msg.roomCode);
        const room = rooms.get(code);
        if (!room) {
          sendToClient(client, {
            type: 'room:error',
            code: 'ROOM_NOT_FOUND',
            message: `Room ${code} not found on this host. Check the code or host match first.`,
          });
          return;
        }
        if (room.members.size >= room.settings.maxPlayers && !room.members.has(clientId)) {
          sendToClient(client, {
            type: 'room:error',
            code: 'ROOM_FULL',
            message: `Room ${code} is full (${room.settings.maxPlayers}/${room.settings.maxPlayers}).`,
          });
          return;
        }
        removeClientFromRoom(client);
        const rideId = VALID_RIDES.has(msg.rideId) ? msg.rideId : 'wooden_sled';
        const outfitId = VALID_OUTFITS.has(msg.outfitId) ? msg.outfitId : 'crimson';
        const evo = Math.round(clampFinite(msg.evolutionLevel, 1, 6, 1));
        const member: NetRoomMember = {
          clientId,
          name: sanitizeDisplayName(msg.name, `Rider ${room.members.size + 1}`),
          rideId,
          outfitId,
          evolutionLevel: evo,
          isHost: room.hostClientId === clientId,
          ready: true,
          connected: true,
        };
        room.members.set(clientId, member);
        client.roomCode = code;

        if (room.status === 'playing' && !room.vitals.has(clientId)) {
          const ruleMult = room.settings.ruleset === 'armor_brawl' ? 1.35 : 1.0;
          const maxHp = Math.round(room.settings.startingHp * ruleMult);
          room.vitals.set(clientId, {
            clientId,
            hp: maxHp,
            maxHp,
            shield: room.settings.ruleset === 'armor_brawl' ? 40 : 0,
            alive: true,
            eliminations: 0,
            damageDealt: 0,
            superCharge: 0,
            eliminatedOrder: null,
          });
        }

        const snap = snapshotRoom(room);
        sendToClient(client, { type: 'room:joined', room: snap });
        broadcastToRoom(room, { type: 'room:state', room: snap }, clientId);
        return;
      }

      if (msg.type === 'room:leave') {
        removeClientFromRoom(client);
        return;
      }

      const room = client.roomCode ? rooms.get(client.roomCode) : undefined;
      if (!room) return;

      if (msg.type === 'room:update_profile') {
        const member = room.members.get(clientId);
        if (!member) return;
        if (msg.name !== undefined) member.name = sanitizeDisplayName(msg.name, member.name);
        if (msg.rideId !== undefined && VALID_RIDES.has(msg.rideId)) member.rideId = msg.rideId;
        if (msg.outfitId !== undefined && VALID_OUTFITS.has(msg.outfitId)) member.outfitId = msg.outfitId;
        if (msg.evolutionLevel !== undefined) {
          member.evolutionLevel = Math.round(clampFinite(msg.evolutionLevel, 1, 6, member.evolutionLevel));
        }
        if (typeof msg.ready === 'boolean') member.ready = msg.ready;
        broadcastToRoom(room, { type: 'room:state', room: snapshotRoom(room) });
        return;
      }

      if (msg.type === 'room:update_settings') {
        if (room.hostClientId !== clientId || room.status !== 'lobby') return;
        room.settings = sanitizeSettings({ ...room.settings, ...msg.settings });
        broadcastToRoom(room, { type: 'room:state', room: snapshotRoom(room) });
        return;
      }

      if (msg.type === 'room:start') {
        if (room.hostClientId !== clientId) return;
        room.status = 'playing';
        room.startedAt = Date.now();
        room.matchSeed = Math.floor(Math.random() * 1_000_000);
        initRoomMatchState(room);
        broadcastToRoom(room, { type: 'match:started', room: snapshotRoom(room) });
        return;
      }

      if (msg.type === 'player:state') {
        const st = msg.state;
        if (!st || typeof st !== 'object') return;
        const prev = room.telemetry.get(clientId);
        const seq = Math.round(clampFinite(st.seq, 0, 1_000_000_000, 0));
        if (prev && seq < prev.seq) return;
        const blockNow = Boolean(st.blockActive);
        if (blockNow && !prev?.blockActive) {
          room.blockStartedAt.set(clientId, now);
        } else if (!blockNow) {
          room.blockStartedAt.delete(clientId);
        }
        room.telemetry.set(clientId, {
          clientId,
          x: clampFinite(st.x, -400, 400, 0),
          y: clampFinite(st.y, -500, 600, 0),
          z: clampFinite(st.z, -2600, 300, 0),
          vx: clampFinite(st.vx, -120, 120, 0),
          vy: clampFinite(st.vy, -120, 120, 0),
          vz: clampFinite(st.vz, -120, 120, 0),
          yaw: clampFinite(st.yaw, -100, 100, 0),
          pitch: clampFinite(st.pitch, -100, 100, 0),
          roll: clampFinite(st.roll, -100, 100, 0),
          grounded: Boolean(st.grounded),
          blockActive: blockNow,
          parryWindowActive: Boolean(st.parryWindowActive),
          dodgeActive: Boolean(st.dodgeActive),
          manualBoostActive: Boolean(st.manualBoostActive),
          superActive: Boolean(st.superActive),
          progress: st.progress !== undefined ? clampFinite(st.progress, 0, 1, 0) : undefined,
          finished: typeof st.finished === 'boolean' ? st.finished : undefined,
          elapsedTime: st.elapsedTime !== undefined ? clampFinite(st.elapsedTime, 0, 3600, 0) : undefined,
          seq,
          updatedAt: now,
        });
        room.telemetryDirty = true;
        return;
      }

      if (msg.type === 'combat:action') {
        const a = msg.action;
        if (!a || typeof a.eventId !== 'string') return;
        const eventId = a.eventId.slice(0, 48);
        if (room.processedEvents.has(eventId)) return;
        room.processedEvents.add(eventId);
        if (room.processedEvents.size > 1500) {
          room.processedEvents.clear();
        }
        const allowedKinds = new Set([
          'snowball',
          'power_lance',
          'nova',
          'dodge',
          'block',
          'special',
          'super',
        ]);
        if (!allowedKinds.has(a.kind)) return;

        broadcastToRoom(
          room,
          {
            type: 'combat:action',
            action: {
              eventId,
              actorId: clientId,
              kind: a.kind,
              x: clampFinite(a.x, -300, 300, 0),
              y: clampFinite(a.y, -100, 300, 0),
              z: clampFinite(a.z, -2600, 300, 0),
              vx: clampFinite(a.vx, -120, 120, 0),
              vy: clampFinite(a.vy, -120, 120, 0),
              vz: clampFinite(a.vz, -120, 120, 0),
              yaw: clampFinite(a.yaw, -100, 100, 0),
              targetId: typeof a.targetId === 'string' ? a.targetId.slice(0, 36) : null,
              damage: a.damage !== undefined ? clampFinite(a.damage, 0, 85, 0) : undefined,
            },
          },
          clientId,
        );
        return;
      }

      if (msg.type === 'combat:hit_claim') {
        const eventId = typeof msg.eventId === 'string' ? msg.eventId.slice(0, 48) : '';
        if (!eventId || room.processedEvents.has(eventId)) return;
        if (now - client.lastHitAt < 90) return; // Prevent rapid-fire hit flooding
        client.lastHitAt = now;
        room.processedEvents.add(eventId);

        const targetVital = room.vitals.get(msg.targetId);
        const attackerVital = room.vitals.get(clientId);
        if (!targetVital || !targetVital.alive) return;
        if (attackerVital && !attackerVital.alive) return;

        const targetTele = room.telemetry.get(msg.targetId);
        if (targetTele?.dodgeActive) {
          broadcastToRoom(room, {
            type: 'combat:damage',
            damage: {
              eventId,
              targetId: msg.targetId,
              attackerId: clientId,
              amount: 0,
              blocked: false,
              countered: false,
              knockbackX: 0,
              knockbackZ: 0,
              reason: 'Dodged!',
            },
            vitals: Object.fromEntries(room.vitals.entries()),
            eliminatedName: null,
          });
          return;
        }

        let dmg = clampFinite(msg.amount, 1, 75, 18);
        const blocked = Boolean(targetTele?.blockActive);
        const blockStarted = room.blockStartedAt.get(msg.targetId) ?? 0;
        const isTimedParry =
          blocked && (Boolean(targetTele?.parryWindowActive) || (blockStarted > 0 && now - blockStarted <= 500));
        if (isTimedParry) {
          dmg = Math.round(dmg * 0.14);
        } else if (blocked) {
          dmg = Math.round(dmg * 0.35);
        }

        const targetMember = room.members.get(msg.targetId);
        const baseRideResist =
          targetMember?.rideId === 'armoured_tank'
            ? 0.34
            : targetMember?.rideId === 'sawblade_carver' || targetMember?.rideId === 'jet_snowmobile'
              ? 0.16
              : 0.08;
        const evoResist = ((targetMember?.evolutionLevel ?? 1) - 1) * 0.04;
        const rulesetResist = room.settings.ruleset === 'armor_brawl' ? 0.12 : 0;
        const knockbackResist = Math.min(0.78, baseRideResist + evoResist + rulesetResist);
        const kbFactor = Math.max(0.12, 1 - knockbackResist) * (isTimedParry ? 0.15 : blocked ? 0.4 : 1);

        let remaining = dmg;
        if (targetVital.shield > 0) {
          const absorbed = Math.min(targetVital.shield, remaining);
          targetVital.shield = Math.max(0, targetVital.shield - absorbed);
          remaining -= absorbed;
        }
        targetVital.hp = Math.max(0, targetVital.hp - remaining);

        if (attackerVital && msg.targetId !== clientId) {
          attackerVital.damageDealt += Math.round(dmg);
          attackerVital.superCharge = Math.min(100, attackerVital.superCharge + Math.round(dmg * 0.7));
        }

        let eliminatedName: string | null = null;
        if (targetVital.hp <= 0 && targetVital.alive) {
          targetVital.alive = false;
          room.eliminatedCounter += 1;
          targetVital.eliminatedOrder = room.eliminatedCounter;
          if (attackerVital && msg.targetId !== clientId) {
            attackerVital.eliminations += 1;
            attackerVital.superCharge = Math.min(100, attackerVital.superCharge + 25);
          }
          eliminatedName = targetMember?.name ?? 'Rider';
        }

        broadcastToRoom(room, {
          type: 'combat:damage',
          damage: {
            eventId,
            targetId: msg.targetId,
            attackerId: clientId,
            amount: Math.round(dmg),
            blocked,
            countered: isTimedParry,
            knockbackX: clampFinite(msg.knockbackX, -28, 28, 0) * kbFactor,
            knockbackZ: clampFinite(msg.knockbackZ, -28, 28, 0) * kbFactor,
            reason: sanitizeDisplayName(msg.reason, 'Hit'),
          },
          vitals: Object.fromEntries(room.vitals.entries()),
          eliminatedName,
        });
        return;
      }

      if (msg.type === 'pickup:claim') {
        const pickupId = typeof msg.pickupId === 'string' ? msg.pickupId.slice(0, 32) : '';
        if (!pickupId) return;
        const cdUntil = room.pickupCooldowns.get(pickupId) ?? 0;
        if (now < cdUntil) return; // Already claimed by another player
        const nextCd = now + (room.settings.ruleset === 'frostball_frenzy' ? 7000 : 11000);
        room.pickupCooldowns.set(pickupId, nextCd);
        broadcastToRoom(room, {
          type: 'pickup:claimed',
          pickupId,
          claimerId: clientId,
          cooldownUntil: nextCd,
        });
        return;
      }

      if (msg.type === 'barrier:damage') {
        const eventId = typeof msg.eventId === 'string' ? msg.eventId.slice(0, 48) : '';
        const barrierId = typeof msg.barrierId === 'string' ? msg.barrierId.slice(0, 24) : '';
        if (!eventId || !barrierId || room.processedEvents.has(eventId)) return;
        room.processedEvents.add(eventId);
        const currHp = room.barrierHp.get(barrierId) ?? 80;
        const nextHp = Math.max(0, currHp - Math.round(clampFinite(msg.amount, 1, 80, 20)));
        room.barrierHp.set(barrierId, nextHp);
        broadcastToRoom(room, {
          type: 'barrier:updated',
          barrierId,
          hp: nextHp,
        });
        return;
      }

      if (msg.type === 'snowdown:world_sync' && room.hostClientId === clientId) {
        const s = msg.sync;
        if (!s || typeof s !== 'object' || !Array.isArray(s.aiCombatants)) return;
        const aiCombatants = s.aiCombatants.slice(0, 10).map((ai) => ({
          id: typeof ai.id === 'string' ? ai.id.slice(0, 32) : 'ai',
          x: clampFinite(ai.x, -150, 150, 0),
          y: clampFinite(ai.y, -20, 80, 0),
          z: clampFinite(ai.z, -150, 150, 0),
          vx: clampFinite(ai.vx, -90, 90, 0),
          vz: clampFinite(ai.vz, -90, 90, 0),
          yaw: clampFinite(ai.yaw, -100, 100, 0),
          hp: clampFinite(ai.hp, 0, 500, 0),
          shield: clampFinite(ai.shield, 0, 200, 0),
          alive: Boolean(ai.alive),
          eliminations: Math.round(clampFinite(ai.eliminations, 0, 50, 0)),
        }));
        broadcastToRoom(
          room,
          {
            type: 'snowdown:world_sync',
            sync: {
              elapsedTime: clampFinite(s.elapsedTime, 0, 3600, 0),
              stormRadius: clampFinite(s.stormRadius, 8, 130, 104),
              stormPhase: Math.round(clampFinite(s.stormPhase, 1, 4, 1)),
              aiCombatants,
            },
          },
          clientId,
        );
        return;
      }

      if (msg.type === 'match:finish_report' && room.hostClientId === clientId) {
        room.status = 'finished';
        const snap = snapshotRoom(room);
        const winnerId = typeof msg.winnerId === 'string' ? msg.winnerId.slice(0, 48) : null;
        broadcastToRoom(room, { type: 'room:state', room: snap });
        broadcastToRoom(room, { type: 'match:finished', room: snap, winnerId });
      }
    });

    ws.on('close', () => {
      removeClientFromRoom(client);
      clients.delete(clientId);
    });
  });

  // 20 Hz Server Telemetry Broadcast Tick for active multiplayer rooms
  const tickInterval = setInterval(() => {
    for (const room of rooms.values()) {
      if (!room.telemetryDirty || room.telemetry.size === 0) continue;
      room.telemetryDirty = false;
      broadcastToRoom(room, {
        type: 'players:telemetry',
        telemetry: Object.fromEntries(room.telemetry.entries()),
      });
    }
  }, 50);

  server.on('close', () => {
    clearInterval(tickInterval);
  });

  return { app, server, wss, rooms, clients };
}

async function main() {
  const { app, server } = createSlidewildServer();

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`SLIDEWILD server listening on http://0.0.0.0:${PORT} (prod=${IS_PROD})`);
  });
}

// Start HTTP/WS server cleanly when run directly (`tsx server.ts` or `node server.ts`)
const entryPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (entryPath === __filename) {
  main().catch((err) => {
    console.error('Failed to start SLIDEWILD server:', err);
    process.exit(1);
  });
}
