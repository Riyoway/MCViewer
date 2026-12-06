import assert from 'node:assert/strict';
import {Presence, type PresencePayload} from '../src/multiplayer/Presence.ts';

// Fake remote replica: records tick/update like PlayerModel without three.js.
interface FakeModel {
  root: {position: {set(x: number, y: number, z: number): void}; removeFromParent(): void};
  ticks: Array<[number, number, number, number]>;
  frames: Array<{dt: number; crouching: boolean}>;
  swings: number;
  items: Array<string | null>;
  disposed: boolean;
  detached: boolean;
  x: number; y: number; z: number;
}
const makeFake = (): FakeModel => {
  const model: FakeModel = {
    root: {
      position: {set(x: number, y: number, z: number) { model.x = x; model.y = y; model.z = z; }},
      removeFromParent() { model.detached = true; },
    },
    ticks: [],
    frames: [],
    swings: 0,
    items: [],
    disposed: false,
    detached: false,
    x: 0, y: 0, z: 0,
  };
  return model;
};
const tickOf = (model: FakeModel) => ({
  resetPose() {},
  tick(yaw: number, pitch: number, dx: number, dz: number) { model.ticks.push([yaw, pitch, dx, dz]); },
  swing(restart?: boolean) { assert.equal(restart, true); model.swings++; },
  setHeldItem(item: string | null) { model.items.push(item); },
  dispose() { model.disposed = true; },
  update(dt: number, _yaw: number, _pitch: number, crouching: boolean) { model.frames.push({dt, crouching}); },
  root: model.root,
});

// --- broadcastLocal: 10Hz payload {id,x,y,z,yaw,pitch,seq} ---
const sent: string[] = [];
let now = 1000;
const local = new Presence('me', text => { sent.push(text); }, {now: () => now});
const player = {position: [10, 64, -3] as const, yaw: 1.2, pitch: -0.1};

assert.equal(local.broadcastLocal(player), true, 'first broadcast sends');
assert.equal(sent.length, 1);
const first = JSON.parse(sent[0]) as PresencePayload;
assert.deepEqual(Object.keys(first).sort(), ['id', 'pitch', 'seq', 'x', 'y', 'yaw', 'z']);
assert.deepEqual(first, {id: 'me', x: 10, y: 64, z: -3, yaw: 1.2, pitch: -0.1, seq: 1});

assert.equal(local.broadcastLocal(player), false, 'immediate repeat is throttled (10Hz)');
assert.equal(sent.length, 1);
now += 99;
assert.equal(local.broadcastLocal(player), false, '99ms still throttled');
now += 1;
assert.equal(local.broadcastLocal(player), true, '100ms boundary sends');
assert.equal((JSON.parse(sent[1]) as PresencePayload).seq, 2, 'seq increments per send');

// --- applyRemote: senderID+seq dedup, latest-seq-wins under delay/reorder ---
const fakes = new Map<string, FakeModel>();
const remote = new Presence('me', () => {}, {
  now: () => now,
  createModel: (id: string) => {
    const fake = makeFake();
    fakes.set(id, fake);
    return tickOf(fake);
  },
});

assert.equal(remote.applyRemote({id: 'me', x: 0, y: 64, z: 0, yaw: 0, pitch: 0, seq: 99}), false, 'own echo dropped by senderID');
assert.equal(remote.size, 0);

assert.equal(remote.applyRemote({id: 'a', x: 1, y: 64, z: 1, yaw: 0.5, pitch: 0, seq: 1}), true);
assert.equal(remote.applyRemote({id: 'a', x: 2, y: 64, z: 2, yaw: 0.6, pitch: 0, seq: 2}), true);
// Delayed duplicate of seq 1 arrives after seq 2: must not rewind.
assert.equal(remote.applyRemote({id: 'a', x: 1, y: 64, z: 1, yaw: 0.5, pitch: 0, seq: 1}), false, 'stale seq ignored');
// Exact duplicate also ignored.
assert.equal(remote.applyRemote({id: 'a', x: 2, y: 64, z: 2, yaw: 0.6, pitch: 0, seq: 2}), false, 'duplicate seq ignored');
const a = remote.remote('a')!;
assert.deepEqual([a.x, a.y, a.z, a.seq], [2, 64, 2, 2], 'latest seq wins');
// Reordered: seq 4 applied, then late seq 3 dropped.
assert.equal(remote.applyRemote({id: 'a', x: 4, y: 64, z: 4, yaw: 0, pitch: 0, seq: 4}), true);
assert.equal(remote.applyRemote({id: 'a', x: 3, y: 64, z: 3, yaw: 0, pitch: 0, seq: 3}), false);
assert.equal(remote.remote('a')!.x, 4);

