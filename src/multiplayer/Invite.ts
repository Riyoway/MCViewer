import type {Peer,DataConnection,PeerOptions} from 'peerjs';
import {HOST_UNREACHABLE,iceServersFrom,stunServers} from './Room';

const SIGNAL_UNREACHABLE='Could not reach the signaling server.';
const WEBRTC_UNREACHABLE='Could not establish a WebRTC connection. Check both networks and try again.';
const UNSUPPORTED='WebRTC requires a supported browser and HTTPS.';
const brokerErrors=new Set(['network','socket-error','socket-closed','server-error','disconnected','unavailable-id']);

const hashPattern=/^#join=([a-f0-9]{32})$/;
export function inviteKey(value:string){return /^[a-f0-9]{32}$/.test(value);}
export function keyFromLink(value:string){
  if(inviteKey(value))return value;
  try{const url=new URL(value);return ['https:','http:'].includes(url.protocol)?hashPattern.exec(url.hash)?.[1]:undefined;}
  catch{return undefined;}
}
export function inviteLink(key:string){const url=new URL(location.href);url.search='';url.hash=`join=${key}`;return url.href;}

function options():PeerOptions{
  const iceServers=iceServersFrom(import.meta.env)??[];
  const opts:PeerOptions={config:{iceServers:[...stunServers,...iceServers]}};
  const server=import.meta.env.VITE_PEER_SERVER_URL;
  if(server){
    const url=new URL(server);
    if(!['http:','https:'].includes(url.protocol))throw new Error('Invalid signaling server URL.');
    Object.assign(opts,{host:url.hostname,path:url.pathname,port:Number(url.port)||(url.protocol==='https:'?443:80),secure:url.protocol==='https:'});
  }
  return opts;
}

export async function openInvite(key:string,host:boolean,signal:AbortSignal,available:(online:boolean)=>void,connected:(channel:RTCDataChannel,peer:RTCPeerConnection)=>void,failed:(message:string)=>void){
  if(signal.aborted)return;
  if(!window.isSecureContext||typeof RTCPeerConnection==='undefined'){failed(UNSUPPORTED);return;}
  const id=`mcviewer-v1-${key}`;
  const localId=host?id:crypto.randomUUID();
  let makePeer:()=>Peer;
  try{const {Peer}=await import('peerjs'),config=options();makePeer=()=>new Peer(localId,config);}
  catch{if(!signal.aborted)failed(SIGNAL_UNREACHABLE);return;}
  if(signal.aborted)return;

  let peer:Peer|undefined;
  let active:DataConnection|undefined;
  let stopped=false,online=false,joined=false,missingHost=false,brokerDelay=1500;
  let brokerDeadline:ReturnType<typeof setTimeout>|undefined,brokerRetry:ReturnType<typeof setTimeout>|undefined,brokerAttempt:ReturnType<typeof setTimeout>|undefined;
  let channelDeadline:ReturnType<typeof setTimeout>|undefined,joinRetry:ReturnType<typeof setTimeout>|undefined;
  const close=()=>{
    if(stopped)return;
    stopped=true;clearTimeout(brokerDeadline);clearTimeout(brokerRetry);clearTimeout(brokerAttempt);clearTimeout(channelDeadline);clearTimeout(joinRetry);
    signal.removeEventListener('abort',close);peer?.destroy();
  };
  signal.addEventListener('abort',close,{once:true});
  function fail(message:string){if(!stopped){close();failed(message);}}
  function waitForBroker(){
    if(brokerDeadline===undefined)brokerDeadline=setTimeout(()=>fail(SIGNAL_UNREACHABLE),25_000);
  }
  function closePending(){
    if(active?.open)return;
    const connection=active;active=undefined;clearTimeout(channelDeadline);connection?.close();
  }
  const watch=(connection:DataConnection)=>{
    if(active||connection.label!=='mcviewer-v1'||connection.serialization!=='raw'||!connection.reliable){connection.close();return;}
    active=connection;
    const rtc=connection.peerConnection;
    const joinFailure=()=>rtc?.remoteDescription?WEBRTC_UNREACHABLE:HOST_UNREACHABLE;
    const drop=()=>{
      if(stopped||active!==connection)return;
      active=undefined;clearTimeout(channelDeadline);
      if(!host&&!joined)fail(joinFailure());
    };
    connection.on('close',drop);
    connection.on('error',()=>{connection.close();drop();});
    connection.on('open',()=>{
      if(stopped||active!==connection)return;
      clearTimeout(channelDeadline);joined=true;
      connected(connection.dataChannel,connection.peerConnection);
    });
    channelDeadline=setTimeout(()=>{
      if(active!==connection||connection.open)return;
      const message=joinFailure();closePending();if(!host)fail(message);
    },40_000);
  };
  function connectGuest(){
    if(stopped||joined||active||!peer?.open)return;
    const connection=peer.connect(id,{label:'mcviewer-v1',serialization:'raw',reliable:true});
    if(connection)watch(connection);else retryBroker();
  }
  function retryBroker(){
    if(stopped||!host&&joined||brokerRetry!==undefined)return;
    if(online&&host)available(false);
    online=false;clearTimeout(joinRetry);clearTimeout(brokerAttempt);closePending();
    if(!host)waitForBroker();
    brokerRetry=setTimeout(()=>{
      brokerRetry=undefined;brokerDelay=Math.min(brokerDelay*2,15_000);
      if(peer?.destroyed||!peer)startPeer();
      else if(peer.disconnected){peer.reconnect();watchBrokerAttempt(peer);}
    },brokerDelay);
  }
  function watchBrokerAttempt(current:Peer){
    brokerAttempt=setTimeout(()=>{
      if(!stopped&&peer===current&&!current.open){current.disconnect();retryBroker();}
    },10_000);
  }
  function startPeer(){
    let current:Peer;
    try{current=makePeer();peer=current;}
    catch{fail(SIGNAL_UNREACHABLE);return;}
    current.on('open',()=>{
      if(stopped||peer!==current)return;
      clearTimeout(brokerDeadline);brokerDeadline=undefined;clearTimeout(brokerAttempt);clearTimeout(brokerRetry);brokerRetry=undefined;
      online=true;brokerDelay=1500;
      if(host)available(true);else connectGuest();
    });
    current.on('connection',connection=>{if(host&&!stopped&&peer===current)watch(connection);else connection.close();});
    current.on('disconnected',()=>{if(peer===current)retryBroker();});
    current.on('error',error=>{
      if(stopped||peer!==current)return;
      if(brokerErrors.has(error.type)){retryBroker();return;}
      if(error.type==='peer-unavailable'&&!host&&!joined&&active){
        closePending();
        if(missingHost)fail(HOST_UNREACHABLE);
        else{missingHost=true;joinRetry=setTimeout(connectGuest,1500);}
      }else if(error.type==='browser-incompatible'||error.type==='ssl-unavailable')fail(UNSUPPORTED);
      else if(error.type==='invalid-id'||error.type==='invalid-key')fail(SIGNAL_UNREACHABLE);
    });
    watchBrokerAttempt(current);
  }
  waitForBroker();startPeer();
}
