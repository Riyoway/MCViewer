import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {launcherGeometry} from '../src/core/Launcher.ts';
import {advanceRocket,blastCells,blastRadius,defaultBlastRadius,maxBlastRadius,maxScorches,type Rocket} from '../src/minecraft/Blast.ts';
import {EditStore} from '../src/minecraft/EditStore.ts';
import {faceCorners} from '../src/minecraft/Mesher.ts';
import {Voxels} from '../src/minecraft/Voxels.ts';
import {World} from '../src/minecraft/WorldLoader.ts';
import type {Block,Vec3} from '../src/minecraft/types.ts';
import type {BlockHit} from '../src/minecraft/Target.ts';
import type {AssetManager} from '../src/core/AssetManager.ts';
import {randomStream} from '../src/world/BlastCloud.ts';
import {fracture} from '../src/world/Fracture.ts';
import {EditSync} from '../src/multiplayer/EditSync.ts';

const cube={name:'stone',state:'stone',theme:'vanilla',solid:true,tiles:[],elements:[],collision:[{from:[0,0,0],to:[1,1,1]}]} as unknown as Block;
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
assert.equal(advanceRocket(through,slabWorld,blocks,.1),null,'above the slab');
const down:Rocket={position:[-1.5,4,-1.5],look:[0,-1,0],distance:0,radius:1};
const slabHit=advanceRocket(down,slabWorld,blocks,.1)!;
assert.equal(slabHit.point[1],2.5);
assert.equal(blastCells(slabWorld,blocks,slabHit,1)[0].box.to[1],.5);

assert.equal(blastRadius(NaN),defaultBlastRadius);
assert.equal(blastRadius(0),1);
assert.equal(blastRadius(1000),maxBlastRadius);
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
console.log('Destruction mode passed: swept hits, blast extent, fragment volume, edit batches, saved scorch marks and reset.');
