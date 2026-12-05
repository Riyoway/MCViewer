import type {Peer,DataConnection,PeerOptions} from 'peerjs';
import {HOST_UNREACHABLE,iceServersFrom,stunServer} from './Room';

const hashPattern=/^#join=([a-f0-9]{32})$/;
export function inviteKey(value:string){return /^[a-f0-9]{32}$/.test(value);}
export function keyFromLink(value:string){
  if(inviteKey(value))return value;
  try{const url=new URL(value);return ['https:','http:'].includes(url.protocol)?hashPattern.exec(url.hash)?.[1]:undefined;}
  catch{return undefined;}
}
export function inviteLink(key:string){const url=new URL(location.href);url.search='';url.hash=`join=${key}`;return url.href;}

function options():PeerOptions{
  const iceServers=iceServersFrom(import.meta.env);
  const opts:PeerOptions=iceServers?{config:{iceServers:[stunServer,...iceServers]}}:{};
  const server=import.meta.env.VITE_PEER_SERVER_URL;
  if(server){
    const url=new URL(server);
    if(!['http:','https:'].includes(url.protocol))throw new Error('Invalid signaling server URL.');
    Object.assign(opts,{host:url.hostname,path:url.pathname,port:Number(url.port)||(url.protocol==='https:'?443:80),secure:url.protocol==='https:'});
  }
  return opts;
}

export async function openInvite(key:string,host:boolean,signal:AbortSignal,ready:()=>void,connected:(channel:RTCDataChannel,peer:RTCPeerConnection)=>void,failed:(message:string)=>void){
  if(signal.aborted)return;
  if(!window.isSecureContext||typeof RTCPeerConnection==='undefined'){failed('WebRTC requires a supported browser and HTTPS.');return;}
  const id=`mcviewer-v1-${key}`;
  let peer:Peer;
  try{
    const {Peer}=await import('peerjs');
    if(signal.aborted)return;
    peer=new Peer(host?id:crypto.randomUUID(),options());
  }catch{if(!signal.aborted)failed('Could not reach the signaling server.');return;}
  let active:DataConnection|undefined;
  let timer:ReturnType<typeof setTimeout>|undefined;
  const close=()=>{clearTimeout(timer);peer.destroy();};
  signal.addEventListener('abort',close,{once:true});
  const fail=(message:string)=>{if(!signal.aborted&&!peer.destroyed){close();failed(message);}};
  const watch=(connection:DataConnection)=>{
    if(active||connection.label!=='mcviewer-v1'||connection.serialization!=='raw'||!connection.reliable){connection.close();return;}
    active=connection;
    const drop=()=>{if(active!==connection)return;active=undefined;if(!host)fail(HOST_UNREACHABLE);};
    connection.on('close',drop);
    connection.on('error',()=>{connection.close();drop();});
    connection.on('open',()=>{
      if(signal.aborted)return;
      clearTimeout(timer);
      connected(connection.dataChannel,connection.peerConnection);
    });
    if(host)setTimeout(()=>{if(!connection.open&&active===connection){active=undefined;connection.close();}},20_000);
  };
  timer=setTimeout(()=>fail(host?'Could not reach the signaling server.':HOST_UNREACHABLE),20_000);
  peer.on('connection',connection=>{if(host&&!signal.aborted)watch(connection);else connection.close();});
  peer.on('open',()=>{
    if(signal.aborted)return;
    if(host){clearTimeout(timer);ready();}
    else{const connection=peer.connect(id,{label:'mcviewer-v1',serialization:'raw',reliable:true});if(connection)watch(connection);else fail(HOST_UNREACHABLE);}
  });
  peer.on('disconnected',()=>{if(!active?.open)fail('Could not reach the signaling server.');});
  peer.on('error',error=>{if(!signal.aborted){close();failed(error.type==='peer-unavailable'?HOST_UNREACHABLE:'Could not reach the signaling server.');}});
}
