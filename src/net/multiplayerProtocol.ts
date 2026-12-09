export type MultiplayerMode = 'snowdown' | 'pack';

export interface NetLobbySettings {
  maxPlayers: 7 | 8 | 9 | 10;
  ruleset: 'last_rider' | 'armor_brawl' | 'frostball_frenzy';
  startingHp: 100 | 150 | 200;
  stormSpeed: 'standard' | 'blitz' | 'endurance';
  boostersEnabled: boolean;
  fairPlayStats: boolean;
}

export interface NetRoomMember {
  clientId: string;
  name: string;
  rideId: string;
  outfitId: string;
  evolutionLevel: number;
  isHost: boolean;
  ready: boolean;
  connected: boolean;
}

export interface NetCombatantTelemetry {
  clientId: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  roll: number;
  grounded: boolean;
  blockActive: boolean;
  parryWindowActive?: boolean;
  dodgeActive: boolean;
  manualBoostActive: boolean;
  superActive: boolean;
  progress?: number;
  finished?: boolean;
  elapsedTime?: number;
  seq: number;
  updatedAt: number;
}

export interface NetSnowdownAiSnapshot {
  id: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  hp: number;
  shield: number;
  alive: boolean;
  eliminations: number;
}

export interface NetSnowdownWorldSync {
  elapsedTime: number;
  stormRadius: number;
  stormPhase: number;
  aiCombatants: NetSnowdownAiSnapshot[];
}

export interface NetAuthoritativeVital {
  clientId: string;
  hp: number;
  maxHp: number;
  shield: number;
  alive: boolean;
  eliminations: number;
  damageDealt: number;
  superCharge: number;
  eliminatedOrder: number | null;
}

export interface NetCombatActionEvent {
  eventId: string;
  actorId: string;
  kind: 'snowball' | 'power_lance' | 'nova' | 'dodge' | 'block' | 'special' | 'super';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  targetId?: string | null;
  damage?: number;
}

export interface NetDamageEvent {
  eventId: string;
  targetId: string;
  attackerId: string | null;
  amount: number;
  blocked: boolean;
  countered: boolean;
  knockbackX: number;
  knockbackZ: number;
  reason: string;
}

export interface NetRoomSnapshot {
  roomCode: string;
  mode: MultiplayerMode;
  status: 'lobby' | 'playing' | 'finished';
  hostClientId: string;
  matchSeed: number;
  startedAt: number | null;
  settings: NetLobbySettings;
  members: NetRoomMember[];
  vitals: Record<string, NetAuthoritativeVital>;
  pickupCooldowns: Record<string, number>;
  barrierHp: Record<string, number>;
}

export type ClientToServerMessage =
  | {
      type: 'room:create';
      roomCode?: string;
      mode: MultiplayerMode;
      name: string;
      rideId: string;
      outfitId: string;
      evolutionLevel: number;
      settings: NetLobbySettings;
    }
  | {
      type: 'room:join';
      roomCode: string;
      name: string;
      rideId: string;
      outfitId: string;
      evolutionLevel: number;
    }
  | {
      type: 'room:update_profile';
      name?: string;
      rideId?: string;
      outfitId?: string;
      evolutionLevel?: number;
      ready?: boolean;
    }
  | {
      type: 'room:update_settings';
      settings: Partial<NetLobbySettings>;
    }
  | {
      type: 'room:start';
    }
  | {
      type: 'room:leave';
    }
  | {
      type: 'player:state';
      state: Omit<NetCombatantTelemetry, 'clientId' | 'updatedAt'>;
    }
  | {
      type: 'combat:action';
      action: Omit<NetCombatActionEvent, 'actorId'>;
    }
  | {
      type: 'combat:hit_claim';
      eventId: string;
      targetId: string;
      amount: number;
      knockbackX: number;
      knockbackZ: number;
      reason: string;
    }
  | {
      type: 'pickup:claim';
      eventId: string;
      pickupId: string;
    }
  | {
      type: 'barrier:damage';
      eventId: string;
      barrierId: string;
      amount: number;
    }
  | {
      type: 'snowdown:world_sync';
      sync: NetSnowdownWorldSync;
    }
  | {
      type: 'match:finish_report';
      winnerId: string | null;
    }
  | {
      type: 'ping';
      t: number;
    };

export type ServerToClientMessage =
  | {
      type: 'welcome';
      clientId: string;
    }
  | {
      type: 'room:joined';
      room: NetRoomSnapshot;
    }
  | {
      type: 'room:state';
      room: NetRoomSnapshot;
    }
  | {
      type: 'room:host_migrated';
      newHostClientId: string;
      newHostName: string;
    }
  | {
      type: 'match:started';
      room: NetRoomSnapshot;
    }
  | {
      type: 'players:telemetry';
      telemetry: Record<string, NetCombatantTelemetry>;
    }
  | {
      type: 'combat:action';
      action: NetCombatActionEvent;
    }
  | {
      type: 'combat:damage';
      damage: NetDamageEvent;
      vitals: Record<string, NetAuthoritativeVital>;
      eliminatedName: string | null;
    }
  | {
      type: 'pickup:claimed';
      pickupId: string;
      claimerId: string;
      cooldownUntil: number;
    }
  | {
      type: 'barrier:updated';
      barrierId: string;
      hp: number;
    }
  | {
      type: 'snowdown:world_sync';
      sync: NetSnowdownWorldSync;
    }
  | {
      type: 'match:finished';
      room: NetRoomSnapshot;
      winnerId: string | null;
    }
  | {
      type: 'room:error';
      code: string;
      message: string;
    }
  | {
      type: 'pong';
      t: number;
      serverTime: number;
    };

export function sanitizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return 'SNOW-7777';
  const cleaned = raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 12);
  return cleaned.length >= 4 ? cleaned : 'SNOW-7777';
}

export function sanitizeDisplayName(raw: unknown, fallback = 'Rider'): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .replace(/[<>`"'\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 16);
  return cleaned || fallback;
}

export function clampFinite(val: unknown, min: number, max: number, fallback = 0): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}
