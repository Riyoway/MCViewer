import {Data3DTexture,DynamicDrawUsage,InstancedBufferAttribute,InstancedBufferGeometry,LinearFilter,Mesh,PlaneGeometry,RedFormat,RepeatWrapping,ShaderMaterial,Vector3,type Camera} from 'three';
import type {Vec3} from '../minecraft/types';
import {directions} from '../minecraft/BlockState';
import type {BlockHit} from '../minecraft/Target';

export function randomStream(seed:number){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}

// A tileable turbulent density field. Bake the octaves once instead of
// evaluating procedural noise for every sample of every overlapping plume.
function turbulence(){
  const size=64,data=new Uint8Array(size**3),random=randomStream(761);
  for(const [n,weight] of [[4,107],[8,72],[16,46],[32,30]]){
    const grid=Float32Array.from({length:n**3},random);
    const sample=(x:number,y:number,z:number)=>grid[(x%n)+n*((y%n)+n*(z%n))];
    const mix=(a:number,b:number,t:number)=>a+(b-a)*t*t*(3-2*t);
    let i=0;
    for(let z=0;z<size;z++)for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const u=x*n/size,v=y*n/size,w=z*n/size,a=u|0,b=v|0,c=w|0;
      const row=(j:number,k:number)=>mix(sample(a,j,k),sample(a+1,j,k),u-a);
      data[i++]+=Math.floor(weight*mix(mix(row(b,c),row(b+1,c),v-b),mix(row(b,c+1),row(b+1,c+1),v-b),w-c));
    }
  }
  const texture=new Data3DTexture(data,size,size,size);
  texture.format=RedFormat;texture.minFilter=texture.magFilter=LinearFilter;
  texture.wrapS=texture.wrapT=texture.wrapR=RepeatWrapping;texture.needsUpdate=true;
  return texture;
}

const vertexShader=`
  attribute vec4 centerSize;
  attribute vec4 motion;
  attribute vec4 state;
  varying vec2 vUv;
  varying vec4 vState;
  flat varying int slices;
  void main(){
    vec4 center=viewMatrix*vec4(centerSize.xyz,1.);
    vec2 offset=position.xy*centerSize.w;
    if(state.x==1.){
      vec2 speed=(viewMatrix*vec4(motion.xyz,0.)).xy;
      vec2 axis=normalize(speed+vec2(.0001));
      offset=axis*position.x*(.012*length(speed)+centerSize.w)+vec2(-axis.y,axis.x)*offset.y;
    }
    center.xy+=offset;
    // A close plume covers much of the screen, with many overlapping
    // volumes. Redistribute fewer samples across the full depth there.
    float footprint=centerSize.w*projectionMatrix[1][1]/max(.01,-center.z);
    slices=footprint>.55?3:6;
    vUv=position.xy;
    vState=state;
    gl_Position=projectionMatrix*center;
  }`;

const fragmentShader=`
  uniform highp sampler3D field;
  uniform float daylight;
  uniform int diagnostic;
  varying vec2 vUv;
  varying vec4 vState;
  flat varying int slices;
  void main(){
    float kind=vState.x,age=vState.y,heat=vState.z,seed=vState.w;
    float r2=dot(vUv,vUv);
    if(r2>1.)discard;
    float alpha=0.,light=0.,density=0.;
    vec3 color=vec3(0.);
    if(kind==1.||kind==2.){
      // Premultiplied emission for the central flash and hot, stretched sparks.
      light=kind==1.?pow(1.-r2,2.)*heat:exp(-5.*r2)*(1.-r2)*heat;
      color=mix(vec3(1.,.17,.012),vec3(1.,.84,.43),min(1.,light));
    }else{
      float depth=sqrt(1.-r2);
      vec3 offset=vec3(seed,seed*3.1-age*.55,seed*2.7);
      float shade=0.,hot=0.;
      // Integrate a small volume along the view axis. Rotate the sample
      // coordinates back to world space so orbits reveal the other side.
      float stride=6./float(slices);
      for(int i=0;i<slices;i++){
        float z=depth*(1.-(float(i)+.5)*stride/3.);
        vec3 p=vec3(vUv,z)*mat3(viewMatrix);
        vec3 uvw=p*(.35+age*.19)+offset;
        float n=texture(field,uvw).r;
        float f=texture(field,uvw*2.75+vec3(n*.43,age*.65,0.)).r;
        float d=max(0.,.63-dot(p,p)+2.25*(n-.5)+1.14*(f-.5));
        float mass=d*depth*stride;
        float shadow=texture(field,uvw+vec3(.04,.075,-.028)).r;
        shade+=mass*clamp(.45+p.y*.33+(n-shadow)*2.8+(f-.5)*.85,.03,1.);
        hot+=mass*(n+.45*(f-.5));
        density+=mass;
      }
      float inv=1./max(.001,density);
      float opacity=1.-exp(-density*1.04);
      float smoke=clamp(shade*inv,.06,.92);
      float sun=.26+.74*daylight;
      vec3 soot=mix(vec3(.007,.006,.006),vec3(.46,.43,.41),smoke*smoke*smoke)*sun;
      if(kind==3.){
        color=mix(soot,vec3(.55,.51,.46)*sun,.55);
        alpha=opacity*.27*(1.-age);
      }else{
        float temperature=clamp(heat*1.27+(hot*inv-.56)*2.45-.27,0.,1.)*smoothstep(0.,.12,heat);
        vec3 fire=mix(vec3(.16,.017,.002),vec3(1.,.19,.008),smoothstep(.02,.45,temperature));
        fire=mix(fire,vec3(1.,.92,.58),smoothstep(.42,1.,temperature));
        color=mix(soot,fire,smoothstep(0.,.35,temperature));
        alpha=opacity*(1.-smoothstep(.15,1.,age))*.91;
        light=temperature*.28*alpha;
      }
    }
    gl_FragColor=vec4(color,alpha);
    #include <colorspace_fragment>
    gl_FragColor.rgb*=alpha+light;
    if(diagnostic==1)gl_FragColor=vec4(vec3(density*.22),min(1.,density));
    if(diagnostic==2)gl_FragColor=vec4(.1,.025,0.,0.);
    if(diagnostic==3)gl_FragColor=vec4(vec3(dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722))),alpha);
    if(diagnostic==4)gl_FragColor=vec4(age,1.-age,kind/3.,1.);
  }`;

