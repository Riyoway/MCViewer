import {Group,Quaternion,Vector3} from 'three';
import type {World} from '../minecraft/WorldLoader';
import {fragmentMaterial,FragmentMesh,type Shard} from './FragmentMesh';
import {Rubble} from './Rubble';
import {directions} from '../minecraft/BlockState';
import type {BlastCell} from '../minecraft/Blast';
import type {BlockHit} from '../minecraft/Target';
import type {Vec3} from '../minecraft/types';

const corners=Array.from({length:8},(_,i):Vec3=>[i&1,i>>1&1,i>>2&1]);

// Partition the box with shared oblique planes. Both sides use exactly the
// same cut, so the pieces fit together and cover the original material once.
export function fracture(cell:BlastCell,point:Vec3,random:()=>number){
  const {box,position,strength}=cell;
  const size=box.to.map((n,i)=>n-box.from[i]);
  const order=size.map((n,i)=>({i,length:n*(1+random()*.45)})).sort((a,b)=>b.length-a.length);
  const [a,b,c]=order.map(axis=>axis.i);
  const contact=(point[a]-position[a]-box.from[a])/Math.max(.01,size[a]);
  const split=.42+.16*Math.max(0,Math.min(1,contact));
  const tilt=(random()<.5?-1:1)*(.2+random()*.2),skew=(random()-.5)*.32,cross=(random()-.5)*.5;
  const wedges=size[b]<.35||strength<.37?2:strength<.72?3:4;
  // Break the long dimension of each wedge in two. Do not slice an already
  // thin slab, pane or attachment into slivers.
  const layers=size[c]>.55?[0,.43+.14*random(),1]:[0,1];
  const shards:Vec3[][]=[];
  for(let side=0;side<2;side++){
    const divide=wedges===4||wedges===3&&side===0;
    for(let part=0;part<(divide?2:1);part++)for(let layer=0;layer<layers.length-1;layer++){
      shards.push(corners.map(p=>{
        const v=[...p] as Vec3;
        v[c]=layers[layer+p[c]];
        if(divide&&p[b]!==part)v[b]=.5+cross*(v[c]-.5);
        if(p[a]!==side)v[a]=split+tilt*(v[b]-.5)+skew*(v[c]-.5);
        return v.map((n,i)=>box.from[i]+n*size[i]) as Vec3;
      }));
    }
  }
  return shards;
}

interface Fragment extends Shard {
  velocity:Vector3;axis:Vector3;spin:number;radius:number;resting:boolean;
}
interface Burst {origin:Vector3;pieces:Fragment[];age:number;batch:FragmentMesh}
const fragmentScale=.45,physicsHz=60;

