import assert from 'node:assert/strict';
import {Vector3,Quaternion,PerspectiveCamera} from 'three';
import {launcherGeometry} from '../src/core/Launcher.ts';
import {CreativeControls} from '../src/core/CreativeControls.ts';
import {AudioManager} from '../src/core/AudioManager.ts';
import {advanceRocket,blastCells,blastRadius,defaultBlastRadius,defaultFireInterval,fireInterval,maxBlastRadius,maxScorches,minFireInterval,type Rocket} from '../src/minecraft/Blast.ts';
import {EditStore} from '../src/minecraft/EditStore.ts';
import {faceCorners} from '../src/minecraft/Mesher.ts';
import {Voxels} from '../src/minecraft/Voxels.ts';
import {World} from '../src/minecraft/WorldLoader.ts';
import type {Block,Vec3} from '../src/minecraft/types.ts';
import type {BlockHit} from '../src/minecraft/Target.ts';
import type {AssetManager} from '../src/core/AssetManager.ts';
import {randomStream} from '../src/world/BlastCloud.ts';
import {BlastSurface} from '../src/world/BlastSurface.ts';
import {Destruction} from '../src/world/Destruction.ts';
import {readDestruction} from '../src/ui/DestructionOptions.ts';
import {fracture,Fragments} from '../src/world/Fracture.ts';
import {packShard,unpackShard,shardWords} from '../src/world/Rubble.ts';
import {EditSync} from '../src/multiplayer/EditSync.ts';

const cube={name:'stone',state:'stone',theme:'vanilla',solid:true,tinted:[],tiles:[0],elements:[],collision:[{from:[0,0,0],to:[1,1,1]}]} as unknown as Block;
const blocks=[undefined,cube,{...cube,name:'water',fluid:true},{...cube,collision:[{from:[0,0,0],to:[1,.5,1]}]}] as Block[];
const ground=new Voxels();
ground.fill([-8,-8,-8],[8,0,8],1);
ground.set(0,0,0,2);
const hit:BlockHit={point:[.5,0,.5],position:[0,-1,0],distance:8,face:'up',id:1};
// Both views share the same single-sided prop. The removable prefix must
// exactly match the flying mesh and each part must have outward winding.
const held=launcherGeometry(),flying=launcherGeometry(true);
assert.equal(held.userData.rocketVertices,flying.attributes.position.count);
for(const mesh of [held,flying]){
  const {position,color}=mesh.attributes;
  assert.equal(position.count,color.count);
  const edges=new Map<string,number>();
  let volume=0;
  for(let i=0;i<position.count;i+=3){
    const points=[0,1,2].map(k=>new Vector3().fromBufferAttribute(position,i+k));
    const [a,b,c]=points;
    assert(b.clone().sub(a).cross(c.clone().sub(a)).lengthSq()>1e-15);
    volume+=a.dot(b.clone().cross(c))/6;
    for(let k=0;k<3;k++){
      const start=points[k].toArray().join(','),end=points[(k+1)%3].toArray().join(',');
      const key=[start,end].sort().join('|');
      edges.set(key,(edges.get(key)??0)+(start<end?1:-1));
    }
  }
  assert(volume>0&&[...edges.values()].every(n=>n===0),'closed mesh with consistent winding');
  mesh.dispose();
}
for(const dt of [.1,1/30,1/144]){
  const rocket:Rocket={position:[.5,8,.5],look:[0,-1,0],distance:0,radius:3};
  let contact=null;
  for(let i=0;i<100&&!contact;i++)contact=advanceRocket(rocket,ground,blocks,dt);
  assert.deepEqual(contact?.position,hit.position);
  assert.deepEqual(contact?.point,hit.point);
  assert(Math.abs(rocket.distance-8)<1e-5);
}
const slabWorld=new Voxels();
slabWorld.set(-2,2,-2,3);
const through:Rocket={position:[-1.5,2.75,-3],look:[0,0,1],distance:0,radius:1};
for(let i=0;i<3;i++)assert.equal(advanceRocket(through,slabWorld,blocks,.1),null,'above the slab');
const down:Rocket={position:[-1.5,4,-1.5],look:[0,-1,0],distance:0,radius:1};
assert.equal(advanceRocket(down,slabWorld,blocks,.1),null,'the red tip lifts off before reaching the slab');
const slabHit=advanceRocket(down,slabWorld,blocks,.1)!;
assert.equal(slabHit.point[1],2.5);
assert.equal(blastCells(slabWorld,blocks,slabHit,1)[0].box.to[1],.5);

