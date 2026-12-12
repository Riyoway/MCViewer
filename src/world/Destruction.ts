import {Group,InstancedMesh,Matrix4,MeshBasicMaterial,Quaternion,Vector3,type Camera} from 'three';
import {launcherGeometry} from '../core/Launcher';
import {advanceRocket,blastCells,blastRadius,type BlastCell,type Rocket} from '../minecraft/Blast';
import type {BlockHit} from '../minecraft/Target';
import type {World} from '../minecraft/WorldLoader';
import type {Vec3} from '../minecraft/types';
import {BlastCloud,randomStream} from './BlastCloud';
import {Fragments} from './Fracture';
import type {AudioManager} from '../core/AudioManager';

const forward=new Vector3(0,0,-1),size=new Vector3(1,1,1);
export class Destruction {
  private root=new Group();
  readonly fragments:Fragments;
  readonly cloud:BlastCloud;
  readonly rockets:(Rocket&{offset:Vec3})[]=[];
  private bodies=new InstancedMesh(launcherGeometry(true),new MeshBasicMaterial({vertexColors:true}),8);
  private pose=new Matrix4();
  private turn=new Quaternion();
  private position=new Vector3();
  private cooldown=0;
  constructor(private world:World,private audio:AudioManager,public radius:number,private notify:(hit:BlockHit,radius:number)=>void){
    this.fragments=new Fragments(world.assets);
    this.cloud=new BlastCloud(world.assets.daylight);
    this.bodies.count=0;this.bodies.frustumCulled=false;
    this.root.add(this.bodies,this.fragments.mesh,this.cloud.mesh);
    world.root.add(this.root);
  }
  fire(eye:Vec3,look:Vec3,camera:Camera){
    if(this.cooldown>0||this.rockets.length>=8)return false;
    this.cooldown=.65;
    // Blend from the hand into the aiming ray over the first few blocks.
    // The collision ray itself starts at the eye so nearby walls still stop it.
    const offset=new Vector3(.3,-.26,0).applyQuaternion(camera.quaternion).toArray() as Vec3;
    this.rockets.push({position:[...eye],look:[...look],offset,distance:0,radius:blastRadius(this.radius)});
    this.audio.blastSound('launch');
    return true;
  }
  private impact(hit:BlockHit,radius:number,cells:BlastCell[],camera:Camera){
    const [x,y,z]=hit.position;
    const random=randomStream(Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791));
    this.fragments.spawn(cells,hit,random);
    this.cloud.burst(hit,radius,random);
    this.world.assets.surface.set(this.world.edits.scorches,true);
    this.audio.blastSound('impact',camera.position.distanceTo(this.position.set(...hit.point)));
  }
  // On peers the validated edit stream owns the terrain, never the VFX packet.
  showRemote(hit:BlockHit,radius:number,camera:Camera){
    const cells=blastCells(this.world.voxels,this.world.assets.manifest.blocks,hit,radius);
    this.world.edits.scorch({point:hit.point,radius});
    this.impact(hit,radius,cells,camera);
  }
  update(dt:number,camera:Camera){
    this.cooldown=Math.max(0,this.cooldown-dt);
    this.world.assets.surface.update(dt);
    let count=0;
    for(const rocket of this.rockets){
      const previous=rocket.distance;
      const hit=advanceRocket(rocket,this.world.voxels,this.world.assets.manifest.blocks,dt);
      const {position,look,distance,radius,offset}=rocket;
      const visualPoint=(d:number)=>position.map((n,i)=>n-look[i]*(distance-d)+offset[i]*Math.max(0,1-d/7)) as Vec3;
      // Space exhaust samples by distance instead of frame count.
      for(let d=(Math.floor(previous/.45)+1)*.45;d<=distance;d+=.45){
        if(d>1.4)this.cloud.trail(visualPoint(d),d);
      }
      if(hit){
        this.notify(hit,radius);
        const cells=this.world.explode(hit,radius);
        this.impact(hit,radius,cells,camera);
        continue;
      }
      if(distance>=96||!this.world.collision.loaded(position[0],position[2]))continue;
      this.rockets[count++]=rocket;
      const visible=visualPoint(distance);
      if(distance>1.2)this.cloud.glow(visible);
      this.turn.setFromUnitVectors(forward,this.position.set(...look));
      this.pose.compose(this.position.set(...visible),this.turn,size);
      this.bodies.setMatrixAt(count-1,this.pose);
    }
    this.rockets.length=this.bodies.count=count;
    if(count)this.bodies.instanceMatrix.needsUpdate=true;
    this.fragments.update(dt,this.world.collision);
    this.cloud.update(dt,camera);
  }
  dispose(){
    this.root.removeFromParent();
    this.bodies.dispose();this.bodies.geometry.dispose();this.bodies.material.dispose();
    this.cloud.dispose();this.fragments.dispose();
  }
}