// Object overload parity: (id, pos, yaw, pitch, seq) form.
assert.equal(remote.applyRemote('b', [5, 65, 6], 1, 0.2, 7), true);
assert.deepEqual([remote.remote('b')!.x, remote.remote('b')!.seq], [5, 7]);

// Replicas begin at the first pose. Movement targets are queued for rendering.
const replica = fakes.get('a')!;
assert.equal(fakes.size, 2, 'one replica per remote sender');
assert.deepEqual([replica.x, replica.y, replica.z], [1, 64, 1], 'A packet alone cannot move the replica');

// Local Movement/Collision untouched: broadcast only reads the local player.
const frozen = Object.freeze({position: Object.freeze([0, 64, 0]) as unknown as [number, number, number], yaw: 0, pitch: 0});
assert.equal(local.broadcastLocal(frozen), false, 'throttled call never mutates local player');
assert.deepEqual([...frozen.position], [0, 64, 0]);

const crouched = {crouching: true, swingCount: 2};
assert.equal(local.broadcastLocal(player, crouched), true, 'Changed animation bypasses pose throttling');
assert.equal(local.broadcastLocal(player, crouched), false, 'Unchanged animation remains throttled');
const crouchPacket = JSON.parse(sent.at(-1)!) as PresencePayload;
assert.deepEqual({crouching: crouchPacket.crouching, swingCount: crouchPacket.swingCount}, crouched);
assert.equal(local.broadcastLocal(player, {crouching: false, swingCount: 2}), true, 'Standing up sends immediately');
local.snapNextPose();
assert.equal(local.broadcastLocal(player, {crouching: false, swingCount: 2}), true, 'A teleport bypasses pose throttling');
assert.equal(JSON.parse(sent.at(-1)!).teleport, true);
now += 100;
assert(local.broadcastLocal(player));
assert.equal(JSON.parse(sent.at(-1)!).teleport, undefined, 'The next pose resumes normal movement');

const pose = {...crouchPacket, id: 'animated'};
assert(remote.applyRemote(pose));
const animated = fakes.get(pose.id)!;
assert.equal(animated.swings, 0, 'First pose never replays a previous swing');
assert.deepEqual(animated.frames.at(-1), {dt: 0, crouching: true});
assert(remote.applyRemote({...pose, seq: pose.seq + 1, swingCount: 3}));
assert(remote.applyRemote({...pose, seq: pose.seq + 2, swingCount: 3}));
assert.equal(remote.applyRemote({...pose, seq: pose.seq + 1, swingCount: 4}), false);
assert.equal(animated.swings, 1, 'Repeated or stale snapshots cannot restart the swing');
remote.update(.16);
assert.deepEqual(animated.frames.at(-1), {dt: .16, crouching: true}, 'Frames between packets advance the animation');
assert(remote.applyRemote({...pose, seq: pose.seq + 3, crouching: false, swingCount: 3}));
remote.update(.02);
assert.deepEqual(animated.frames.at(-1), {dt: .02, crouching: false});
assert(remote.applyRemote({...pose, seq: pose.seq + 4, crouching: 1 as unknown as boolean, swingCount: 3.5}));
remote.update(.02);
assert.deepEqual(animated.frames.at(-1), {dt: .02, crouching: false}, 'Only boolean true sets crouching');
assert.equal(animated.swings, 1, 'Invalid swing counters are ignored');

