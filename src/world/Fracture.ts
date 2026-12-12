import {BufferAttribute,BufferGeometry,DynamicDrawUsage,Mesh,MeshBasicMaterial,Quaternion,Vector3} from 'three';
import type {AssetManager} from '../core/AssetManager';
import type {Collision} from '../core/Collision';
import {directions} from '../minecraft/BlockState';
import type {BlastCell} from '../minecraft/Blast';
import {faceCorners} from '../minecraft/Mesher';
import type {BlockHit} from '../minecraft/Target';
import type {Vec3} from '../minecraft/types';

const corners=Array.from({length:8},(_,i):Vec3=>[i&1,i>>1&1,i>>2&1]);
const faces=Array.from({length:6},(_,i)=>faceCorners([0,0,0],[1,1,1],i).map(([x,y,z])=>x+2*y+4*z));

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

interface Fragment {
  vertices:Vector3[];center:Vector3;velocity:Vector3;rotation:Quaternion;axis:Vector3;
  uv:number[];tint:number[];spin:number;age:number;life:number;radius:number;resting:boolean;
}
const capacity=320,burstLimit=144,fragmentScale=.45;
const dynamic=(size:number)=>new BufferAttribute(new Float32Array(capacity*24*size),size).setUsage(DynamicDrawUsage);

