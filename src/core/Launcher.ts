import {BufferGeometry,Color,Float32BufferAttribute,Vector3} from 'three';

// Original arcade prop. Its red, striped cartoon rocket points along local -Z.
// One continuous profile keeps the flared silhouette and painted bands joined
// in both the hand pass and the smaller third-person view.
const graphite=0x292e35,black=0x15181c,steel=0x555e66,edge=0x879397;
const green=0x757e42,olive=0x535e34,gold=0xffb723,red=0xef432e,ivory=0xfff0cf;
type Ring=[number,number,number];
export const rocketCenter=19/32;
const rocket:Ring[]=[
  [-26,0,red],[-25.2,.7,red],[-23.4,1.8,red],[-20.8,3,red],[-18.5,3.54,red],
  [-17.8,3.64,ivory],[-17.55,3.65,red],[-16.5,3.65,ivory],[-15.6,3.62,red],
  [-14.2,3.05,red],[-13.3,2.7,ivory],[-12.3,2.7,red],[-12.3,1.35,0xb32617],[-12.3,0,gold],
];
const body:Ring[]=[
  [-10.8,0,black],[-10.8,3.2,black],[-12.4,3.28,black],[-13,3.36,steel],[-13,4.25,graphite],[-12.7,4.55,edge],
  [-11.6,4.55,graphite],[-11.5,4.42,black],[-11.15,4.42,steel],[-11.05,4.55,edge],
  [-9.8,4.55,graphite],[-9.5,4.25,steel],[-9.5,3.8,black],
  [-8.65,3.8,olive],[-7.8,3.8,gold],[-7.5,3.8,graphite],[-7.15,3.8,gold],
  [-3.9,3.8,green],[-3.9,4,black],[-3.7,4.17,steel],[-2.6,4.17,graphite],
  [-2.4,4,steel],[-2.4,3.8,black],[4.7,3.8,green],[4.7,4.03,black],
  [4.95,4.23,steel],[6.1,4.23,graphite],[6.3,4.03,steel],[6.3,3.87,black],
  [8.5,3.87,olive],[9.5,4.02,gold],[10.4,4.2,olive],[10.4,4.45,black],
  [10.7,4.75,edge],[11.8,4.75,graphite],[12,4.55,steel],[12.4,4.55,black],
  [12.6,4.75,steel],[13.75,4.75,graphite],[14,4.5,steel],[14,3.82,black],
  [13.6,3.48,steel],[11,3.4,black],[11,0,black],
];

export function launcherGeometry(flying=false){
  const vertices:number[]=[],colors:number[]=[];
  const normal=new Vector3(),edgeVector=new Vector3(),rgb=new Color();
  const light=new Vector3(-.45,.86,.25).normalize();
  const glint=new Vector3(-.58,.74,.34).normalize();
  function triangle(a:Vector3,b:Vector3,c:Vector3,color:number){
    normal.subVectors(b,a).cross(edgeVector.subVectors(c,a));
    if(normal.lengthSq()<1e-10)return; // A pole has a single triangle per sector.
    normal.normalize();
    const shade=.29+.75*Math.max(0,normal.dot(light))+.12*Math.max(0,normal.y);
    const highlight=Math.pow(Math.max(0,normal.dot(glint)),20)*(color===black?.018:.115);
    rgb.setHex(color).multiplyScalar(shade).addScalar(highlight);
    for(const v of [a,b,c]){
      vertices.push(v.x,v.y,v.z);
      colors.push(rgb.r,rgb.g,rgb.b);
    }
  }
  const sides=20;
  function revolve(profile:Ring[]){
    const rings=profile.map(([z,r])=>Array.from({length:sides},(_,i)=>{
      const angle=(i+.5)*Math.PI*2/sides;
      return new Vector3(r*Math.cos(angle),r*Math.sin(angle),z);
    }));
    for(let i=1;i<rings.length;i++)for(let j=0;j<sides;j++){
      const a=rings[i-1],b=rings[i],k=(j+1)%sides,color=profile[i][2];
      triangle(a[j],a[k],b[k],color);
      triangle(a[j],b[k],b[j],color);
    }
  }
  const geometry=new BufferGeometry();
  const finish=()=>geometry.setAttribute('position',new Float32BufferAttribute(vertices,3))
    .setAttribute('color',new Float32BufferAttribute(colors,3)).scale(1/32,1/32,1/32);
  revolve(rocket);
  if(flying)return finish().translate(0,0,rocketCenter);
  geometry.userData.rocketVertices=vertices.length/3;
  revolve(body);
  // Extrude the angular trim in the YZ plane, with clipped outer corners.
  function trim(color:number,width:number,path:[number,number][]){
    const left=path.map(([z,y])=>new Vector3(-width,y,z));
    const right=left.map(p=>new Vector3(width,p.y,p.z));
    for(let i=0;i<path.length;i++){
      const j=(i+1)%path.length;
      triangle(left[i],left[j],right[j],color);
      triangle(left[i],right[j],right[i],color);
      if(i>0&&j>0){
        triangle(left[0],left[j],left[i],color);
        triangle(right[0],right[i],right[j],color);
      }
    }
  }
  trim(graphite,1.1,[[-3.75,4],[-3.7,5.45],[-2.65,6.45],[-1.5,6.45],[-1.9,3.7]]);
  trim(graphite,1.1,[[3.8,3.7],[4,6.45],[5.3,6.45],[6,5.7],[6,4]]);
  trim(black,1.2,[[-2.65,6.45],[-2.2,6.98],[4.85,6.98],[5.3,6.45]]);
  trim(steel,1,[[-1.62,5.8],[-1.52,6.45],[4.05,6.45],[3.98,5.8]]);
  trim(graphite,1.5,[[-2,-4.4],[-1.65,-3.45],[3.8,-3.45],[4.25,-4.4],[3.9,-5.1],[-1.65,-5.1]]);
  trim(black,1.15,[[.6,-5.1],[3.3,-5.1],[4.65,-10.3],[4.25,-10.8],[1.85,-10.4]]);
  trim(olive,1.3,[[-8,-3.35],[-5.4,-3.35],[-6.2,-8.15],[-8.6,-8.15],[-8.85,-7.8]]);
  return finish();
}