export class Fragments {
  readonly root=new Group();
  readonly resting:Rubble;
  private bursts:Burst[]=[];
  private rotation=new Quaternion();
  private vector=new Vector3();
  private material;
  constructor(private world:World,persistent:boolean){
    this.material=fragmentMaterial(world.assets);
    this.resting=new Rubble(world,this.root,this.material,persistent);
    world.root.add(this.root);
  }
  get stats(){
    return {active:this.bursts.reduce((n,b)=>n+b.pieces.length,0),settled:this.resting.count,drawn:this.resting.drawn};
  }
  spawn(cells:BlastCell[],hit:BlockHit,radius:number,random:()=>number){
    const normal=new Vector3(...directions[hit.face]),origin=new Vector3(...hit.point);
    const pieces:Fragment[]=[];
    const kick=(p:Shard,strength:number)=>{
      const velocity=p.center.clone().sub(origin);
      velocity.addScaledVector(normal,-velocity.dot(normal));
      velocity.add(this.vector.set(random()-.5,random()-.5,random()-.5).multiplyScalar(radius*.57));
      velocity.normalize().multiplyScalar((4+random()*8)*(1+radius*.048));
      velocity.addScaledVector(normal,3+strength*7+random()*4);
      velocity.y+=2.5+random()*4;
      const axis=new Vector3(random()-.5,random()-.5,random()-.5).normalize();
      const size=Math.max(...p.vertices.map(v=>v.length()))*.59;
      pieces.push({...p,velocity,axis,spin:4+random()*10,radius:size,resting:false});
    };
    for(const cell of cells){
      const block=this.world.assets.manifest.blocks[cell.id];
      if(!block.solid||cell.box.to.some((n,i)=>n-cell.box.from[i]<.05))continue;
      for(const shape of fracture(cell,hit.point,random)){
        const local=new Vector3();
        for(const p of shape)local.add(this.vector.set(...p));
        local.multiplyScalar(1/8);
        const vertices=shape.map(v=>new Vector3(...v).sub(local).multiplyScalar(fragmentScale));
        const center=new Vector3(...cell.position).add(local);
        const soot=Math.min(1,.58+cell.strength*.35+random()*.16);
        kick({vertices,center,rotation:new Quaternion(),id:cell.id,soot},cell.strength);
      }
    }
    for(const p of this.resting.lift(origin,radius+1))kick(p,.45);
    if(!pieces.length)return;
    const batch=new FragmentMesh(pieces,this.material,this.world,true);
    this.root.add(batch.mesh);
    this.bursts.push({origin,pieces,age:0,batch});
  }
  private land(p:Fragment,floor:number){
    let bottom=0;
    for(const v of p.vertices)bottom=Math.min(bottom,this.vector.copy(v).applyQuaternion(p.rotation).y);
    p.center.y=floor-bottom+.001;
    p.resting=true;
  }
  private step(p:Fragment,dt:number){
    const v=p.velocity,r=p.radius,c=p.center;
    v.y-=23*dt;
    const dx=v.x*dt,dy=v.y*dt,dz=v.z*dt;
    const x=c.x+dx,y=c.y+dy,z=c.z+dz;
    // Most flight is through empty space. Only run box clipping on approach
    // to a surface. Substeps are shorter than a block even on a slow frame.
    const voxels=this.world.voxels;
    let contact=false;
    for(let Y=Math.floor(y-r);Y<=y+r&&!contact;Y++)for(let Z=Math.floor(z-r);Z<=z+r&&!contact;Z++)
      for(let X=Math.floor(x-r);X<=x+r;X++)if(voxels.get(X,Y,Z)){contact=true;break;}
    if(!contact){
      c.set(x,y,z);
    }else{
      const desired:Vec3=[dx,dy,dz];
      const move=this.world.collision.particleMove([c.x,c.y-r,c.z],desired,r);
      c.x+=move[0];c.y+=move[1];c.z+=move[2];
      for(let i=0;i<3;i++)if(Math.abs(desired[i]-move[i])>1e-6){
        v.setComponent(i,-v.getComponent(i)*.31);
        v.multiplyScalar(.67);p.spin*=.57;
        if(i===1&&dy<0&&v.lengthSq()<.7){this.land(p,c.y-r);return;}
      }
    }
    p.rotation.premultiply(this.rotation.setFromAxisAngle(p.axis,p.spin*dt));
  }
  update(dt:number,eye:Vector3){
    const minY=this.world.data.bounds.min[1]-2;
    for(let i=this.bursts.length-1;i>=0;i--){
      const b=this.bursts[i];
      if(b.origin.distanceToSquared(eye)>96**2){
        this.drop(b);this.bursts.splice(i,1);
        continue;
      }
      const previous=Math.floor(b.age*physicsHz+1e-6);
      b.age+=Math.min(.1,dt);
      const steps=Math.floor(b.age*physicsHz+1e-6)-previous;
      if(!steps)continue;
      const flash=Math.max(0,1-b.age/.34)**2;
      let moving=false;
      for(let j=0;j<b.pieces.length;j++){
        const p=b.pieces[j];
        if(p.center.y<minY)continue;
        for(let k=0;k<steps&&!p.resting;k++)this.step(p,1/physicsHz);
        if(!p.resting)moving=true;
        b.batch.pose(j,p,this.world,flash);
      }
      if(!moving){
        this.resting.deposit(b.pieces.filter(p=>p.resting));
        b.batch.dispose();this.bursts.splice(i,1);
      }else b.batch.upload();
    }
    this.resting.update(eye);
  }
  // Finish distant bursts and midair saves while the supporting terrain is
  // still resident. No physics state has to be kept for an unloaded region.
  private drop(b:Burst){
    for(const p of b.pieces){
      if(p.resting)continue;
      const {x,y,z}=p.center;
      if(!this.world.collision.loaded(x,z))continue;
      for(let level=Math.floor(y);level>=this.world.data.bounds.min[1];level--){
        const floor=this.world.particleCollision(x,level,z);
        if(floor!==null&&floor<=y+p.radius){this.land(p,floor);break;}
      }
    }
    this.resting.deposit(b.pieces.filter(p=>p.resting));
    b.batch.dispose();
  }
  flush(){
    for(const b of this.bursts)this.drop(b);
    this.bursts.length=0;
    this.resting.flush();
  }
  dispose(){
    this.flush();
    this.resting.dispose();
    this.material.dispose();
    this.root.removeFromParent();
  }
}
