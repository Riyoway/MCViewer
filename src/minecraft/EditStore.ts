import type {Manifest,Vec3} from './types';
import {maxScorches,validScorch,type Scorch} from './Blast';

export interface EditSnapshot {version:1;cells:Record<string,string|null>;scorches:Scorch[]}

export class EditStore {
  readonly cells=new Map<string,string|null>();private timer:ReturnType<typeof setTimeout>|undefined;
  readonly originals=new Map<string,number>();
  readonly scorches:Scorch[]=[];
  constructor(readonly name:string,private storage:Pick<Storage,'getItem'|'setItem'>|null=typeof localStorage==='undefined'?null:localStorage,snapshot?:EditSnapshot){
    try{
      const data=snapshot??JSON.parse(storage?.getItem(this.key)??'null');
      if(data?.version!==1)return;
      if(data.cells&&typeof data.cells==='object')for(const [key,value] of Object.entries(data.cells))if(/^-?\d+,-?\d+,-?\d+$/.test(key)&&(typeof value==='string'||value===null))this.cells.set(key,value);
      if(Array.isArray(data.scorches))this.scorches.push(...data.scorches.slice(-maxScorches).filter(validScorch));
    }catch{/* Invalid/unavailable browser storage leaves the original map intact. */}
  }
  private get key(){return `world-edits:${this.name}`;}
  private saveLater(){if(this.storage){clearTimeout(this.timer);this.timer=setTimeout(()=>this.flush(),250);}}
  stage(position:Vec3,state:string|null){this.cells.set(position.join(','),state);this.saveLater();}
  record(position:Vec3,oldId:number,id:number,manifest:Manifest){
    if(oldId===id)return; // No-op (remote echo/replay of an applied edit) records nothing.
    const key=position.join(',');if(!this.originals.has(key))this.originals.set(key,oldId);
    const original=this.originals.get(key)!;
    if(original===id||original!==0&&id!==0&&manifest.blocks[original].state===manifest.blocks[id].state)this.cells.delete(key);else this.cells.set(key,id?manifest.blocks[id].state:null);
    this.saveLater();
  }
  apply(x:number,z:number,theme:string,manifest:Manifest,set:(position:Vec3,id:number)=>void,get:(position:Vec3)=>number){
    let changed=false;
    for(const [key,state] of this.cells){const p=key.split(',').map(Number) as Vec3;if(Math.floor(p[0]/16)!==x||Math.floor(p[2]/16)!==z)continue;
      const id=state===null?0:manifest.lookup[`${theme}:${state}`];if(id===undefined)continue;
      const original=get(p);this.originals.set(key,original);
      if(original===id){this.cells.delete(key);this.saveLater();continue;}
      set(p,id);changed=true;
    }
    return changed;
  }
  scorch(mark:Scorch){
    this.scorches.push(mark);
    if(this.scorches.length>maxScorches)this.scorches.shift();
    this.saveLater();
  }
  clear(){clearTimeout(this.timer);this.timer=undefined;this.cells.clear();this.originals.clear();this.scorches.length=0;this.flush();}
  snapshot():EditSnapshot{return {version:1,cells:Object.fromEntries(this.cells),scorches:structuredClone(this.scorches)};}
  flush(){clearTimeout(this.timer);this.timer=undefined;try{this.storage?.setItem(this.key,JSON.stringify(this.snapshot()));}catch{/* Quota/private mode: current session remains editable. */}}
}
