import {assetUrl} from '../core/AssetManager';
import type {WorldManifest} from '../minecraft/types';

export const offlineSupported=import.meta.env.PROD&&'serviceWorker' in navigator&&'caches' in window;
const store=()=>caches.open('mcviewer-assets-v1');
const worldMarker=(sample:string)=>assetUrl('offline/sample/'+encodeURIComponent(sample));

export async function isOfflineReady(sample?:string){
  if(!offlineSupported||!navigator.serviceWorker.controller)return false;
  const cache=await store();
  return !!await cache.match(assetUrl('offline/ready'))&&(!sample||!!await cache.match(worldMarker(sample)));
}

export async function downloadOfflineWorld(
  sample:string,world:WorldManifest,extras:(string|null|undefined)[],
  signal:AbortSignal,onProgress:(percent:number)=>void,
){
  const cache=await store();
  const files=[...new Set([...world.chunks.flatMap(chunk=>[chunk.file,chunk.voxels]),...extras.filter((file):file is string=>!!file)])];
  let next=0,completed=0,percent=0,failed=false;
  // Keep the partial download if the app closes or the connection drops.
  const failures=await Promise.allSettled(Array.from({length:8},async()=>{
    try{
      while(next<files.length&&!signal.aborted&&!failed){
        const url=assetUrl(files[next++]);
        if(!await cache.match(url,{ignoreVary:true})){
          const response=await fetch(url,{mode:'cors',credentials:'omit',signal});
          if(!response.ok)throw new Error('Offline world download failed: '+url);
          await cache.put(url,response);
        }
        const progress=Math.floor(++completed/files.length*100);
        if(progress!==percent){percent=progress;onProgress(percent);}
      }
    }catch(error){failed=true;throw error;}
  }));
  signal.throwIfAborted();
  const failure=failures.find(result=>result.status==='rejected');
  if(failure)throw failure.reason;
  await cache.put(worldMarker(sample),new Response('ready'));
}
