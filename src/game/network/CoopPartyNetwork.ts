import Peer, { DataConnection } from 'peerjs';
import {
  EnvironmentState,
  MonsterKind,
  NetworkAdapter,
  PartyChatMessage,
  PartySettings,
  PartyStateSnapshot,
  RemotePlayerSnapshot,
  SyncedMonsterSnapshot,
  SyncedProjectileSpawn,
  VisualEffect,
} from '../types';

const PEER_PREFIX = 'aethelia-coop-v1-';
const MAX_PARTY_SIZE = 6;
const STALE_PEER_MS = 14000;

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

export interface CoopEventHandlers {
  onPartyStateChanged?: (state: PartyStateSnapshot) => void;
  onGuestAutoWarpToHost?: (mapId: string, x: number, y: number, hostName: string) => void;
  onReceivePartyExp?: (mapId: string, amount: number, sourceName: string, monsterName: string) => void;
  onReceivePartyMoney?: (mapId: string, copperAmount: number, sourceName: string) => void;
  onReceiveMonsterHit?: (
    mapId: string,
    zoneIndex: number,
    kind: MonsterKind,
    mx: number,
    my: number,
    dmg: number,
    isCrit: boolean
  ) => void;
  onReceiveSkillVfx?: (
    mapId: string,
    x: number,
    y: number,
    kind: VisualEffect['kind'],
    color: string,
    facing: 1 | -1,
    scale: number
  ) => void;
  onReceiveProjectileSpawn?: (mapId: string, projectiles: SyncedProjectileSpawn[]) => void;
  onReceiveStoryEvent?: (mapId: string, eventKey: string, triggeredBy: string) => void;
  onReceiveEnvSync?: (env: EnvironmentState) => void;
  onReceiveLightning?: () => void;
  onReceiveMonstersSync?: (mapId: string, monsters: SyncedMonsterSnapshot[]) => void;
  onReceiveHostProgress?: (floodStageUnlocked: number) => void;
  onHostPeerJoined?: () => void;
}

type WirePacket =
  | {
      pid: string;
      senderId: string;
      type: 'player_state';
      snapshot: RemotePlayerSnapshot;
    }
  | {
      pid: string;
      senderId: string;
      type: 'party_exp';
      mapId: string;
      amount: number;
      sourceName: string;
      monsterName: string;
    }
  | {
      pid: string;
      senderId: string;
      type: 'party_money';
      mapId: string;
      copperAmount: number;
      sourceName: string;
    }
  | {
      pid: string;
      senderId: string;
      type: 'monster_hit';
      mapId: string;
      zoneIndex: number;
      kind: MonsterKind;
      mx: number;
      my: number;
      dmg: number;
      isCrit: boolean;
    }
  | {
      pid: string;
      senderId: string;
      type: 'skill_vfx';
      mapId: string;
      x: number;
      y: number;
      kind: VisualEffect['kind'];
      color: string;
      facing: 1 | -1;
      scale: number;
    }
  | {
      pid: string;
      senderId: string;
      type: 'projectile_spawn';
      mapId: string;
      projectiles: SyncedProjectileSpawn[];
    }
  | {
      pid: string;
      senderId: string;
      type: 'story_event';
      mapId: string;
      eventKey: string;
      triggeredBy: string;
    }
  | {
      pid: string;
      senderId: string;
      type: 'party_chat';
      message: PartyChatMessage;
    }
  | {
      pid: string;
      senderId: string;
      type: 'party_settings';
      settings: PartySettings;
    }
  | {
      pid: string;
      senderId: string;
      type: 'player_leave';
      name: string;
    }
  | {
      pid: string;
      senderId: string;
      type: 'world_env_sync';
      env: EnvironmentState;
    }
  | {
      pid: string;
      senderId: string;
      type: 'env_lightning';
    }
  | {
      pid: string;
      senderId: string;
      type: 'monsters_sync';
      mapId: string;
      monsters: SyncedMonsterSnapshot[];
    }
  | {
      pid: string;
      senderId: string;
      type: 'host_progress';
      floodStageUnlocked: number;
    };

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
type WirePayload = DistributiveOmit<WirePacket, 'pid' | 'senderId'>;

