import {Quaternion,Vector3,Group,type MeshBasicMaterial} from 'three';
import type {World} from '../minecraft/WorldLoader';
import {readRubble,writeRubble,type RubbleSection} from '../viewer/RubbleStore';
import {FragmentMesh,type Shard} from './FragmentMesh';
import type {Vec3} from '../minecraft/types';

// Positions relative to a 16-block section preserve precision at distant
// coordinates. Only the packed form (66 bytes per piece) survives at distance.
export const shardWords=33;
const coord=1024,unit=32767;
function section(p:Vector3){return [Math.floor(p.x/16),Math.floor(p.y/16),Math.floor(p.z/16)].join(',');}
function origin(key:string){
  const [x,y,z]=key.split(',').map(Number);
  return new Vector3(x*16,y*16,z*16);
}

// Test the actual underside after rotation. A neighbouring ledge can touch
// the moving collision box without supporting the shard's centre of mass.
const corner=new Vector3();
export function bottomOffset(p:Shard){
  let bottom=0;
  for(const v of p.vertices)bottom=Math.min(bottom,corner.copy(v).applyQuaternion(p.rotation).y);
  return bottom;
}
export function supported(world:World,p:Shard){
  const {x,y,z}=p.center;
  const bottom=y+bottomOffset(p);
  // Allow the contact gap and rounding of packed positions/rotations.
  const floor=world.particleCollision(x,bottom+.003,z);
  return floor!==null&&Math.abs(bottom-floor)<=.003;
}
export function packShard(piece:Shard,base:Vector3,data:Int16Array,i:number){
  const p=piece.center,q=piece.rotation;
  data[i++]=Math.round((p.x-base.x)*coord);data[i++]=Math.round((p.y-base.y)*coord);data[i++]=Math.round((p.z-base.z)*coord);
  data[i++]=Math.round(q.x*unit);data[i++]=Math.round(q.y*unit);data[i++]=Math.round(q.z*unit);data[i++]=Math.round(q.w*unit);
  data[i++]=piece.id;data[i++]=Math.round(piece.soot*unit);
  for(const v of piece.vertices){
    data[i++]=Math.round(v.x*unit);data[i++]=Math.round(v.y*unit);data[i++]=Math.round(v.z*unit);
  }
}
export function unpackShard(data:Int16Array,i:number,base:Vector3):Shard{
  const center=new Vector3().fromArray(data,i).multiplyScalar(1/coord).add(base);
  const rotation=new Quaternion().fromArray(data,i+3).normalize();
  const vertices=Array.from({length:8},(_,j)=>new Vector3().fromArray(data,i+9+j*3).multiplyScalar(1/unit));
  return {center,rotation,vertices,id:data[i+7]&65535,soot:data[i+8]/unit};
}

