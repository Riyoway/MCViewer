// Share player poses at 10 Hz and immediately when an animation changes.
// Only the newest snapshot for each peer drives its replica.

export interface PresencePayload {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  seq: number;
  crouching?: boolean;
  swingCount?: number;
}

export interface LocalPose {
  readonly position: readonly number[];
  readonly yaw: number;
  readonly pitch: number;
}

/** PlayerModel methods used to animate remote replicas. */
export interface RemoteModel {
  readonly root: {readonly position: {set(x: number, y: number, z: number): void}; removeFromParent(): void};
  swing(restart?: boolean): void;
  tick(yaw: number, pitch: number, dx: number, dz: number): void;
  update(dt: number, yaw: number, pitch: number, crouching: boolean): void;
}

export interface RemotePeer {
  readonly id: string;
  readonly seq: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly pitch: number;
}

/** Host sky/weather snapshot: guests overwrite sky.time/weather.mode at low frequency. */
export type EnvWeather = 'clear' | 'rain' | 'thunder' | 'snow';

export interface EnvMessage {
  kind: 'env';
  sender: string;
  seq: number;
  time: number;
  weather: EnvWeather;
}

export interface EnvState {
  time: number;
  weather: EnvWeather;
}

interface RemoteEntry extends RemotePeer {
  crouching: boolean;
  swingCount: number;
  model?: RemoteModel;
}

const TICK_MS = 100;
const ENV_TICK_MS = 1000;
const ENV_WEATHERS: readonly string[] = ['clear', 'rain', 'thunder', 'snow'];
const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

function clock(): number {
  const now = (globalThis as {performance?: {now(): number}}).performance;
  return now ? now.now() : Date.now();
}

export class Presence {
  private seq = 0;
  private lastSend = -Infinity;
  private lastCrouch = false;
  private lastSwing = 0;
  private envSeq = 0;
  private lastEnvSend = -Infinity;
  private lastEnvSeq = -Infinity;
  private readonly remotes = new Map<string, RemoteEntry>();

  constructor(
    readonly localId: string,
    private readonly send: (text: string) => void,
    private readonly opts?: {createModel?: (id: string) => RemoteModel; now?: () => number},
  ) {}

  get size(): number {
    return this.remotes.size;
  }

  remote(id: string): RemotePeer | undefined {
    const entry = this.remotes.get(id);
    if(!entry) return undefined;
    const {id: peer, seq, x, y, z, yaw, pitch} = entry;
    return {id: peer, seq, x, y, z, yaw, pitch};
  }

  /** Send a snapshot every 100ms or when an animation changes. */
  broadcastLocal(player: LocalPose, animation?: {crouching: boolean; swingCount: number}): boolean {
    const [x, y, z] = player.position;
    if(!finite(x) || !finite(y) || !finite(z) || !finite(player.yaw) || !finite(player.pitch)) return false;
    const now = (this.opts?.now ?? clock)();
    const crouching = animation?.crouching ?? false, swingCount = animation?.swingCount ?? 0;
    if(now - this.lastSend < TICK_MS && crouching === this.lastCrouch && swingCount === this.lastSwing) return false;
    this.lastSend = now;
    this.lastCrouch = crouching;
    this.lastSwing = swingCount;
    this.seq++;
    const payload: PresencePayload = {id: this.localId, x, y, z, yaw: player.yaw, pitch: player.pitch, seq: this.seq, ...animation};
    this.send(JSON.stringify(payload));
    return true;
  }

  applyRemote(payload: PresencePayload): boolean;
  applyRemote(id: string, pos: readonly number[], yaw: number, pitch: number, seq: number): boolean;
  applyRemote(payload: PresencePayload | string, pos?: readonly number[], yaw?: number, pitch?: number, seq?: number): boolean {
    if(typeof payload === 'string') {
      if(!pos || seq === undefined) return false;
      const [x, y, z] = pos;
      return this.store({id: payload, x, y, z, yaw: yaw ?? 0, pitch: pitch ?? 0, seq});
    }
    if(!payload || typeof payload !== 'object') return false;
    return this.store(payload);
  }

  private store({id, x, y, z, yaw, pitch, seq, crouching, swingCount}: PresencePayload): boolean {
    if(typeof id !== 'string' || id === this.localId || !finite(seq)) return false;
    if(!finite(x) || !finite(y) || !finite(z) || !finite(yaw) || !finite(pitch)) return false;
    const known = this.remotes.get(id);
    if(known && seq <= known.seq) return false;
    const model = known?.model ?? this.opts?.createModel?.(id);
    const previousSwing = known?.swingCount ?? 0;
    const swing = finite(swingCount) && Number.isSafeInteger(swingCount) && swingCount > previousSwing ? swingCount : previousSwing;
    const crouch = crouching === true;
    const dx = known ? x - known.x : 0, dz = known ? z - known.z : 0;
    if(model) {
      model.root.position.set(x, y, z);
      // The first snapshot establishes a baseline for actions before joining.
      if(known && swing > previousSwing) model.swing(true);
      model.tick(yaw, pitch, dx, dz);
      model.update(0, yaw, pitch, crouch);
    }
    this.remotes.set(id, {id, seq, x, y, z, yaw, pitch, crouching: crouch, swingCount: swing, model});
    return true;
  }

  update(dt: number): void {
    for(const {model, yaw, pitch, crouching} of this.remotes.values()) model?.update(dt, yaw, pitch, crouching);
  }

  /** Detach every replica; map switches and disconnects drop stale remotes. */
  clear(): void {
    for(const id of [...this.remotes.keys()]) this.remove(id);
  }

  /** Detach the replica; the transport (Task 5/6) decides reconnect policy. */
  remove(id: string): boolean {
    const entry = this.remotes.get(id);
    if(!entry) return false;
    this.remotes.delete(id);
    try {
      entry.model?.root.removeFromParent();
    } catch {/* replica already detached */}
    return true;
  }

  /** Host sky/weather snapshot, at most every 1000ms (low frequency). */
  broadcastEnv(time: number, weather: string): boolean {
    if(!finite(time) || !ENV_WEATHERS.includes(weather)) return false;
    const now = this.opts?.now ?? clock;
    if(now() - this.lastEnvSend < ENV_TICK_MS) return false;
    this.lastEnvSend = now();
    this.envSeq++;
    const message: EnvMessage = {kind: 'env', sender: this.localId, seq: this.envSeq, time, weather: weather as EnvWeather};
    this.send(JSON.stringify(message));
    return true;
  }

  /**
   * Follow one host snapshot. Guests pass the host id to ignore anyone else;
   * without it any non-self sender applies (single-host rooms: only the host
   * broadcasts). Own echoes, stale seq, and non-env payloads are dropped.
   */
  applyHostEnv(raw: string | EnvMessage, hostId?: string): EnvState | false {
    let message: EnvMessage;
    if(typeof raw === 'string') {
      try {
        message = JSON.parse(raw);
      } catch {
        return false;
      }
    } else message = raw;
    if(!message || typeof message !== 'object' || message.kind !== 'env') return false;
    if(typeof message.sender !== 'string' || !message.sender || message.sender === this.localId) return false;
    if(hostId && message.sender !== hostId) return false;
    if(!finite(message.seq) || message.seq <= this.lastEnvSeq) return false;
    if(!finite(message.time) || !ENV_WEATHERS.includes(message.weather)) return false;
    this.lastEnvSeq = message.seq;
    return {time: message.time, weather: message.weather};
  }
}