assert.equal(blastRadius(NaN),defaultBlastRadius);
assert.equal(blastRadius(0),1);
assert.equal(blastRadius(1000),maxBlastRadius);
assert.equal(fireInterval(undefined),defaultFireInterval);
assert.equal(fireInterval(0),.05);
assert.equal(fireInterval(10),2);
assert.equal(fireInterval(.72),.7);
assert.equal(readDestruction('without-a-saved-interval').fireInterval,defaultFireInterval);
let previous=0;
for(let radius=1;radius<=maxBlastRadius;radius++){
  const cells=blastCells(ground,blocks,hit,radius);
  assert(cells.length>previous);
  previous=cells.length;
  assert(cells.every(c=>c.id===1&&Math.hypot(c.position[0],c.position[1]+.5,c.position[2])<radius+.4));
  assert(cells.some(c=>c.strength===1));
  assert(!cells.some(c=>c.position[0]===radius&&c.position[2]===radius),'outside the sphere');
}
const center=blastCells(ground,blocks,hit,3).find(c=>c.strength===1)!;
const slabCell=blastCells(slabWorld,blocks,slabHit,1)[0];
assert.equal(fracture(slabCell,slabHit.point,randomStream(5)).length,4,'skip the extra cut on thin blocks');
const faceIndices=Array.from({length:6},(_,i)=>faceCorners([0,0,0],[1,1,1],i).map(([x,y,z])=>x+2*y+4*z));
function volume(shape:Vec3[]){
  const v=shape.map(p=>new Vector3(...p));
  let result=0;
  for(const [a,b,c,d] of faceIndices){
    result+=v[a].dot(v[b].clone().cross(v[c]))+v[a].dot(v[c].clone().cross(v[d]));
  }
  return result/6;
}
for(const [strength,count] of [[.12,4],[.55,6],[1,8]]){
  for(let seed=0;seed<36;seed++){
    const pieces=fracture({...center,strength},hit.point,randomStream(seed));
    assert.equal(pieces.length,count);
    assert.deepEqual(pieces,fracture({...center,strength},hit.point,randomStream(seed)));
    const masses=pieces.map(volume);
    assert(masses.every(m=>m>.045&&m<.4),'avoid tiny or unbroken cubes');
    assert(Math.abs(masses.reduce((a,b)=>a+b)-1)<1e-6,'shared cuts conserve volume and outward winding');
  }
}

