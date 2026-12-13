import {Group,InstancedMesh,Matrix4,MeshBasicMaterial,Quaternion,Vector3,type Camera} from 'three';
import {launcherGeometry} from '../core/Launcher';
import {soundGroup} from '../minecraft/BlockState';
import {advanceRocket,blastCells,blastRadius,defaultFireInterval,minFireInterval,type BlastCell,type Rocket} from '../minecraft/Blast';
import type {BlockHit} from '../minecraft/Target';
import type {World} from '../minecraft/WorldLoader';
import type {Vec3} from '../minecraft/types';
import {BlastCloud,randomStream} from './BlastCloud';
import type {Fragments} from './Fracture';
import type {AudioManager} from '../core/AudioManager';

const forward=new Vector3(0,0,-1),size=new Vector3(1,1,1);
// A rocket can spend up to 3.35 seconds in flight. Allow 3.6 seconds of shots for each player.
const rocketCapacity=2*Math.ceil(3.6/minFireInterval);
interface Flight extends Rocket {
  offset:Vec3;start:Quaternion;end:Quaternion;scale:Vector3;remote:boolean;
}
const vector=(v:unknown):v is Vec3=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
export class Destruction {
  private root=new Group();
  readonly cloud:BlastCloud;
  readonly rockets:Flight[]=[];
  private bodies=new InstancedMesh(launcherGeometry(true),new MeshBasicMaterial({vertexColors:true}),rocketCapacity);
  private pose=new Matrix4();
  private displayScale=new Vector3();
  private turn=new Quaternion();
  private position=new Vector3();
  private time=0;
  private previousFrameTime=0;
  private lastFire=-Infinity;
  private lastPeerFire=-Infinity;
  get reloading(){return this.time+1e-9<this.lastFire+this.fireInterval;}
  get peerReloading(){return this.time+1e-9<this.lastPeerFire+this.fireInterval;}
  constructor(private world:World,private audio:AudioManager,readonly fragments:Fragments,public radius:number,private notify:(hit:BlockHit,radius:number)=>void,public fireInterval=defaultFireInterval){
    this.cloud=new BlastCloud(world.assets.daylight);
    this.bodies.count=0;this.bodies.frustumCulled=false;
    this.root.add(this.bodies,this.cloud.mesh);
    world.root.add(this.root);
  }
  fire(eye:Vec3,look:Vec3,camera:Camera,mount?:Matrix4,{remote=false,repeating=false}={}){
    if((!remote&&this.reloading)||this.rockets.length>=this.bodies.instanceMatrix.count)return false;
    // The peer already timed its shot. Delivery jitter can bunch up packets.
    if(remote)this.lastPeerFire=this.time;
    else {
      // Retain the firing cadence when a frame arrives just after the scheduled shot.
      // Start a fresh interval after a long gap, and fire at most once per frame.
      const scheduled=this.lastFire+this.fireInterval;
      this.lastFire=repeating&&scheduled>this.previousFrameTime&&this.time-scheduled<this.fireInterval
        ?scheduled:this.time;
    }
    const end=new Quaternion().setFromUnitVectors(forward,new Vector3(...look));
    const start=end.clone(),scale=size.clone(),offset=new Vector3();
    if(mount){
      mount.decompose(offset,start,scale);
      offset.sub(new Vector3(...eye));
      start.normalize();
      // A remote model can still be interpolating from a previous pose.
      if(offset.lengthSq()>9){offset.set(...look).multiplyScalar(1.3);start.copy(end);}
    }else offset.set(...look).multiplyScalar(1.3);
    this.rockets.push({position:[...eye],look:[...look],offset:offset.toArray(),start,end,scale,remote,distance:0,radius:blastRadius(this.radius)});
    this.audio.blastSound('launch',remote?eye:undefined,remote?camera.position.distanceTo(this.position.set(...eye)):0);
    return true;
  }
  showLaunch(data:unknown,camera:Camera,mount?:Matrix4){
    const {eye,look}=data as {eye:unknown;look:unknown};
    if(!vector(eye)||!vector(look)||Math.abs(Math.hypot(...look)-1)>.001||!this.world.collision.loaded(eye[0],eye[2]))return;
    this.fire(eye,look,camera,mount,{remote:true});
  }
  private impact(hit:BlockHit,radius:number,cells:BlastCell[],camera:Camera){
    const [x,y,z]=hit.position;
    const random=randomStream(Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791));
    this.fragments.spawn(cells,hit,radius,random);
    this.cloud.burst(hit,radius,random);
    this.world.assets.surface.set(this.world.edits.scorches,true);
    const material=soundGroup(this.world.assets.manifest.blocks[hit.id]?.name??'stone');
    this.audio.blastSound('impact',hit.point,camera.position.distanceTo(this.position.set(...hit.point)),radius,material);
  }
  // On peers the validated edit stream owns the terrain, never the VFX packet.
  showRemote(hit:BlockHit,radius:number,camera:Camera){
    const cells=blastCells(this.world.voxels,this.world.assets.manifest.blocks,hit,radius);
    this.world.edits.scorch({point:hit.point,radius});
    this.impact(hit,radius,cells,camera);
  }
  update(dt:number,camera:Camera){
    this.previousFrameTime=this.time;
    this.time+=dt;
    this.world.assets.surface.update(dt);
    let count=0;
    for(const rocket of this.rockets){
      const previous=rocket.distance;
      const hit=advanceRocket(rocket,this.world.voxels,this.world.assets.manifest.blocks,dt);
      const {position,look,distance,radius,offset}=rocket;
      const visualPoint=(d:number)=>position.map((n,i)=>n-look[i]*(distance-d)+offset[i]*Math.max(0,1-d/8)**2) as Vec3;
      // Space exhaust samples by distance instead of frame count.
      for(let d=(Math.floor(previous/.45)+1)*.45;d<=distance;d+=.45){
        if(d>.9)this.cloud.trail(visualPoint(d-.45),d);
      }
      if(hit){
        if(rocket.remote)continue;
        this.notify(hit,radius);
        const cells=this.world.explode(hit,radius);
        this.impact(hit,radius,cells,camera);
        continue;
      }
      if(distance>=96||!this.world.collision.loaded(position[0],position[2]))continue;
      this.rockets[count++]=rocket;
      const visible=visualPoint(distance);
      if(distance>.6)this.cloud.glow(visualPoint(distance-.32));
      const progress=Math.min(1,distance/5);
      this.turn.slerpQuaternions(rocket.start,rocket.end,progress);
      this.pose.compose(this.position.set(...visible),this.turn,this.displayScale.lerpVectors(rocket.scale,size,progress));
      this.bodies.setMatrixAt(count-1,this.pose);
    }
    this.rockets.length=this.bodies.count=count;
    if(count)this.bodies.instanceMatrix.needsUpdate=true;
    this.fragments.update(dt,camera.position);
    this.cloud.update(dt,camera);
  }
  dispose(){
    this.root.removeFromParent();
    this.bodies.dispose();this.bodies.geometry.dispose();this.bodies.material.dispose();
    this.cloud.dispose();
  }
}