export class Fragments {
  private positions=dynamic(3);
  private colors=dynamic(3);
  private uvs=dynamic(2);
  private pieces:Fragment[]=[];
  private rotation=new Quaternion();
  private transformed=corners.map(()=>new Vector3());
  private normal=new Vector3();
  private edge=new Vector3();
  readonly mesh:Mesh<BufferGeometry,MeshBasicMaterial>;
  constructor(private assets:AssetManager){
    const geometry=new BufferGeometry();
    geometry.setAttribute('position',this.positions);
    geometry.setAttribute('color',this.colors);
    geometry.setAttribute('uv',this.uvs);
    const indices:number[]=[];
    for(let i=0;i<capacity*24;i+=4)indices.push(i,i+1,i+2,i,i+2,i+3);
    geometry.setIndex(indices);
    this.mesh=new Mesh(geometry,new MeshBasicMaterial({map:assets.opaque.map,vertexColors:true,alphaTest:.12}));
    this.mesh.frustumCulled=false;
    this.mesh.visible=false;
    this.mesh.name='Fractured blocks';
  }
  spawn(cells:BlastCell[],hit:BlockHit,random:()=>number){
    const {atlas,blocks}=this.assets.manifest,columns=Math.floor(atlas.size/atlas.cell);
    const normal=new Vector3(...directions[hit.face]),origin=new Vector3(...hit.point);
    // Distribute the budget across the exposed crater, including its rim.
    const candidates=cells.filter(cell=>blocks[cell.id].solid).map(cell=>{
      const depth=new Vector3(...cell.position).addScalar(.5).sub(origin).dot(normal);
      return {cell,rank:random()+cell.strength*.35+Math.min(0,depth)*.23};
    }).sort((a,b)=>b.rank-a.rank);
    let emitted=0;
    for(const {cell} of candidates){
      if(emitted>=burstLimit)break;
      const block=blocks[cell.id];
      if(cell.box.to.some((n,i)=>n-cell.box.from[i]<.05))continue;
      for(const shape of fracture(cell,hit.point,random)){
        const local=new Vector3();
        for(const p of shape)local.add(this.normal.set(...p));
        local.multiplyScalar(1/8);
        const center=new Vector3(...cell.position).add(local);
        const vertices=shape.map(v=>new Vector3(...v).sub(local));
        const velocity=center.clone().sub(origin);
        // Sliding along the struck face sends rubble back through the opening.
        velocity.addScaledVector(normal,-velocity.dot(normal)).normalize().multiplyScalar(2+random()*4);
        velocity.addScaledVector(normal,3+cell.strength*7+random()*3);
        velocity.y+=2+random()*3;
        const uv:number[]=[],tint:number[]=[];
        for(const [side,face] of faces.entries()){
          const tile=atlas.tiles[(block.cube?block.tiles[side]:block.particle)??block.tiles[0]]??atlas.tiles[0];
          const [w,h]=tile.size??[atlas.pixels-1,atlas.pixels-1];
          const x=(tile.start%columns+.5)*atlas.cell,y=(Math.floor(tile.start/columns)+.5)*atlas.cell;
          const color=block.tinted[side]?block.tint:[1,1,1];
          tint.push(...color);
          for(const index of face){
            const p=shape[index],u=side<2?p[2]:p[0],v=side===2||side===3?p[2]:p[1];
            uv.push((x+((side===0||side===5?1-u:u)-.5)*w)/atlas.size,1-(y+(.5-v)*h)/atlas.size);
          }
        }
        const axis=new Vector3(random()-.5,random()-.5,random()-.5).normalize();
        const radius=Math.max(...vertices.map(v=>v.length()))*fragmentScale*.58;
        this.pieces.push({vertices,uv,tint,center,velocity,axis,radius,rotation:new Quaternion(),spin:4+random()*9,age:0,life:2.1+random()*1.3,resting:false});
        emitted++;
      }
    }
    if(this.pieces.length>capacity)this.pieces.splice(0,this.pieces.length-capacity);
  }
  private step(p:Fragment,dt:number,collision:Collision){
    if(p.resting)return;
    const v=p.velocity,r=p.radius;
    v.y-=23*dt;
    const desired:Vec3=[v.x*dt,v.y*dt,v.z*dt];
    const move=collision.particleMove([p.center.x,p.center.y-r,p.center.z],desired,r);
    p.center.x+=move[0];p.center.y+=move[1];p.center.z+=move[2];
    for(let i=0;i<3;i++)if(Math.abs(desired[i]-move[i])>1e-6){
      v.setComponent(i,-v.getComponent(i)*.32);
      v.multiplyScalar(.73);p.spin*=.6;
      if(i===1&&desired[i]<0&&v.lengthSq()<.55)p.resting=true;
    }
    p.rotation.premultiply(this.rotation.setFromAxisAngle(p.axis,p.spin*dt));
  }
  update(dt:number,collision:Collision){
    let n=0;
    const steps=Math.ceil(dt*60);
    for(const p of this.pieces){
      p.age+=dt;
      if(p.age>=p.life)continue;
      this.pieces[n]=p;
      for(let i=0;i<steps;i++)this.step(p,dt/steps,collision);
      const scale=fragmentScale*Math.min(1,(p.life-p.age)*3);
      const flash=Math.max(0,1-p.age*2.4)**2;
      for(let i=0;i<8;i++)this.transformed[i].copy(p.vertices[i]).applyQuaternion(p.rotation).multiplyScalar(scale).add(p.center);
      this.uvs.set(p.uv,n*48);
      for(let i=0;i<6;i++){
        const face=faces[i],a=this.transformed[face[0]];
        this.normal.subVectors(this.transformed[face[1]],a).cross(this.edge.subVectors(this.transformed[face[3]],a)).normalize();
        const shade=(.58+.33*this.normal.y+.11*this.normal.x)*(.12+this.assets.daylight.value*.88);
        for(let j=0;j<4;j++){
          const index=n*24+i*4+j,v=this.transformed[face[j]];
          this.positions.setXYZ(index,v.x,v.y,v.z);
          this.colors.setXYZ(index,p.tint[i*3]*shade+flash*3,p.tint[i*3+1]*shade+flash,p.tint[i*3+2]*shade+flash*.2);
        }
      }
      n++;
    }
    this.pieces.length=n;
    this.mesh.visible=n>0;
    if(!n)return;
    this.mesh.geometry.setDrawRange(0,n*36);
    for(const attr of [this.positions,this.colors,this.uvs]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,n*24*attr.itemSize);attr.needsUpdate=true;
    }
  }
  dispose(){this.mesh.geometry.dispose();this.mesh.material.dispose();}
}