const holding = {...crouched, heldItem: 'oak_planks'};
assert(local.broadcastLocal(player, holding), 'Selecting an item bypasses pose throttling');
assert.equal(local.broadcastLocal(player, holding), false, 'An unchanged item is throttled');
const heldPose = {...JSON.parse(sent.at(-1)!) as PresencePayload, id: 'builder'};
assert(remote.applyRemote(heldPose));
const builder = fakes.get(heldPose.id)!;
assert.deepEqual(builder.items, ['oak_planks'], 'A late joiner sees the item already in hand');
assert(remote.applyRemote({...heldPose, seq: heldPose.seq + 1}));
assert.deepEqual(builder.items, ['oak_planks'], 'Unchanged snapshots do not rebuild the item');
assert(local.broadcastLocal(player, {...holding, heldItem: null}), 'An empty hand is sent immediately');
assert.equal(JSON.parse(sent.at(-1)!).heldItem, null);
assert(remote.applyRemote({...heldPose, seq: heldPose.seq + 2, heldItem: null}));
assert.equal(remote.applyRemote({...heldPose, seq: heldPose.seq + 1}), false, 'Stale poses cannot restore the old item');
assert(remote.applyRemote({...heldPose, seq: heldPose.seq + 3, heldItem: 'a'.repeat(129)}));
assert.deepEqual(builder.items, ['oak_planks', null]);
assert(remote.remove(heldPose.id));
assert(builder.disposed, 'Leaving disposes the remote render resources');

// Movement continues between packets received at uneven intervals.
const moving = makeFake();
let receivedAt = 1000;
const movement = new Presence('me', () => {}, {now: () => receivedAt, createModel: () => tickOf(moving)});
const start = {id: 'walker', x: 0, y: 64, z: 0, yaw: 170 * Math.PI / 180, pitch: 0, seq: 1};
assert(movement.applyRemote(start));
receivedAt = 1100;
assert(movement.applyRemote({...start, x: 1, y: 65, z: -1, yaw: -start.yaw, pitch: .2, seq: 2}));
assert.equal(moving.x, 0, 'The incoming pose is buffered');
assert.equal(movement.remote(start.id)!.x, 1, 'The latest network pose is still available immediately');
receivedAt = 1200;
movement.update(.05);
assert.deepEqual([moving.x, moving.y, moving.z], [.5, 64.5, -.5]);
const [yaw, pitch, dx, dz] = moving.ticks.at(-1)!;
assert(Math.abs(Math.abs(yaw) - Math.PI) < .001, 'Turning across ±π follows the short arc');
assert.deepEqual([pitch, dx, dz], [.1, .5, -.5], 'The walk cycle uses interpolated movement');
receivedAt = 1220;
assert(movement.applyRemote({...start, x: 2.2, y: 66.2, z: -2.2, seq: 3}));
receivedAt = 1300;
movement.update(.05);
assert.equal(moving.x, 1.5, 'Interpolation follows timestamps when packet arrival varies');
receivedAt = 1450;
movement.update(.05);
assert.equal(moving.x, 2.2, 'A delayed packet cannot move the player past their last known position');
assert(movement.applyRemote({...start, x: 3.2, seq: 4}));
movement.update(.05);
assert.equal(moving.x, 2.2, 'A late packet resumes from the held pose without jumping ahead');
receivedAt = 1525;
movement.update(.05);
assert.equal(moving.x, 2.7, 'Motion resumes smoothly after a late packet');
assert(movement.applyRemote({...start, x: 1, seq: 5, teleport: true}));
assert.deepEqual([moving.x, moving.y, moving.z], [1, 64, 0], 'Nearby teleports apply immediately');
movement.update(.05);
assert.equal(moving.x, 1, 'Old poses cannot pull a teleported player back');
receivedAt = 2100;
assert(movement.applyRemote({...start, x: 5, seq: 6}));
assert.equal(moving.x, 5, 'A long interruption restarts interpolation from the fresh pose');
receivedAt = 2200;
assert(movement.applyRemote({...start, x: 30, seq: 7}));
assert.equal(moving.x, 30, 'Large jumps from older clients snap without a teleport flag');

// Leave: replica detached from the scene graph.
assert.equal(remote.remove('a'), true);
assert.equal(replica.detached, true, 'replica root removed on leave');
assert.equal(remote.remote('a'), undefined);
assert.equal(remote.remove('a'), false, 'double remove is a no-op');

console.log('Multiplayer presence passed: pose throttling, interpolation, teleports, crouch, and swing.');
