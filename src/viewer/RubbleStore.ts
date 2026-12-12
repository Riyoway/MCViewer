// Keep the bulk particle data out of the localStorage edit budget. Every
// section is an independent record. A guest never opens the host's store.
export interface RubbleSection {key:string;data:Int16Array}
let database:Promise<IDBDatabase>|undefined;
function open(){
  return database??=new Promise<IDBDatabase>((resolve,reject)=>{
    const request=indexedDB.open('mcviewer-rubble',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('sections');
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
const range=(world:string)=>IDBKeyRange.bound([world,''],[world,'\uffff']);
export async function readRubble(world:string):Promise<RubbleSection[]>{
  const db=await open();
  return new Promise((resolve,reject)=>{
    const request=db.transaction('sections').objectStore('sections').getAll(range(world));
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
export async function writeRubble(world:string,sections?:RubbleSection[]){
  const db=await open();
  return new Promise<void>((resolve,reject)=>{
    const transaction=db.transaction('sections','readwrite'),store=transaction.objectStore('sections');
    if(!sections)store.delete(range(world));
    else for(const section of sections){
      const key=[world,section.key];
      if(section.data.length)store.put(section,key);
      else store.delete(key);
    }
    transaction.oncomplete=()=>resolve();
    transaction.onabort=()=>reject(transaction.error);
  });
}
