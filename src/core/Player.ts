import { Group, PerspectiveCamera, Vector3 } from 'three';
import { Collision } from './Collision';
import { Movement } from './Movement';
import { PlayerModel } from './PlayerModel';
import type { Vec3 } from '../minecraft/types';
import type {TouchMotion} from './TouchInput';
import {KeyBindings,type ControlAction} from './KeyBindings';

export async function lockPointer(canvas:HTMLCanvasElement){try{await canvas.requestPointerLock({unadjustedMovement:true});}catch(error){if(error instanceof DOMException&&error.name==='NotSupportedError')await canvas.requestPointerLock();else throw error;}}

export class Player {
  readonly keys=new Set<string>();readonly movement:Movement;readonly position;
  readonly viewModel=new Group();
  private readonly bindings:KeyBindings;
  yaw=0;pitch=0;locked=false;perspective=0;motionEnabled=false;sensitivity=.002;fov=70;
  touchActive=false;touchAutoJump=true;
  readonly touch:TouchMotion={forward:0,strafe:0,jump:false,descend:false,sneak:false,sprint:false};
  get active(){return (this.locked||this.touchActive)&&(this.inputContext?.canControl()??true);}
  get sneaking(){return this.active&&(this.bindings.held('sneak',this.keys)||this.touch.sneak||(this.touch.descend&&!this.movement.swimming));}
  private accumulator=0;private lastForward=-1000;private lastJump=-1000;private lastDescend=-1000;private sprintToggle=false;private jumpQueued=false;
  readonly look=new Vector3();readonly eye=new Vector3();private bob=0;
  private previous:Vec3=[0,80,0];
  private ignoreMouse=true;private mouseTime=0;
  constructor(readonly camera:PerspectiveCamera,readonly model:PlayerModel,public collision:Collision,readonly canvas:HTMLCanvasElement,onLock:(locked:boolean)=>void,private readonly inputContext?:{
    canControl:()=>boolean;simulateInMenu:()=>boolean;bindings?:KeyBindings;onInput?:(actions:readonly ControlAction[],pressed:boolean)=>void;
  }) {
    this.bindings=inputContext?.bindings??new KeyBindings();
    this.movement=new Movement(collision);this.position=this.movement.position;this.locked=document.pointerLockElement===canvas;camera.rotation.order='YXZ';
    camera.add(this.viewModel);this.viewModel.add(model.hand);model.hand.position.set(.64,-.6,-.72);model.hand.rotation.set(0,Math.PI/4,0);
    document.addEventListener('pointerlockchange',()=>{this.locked=document.pointerLockElement===canvas;this.ignoreMouse=true;this.mouseTime=performance.now();if(!this.locked){this.releaseInput();this.model.hand.visible=false;}onLock(this.locked);});
    document.addEventListener('mousemove',event=>{
      if(!this.locked||!this.active)return;
      const now=performance.now(),elapsed=now-this.mouseTime;this.mouseTime=now;
      if(this.ignoreMouse||elapsed>250){this.ignoreMouse=false;return;}
      const x=event.movementX,y=event.movementY;
      // Chromium can emit a screen-sized warp when locking/focusing or crossing displays.
      if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>Math.max(300,canvas.clientWidth*.75)||Math.abs(y)>Math.max(300,canvas.clientHeight*.75))return;
      this.turn(x*this.sensitivity,y*this.sensitivity);
    });
    window.addEventListener('keydown',event=>{
      if(!this.active||event.defaultPrevented||event.isComposing)return;
      if(event.code==='Escape'){if(this.locked)document.exitPointerLock?.();return;}
      if(this.pressInput(event.code,event.repeat))event.preventDefault();
    });
    window.addEventListener('keyup',event=>this.releaseKey(event.code));
    window.addEventListener('blur',()=>{this.releaseInput();if(this.locked)document.exitPointerLock?.();});
    document.addEventListener('visibilitychange',()=>{if(document.hidden){this.releaseInput();if(this.locked)document.exitPointerLock?.();}});
  }
  pressInput(input:string,repeat=false){
    const actions=this.bindings.actions(input);
    if(!this.active||!actions.length)return false;
    if(repeat||this.keys.has(input))return true;
    const forward=actions.includes('forward')&&!this.bindings.held('forward',this.keys);
    this.keys.add(input);
    const now=performance.now();
    if(forward){if(now-this.lastForward<350)this.sprintToggle=true;this.lastForward=now;}
    if(actions.includes('jump'))this.jumpPress(now);
    if(actions.includes('perspective'))this.perspective=(this.perspective+1)%3;
    this.inputContext?.onInput?.(actions,true);
    return true;
  }
  releaseKey(input:string){
    if(!this.keys.delete(input))return;
    const actions=this.bindings.actions(input);
    if(actions.includes('forward')&&!this.bindings.held('forward',this.keys))this.sprintToggle=false;
    this.inputContext?.onInput?.(actions,false);
  }
  releaseInput(stopMovement=!this.inputContext?.simulateInMenu()){
    this.keys.clear();
    Object.assign(this.touch,{forward:0,strafe:0,jump:false,descend:false,sneak:false,sprint:false});
    this.sprintToggle=false;this.jumpQueued=false;this.lastJump=-1000;this.lastDescend=-1000;this.lastForward=-1000;
    if(stopMovement){this.movement.stop();this.accumulator=0;}
  }
  stop(){this.releaseInput(true);}
  turn(x:number,y:number){if(!Number.isFinite(x)||!Number.isFinite(y))return;this.yaw-=x;this.pitch=Math.max(-Math.PI/2+.001,Math.min(Math.PI/2-.001,this.pitch-y));}
  jumpPress(now=performance.now(),canStop=true){this.jumpQueued=true;if(now-this.lastJump<350){if(canStop||!this.movement.flying){this.movement.flying=!this.movement.flying;this.movement.vy=0;}this.lastJump=-1000;}else this.lastJump=now;}
  descendPress(now=performance.now()){if(this.movement.flying&&now-this.lastDescend<350){this.movement.flying=false;this.movement.vy=0;this.lastDescend=-1000;}else this.lastDescend=now;}
  lock(){return lockPointer(this.canvas);}
  update(dt:number) {
    if(dt===0){this.previous=[...this.position];this.model.resetPose(this.yaw,this.pitch);}
    const active=this.active,touching=active&&this.touchActive;
    const forward=active?Math.max(-1,Math.min(1,this.touch.forward+Number(this.bindings.held('forward',this.keys))-Number(this.bindings.held('back',this.keys)))):0;
    const strafe=active?Math.max(-1,Math.min(1,this.touch.strafe+Number(this.bindings.held('right',this.keys))-Number(this.bindings.held('left',this.keys)))):0;
    const sprint=active&&(this.touch.sprint||this.sprintToggle||this.bindings.held('sprint',this.keys)),sneak=this.sneaking;
    this.accumulator+=dt;
    while(this.accumulator+1e-10>=.05){this.previous=[...this.position];this.movement.tick(forward,strafe,this.yaw,active&&(this.jumpQueued||this.touch.jump||this.bindings.held('jump',this.keys)),sprint,sneak,touching&&this.touchAutoJump,touching&&this.touch.descend);this.model.tick(this.yaw,this.pitch,this.position[0]-this.previous[0],this.position[2]-this.previous[2]);this.jumpQueued=false;this.accumulator=Math.max(0,this.accumulator-.05);}
    const rendered=this.position.map((n,i)=>this.previous[i]+(n-this.previous[i])*this.accumulator/.05) as Vec3;
    const speed=Math.hypot(this.position[0]-this.previous[0],this.position[2]-this.previous[2])*20;
    this.model.update(dt,this.yaw,this.pitch,sneak,this.movement.flying,this.accumulator/.05);
    this.viewModel.scale.x=this.touchActive?Math.min(1,this.camera.aspect/(16/9)):1;
    this.model.root.position.set(...rendered);this.model.root.visible=this.perspective!==0;this.model.hand.visible=this.active&&this.perspective===0;
    this.bob+=speed*dt*2.3;const amount=this.motionEnabled&&this.movement.grounded?Math.min(1,speed/4.3):0;
    this.eye.set(rendered[0],rendered[1]+(sneak&&!this.movement.flying?1.27:1.62),rendered[2]);
    this.look.set(-Math.sin(this.yaw)*Math.cos(this.pitch),Math.sin(this.pitch),-Math.cos(this.yaw)*Math.cos(this.pitch));
    if(this.perspective===0){
      this.camera.position.copy(this.eye);this.camera.position.y+=Math.abs(Math.sin(this.bob))*.035*amount;
      this.camera.rotation.set(this.pitch,this.yaw,Math.sin(this.bob)*.012*amount);
      this.model.hand.position.y+=Math.sin(this.bob)*.035*amount;
    }else {
      const side=this.perspective===1?-1:1;let distance=.3;
      for(let d=.3;d<=4;d+=.1){const p=this.eye.clone().addScaledVector(this.look,d*side);if(this.collision.point(p.x,p.y,p.z))break;distance=d;}
      this.camera.position.copy(this.eye).addScaledVector(this.look,distance*side);this.camera.lookAt(this.eye);
    }
    const target=this.fov*(sprint&&forward>0&&!sneak?1.15:1);this.camera.fov+=(target-this.camera.fov)*(1-Math.exp(-dt*8));this.camera.updateProjectionMatrix();
  }
}
