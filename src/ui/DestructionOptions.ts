import {blastRadius,fireInterval} from '../minecraft/Blast';

export interface DestructionOptions {enabled:boolean;radius:number;fireInterval:number}
const preferences=new Map<string,DestructionOptions>();
const key=(world:string)=>'destruction:'+world;

export function readDestruction(world:string,fallback?:DestructionOptions):DestructionOptions {
  const cached=preferences.get(world);
  if(cached)return cached;
  let saved;
  try{saved=JSON.parse(localStorage.getItem(key(world))??'null');}catch{/* private mode */}
  return !saved&&fallback?fallback:{
    enabled:saved?.enabled===true,
    radius:blastRadius(saved?.radius),
    fireInterval:fireInterval(saved?.fireInterval),
  };
}

export function saveDestruction(world:string,options?:DestructionOptions){
  if(options)preferences.set(world,options);else preferences.delete(world);
  try{
    if(options)localStorage.setItem(key(world),JSON.stringify(options));
    else localStorage.removeItem(key(world));
  }catch{/* Keep the session preference when storage is unavailable. */}
}
