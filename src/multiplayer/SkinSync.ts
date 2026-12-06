import {skinDimensions,type SkinPixels} from '../core/Skin';

const CHUNK_BYTES=16*1024;

export function encodeSkin(skin:SkinPixels|null):string[]{
  if(!skin)return [JSON.stringify({kind:'skin',default:true})];
  const {width,height,model,pixels}=skin,messages:string[]=[];
  for(let offset=0;offset<pixels.length;offset+=CHUNK_BYTES){
    const data=btoa(String.fromCharCode(...pixels.subarray(offset,offset+CHUNK_BYTES)));
    messages.push(JSON.stringify({kind:'skin',width,height,model,offset,data}));
  }
  return messages;
}

// The reliable, ordered room channel carries one bounded image at a time.
export class SkinReceiver {
  private pending?:SkinPixels;
  private received=0;

  receive(value:unknown):SkinPixels|null|undefined{
    if(!value||typeof value!=='object')return;
    const packet=value as Record<string,unknown>;
    if(packet.kind!=='skin')return;
    if(packet.default===true){this.pending=undefined;this.received=0;return null;}
    const {width,height,model,offset,data}=packet;
    if(typeof width!=='number'||typeof height!=='number'||!skinDimensions(width,height))return;
    if(model!=='classic'&&(model!=='slim'||height===32))return;
    const total=width*height*4;
    if(typeof offset!=='number'||offset<0||offset>=total||offset%CHUNK_BYTES!==0)return;
    const bytes=Math.min(CHUNK_BYTES,total-offset);
    if(typeof data!=='string'||data.length!==Math.ceil(bytes/3)*4)return;
    let binary:string;
    try{binary=atob(data);}catch{return;}
    if(binary.length!==bytes)return;
    if(offset===0){this.pending={width,height,model,pixels:new Uint8ClampedArray(total)};this.received=0;}
    const skin=this.pending;
    if(!skin||this.received!==offset||skin.width!==width||skin.height!==height||skin.model!==model)return;
    for(let i=0;i<bytes;i++)skin.pixels[offset+i]=binary.charCodeAt(i);
    this.received+=bytes;
    if(this.received!==total)return;
    this.pending=undefined;
    return skin;
  }
}
