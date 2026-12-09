import type {
  ClientToServerMessage,
  MultiplayerMode,
  NetCombatActionEvent,
  NetCombatantTelemetry,
  NetDamageEvent,
  NetLobbySettings,
  NetRoomSnapshot,
  NetSnowdownWorldSync,
  ServerToClientMessage,
} from './multiplayerProtocol';

export interface MultiplayerClientHandlers {
  onRoomUpdated?: (room: NetRoomSnapshot | null) => void;
  onMatchStarted?: (room: NetRoomSnapshot) => void;
  onMatchFinished?: (room: NetRoomSnapshot, winnerId: string | null) => void;
  onTelemetry?: (telemetry: Record<string, NetCombatantTelemetry>) => void;
  onWorldSync?: (sync: NetSnowdownWorldSync) => void;
  onCombatAction?: (action: NetCombatActionEvent) => void;
  onCombatDamage?: (
    damage: NetDamageEvent,
    roomVitals: NetRoomSnapshot['vitals'],
    eliminatedName: string | null,
  ) => void;
  onPickupClaimed?: (pickupId: string, claimerId: string, cooldownUntil: number) => void;
  onBarrierUpdated?: (barrierId: string, hp: number) => void;
  onHostMigrated?: (newHostClientId: string, newHostName: string) => void;
  onStatusChange?: (status: {
    connected: boolean;
    clientId: string | null;
    pingMs: number | null;
    error: string | null;
  }) => void;
}

export function resolveWsUrl(serverHttpOrWsUrl?: string): string {
  if (typeof window === 'undefined') return 'ws://localhost:3000/ws';
  const raw = (serverHttpOrWsUrl || '').trim();
  if (!raw) {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }
  try {
    const normalized = raw.includes('://') ? raw : `http://${raw}`;
    const u = new URL(normalized);
    const wsProto = u.protocol === 'https:' || u.protocol === 'wss:' ? 'wss:' : 'ws:';
    return `${wsProto}//${u.host}/ws`;
  } catch {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }
}

export class SlidewildMultiplayerClient {
  private ws: WebSocket | null = null;
  private clientId: string | null = null;
  private room: NetRoomSnapshot | null = null;
  private serverUrl = '';
  private handlers: MultiplayerClientHandlers = {};
  private listeners = new Set<MultiplayerClientHandlers>();
  private pingTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private intentionalClose = false;
  private pendingQueue: ClientToServerMessage[] = [];
  private pingMs: number | null = null;
  private lastError: string | null = null;
  private lastRoomAction:
    | { kind: 'create'; payload: Extract<ClientToServerMessage, { type: 'room:create' }> }
    | { kind: 'join'; payload: Extract<ClientToServerMessage, { type: 'room:join' }> }
    | null = null;

  public setHandlers(handlers: MultiplayerClientHandlers): void {
    this.handlers = handlers;
  }

  public subscribe(handlers: MultiplayerClientHandlers): () => void {
    this.listeners.add(handlers);
    return () => {
      this.listeners.delete(handlers);
    };
  }

  private notify<K extends keyof MultiplayerClientHandlers>(
    key: K,
    ...args: Parameters<NonNullable<MultiplayerClientHandlers[K]>>
  ): void {
    const primary = this.handlers[key] as ((...a: unknown[]) => void) | undefined;
    primary?.(...args);
    for (const l of this.listeners) {
      const fn = l[key] as ((...a: unknown[]) => void) | undefined;
      fn?.(...args);
    }
  }

  public getClientId(): string | null {
    return this.clientId;
  }

  public getRoom(): NetRoomSnapshot | null {
    return this.room;
  }

  public isConnected(): boolean {
    return Boolean(this.ws && this.ws.readyState === WebSocket.OPEN);
  }

  public isHost(): boolean {
    return Boolean(this.room && this.clientId && this.room.hostClientId === this.clientId);
  }

  private emitStatus(): void {
    this.notify('onStatusChange', {
      connected: this.isConnected(),
      clientId: this.clientId,
      pingMs: this.pingMs,
      error: this.lastError,
    });
  }