interface Page extends RubbleSection {base:Vector3;batch?:FragmentMesh}
export class Rubble {
  private pages=new Map<string,Page>();
  private changed=new Set<string>();
  private wasEditing=false;
  private dirty=new Set<string>();
  private timer?:ReturnType<typeof setTimeout>;
  private disposed=false;
  constructor(private world:World,private root:Group,private material:MeshBasicMaterial,private persistent:boolean){}
  get count(){let n=0;for(const page of this.pages.values())n+=page.data.length/shardWords;return n;}
  get drawn(){let n=0;for(const page of this.pages.values())if(page.batch)n+=page.data.length/shardWords;return n;}
  invalidate(positions:readonly Vec3[]){
    for(const [x,y,z] of positions){
      this.changed.add(`${x>>4},${y>>4},${z>>4}`);
      // A tall fence or a floor on the last row can support the next section.
      if((y&15)>=14)this.changed.add(`${x>>4},${(y>>4)+1},${z>>4}`);
    }
  }
  snapshot():RubbleSection[]{
    return [...this.pages.values()].map(({key,data})=>({key,data:data.slice()}));
  }
  async restore(snapshot?:RubbleSection[]){
    if(!snapshot&&(!this.persistent||!this.world.edits.scorches.length))return;
    try{
      const sections=snapshot??await readRubble(this.world.name);
      if(this.disposed)return;
      for(const {key,data} of sections){
        if(data instanceof Int16Array&&data.length%shardWords===0)this.pages.set(key,{key,data:snapshot?data.slice():data,base:origin(key)});
      }
    }catch(error){console.warn('Failed to restore fragments',error);}
  }
  private replace(key:string,data:Int16Array){
    this.pages.get(key)?.batch?.dispose();
    if(data.length)this.pages.set(key,{key,data,base:origin(key)});
    else this.pages.delete(key);
    if(this.persistent){
      this.dirty.add(key);
      this.timer??=setTimeout(()=>this.flush(),200);
    }
  }
  deposit(pieces:Shard[]){
    const groups=new Map<string,Shard[]>();
    for(const p of pieces){
      const key=section(p.center);
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key)!.push(p);
    }
    for(const [key,group] of groups){
      const old=this.pages.get(key)?.data,start=old?.length??0,base=origin(key);
      const data=new Int16Array(start+group.length*shardWords);
      if(old)data.set(old);
      group.forEach((p,i)=>packShard(p,base,data,start+i*shardWords));
      this.replace(key,data);
    }
  }
  // A second impact must release debris above a newly excavated floor.
  lift(center:Vector3,radius:number){
    const lifted:Shard[]=[];
    for(const page of this.pages.values()){
      if(page.base.distanceToSquared(center)>(radius+28)**2)continue;
      const {base,data,key}=page;
      let write=0;
      for(let i=0;i<data.length;i+=shardWords){
        const dx=data[i]/coord+base.x-center.x,dy=data[i+1]/coord+base.y-center.y,dz=data[i+2]/coord+base.z-center.z;
        if(dx*dx+dy*dy+dz*dz<=radius*radius)lifted.push(unpackShard(data,i,base));
        else{
          if(write!==i)data.copyWithin(write,i,i+shardWords);
          write+=shardWords;
        }
      }
      if(write<data.length)this.replace(key,data.slice(0,write));
    }
    return lifted;
  }
  update(eye:Vector3){
    const falling:Shard[]=[];
    const editing=this.world.stats.editing,relight=this.wasEditing&&!editing;
    this.wasEditing=editing;
    for(const page of this.pages.values()){
      const {base,data}=page;
      const dx=Math.max(0,Math.abs(eye.x-base.x-8)-8),dy=Math.max(0,Math.abs(eye.y-base.y-8)-8),dz=Math.max(0,Math.abs(eye.z-base.z-8)-8);
      const range=page.batch?48:40;
      const nearby=dx*dx+dy*dy+dz*dz<=range*range&&this.world.collision.loaded(base.x,base.z);
      if(!nearby&&page.batch){page.batch.dispose();page.batch=undefined;}
      if(relight)page.batch?.relight(this.world);
      // Validate restored sections before drawing, and revisit only sections
      // whose terrain changed. Distant sections wait until they become visible.
      if(nearby&&(!page.batch||this.changed.has(page.key))){
        const pieces:Shard[]=[];
        let write=0;
        for(let i=0;i<data.length;i+=shardWords){
          const p=unpackShard(data,i,base);
          if(!this.world.assets.manifest.blocks[p.id])continue;
          if(!supported(this.world,p)){falling.push(p);continue;}
          if(write!==i)data.copyWithin(write,i,i+shardWords);
          write+=shardWords;
          pieces.push(p);
        }
        if(write<data.length)this.replace(page.key,data.slice(0,write));
        const current=this.pages.get(page.key);
        if(current&&!current.batch){
          current.batch=new FragmentMesh(pieces,this.material,this.world,false);
          this.root.add(current.batch.mesh);
        }
      }
    }
    this.changed.clear();
    return falling;
  }
  flush(){
    clearTimeout(this.timer);this.timer=undefined;
    if(!this.dirty.size)return;
    const sections=Array.from(this.dirty,key=>({key,data:this.pages.get(key)?.data??new Int16Array()}));
    this.dirty.clear();
    void writeRubble(this.world.name,sections).catch(error=>console.warn('Failed to save fragments',error));
  }
  dispose(){
    this.disposed=true;
    this.flush();
    for(const page of this.pages.values())page.batch?.dispose();
    this.pages.clear();
  }
}
