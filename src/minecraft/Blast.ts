import type {Block,Vec3} from './types';
import type {Voxels} from './Voxels';
import {outlineBoxes,traceBlock,type BlockHit} from './Target';

export const launcherId='rocket_launcher';
export const defaultBlastRadius=3;
export const maxBlastRadius=6;
export const minFireInterval=.05;
export const defaultFireInterval=.65;
export const maxScorches=24;
export interface Scorch {point:Vec3;radius:number}
export interface BlastCell {
  position:Vec3;
  id:number;
  box:Block['collision'][number];
  strength:number;
}
export function blastRadius(value:unknown){
  return typeof value==='number'&&Number.isFinite(value)?Math.max(1,Math.min(maxBlastRadius,Math.round(value))):defaultBlastRadius;
}
export function fireInterval(value:unknown){
  if(typeof value!=='number'||!Number.isFinite(value))return defaultFireInterval;
  return Math.max(minFireInterval,Math.min(2,Math.round(value*20)/20));
}
export function validScorch(value:unknown):value is Scorch {
  const mark=value as Scorch;
  return Array.isArray(mark?.point)&&mark.point.length===3&&mark.point.every(Number.isFinite)&&blastRadius(mark.radius)===mark.radius;
}

// Sample the occupied shape, including slabs and the individual steps of stairs.
// A sphere grazing a corner leaves the block in place, with just a scorch.
function coverage(box:BlastCell['box'],local:Vec3,radius:number){
  const {from,to}=box;
  let inside=0;
  for(let x=0;x<3;x++)for(let y=0;y<3;y++)for(let z=0;z<3;z++){
    const dx=from[0]+(to[0]-from[0])*(x+.5)/3-local[0];
    const dy=from[1]+(to[1]-from[1])*(y+.5)/3-local[1];
    const dz=from[2]+(to[2]-from[2])*(z+.5)/3-local[2];
    if(dx*dx+dy*dy+dz*dz<radius*radius)inside++;
  }
  return inside/27;
}

export function blastCells(voxels:Voxels,blocks:Block[],hit:BlockHit,radius:number){
  const cells:BlastCell[]=[],[cx,cy,cz]=hit.point;
  for(let y=Math.floor(cy-radius);y<=cy+radius;y++)for(let z=Math.floor(cz-radius);z<=cz+radius;z++)for(let x=Math.floor(cx-radius);x<=cx+radius;x++){
    const id=voxels.get(x,y,z),block=blocks[id];
    if(!id||!block||block.fluid)continue;
    const position:Vec3=[x,y,z],local:Vec3=[cx-x,cy-y,cz-z];
    const direct=position.every((n,i)=>n===hit.position[i]);
    let best:BlastCell|undefined;
    for(const box of outlineBoxes(block)){
      const fraction=coverage(box,local,radius);
      if(!direct&&fraction<.35)continue;
      const distance=Math.hypot(...local.map((n,i)=>n-(box.from[i]+box.to[i])*.5));
      const strength=direct?1:Math.max(0,1-distance/radius)*.75+fraction*.25;
      if(!best||strength>best.strength)best={id,position,box,strength};
    }
    if(best)cells.push(best);
  }
  return cells;
}

export interface Rocket {position:Vec3;look:Vec3;distance:number;radius:number;age?:number}
export function advanceRocket(rocket:Rocket,voxels:Voxels,blocks:Block[],dt:number){
  // Clip the full segment to the same shapes as the crosshair, even on a slow frame.
  const age=rocket.age??0;
  rocket.age=age+Math.min(dt,.1);
  // Ease the prop out of the hand, then cruise. Integrating the curve keeps
  // the position identical at the same time across refresh rates.
  const travel=(t:number)=>30*t-4.5*(1-Math.exp(-6*t));
  const step=travel(rocket.age)-travel(age);
  const hit=traceBlock(voxels,blocks,rocket.position,rocket.look,step);
  const distance=hit?.distance??step;
  for(let i=0;i<3;i++)rocket.position[i]+=rocket.look[i]*distance;
  rocket.distance+=distance;
  return hit;
}