export function generateRoomCode(): string {
  const words = ['HELIOS', 'OLYMPA', 'ARARAT', 'DELUGE', 'CEDAR', 'ZION', 'NORDIC', 'NILE', 'KYOTO'];
  const word = words[Math.floor(Math.random() * words.length)];
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${word}-${num}`;
}

export function sanitizeRoomCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 24);
}

export function getInviteRoomFromUrl(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('room');
    if (!code) return null;
    const clean = sanitizeRoomCode(code);
    return clean.length >= 3 ? clean : null;
  } catch {
    return null;
  }
}

export function buildInviteUrl(roomCode: string): string {
  const url = new URL(window.location.href);
  url.searchParams.set('room', roomCode);
  return url.toString();
}

/**
 * Zero-Cost Peer-to-Peer WebRTC (PeerJS) + BroadcastChannel Co-op Party Network!
 * - Zero paid server required: connects browsers directly via free WebRTC signaling + STUN.
 * - Also bridges same-browser tabs instantly via BroadcastChannel so you can test Co-op
 *   with two local tabs even offline, while friends join from anywhere via your Invite Link!
 */
export class CoopPartyNetwork implements NetworkAdapter {
  public mode: 'solo' | 'lan' | 'p2p' = 'solo';

  private localSessionId = `peer_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  private localSnapshot: RemotePlayerSnapshot | null = null;
  private remotePeers = new Map<string, RemotePlayerSnapshot>();
  /** Receiver-clock-authoritative overhead chat bubbles (immune to PC/mobile clock skew and player_state overwrites!) */
  private peerChatBubbles = new Map<string, { text: string; until: number }>();
  private chatHistory: PartyChatMessage[] = [];
  private settings: PartySettings = { shareExp: true, shareMoney: true };

  private role: 'solo' | 'host' | 'guest' = 'solo';
  private status: 'idle' | 'connecting' | 'connected' | 'error' = 'idle';
  private transport: 'none' | 'webrtc' | 'local_tab' = 'none';
  private roomCode = '';
  private errorText: string | undefined = undefined;

  private peer: Peer | null = null;
  private hostConnections = new Map<string, DataConnection>();
  private guestConn: DataConnection | null = null;
  private localChannel: BroadcastChannel | null = null;
  private connectTimeout: number | null = null;
  private didAutoWarpGuest = false;

  private handlers: CoopEventHandlers = {};
  private lastStateBroadcast = 0;
  private seenPacketIds = new Set<string>();
  private packetSeq = 0;
  private pruneInterval: number | null = null;
  private heartbeatInterval: number | null = null;

  constructor(handlers: CoopEventHandlers = {}) {
    this.handlers = handlers;
    this.pruneInterval = window.setInterval(() => this.pruneStalePeers(), 3000);
    // Keepalive heartbeat every 1s so mobile browsers & paused tabs never drop out of the roster!
    this.heartbeatInterval = window.setInterval(() => {
      if (this.role !== 'solo' && this.status === 'connected' && this.localSnapshot) {
        this.broadcastWire(
          this.makePacket({
            type: 'player_state',
            snapshot: { ...this.localSnapshot, isHost: this.role === 'host', lastSeen: Date.now() },
          })
        );
      }
    }, 1000);
  }

  public setHandlers(handlers: CoopEventHandlers): void {
    this.handlers = handlers;
  }

  public getLocalSessionId(): string {
    return this.localSessionId;
  }

  public isPartyActive(): boolean {
    return this.role !== 'solo' && this.status === 'connected';
  }

  public isPartyHost(): boolean {
    return this.role === 'host' && this.status === 'connected';
  }

  public isPartyGuest(): boolean {
    return this.role === 'guest' && this.status === 'connected';
  }

  public getPartySettings(): PartySettings {
    return { ...this.settings };
  }

  public getStateSnapshot(): PartyStateSnapshot {
    const members: RemotePlayerSnapshot[] = [];
    if (this.localSnapshot) {
      members.push({ ...this.localSnapshot, isHost: this.role === 'host' });
    }
    const now = Date.now();
    for (const p of this.remotePeers.values()) {
      if (now - (p.lastSeen ?? 0) <= STALE_PEER_MS) {
        members.push(p);
      }
    }
    return {
      role: this.role,
      status: this.status,
      roomCode: this.roomCode,
      inviteUrl: this.roomCode ? buildInviteUrl(this.roomCode) : '',
      transport: this.transport,
      errorText: this.errorText,
      settings: { ...this.settings },
      members,
      chat: this.chatHistory.slice(-30),
    };
  }

  public getRemotePlayers(mapId: string): RemotePlayerSnapshot[] {
    if (this.role === 'solo') return [];
    const now = Date.now();
    const out: RemotePlayerSnapshot[] = [];
    for (const p of this.remotePeers.values()) {
      if (p.mapId === mapId && now - (p.lastSeen ?? 0) <= STALE_PEER_MS) {
        const bubble = this.peerChatBubbles.get(p.id);
        if (bubble && now < bubble.until) {
          out.push({ ...p, chatText: bubble.text, chatUntil: bubble.until });
        } else {
          out.push({ ...p, chatText: undefined, chatUntil: undefined });
        }
      }
    }
    return out;
  }

  public getSameMapPartyCount(mapId: string): number {
    if (!this.isPartyActive()) return 1;
    return 1 + this.getRemotePlayers(mapId).length;
  }

  // ================= HOST & JOIN LIFECYCLE =================

  public hostParty(customCode?: string): void {
    this.leaveParty(false);

    const code = customCode ? sanitizeRoomCode(customCode) : generateRoomCode();
    this.roomCode = code;
    this.role = 'host';
    this.mode = 'p2p';
    this.status = 'connecting';
    this.transport = 'none';
    this.errorText = undefined;
    this.pushSystemChat(`Creating free P2P Party Room "${code}"…`);
    this.emitState();

    // Update browser URL cleanly so copying address bar also works as an invite link!
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('room', code);
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }

    // 1. Open instant same-browser BroadcastChannel bridge (for offline / 2-tab local testing!)
    this.openLocalChannel(code);

    // 2. Open free WebRTC PeerJS Host node (works across LAN & worldwide Internet for $0!)
    try {
      const peer = new Peer(`${PEER_PREFIX}${code.toLowerCase()}`, {
        debug: 0,
        config: { iceServers: ICE_SERVERS },
      });
      this.peer = peer;

      peer.on('open', () => {
        if (this.peer !== peer) return;
        this.status = 'connected';
        this.transport = 'webrtc';
        this.errorText = undefined;
        this.pushSystemChat(`🟢 Party Ready! Send the Invite Link to up to ${MAX_PARTY_SIZE - 1} friends.`);
        this.emitState();
      });

      peer.on('connection', (conn) => {
        if (this.hostConnections.size >= MAX_PARTY_SIZE - 1) {
          conn.close();
          return;
        }
        const handleOpen = () => {
          if (this.hostConnections.has(conn.peer)) return;
          this.hostConnections.set(conn.peer, conn);
          // Sync current host settings & local player immediately to new guest
          this.sendToConn(conn, this.makePacket({ type: 'party_settings', settings: this.settings }));
          if (this.localSnapshot) {
            this.sendToConn(
              conn,
              this.makePacket({
                type: 'player_state',
                snapshot: { ...this.localSnapshot, isHost: true },
              })
            );
          }
          // Also relay existing remote peers to the newcomer
          for (const rp of this.remotePeers.values()) {
            this.sendToConn(conn, this.makePacket({ type: 'player_state', snapshot: rp }));
          }
          // Let Host GameEngine push immediate authoritative Clock/Weather & World Progress sync!
          this.handlers.onHostPeerJoined?.();
          this.emitState();
        };

        if (conn.open) {
          handleOpen();
        } else {
          conn.on('open', handleOpen);
        }

        conn.on('data', (raw) => {
          const pkt = raw as WirePacket;
          if (!pkt || typeof pkt !== 'object' || !pkt.pid) return;
          this.handleIncomingPacket(pkt, conn.peer);
        });

        conn.on('close', () => {
          this.hostConnections.delete(conn.peer);
          this.emitState();
        });

        conn.on('error', () => {
          this.hostConnections.delete(conn.peer);
          this.emitState();
        });
      });

      peer.on('error', (err) => {
        if (this.peer !== peer) return;
        // If WebRTC signaling is blocked/offline, keep local BroadcastChannel active so 2-tab play still works!
        if (this.localChannel) {
          this.status = 'connected';
          this.transport = 'local_tab';
          this.errorText = `WebRTC signaling unreachable (${err.type}) — Local Tab Co-op active.`;
          this.pushSystemChat('ℹ️ Running in Local Browser Tab Co-op mode.');
        } else {
          this.status = 'error';
          this.errorText = `Connection error: ${err.type}`;
        }
        this.emitState();
      });
    } catch {
      this.status = 'connected';
      this.transport = 'local_tab';
      this.emitState();
    }
  }

  public joinParty(rawCode: string): void {
    const code = sanitizeRoomCode(rawCode);
    if (!code) return;

    this.leaveParty(false);
    this.roomCode = code;
    this.role = 'guest';
    this.mode = 'p2p';
    this.status = 'connecting';
    this.transport = 'none';
    this.errorText = undefined;
    this.didAutoWarpGuest = false;
    this.pushSystemChat(`Connecting to Party Room "${code}"…`);
    this.emitState();

    // Connection timeout watchdog (helpful on mobile cellular symmetric NAT!)
    this.connectTimeout = window.setTimeout(() => {
      if (this.role === 'guest' && this.status === 'connecting') {
        this.status = 'error';
        this.errorText = `Timed out reaching "${code}". Make sure Host tab is open, and if on mobile 4G/5G try switching to Wi-Fi!`;
        this.pushSystemChat(`⚠️ ${this.errorText}`);
        this.emitState();
      }
    }, 11000);

    // 1. Same-browser BroadcastChannel bridge (instant connect if testing in 2 tabs!)
    this.openLocalChannel(code);

    // 2. Free WebRTC PeerJS Guest connection to Host Peer ID (JSON serialization for iOS/Android mobile compatibility!)
    try {
      const peer = new Peer({
        debug: 0,
        config: { iceServers: ICE_SERVERS },
      });
      this.peer = peer;

      peer.on('open', () => {
        if (this.peer !== peer) return;
        const conn = peer.connect(`${PEER_PREFIX}${code.toLowerCase()}`, {
          reliable: true,
          serialization: 'json',
        });
        this.guestConn = conn;

        const handleGuestOpen = () => {
          if (this.guestConn !== conn) return;
          if (this.connectTimeout !== null) {
            clearTimeout(this.connectTimeout);
            this.connectTimeout = null;
          }
          this.status = 'connected';
          this.transport = 'webrtc';
          this.errorText = undefined;
          this.pushSystemChat(`🟢 Connected to Party "${code}" via P2P WebRTC! Syncing to Host…`);
          if (this.localSnapshot) {
            this.sendToConn(
              conn,
              this.makePacket({ type: 'player_state', snapshot: { ...this.localSnapshot, isHost: false } })
            );
          }
          this.emitState();
        };

        if (conn.open) {
          handleGuestOpen();
        } else {
          conn.on('open', handleGuestOpen);
        }

        conn.on('data', (raw) => {
          const pkt = raw as WirePacket;
          if (!pkt || typeof pkt !== 'object' || !pkt.pid) return;
          this.handleIncomingPacket(pkt);
        });

        conn.on('close', () => {
          if (this.guestConn !== conn) return;
          this.guestConn = null;
          if (this.transport === 'webrtc') {
            this.pushSystemChat('⚠️ Party Host disconnected.');
            this.status = 'error';
            this.errorText = 'Party Host disconnected.';
            this.emitState();
          }
        });

        conn.on('error', () => {
          if (this.guestConn !== conn) return;
          if (this.transport !== 'local_tab') {
            this.status = 'error';
            this.errorText = `Could not reach Party "${code}". Make sure the Host has the game open!`;
            this.emitState();
          }
        });
      });

      peer.on('error', (err) => {
        if (this.peer !== peer) return;
        if (this.transport !== 'local_tab') {
          this.status = 'error';
          this.errorText =
            err.type === 'peer-unavailable'
              ? `Party "${code}" not found — check the code or ask your friend to Host first!`
              : `Connection error: ${err.type}`;
          this.emitState();
        }
      });
    } catch {
      // Fallback to local BroadcastChannel if available
    }
  }

  public leaveParty(emit = true): void {
    if (this.role !== 'solo' && this.localSnapshot) {
      this.broadcastWire(
        this.makePacket({
          type: 'player_leave',
          name: this.localSnapshot.appearance.name,
        })
      );
    }

    for (const conn of this.hostConnections.values()) {
      try {
        conn.close();
      } catch {
        // ignore
      }
    }
    this.hostConnections.clear();

    if (this.guestConn) {
      try {
        this.guestConn.close();
      } catch {
        // ignore
      }
      this.guestConn = null;
    }

    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }

    if (this.localChannel) {
      try {
        this.localChannel.close();
      } catch {
        // ignore
      }
      this.localChannel = null;
    }

    this.remotePeers.clear();
    this.peerChatBubbles.clear();
    if (this.connectTimeout !== null) {
      clearTimeout(this.connectTimeout);
      this.connectTimeout = null;
    }
    this.didAutoWarpGuest = false;
    this.role = 'solo';
    this.mode = 'solo';
    this.status = 'idle';
    this.transport = 'none';
    this.roomCode = '';
    this.errorText = undefined;

    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('room')) {
        url.searchParams.delete('room');
        window.history.replaceState({}, '', url.toString());
      }
    } catch {
      // ignore
    }

    if (emit) {
      this.pushSystemChat('Returned to Solo play.');
      this.emitState();
    }
  }

  public destroy(): void {
    if (this.pruneInterval !== null) {
      clearInterval(this.pruneInterval);
      this.pruneInterval = null;
    }
    if (this.heartbeatInterval !== null) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
    this.leaveParty(false);
  }

  // ================= PARTY SETTINGS & CHAT =================

  public updateSettings(partial: Partial<PartySettings>): void {
    if (this.role !== 'host') return;
    this.settings = { ...this.settings, ...partial };
    this.broadcastWire(this.makePacket({ type: 'party_settings', settings: this.settings }));
    this.pushSystemChat(
      `Party Rules: Share EXP ${this.settings.shareExp ? 'ON' : 'OFF'} • Share Money ${
        this.settings.shareMoney ? 'ON' : 'OFF'
      }`
    );
    this.emitState();
  }

  public sendChatMessage(text: string, senderName: string, senderEmblem: string): void {
    const clean = text.trim().slice(0, 140);
    if (!clean) return;
    const msg: PartyChatMessage = {
      id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      senderName,
      senderEmblem,
      text: clean,
      timestamp: Date.now(),
    };
    this.chatHistory.push(msg);
    if (this.chatHistory.length > 40) this.chatHistory.shift();

    if (this.localSnapshot) {
      this.localSnapshot.chatText = clean;
      this.localSnapshot.chatUntil = Date.now() + 5500;
    }

    if (this.role !== 'solo') {
      this.broadcastWire(this.makePacket({ type: 'party_chat', message: msg }));
    }
    this.emitState();
  }

  // ================= NETWORK ADAPTER GAMEPLAY BROADCASTS =================

  public broadcastPlayerState(snapshot: RemotePlayerSnapshot, forceImmediate = false): void {
    // Strip raw chatUntil epoch timestamps from wire snapshots — chat bubbles are synced via
    // dedicated 'party_chat' packets using each receiver's local clock (immune to PC/mobile clock skew!)
    const tagged: RemotePlayerSnapshot = {
      ...snapshot,
      id: this.localSessionId,
      isHost: this.role === 'host',
      chatText: undefined,
      chatUntil: undefined,
      lastSeen: Date.now(),
    };
    this.localSnapshot = tagged;

    if (this.role === 'solo') return;
    const now = performance.now();
    // Crisp 20 Hz MMO tick rate (50ms), or instant flush on jump/attack (16ms floor)!
    const minInterval = forceImmediate ? 16 : 50;
    if (now - this.lastStateBroadcast < minInterval) return;
    this.lastStateBroadcast = now;

    this.broadcastWire(this.makePacket({ type: 'player_state', snapshot: tagged }));
  }

  public broadcastPartyExp(
    mapId: string,
    amount: number,
    sourceName: string,
    monsterName: string
  ): void {
    if (!this.isPartyActive() || !this.settings.shareExp || amount <= 0) return;
    this.broadcastWire(
      this.makePacket({ type: 'party_exp', mapId, amount, sourceName, monsterName })
    );
  }

  public broadcastPartyMoney(mapId: string, copperAmount: number, sourceName: string): void {
    if (!this.isPartyActive() || !this.settings.shareMoney || copperAmount <= 0) return;
    this.broadcastWire(
      this.makePacket({ type: 'party_money', mapId, copperAmount, sourceName })
    );
  }

  public broadcastMonsterHit(
    mapId: string,
    zoneIndex: number,
    kind: MonsterKind,
    mx: number,
    my: number,
    dmg: number,
    isCrit: boolean
  ): void {
    if (!this.isPartyActive()) return;
    this.broadcastWire(
      this.makePacket({ type: 'monster_hit', mapId, zoneIndex, kind, mx, my, dmg, isCrit })
    );
  }

  public broadcastSkillVfx(
    mapId: string,
    x: number,
    y: number,
    kind: VisualEffect['kind'],
    color: string,
    facing: 1 | -1,
    scale: number
  ): void {
    if (!this.isPartyActive()) return;
    this.broadcastWire(
      this.makePacket({ type: 'skill_vfx', mapId, x, y, kind, color, facing, scale })
    );
  }

  public broadcastProjectileSpawn(mapId: string, projectiles: SyncedProjectileSpawn[]): void {
    if (!this.isPartyActive() || projectiles.length === 0) return;
    this.broadcastWire(this.makePacket({ type: 'projectile_spawn', mapId, projectiles }));
  }

  public broadcastStoryEvent(mapId: string, eventKey: string, triggeredBy: string): void {
    if (!this.isPartyActive()) return;
    this.broadcastWire(
      this.makePacket({ type: 'story_event', mapId, eventKey, triggeredBy })
    );
  }

  /** Host-Authoritative World Clock, Day/Night, Weather & Warning Sync */
  public broadcastEnvSync(env: EnvironmentState): void {
    if (!this.isPartyHost()) return;
    this.broadcastWire(
      this.makePacket({
        type: 'world_env_sync',
        env: {
          ...env,
          pendingWarning: env.pendingWarning ? { ...env.pendingWarning } : null,
        },
      })
    );
  }

  public broadcastLightning(): void {
    if (!this.isPartyHost()) return;
    this.broadcastWire(this.makePacket({ type: 'env_lightning' }));
  }

  public broadcastMonstersSync(mapId: string, monsters: SyncedMonsterSnapshot[]): void {
    if (!this.isPartyHost()) return;
    this.broadcastWire(this.makePacket({ type: 'monsters_sync', mapId, monsters }));
  }

  public broadcastHostProgress(floodStageUnlocked: number): void {
    if (!this.isPartyHost()) return;
    this.broadcastWire(this.makePacket({ type: 'host_progress', floodStageUnlocked }));
  }

  public addLocalNoticeToChat(text: string): void {
    this.pushSystemChat(text);
    this.emitState();
  }

  // ================= INTERNAL TRANSPORT & RELAY =================

  private openLocalChannel(code: string): void {
    if (typeof BroadcastChannel === 'undefined') return;
    try {
      const ch = new BroadcastChannel(`aethelia_local_party_${code.toLowerCase()}`);
      this.localChannel = ch;
      ch.onmessage = (ev) => {
        const pkt = ev.data as WirePacket;
        if (!pkt || typeof pkt !== 'object' || !pkt.pid) return;
        if (pkt.senderId === this.localSessionId) return;
        // If another local tab answered us, mark connected cleanly!
        if (this.status !== 'connected') {
          this.status = 'connected';
          this.transport = this.transport === 'webrtc' ? 'webrtc' : 'local_tab';
          this.errorText = undefined;
          this.pushSystemChat(`🟢 Connected to Party "${code}" (Local Tab Co-op)!`);
          this.emitState();
        }
        this.handleIncomingPacket(pkt);
      };
    } catch {
      // ignore if BroadcastChannel blocked
    }
  }

  private makePacket(payload: WirePayload): WirePacket {
    this.packetSeq++;
    return {
      ...payload,
      pid: `${this.localSessionId}_${this.packetSeq}`,
      senderId: this.localSessionId,
    } as WirePacket;
  }

  private broadcastWire(pkt: WirePacket, excludePeerId?: string): void {
    if (this.role === 'host') {
      for (const [peerId, conn] of this.hostConnections.entries()) {
        if (peerId === excludePeerId) continue;
        this.sendToConn(conn, pkt);
      }
    } else if (this.role === 'guest' && this.guestConn) {
      this.sendToConn(this.guestConn, pkt);
    }

    if (this.localChannel && !excludePeerId) {
      try {
        this.localChannel.postMessage(pkt);
      } catch {
        // ignore
      }
    }
  }

  private sendToConn(conn: DataConnection, pkt: WirePacket): void {
    if (!conn.open) return;
    try {
      conn.send(pkt);
    } catch {
      // ignore transient send errors
    }
  }

  private handleIncomingPacket(pkt: WirePacket, fromPeerId?: string): void {
    if (pkt.senderId === this.localSessionId) return;
    if (this.seenPacketIds.has(pkt.pid)) return;
    this.seenPacketIds.add(pkt.pid);
    if (this.seenPacketIds.size > 600) {
      // Keep dedupe set compact
      const iter = this.seenPacketIds.values();
      for (let i = 0; i < 200; i++) {
        const v = iter.next().value;
        if (v) this.seenPacketIds.delete(v);
      }
    }

    // Star topology relay: Host forwards incoming guest packets to all OTHER connected guests!
    if (this.role === 'host' && fromPeerId) {
      this.broadcastWire(pkt, fromPeerId);
    }

    switch (pkt.type) {
      case 'player_state': {
        const isNew = !this.remotePeers.has(pkt.snapshot.id);
        this.remotePeers.set(pkt.snapshot.id, {
          ...pkt.snapshot,
          chatText: undefined,
          chatUntil: undefined,
          lastSeen: Date.now(),
        });
        if (isNew) {
          this.pushSystemChat(`🤝 ${pkt.snapshot.appearance.name} joined the Party!`);
          if (this.role === 'host') {
            this.broadcastWire(this.makePacket({ type: 'party_settings', settings: this.settings }));
            this.handlers.onHostPeerJoined?.();
          }
          this.emitState();
        }
        // Auto-warp Guest right to the Party Host's map & coordinates when first connecting!
        if (this.role === 'guest' && pkt.snapshot.isHost && !this.didAutoWarpGuest) {
          this.didAutoWarpGuest = true;
          this.handlers.onGuestAutoWarpToHost?.(
            pkt.snapshot.mapId,
            pkt.snapshot.x,
            pkt.snapshot.y,
            pkt.snapshot.appearance.name
          );
        }
        break;
      }
      case 'player_leave': {
        this.remotePeers.delete(pkt.senderId);
        this.peerChatBubbles.delete(pkt.senderId);
        this.pushSystemChat(`👋 ${pkt.name} left the Party.`);
        this.emitState();
        break;
      }
      case 'party_settings': {
        this.settings = { ...pkt.settings };
        this.emitState();
        break;
      }
      case 'party_chat': {
        this.chatHistory.push(pkt.message);
        if (this.chatHistory.length > 40) this.chatHistory.shift();
        // Store bubble strictly using RECEIVER's local clock so Host & Guests always see overhead bubbles!
        this.peerChatBubbles.set(pkt.senderId, {
          text: pkt.message.text,
          until: Date.now() + 6000,
        });
        this.emitState();
        break;
      }
      case 'party_exp': {
        this.handlers.onReceivePartyExp?.(pkt.mapId, pkt.amount, pkt.sourceName, pkt.monsterName);
        break;
      }
      case 'party_money': {
        this.handlers.onReceivePartyMoney?.(pkt.mapId, pkt.copperAmount, pkt.sourceName);
        break;
      }
      case 'monster_hit': {
        this.handlers.onReceiveMonsterHit?.(
          pkt.mapId,
          pkt.zoneIndex,
          pkt.kind,
          pkt.mx,
          pkt.my,
          pkt.dmg,
          pkt.isCrit
        );
        break;
      }
      case 'skill_vfx': {
        this.handlers.onReceiveSkillVfx?.(
          pkt.mapId,
          pkt.x,
          pkt.y,
          pkt.kind,
          pkt.color,
          pkt.facing,
          pkt.scale
        );
        break;
      }
      case 'projectile_spawn': {
        this.handlers.onReceiveProjectileSpawn?.(pkt.mapId, pkt.projectiles);
        break;
      }
      case 'story_event': {
        this.handlers.onReceiveStoryEvent?.(pkt.mapId, pkt.eventKey, pkt.triggeredBy);
        break;
      }
      case 'world_env_sync': {
        if (this.role === 'guest') {
          this.handlers.onReceiveEnvSync?.(pkt.env);
        }
        break;
      }
      case 'env_lightning': {
        if (this.role === 'guest') {
          this.handlers.onReceiveLightning?.();
        }
        break;
      }
      case 'monsters_sync': {
        if (this.role === 'guest') {
          this.handlers.onReceiveMonstersSync?.(pkt.mapId, pkt.monsters);
        }
        break;
      }
      case 'host_progress': {
        if (this.role === 'guest') {
          this.handlers.onReceiveHostProgress?.(pkt.floodStageUnlocked);
        }
        break;
      }
    }
  }

  private pruneStalePeers(): void {
    const now = Date.now();
    for (const [id, bubble] of this.peerChatBubbles.entries()) {
      if (now >= bubble.until) this.peerChatBubbles.delete(id);
    }
    if (this.remotePeers.size === 0) return;
    let changed = false;
    for (const [id, peer] of this.remotePeers.entries()) {
      if (now - (peer.lastSeen ?? 0) > STALE_PEER_MS) {
        this.remotePeers.delete(id);
        this.peerChatBubbles.delete(id);
        changed = true;
      }
    }
    if (changed) this.emitState();
  }

  private pushSystemChat(text: string): void {
    this.chatHistory.push({
      id: `sys_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      senderName: 'Party',
      senderEmblem: '🤝',
      text,
      timestamp: Date.now(),
      system: true,
    });
    if (this.chatHistory.length > 40) this.chatHistory.shift();
  }

  private emitState(): void {
    this.handlers.onPartyStateChanged?.(this.getStateSnapshot());
  }
}