type Kind=0|1|2|3; // rolling plume, spark, flash, exhaust
const capacity=384;
const attribute=()=>new InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(DynamicDrawUsage);

export class BlastCloud {
  private field=turbulence();
  private centerSize=attribute();
  private motion=attribute();
  private state=attribute();
  private pool=Array.from({length:capacity},()=>({
    kind:0 as Kind,origin:new Vector3(),center:new Vector3(),velocity:new Vector3(),
    age:0,life:0,heat:0,size:0,seed:0,depth:0,
  }));
  private cursor=0;
  private visible:typeof this.pool=[];
  private forward=new Vector3();
  readonly mesh:Mesh<InstancedBufferGeometry,ShaderMaterial>;
  constructor(daylight:{value:number}){
    const geometry=new InstancedBufferGeometry(),plane=new PlaneGeometry(2,2);
    geometry.index=plane.index;geometry.setAttribute('position',plane.attributes.position);
    geometry.setAttribute('centerSize',this.centerSize);
    geometry.setAttribute('motion',this.motion);
    geometry.setAttribute('state',this.state);
    const material=new ShaderMaterial({vertexShader,fragmentShader,transparent:true,premultipliedAlpha:true,depthWrite:false,
      uniforms:{daylight,field:{value:this.field},diagnostic:{value:0}}});
    this.mesh=new Mesh(geometry,material);
    this.mesh.frustumCulled=false;this.mesh.visible=false;this.mesh.renderOrder=10;this.mesh.name='Fire and smoke';
  }
  private emit(kind:Kind,point:Vec3,life:number,size:number,heat:number,seed:number){
    const p=this.pool[this.cursor++%capacity];
    p.kind=kind;p.age=0;p.life=life;p.size=size;p.heat=heat;p.seed=seed;
    p.velocity.set(0,0,0);p.origin.set(...point);
    return p;
  }
  trail(point:Vec3,distance:number){
    this.emit(3,point,.44,.10+Math.min(1,distance/8)*.07,0,distance*.125);
  }
  glow(point:Vec3){this.emit(2,point,.085,.11,.8,0);}
  burst(hit:BlockHit,radius:number,random:()=>number){
    const normal=new Vector3(...directions[hit.face]),scale=.55+radius*.65;
    this.emit(2,hit.point,.2,scale*2.3,1.85,0).origin.addScaledVector(normal,.3);
    for(let i=0;i<17;i++){
      const core=i<5;
      const p=this.emit(0,hit.point,2.2+random()*2.1,scale*(core?.95:.56+random()*.38),.53+random()*.36,random());
      p.origin.addScaledVector(normal,.22);
      p.velocity.set(random()-.5,random()-.5,random()-.5).normalize();
      p.velocity.addScaledVector(normal,.46).multiplyScalar(scale*(core?.32:.68+random()*.54));
    }
    for(let i=0;i<28+radius*6;i++){
      const p=this.emit(1,hit.point,.46+random()*.85,.021+random()*.028,1.6+random(),random());
      p.velocity.set(random()-.5,random()-.3,random()-.5).normalize().addScaledVector(normal,.5).multiplyScalar(6+random()*16);
    }
  }
  update(dt:number,camera:Camera){
    const visible=this.visible;visible.length=0;
    camera.getWorldDirection(this.forward);
    for(const p of this.pool){
      if(p.age>=p.life)continue;
      p.age+=dt;
      if(p.age>=p.life)continue;
      const t=p.age;
      p.center.copy(p.origin);
      if(p.kind===0){
        p.center.addScaledVector(p.velocity,1-Math.exp(-6*t));
        p.center.y+=t*(1.18+p.seed*.84);
        p.center.x+=.36*t*t;
      }else if(p.kind===1){
        p.center.addScaledVector(p.velocity,(1-Math.exp(-2.6*t))/2.6);
        p.center.y-=6*t*t;
      }else if(p.kind===3)p.center.y+=.33*t;
      p.depth=p.center.dot(this.forward);
      visible.push(p);
    }
    this.mesh.visible=visible.length>0;
    if(!visible.length)return;
    visible.sort((a,b)=>b.depth-a.depth);
    visible.forEach((p,i)=>{
      const f=p.age/p.life;
      const size=p.size*(p.kind===0?.29+.67*(1-Math.exp(-8*p.age))+f:p.kind===3?.55+f:p.kind===1?1-f:1);
      const heat=p.kind===0?Math.max(0,1-p.age/p.heat):p.heat*(1-f)**2;
      this.centerSize.setXYZW(i,p.center.x,p.center.y,p.center.z,size);
      this.motion.setXYZW(i,p.velocity.x*(1-f),p.velocity.y*(1-f)-12*p.age,p.velocity.z*(1-f),0);
      this.state.setXYZW(i,p.kind,f,heat,p.seed);
    });
    this.mesh.geometry.instanceCount=visible.length;
    for(const attr of [this.centerSize,this.motion,this.state])attr.needsUpdate=true;
  }
  dispose(){this.field.dispose();this.mesh.geometry.dispose();this.mesh.material.dispose();}
}