let saved='';
const storage={getItem:()=>saved,setItem:(_:string,s:string)=>{saved=s;}};
const edits=new EditStore('test',storage);
const assets={manifest:{blocks,lookup:{'vanilla:stone':1},worlds:{test:{theme:'vanilla',chunks:[],bounds:{min:[-8,-8,-8],max:[8,8,8]}}}}} as unknown as AssetManager;
const sent:string[]=[];
const sync=new EditSync('host',s=>sent.push(s),{isHost:true,hostId:'host',apply:()=>false});
let batches=0;
const world=new World(assets,'test',undefined,changes=>{batches++;sync.broadcastEdit(changes);},edits);
world.collision.loaded=()=>true;
world.voxels.fill([-8,-8,-8],[8,0,8],1);world.voxels.set(0,0,0,2);
const cells=world.explode(hit,maxBlastRadius);
assert.equal(batches,1,'one local update for all affected columns');
assert(cells.length>256&&sent.length>1);
let remoteCells=0;
const peer=new EditSync('guest',()=>assert.fail(),{isHost:false,hostId:'host',apply:changes=>{remoteCells+=changes.length;return true;}});
for(const packet of sent)assert(peer.applyRemoteEdit(packet));
assert.equal(remoteCells,cells.length);
assert.equal(world.voxels.get(0,-1,0),0);
assert.equal(world.voxels.get(0,0,0),2);
assert.equal(world.voxels.get(5,-5,5),1);
assert.equal(edits.cells.size,cells.length);
world.dispose();
const reloaded=new EditStore('test',storage);
assert.deepEqual(reloaded.scorches,[{point:hit.point,radius:maxBlastRadius}]);
assert.deepEqual(reloaded.cells,edits.cells);
for(let i=0;i<50;i++)reloaded.scorch({point:[i,0,0],radius:1});
assert.equal(reloaded.scorches.length,maxScorches);
reloaded.clear();
const reset=new EditStore('test',storage);
assert.equal(reset.cells.size+reset.scorches.length,0);
const base=new Vector3(-48,-16,3200000),packed=new Int16Array(shardWords);
const original={
  center:base.clone().add(new Vector3(15.823,.131,2.88)),rotation:new Quaternion(.2,-.35,.1,.85).normalize(),soot:.81,id:61564,
  vertices:fracture(center,hit.point,randomStream(8))[0].map(v=>new Vector3(...v).subScalar(.5)),
};
packShard(original,base,packed,0);
const restored=unpackShard(packed,0,base);
assert.equal(restored.id,original.id);
assert(original.center.distanceTo(restored.center)<.001);
assert(original.rotation.angleTo(restored.rotation)<.0001);
assert(restored.vertices.every((v,i)=>v.distanceTo(original.vertices[i])<.00005));

// Exercise the full burst without an asset download. The floor extends far
// beyond the blast so every ejected piece has somewhere to land.
const fixture={...assets,opaque:{map:null},manifest:{...assets.manifest,atlas:{size:32,cell:32,pixels:16,tiles:[{start:0}]}}} as unknown as AssetManager;
const field=new World(fixture,'test');
field.collision.loaded=()=>true;
field.voxels.fill([-50,-4,-50],[50,0,50],1);
const affected=field.explode(hit,3);
const fragments=new Fragments(field,false),eye=new Vector3(0,4,4);
fragments.spawn(affected,hit,3,randomStream(22));
const count=affected.reduce((n,cell)=>n+fracture(cell,hit.point,randomStream(1)).length,0);
assert.equal(fragments.stats.active,count);
assert(count>144);
for(let frame=0;frame<180;frame++)fragments.update(1/30,eye);
assert.deepEqual(fragments.stats,{settled:count,active:0,drawn:count});
fragments.update(.1,new Vector3(-100,0,0));
assert.deepEqual(fragments.stats,{settled:count,active:0,drawn:0});
fragments.update(.1,eye);
assert.equal(fragments.stats.drawn,count);
const near=fragments.resting.lift(new Vector3(),4);
assert(near.length>0&&near.length<count*.75,'the blast scatters material well beyond the crater');
assert.equal(fragments.stats.settled+near.length,count);
fragments.dispose();field.dispose();

// Repeat the impact before the preceding burst finishes. A temporarily
// resting piece in a live batch must fall when the next blast removes its floor.
const deep=new World({...fixture,manifest:{...fixture.manifest,worlds:{test:{
  theme:'vanilla',chunks:[{origin:[0,0,0]}],bounds:{min:[-36,-32,-36],max:[36,32,36]},
}}}} as unknown as AssetManager,'test');
deep.collision.loaded=()=>true;
deep.voxels.fill([-36,-28,-36],[36,0,36],1);
const rubble=new Fragments(deep,false);
const tick=(frames:number)=>{for(let i=0;i<frames;i++)rubble.update(1/60,eye);};
let emitted=0;
for(const seed of [33,34,35,36]){
  const target=deep.target([.5,eye.y,.5],[0,-1,0])!;
  const broken=deep.explode(target,4);
  emitted+=broken.reduce((n,cell)=>n+fracture(cell,target.point,randomStream(seed)).length,0);
  rubble.spawn(broken,target,4,randomStream(seed));
  eye.y=target.point[1]-2;
  tick(seed===33||seed===36?240:40);
}
assert.equal(rubble.stats.active,0);
const landed=rubble.resting.lift(eye,96);
assert.equal(landed.length,emitted,'every piece still exists after successive blasts');
for(const p of landed){
  const {x,y,z}=p.center;
  const heights=p.vertices.map(v=>y+v.clone().applyQuaternion(p.rotation).y);
  const bottom=Math.min(...heights);
  const support=deep.particleCollision(x,bottom+.003,z);
  assert(support!==null&&Math.abs(bottom-support)<.003,'settled debris has solid ground at its centre');
  assert(heights.filter(h=>h-bottom<.001).length>=3,'a face rests on the ground');
}

