import {Vector4,type MeshBasicMaterial} from 'three';
import {maxScorches,type Scorch} from '../minecraft/Blast';

// Evaluate in world space, after atlas tint and lighting. Greedy quads can
// span several blocks and the underlying mesh can be replaced by the worker.
export class BlastSurface {
  readonly scorch={value:1};
  private marks={value:Array.from({length:maxScorches},()=>new Vector4())};
  private count={value:0};
  private flash={value:0};
  set(marks:Scorch[],ignite=false){
    this.count.value=marks.length;
    marks.forEach(({point,radius},i)=>this.marks.value[i].set(...point,radius));
    this.flash.value=ignite?1:0;
  }
  update(dt:number){this.flash.value=Math.max(0,this.flash.value-dt*2.75);}
  apply(shader:Parameters<MeshBasicMaterial['onBeforeCompile']>[0]){
    Object.assign(shader.uniforms,{burns:this.marks,burnCount:this.count,blastFlash:this.flash,terrainScorch:this.scorch});
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
      varying vec3 vSurface;`).replace('#include <begin_vertex>',`#include <begin_vertex>
      vSurface=(modelMatrix*vec4(position,1.)).xyz;`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 vSurface;
      uniform vec4 burns[${maxScorches}];
      uniform int burnCount;
      uniform float blastFlash;
      uniform float terrainScorch;
      float sootHash(vec3 p){
        p=fract(p*.1031);
        p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float sootNoise(vec3 p){
        vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        vec3 d=vec3(0.,1.,0.);
        return mix(mix(mix(sootHash(i),sootHash(i+d.yxx),f.x),
                       mix(sootHash(i+d.xyz),sootHash(i+d.yyx),f.x),f.y),
                   mix(mix(sootHash(i+d.xxy),sootHash(i+d.yxy),f.x),
                       mix(sootHash(i+d.xyy),sootHash(i+1.),f.x),f.y),f.z);
      }`).replace('#include <opaque_fragment>',`
      if(burnCount>0&&terrainScorch>0.){
        float edge=10.;
        for(int i=0;i<burnCount;i++){
          vec4 mark=burns[i];
          vec3 delta=vSurface-mark.xyz;
          float r=mark.w+2.5;
          if(dot(delta,delta)<r*r){
            // Stain the crater shell, leaving space inside it for new builds.
            float shell=length(delta)-mark.w;
            edge=min(edge,max(shell,-2.8*(shell+.65)));
          }
        }
        if(edge<2.5){
          float n=sootNoise(vSurface*1.75)*.57+sootNoise(vSurface*6.7)*.30+sootNoise(vSurface*24.)*.13;
          float fringe=edge+1.95*(n-.5);
          float charred=1.-smoothstep(.06,1.54,fringe);
          vec3 ash=vec3(.014,.011,.009)*n*n;
          outgoingLight=mix(outgoingLight,outgoingLight*vec3(.045,.031,.023)+ash,charred*terrainScorch);
        }
      }
      if(burnCount>0&&blastFlash>0.){
        vec4 last=burns[burnCount-1];
        float light=max(0.,1.-distance(vSurface,last.xyz)/(last.w*2.6+2.));
        outgoingLight+=vec3(6.,1.75,.33)*light*light*blastFlash*blastFlash;
      }
      #include <opaque_fragment>`);
  }
}