  public connect(serverUrl = ''): void {
    const wsUrl = resolveWsUrl(serverUrl);
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING) &&
      this.serverUrl === serverUrl
    ) {
      return;
    }
    this.disconnect(false);
    this.intentionalClose = false;
    this.serverUrl = serverUrl;
    this.lastError = null;

    try {
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      ws.onopen = () => {
        this.lastError = null;
        if (this.lastRoomAction) {
          this.sendImmediate(this.lastRoomAction.payload);
        }
        while (this.pendingQueue.length > 0) {
          const next = this.pendingQueue.shift();
          if (next) this.sendImmediate(next);
        }
        this.emitStatus();
        if (this.pingTimer !== null) clearInterval(this.pingTimer);
        this.pingTimer = window.setInterval(() => {
          this.sendImmediate({ type: 'ping', t: Date.now() });
        }, 4000);
      };

      ws.onmessage = (ev) => {
        let msg: ServerToClientMessage;
        try {
          msg = JSON.parse(String(ev.data)) as ServerToClientMessage;
        } catch {
          return;
        }

        switch (msg.type) {
          case 'welcome':
            this.clientId = msg.clientId;
            this.emitStatus();
            break;
          case 'room:joined':
          case 'room:state':
            this.room = msg.room;
            this.lastError = null;
            this.notify('onRoomUpdated', msg.room);
            this.emitStatus();
            break;
          case 'match:started':
            this.room = msg.room;
            this.notify('onRoomUpdated', msg.room);
            this.notify('onMatchStarted', msg.room);
            break;
          case 'match:finished':
            this.room = msg.room;
            this.notify('onRoomUpdated', msg.room);
            this.notify('onMatchFinished', msg.room, msg.winnerId);
            break;
          case 'players:telemetry':
            this.notify('onTelemetry', msg.telemetry);
            break;
          case 'snowdown:world_sync':
            this.notify('onWorldSync', msg.sync);
            break;
          case 'combat:action':
            this.notify('onCombatAction', msg.action);
            break;
          case 'combat:damage':
            if (this.room) {
              this.room = { ...this.room, vitals: msg.vitals };
            }
            this.notify('onCombatDamage', msg.damage, msg.vitals, msg.eliminatedName);
            break;
          case 'pickup:claimed':
            if (this.room) {
              this.room = {
                ...this.room,
                pickupCooldowns: {
                  ...this.room.pickupCooldowns,
                  [msg.pickupId]: msg.cooldownUntil,
                },
              };
            }
            this.notify('onPickupClaimed', msg.pickupId, msg.claimerId, msg.cooldownUntil);
            break;
          case 'barrier:updated':
            if (this.room) {
              this.room = {
                ...this.room,
                barrierHp: { ...this.room.barrierHp, [msg.barrierId]: msg.hp },
              };
            }
            this.notify('onBarrierUpdated', msg.barrierId, msg.hp);
            break;
          case 'room:host_migrated':
            this.notify('onHostMigrated', msg.newHostClientId, msg.newHostName);
            break;
          case 'room:error':
            this.lastError = msg.message;
            this.emitStatus();
            break;
          case 'pong':
            this.pingMs = Math.max(1, Date.now() - msg.t);
            this.emitStatus();
            break;
        }
      };

      ws.onerror = () => {
        this.lastError = 'Unable to reach multiplayer host. Offline Bots still playable.';
        this.emitStatus();
      };

      ws.onclose = () => {
        if (this.pingTimer !== null) {
          clearInterval(this.pingTimer);
          this.pingTimer = null;
        }
        this.ws = null;
        this.emitStatus();
        if (!this.intentionalClose && this.lastRoomAction) {
          if (this.reconnectTimer !== null) clearTimeout(this.reconnectTimer);
          this.reconnectTimer = window.setTimeout(() => {
            this.connect(this.serverUrl);
          }, 2200);
        }
      };
    } catch {
      this.lastError = 'WebSocket unavailable in offline environment.';
      this.emitStatus();
    }
  }

  public disconnect(clearRoom = true): void {
    this.intentionalClose = true;
    if (this.pingTimer !== null) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        if (clearRoom && this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ type: 'room:leave' }));
        }
        this.ws.close();
      } catch {
        // ignore close error
      }
      this.ws = null;
    }
    if (clearRoom) {
      this.room = null;
      this.lastRoomAction = null;
      this.pendingQueue = [];
      this.notify('onRoomUpdated', null);
    }
    this.emitStatus();
  }

  private sendImmediate(msg: ClientToServerMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else if (msg.type !== 'player:state' && msg.type !== 'ping') {
      if (this.pendingQueue.length < 24) {
        this.pendingQueue.push(msg);
      }
    }
  }

  public createRoom(params: {
    roomCode?: string;
    mode: MultiplayerMode;
    name: string;
    rideId: string;
    outfitId: string;
    evolutionLevel: number;
    settings: NetLobbySettings;
    serverUrl?: string;
  }): void {
    const payload: Extract<ClientToServerMessage, { type: 'room:create' }> = {
      type: 'room:create',
      roomCode: params.roomCode,
      mode: params.mode,
      name: params.name,
      rideId: params.rideId,
      outfitId: params.outfitId,
      evolutionLevel: params.evolutionLevel,
      settings: params.settings,
    };
    this.lastRoomAction = { kind: 'create', payload };
    if (!this.isConnected() || (params.serverUrl ?? '') !== this.serverUrl) {
      this.connect(params.serverUrl ?? '');
    } else {
      this.sendImmediate(payload);
    }
  }

  public joinRoom(params: {
    roomCode: string;
    name: string;
    rideId: string;
    outfitId: string;
    evolutionLevel: number;
    serverUrl?: string;
  }): void {
    const payload: Extract<ClientToServerMessage, { type: 'room:join' }> = {
      type: 'room:join',
      roomCode: params.roomCode,
      name: params.name,
      rideId: params.rideId,
      outfitId: params.outfitId,
      evolutionLevel: params.evolutionLevel,
    };
    this.lastRoomAction = { kind: 'join', payload };
    if (!this.isConnected() || (params.serverUrl ?? '') !== this.serverUrl) {
      this.connect(params.serverUrl ?? '');
    } else {
      this.sendImmediate(payload);
    }
  }

  public updateProfile(partial: {
    name?: string;
    rideId?: string;
    outfitId?: string;
    evolutionLevel?: number;
    ready?: boolean;
  }): void {
    this.sendImmediate({ type: 'room:update_profile', ...partial });
  }

  public updateSettings(settings: Partial<NetLobbySettings>): void {
    this.sendImmediate({ type: 'room:update_settings', settings });
  }

  public startMatch(): void {
    this.sendImmediate({ type: 'room:start' });
  }

  public sendTelemetry(state: Omit<NetCombatantTelemetry, 'clientId' | 'updatedAt'>): void {
    if (!this.isConnected() || !this.room) return;
    this.sendImmediate({ type: 'player:state', state });
  }

  public sendCombatAction(action: Omit<NetCombatActionEvent, 'actorId'>): void {
    if (!this.isConnected() || !this.room) return;
    this.sendImmediate({ type: 'combat:action', action });
  }

  public sendHitClaim(params: {
    eventId: string;
    targetId: string;
    amount: number;
    knockbackX: number;
    knockbackZ: number;
    reason: string;
  }): void {
    if (!this.isConnected() || !this.room) return;
    this.sendImmediate({ type: 'combat:hit_claim', ...params });
  }

  public sendPickupClaim(eventId: string, pickupId: string): void {
    if (!this.isConnected() || !this.room) return;
    this.sendImmediate({ type: 'pickup:claim', eventId, pickupId });
  }

  public sendBarrierDamage(eventId: string, barrierId: string, amount: number): void {
    if (!this.isConnected() || !this.room) return;
    this.sendImmediate({ type: 'barrier:damage', eventId, barrierId, amount });
  }

  public sendWorldSync(sync: NetSnowdownWorldSync): void {
    if (!this.isConnected() || !this.room || !this.isHost()) return;
    this.sendImmediate({ type: 'snowdown:world_sync', sync });
  }

  public sendMatchFinish(winnerId: string | null): void {
    if (!this.isConnected() || !this.room || !this.isHost()) return;
    this.sendImmediate({ type: 'match:finish_report', winnerId });
  }
}

export const sharedMultiplayerClient = new SlidewildMultiplayerClient();
