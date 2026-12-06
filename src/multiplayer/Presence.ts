// Share poses at 10 Hz and interpolate received positions at render speed.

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
  heldItem?: string | null;
  teleport?: boolean;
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
  resetPose(yaw: number, pitch: number): void;
  tick(yaw: number, pitch: number, dx: number, dz: number): void;
  update(dt: number, yaw: number, pitch: number, crouching: boolean, flying?: boolean, partialTick?: number): void;
  setHeldItem?(id: string | null): void;
  dispose?(): void;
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

type PoseSample = Pick<RemotePeer, 'x' | 'y' | 'z' | 'yaw' | 'pitch'> & {receivedAt: number};

interface RemoteEntry extends RemotePeer {
  crouching: boolean;
  swingCount: number;
  heldItem: string | null;
  samples: PoseSample[];
  walk: {x: number; z: number; elapsed: number};
  model?: RemoteModel;
}

const TICK_MS = 100;
const RENDER_DELAY_MS = 150;
const MAX_GAP_MS = 500;
const MAX_STEP_DISTANCE = 16;
const MAX_SAMPLES = 32;
const MODEL_TICK_SECONDS = .05;
const ENV_TICK_MS = 1000;
const ENV_WEATHERS: readonly string[] = ['clear', 'rain', 'thunder', 'snow'];
const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const lerp = (a: number, b: number, fraction: number) => a + (b - a) * fraction;

function clock(): number {
  const now = (globalThis as {performance?: {now(): number}}).performance;
  return now ? now.now() : Date.now();
}

export class Presence {
  private seq = 0;
  private lastSend = -Infinity;
  private lastCrouch = false;
  private lastSwing = 0;
  private lastHeldItem: string | null = null;
  private teleportPending = false;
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

  snapNextPose(): void {
    this.teleportPending = true;
  }

  /** Send a snapshot every 100ms, and immediately for a visible state change or teleport. */
  broadcastLocal(player: LocalPose, state?: {crouching: boolean; swingCount: number; heldItem?: string | null}): boolean {
    const [x, y, z] = player.position;
    if(!finite(x) || !finite(y) || !finite(z) || !finite(player.yaw) || !finite(player.pitch)) return false;
    const now = (this.opts?.now ?? clock)();
    const crouching = state?.crouching ?? false, swingCount = state?.swingCount ?? 0, heldItem = state?.heldItem ?? null;
    if(!this.teleportPending && now - this.lastSend < TICK_MS && crouching === this.lastCrouch && swingCount === this.lastSwing && heldItem === this.lastHeldItem) return false;
    this.lastSend = now;
    this.lastCrouch = crouching;
    this.lastSwing = swingCount;
    this.lastHeldItem = heldItem;
    this.seq++;
    const payload: PresencePayload = {id: this.localId, x, y, z, yaw: player.yaw, pitch: player.pitch, seq: this.seq, ...state};
    if(this.teleportPending) payload.teleport = true;
    this.teleportPending = false;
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

  private store({id, x, y, z, yaw, pitch, seq, crouching, swingCount, heldItem, teleport}: PresencePayload): boolean {
    if(typeof id !== 'string' || id === this.localId || !finite(seq)) return false;
    if(!finite(x) || !finite(y) || !finite(z) || !finite(yaw) || !finite(pitch)) return false;
    const known = this.remotes.get(id);
    if(known && seq <= known.seq) return false;
    const model = known?.model ?? this.opts?.createModel?.(id);
    const previousSwing = known?.swingCount ?? 0;
    const swing = finite(swingCount) && Number.isSafeInteger(swingCount) && swingCount > previousSwing ? swingCount : previousSwing;
    const crouch = crouching === true;
    const item = typeof heldItem === 'string' && heldItem.length <= 128 ? heldItem : null;
    const receivedAt = (this.opts?.now ?? clock)();
    const samples = known?.samples ?? [];
    const last = samples.at(-1);
    const snap = teleport === true || !last || receivedAt - last.receivedAt > MAX_GAP_MS
      || Math.hypot(x - last.x, y - last.y, z - last.z) > MAX_STEP_DISTANCE;
    if(snap) samples.length = 0;
    // Resume from the held position if the render clock has caught up.
    else if(receivedAt - last.receivedAt > RENDER_DELAY_MS) samples.push({...last, receivedAt: receivedAt - RENDER_DELAY_MS});
    samples.push({x, y, z, yaw: yaw % (2 * Math.PI), pitch, receivedAt});
    while(samples.length > MAX_SAMPLES) samples.shift();
    const walk = known?.walk ?? {x, z, elapsed: 0};
    if(model) {
      if(item !== (known?.heldItem ?? null)) model.setHeldItem?.(item);
      if(snap) {
        Object.assign(walk, {x, z, elapsed: 0});
        model.root.position.set(x, y, z);
        model.resetPose(yaw, pitch);
      }
      // The first snapshot establishes a baseline for actions before joining.
      if(known && swing > previousSwing) model.swing(true);
      if(snap) model.update(0, yaw, pitch, crouch);
    }
    this.remotes.set(id, {id, seq, x, y, z, yaw, pitch, crouching: crouch, swingCount: swing, heldItem: item, samples, walk, model});
    return true;
  }

  update(dt: number): void {
    const renderAt = (this.opts?.now ?? clock)() - RENDER_DELAY_MS;
    for(const {model, crouching, samples, walk} of this.remotes.values()) {
      if(!model) continue;
      while(samples.length > 1 && samples[1].receivedAt <= renderAt) samples.shift();
      const [from, to = from] = samples;
      const duration = to.receivedAt - from.receivedAt;
      const fraction = duration > 0 ? Math.max(0, (renderAt - from.receivedAt) / duration) : 0;
      const x = lerp(from.x, to.x, fraction), y = lerp(from.y, to.y, fraction), z = lerp(from.z, to.z, fraction);
      const turn = to.yaw - from.yaw;
      const yaw = from.yaw + Math.atan2(Math.sin(turn), Math.cos(turn)) * fraction;
      const pitch = lerp(from.pitch, to.pitch, fraction);
      model.root.position.set(x, y, z);
      walk.elapsed += dt;
      const ticks = Math.floor(walk.elapsed / MODEL_TICK_SECONDS);
      if(ticks > 0) {
        const dx = (x - walk.x) / ticks, dz = (z - walk.z) / ticks;
        for(let tick = 0; tick < ticks; tick++) model.tick(yaw, pitch, dx, dz);
        Object.assign(walk, {x, z, elapsed: walk.elapsed - ticks * MODEL_TICK_SECONDS});
      }
      model.update(dt, yaw, pitch, crouching, false, walk.elapsed / MODEL_TICK_SECONDS);
    }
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
      entry.model?.dispose?.();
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
