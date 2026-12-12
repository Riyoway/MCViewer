import {BoxGeometry,DynamicDrawUsage,InstancedBufferAttribute,InstancedBufferGeometry,Mesh,MeshBasicMaterial,Quaternion,Sphere,Vector3} from 'three';
import {lightmap,type AssetManager} from '../core/AssetManager';
import type {World} from '../minecraft/WorldLoader';

export interface Shard {
  center:Vector3;rotation:Quaternion;vertices:Vector3[];id:number;soot:number;
}

// The atlas is sRGB. As with terrain, light and face tint are applied in
// display space. The soot belongs to the moving shard and does not slide
// over it when it tumbles out of the crater.
export function fragmentMaterial(assets:AssetManager){
  const material=new MeshBasicMaterial({map:assets.opaque.map,alphaTest:.12});
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{daylight:assets.daylight,gamma:assets.gamma,debrisScorch:assets.debrisScorch});
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
      ${lightmap}
      attribute vec3 c0,c1,c2,c3,c4,c5,c6,c7;
      attribute vec4 centerAge,orientation,region;
      attribute vec3 tint,illumination;
      varying vec3 vLit;
      varying vec2 vBurn;
      vec3 rotateShard(vec3 p){
        return p+2.*cross(orientation.xyz,cross(orientation.xyz,p)+orientation.w*p);
      }`).replace('#include <begin_vertex>',`
      vec3 a=position+.5;
      vec3 p=mix(mix(mix(c0,c1,a.x),mix(c2,c3,a.x),a.y),
                 mix(mix(c4,c5,a.x),mix(c6,c7,a.x),a.y),a.z);
      vec3 transformed=rotateShard(p)+centerAge.xyz;
      vec3 n=rotateShard(normal);
      float shade=.77+.19*n.y+.08*n.x;
      vLit=tint*shade*minecraftLight(illumination.xy,0.);
      vBurn=vec2(illumination.z,centerAge.w);
      vec2 faceUV=abs(normal.y)>.5?p.xz:abs(normal.x)>.5?p.zy:p.xy;
      vMapUv=region.xy+region.zw*faceUV;
      `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      uniform float debrisScorch;
      varying vec3 vLit;
      varying vec2 vBurn;`).replace('#include <color_fragment>',`
      vec4 lit=sRGBTransferOETF(diffuseColor);
      lit.rgb*=vLit;
      diffuseColor=sRGBTransferEOTF(lit);
      vec3 charred=mix(vec3(.22,.18,.15),vec3(.045,.031,.023),vBurn.x);
      diffuseColor.rgb*=mix(vec3(1.),charred,debrisScorch);
      diffuseColor.rgb+=vec3(1.15,.36,.075)*vBurn.y;
      `);
  };
  material.customProgramCacheKey=()=> 'scorched-fragments-v1';
  return material;
}

// One draw per moving burst or nearby resting section. The eight corners
// describe the original oblique cuts. Only the moving poses and light change.
export class FragmentMesh {
  readonly mesh:Mesh<InstancedBufferGeometry,MeshBasicMaterial>;
  private center:InstancedBufferAttribute;
  private rotation:InstancedBufferAttribute;
  private illumination:InstancedBufferAttribute;
  constructor(pieces:Shard[],material:MeshBasicMaterial,world:World,moving:boolean){
    const geometry=new InstancedBufferGeometry(),box=new BoxGeometry();
    geometry.index=box.index;
    for(const name of ['position','uv','normal'])geometry.setAttribute(name,box.attributes[name]);
    const attribute=(name:string,size:number,dynamic=false)=>{
      const attr=new InstancedBufferAttribute(new Float32Array(pieces.length*size),size);
      if(dynamic)attr.setUsage(DynamicDrawUsage);
      geometry.setAttribute(name,attr);
      return attr;
    };
    this.center=attribute('centerAge',4,moving);
    this.rotation=attribute('orientation',4,moving);
    this.illumination=attribute('illumination',3,moving);
    const region=attribute('region',4),tint=attribute('tint',3);
    const corners=Array.from({length:8},(_,i)=>attribute('c'+i,3));
    const {atlas,blocks}=world.assets.manifest,columns=Math.floor(atlas.size/atlas.cell);
    pieces.forEach((p,i)=>{
      const block=blocks[p.id],tile=atlas.tiles[block.particle??block.tiles[0]]??atlas.tiles[0];
      const [w,h]=tile.size??[atlas.pixels-1,atlas.pixels-1];
      region.setXYZW(i,(tile.start%columns+.5)*atlas.cell/atlas.size,1-(Math.floor(tile.start/columns)+.5)*atlas.cell/atlas.size,w/atlas.size,h/atlas.size);
      if(block.name!=='grass_block'&&block.tinted.some(Boolean))tint.setXYZ(i,block.tint[0],block.tint[1],block.tint[2]);
      else tint.setXYZ(i,1,1,1);
      p.vertices.forEach((v,j)=>corners[j].setXYZ(i,v.x,v.y,v.z));
      this.pose(i,p,world,0);
    });
    geometry.instanceCount=pieces.length;
    this.mesh=new Mesh(geometry,material);
    this.mesh.name=moving?'Flying fragments':'Settled fragments';
    if(!moving){
      // Vertex-shader displacement is invisible to Three's default unit box bounds.
      geometry.boundingSphere=new Sphere().setFromPoints(pieces.map(p=>p.center));
      geometry.boundingSphere.radius+=1;
    }
    this.mesh.frustumCulled=!moving;
  }
  pose(i:number,p:Shard,world:World,flash:number){
    const {x,y,z}=p.center,q=p.rotation,level=world.light(x,y,z);
    this.center.setXYZW(i,x,y,z,flash);
    this.rotation.setXYZW(i,q.x,q.y,q.z,q.w);
    this.illumination.setXYZ(i,(level>>4)/15,(level&15)/15,p.soot);
  }
  relight(world:World){
    for(let i=0;i<this.center.count;i++){
      const level=world.light(this.center.getX(i),this.center.getY(i),this.center.getZ(i));
      this.illumination.setXY(i,(level>>4)/15,(level&15)/15);
    }
    this.illumination.needsUpdate=true;
  }
  upload(){
    this.center.needsUpdate=this.rotation.needsUpdate=this.illumination.needsUpdate=true;
  }
  dispose(){this.mesh.removeFromParent();this.mesh.geometry.dispose();}
}