// The centre column contains a partial block above an intact lower floor.
// Test a support change across a section boundary and a stale saved position.
deep.voxels.set(8,15,8,1);deep.voxels.set(8,9,8,3);
const sample=landed[0],height=-Math.min(...sample.vertices.map(v=>v.clone().applyQuaternion(sample.rotation).y));
sample.center.set(8.5,16+height,8.5);eye.set(8,16,8);
rubble.resting.deposit([sample]);tick(1);
assert.equal(rubble.stats.drawn,1);
assert(deep.applyRemote([{position:[8,15,8],id:0}]));
tick(1);assert.equal(rubble.stats.active,1,'a remote edit wakes rubble above the deleted block');
tick(90);
const onSlab=rubble.resting.lift(new Vector3(8.5,9.5,8.5),.6);
assert.equal(onSlab.length,1);
assert(Math.abs(onSlab[0].center.y-height-9.5)<.003);
sample.center.y=14;
rubble.resting.deposit([sample]);tick(90);
assert.equal(rubble.resting.lift(new Vector3(8.5,9.5,8.5),.6).length,1,'old floating debris settles on load');
rubble.dispose();deep.dispose();

const firingWorld=new World({...fixture,daylight:{value:1},surface:new BlastSurface()} as AssetManager,'test');
firingWorld.collision.loaded=()=>true;
const firingFragments=new Fragments(firingWorld,false);
const camera=new PerspectiveCamera();
const aim={eye:[.5,10,.5] as Vec3,look:[0,0,1] as Vec3};
for(const [button,interval,fps] of [[0,.05,30],[0,.25,60],[0,.65,60],[2,.3,60],[2,2,60]]){
  const launcher=new Destruction(firingWorld,new AudioManager({}),firingFragments,3,()=>assert.fail('The range is empty'),interval);
  const wrongAction=()=>assert.fail('The launcher should consume attack and use');
  const shotFrames:number[]=[];
  let frame=0;
  const controls=new CreativeControls(wrongAction,wrongAction,wrongAction,repeating=>{
    if(launcher.fire(aim.eye,aim.look,camera,undefined,{repeating})){
      shotFrames.push(frame);
      if(interval===minFireInterval)launcher.showLaunch(aim,camera);
    }
    return true;
  });
  controls.down(button);
  for(frame=1;frame<=6*fps;frame++){
    launcher.update(1/fps,camera);
    controls.update(1/fps);
  }
  const framesPerShot=interval*fps;
  assert.deepEqual(shotFrames,Array.from({length:1+Math.floor(6/interval)},(_,i)=>Math.max(0,Math.ceil(i*framesPerShot-1e-8))));
  controls.up(button);
  const shotCount=shotFrames.length;
  for(let i=0;i<120;i++){launcher.update(1/60,camera);controls.update(1/60);}
  assert.equal(shotFrames.length,shotCount,'releasing the input stops automatic fire');
  const peerFlights=launcher.rockets.filter(rocket=>rocket.remote).length;
  launcher.showLaunch(aim,camera);launcher.showLaunch(aim,camera);
  assert.equal(launcher.rockets.filter(rocket=>rocket.remote).length,peerFlights+2,'closely spaced peer packets still render both rockets');
  launcher.dispose();
}
firingFragments.dispose();firingWorld.dispose();
console.log('Destruction passed: launcher fire timing, swept hits, fracture volume, batch sync, terrain support, persistent rubble, culling, scorch marks and reset.');
