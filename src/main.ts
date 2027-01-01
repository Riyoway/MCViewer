import './style.css';
import './ui/menu.css';
import menuMarkup from './ui/menus.html?raw';
import {MinecraftText} from './ui/MinecraftText';
import {Panorama} from './ui/Panorama';
import {nativeOptions} from './ui/NativeOptions';
import {setupInstall} from './ui/InstallApp';
import {KeyBindingMenu,savedBindings} from './ui/KeyBindingMenu';
import {languages,locale,loadLanguage,savedLanguage,bindLanguage,renderLanguage,t,setText,setLiteral,setMessage,type Locale} from './ui/Language';
import {WorldStore,type SavedWorld,type LocalFile,type SampleProgress} from './viewer/WorldStore';
import {offlineSupported,isOfflineReady,downloadOfflineWorld} from './viewer/OfflineWorlds';
import {ImportedWorld,type ImportResult} from './viewer/ImportWorld';
import {ResourcePack} from './viewer/ResourcePack';
import {ConsoleGamma} from './core/ConsoleGamma';
import { Scene, PerspectiveCamera, Fog, Color, Vector3, Group, NearestFilter, NearestMipmapLinearFilter, type Texture } from 'three';
import {TouchControls,touchDevice} from './ui/TouchControls';
import {touchDefaults} from './core/TouchInput';
import {FACES,type Vec3} from './minecraft/types';
import {blastRadius,defaultBlastRadius,defaultFireInterval,fireInterval,launcherId,maxScorches,validScorch} from './minecraft/Blast';
import {Destruction} from './world/Destruction';
import {Fragments} from './world/Fracture';
import {readRubble,writeRubble} from './viewer/RubbleStore';
import {readDestruction,saveDestruction} from './ui/DestructionOptions';
import { createRenderer } from './core/Renderer';
import {ViewModelRenderer} from './core/ViewModelRenderer';
import {MobileHome} from './ui/MobileHome';
import {seasonalLogo} from './ui/SeasonalLogo';
import {SkinManager,textureFromSkinPixels} from './viewer/SkinManager';
import type {SkinModel,SkinPixels} from './core/Skin';
import { AssetManager, assetUrl } from './core/AssetManager';
import { Player,lockPointer } from './core/Player';
import {KeyBindings,hotbarSlots,mouseInput,type ControlAction} from './core/KeyBindings';
import { PlayerModel } from './core/PlayerModel';
import { Presence, type EnvMessage, type PresencePayload } from './multiplayer/Presence';
import {encodeSkin,SkinReceiver} from './multiplayer/SkinSync';
import { WorldGate, encodeGateMessage, decodeGateMessage, maxWorldTransfer, type WorldGateMessage } from './multiplayer/WorldGate';
import { createRoom, joinRoom, parseRoomCode, HOST_UNREACHABLE } from './multiplayer/Room.ts';
import {inviteLink,keyFromLink,openInvite} from './multiplayer/Invite';
import {EditStore} from './minecraft/EditStore';
import { EditSync, type EditMessage } from './multiplayer/EditSync.ts';
import type { BlockChange } from './minecraft/Building';
import { HEIGHT, RADIUS } from './core/Collision';
import { zipSync } from 'fflate';
import { AudioManager } from './core/AudioManager';
import { World } from './minecraft/WorldLoader';
import { Sky } from './world/Sky';
import { Weather,type WeatherMode } from './world/Weather';
import { fluidHeight } from './minecraft/Fluid';
import { Hud } from './ui/Hud';
import {readHotbar} from './ui/Inventory';
import {CreativeControls} from './core/CreativeControls';
import {HeldItem} from './core/HeldItem';
import {BlockOutline} from './world/BlockOutline';
import {BlockParticles} from './world/BlockParticles';
import {soundGroup} from './minecraft/BlockState';

const $=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
$('menus').innerHTML=menuMarkup;
setupInstall($<HTMLButtonElement>('install-app'));
function refreshHomeLogo(){const image=$<HTMLImageElement>('home-logo'),source=`${import.meta.env.BASE_URL}menu/${seasonalLogo()}`;if(image.getAttribute('src')!==source)image.src=source;}
refreshHomeLogo();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshHomeLogo();});
document.body.classList.add('panorama-menu');
document.title='Minecraft World Viewer';
const panoramaShade=document.createElement('div');panoramaShade.id='panorama-shade';$('world').after(panoramaShade);
const canvas=$<HTMLCanvasElement>('world'),enter=$<HTMLButtonElement>('enter'),loading=$('loading');
const startupProgress=$<HTMLProgressElement>('startup-progress');
// The old bob option defaulted on; the revised option starts off without resetting other settings.
const defaults={gamma:50,legacy:true,view:touchDevice()?3:6,fov:70,resolution:720,mipmap:true,viewBobbing:false,clouds:true,sensitivity:100,volume:50,effects:70,terrainScorch:100,debrisScorch:100,cycle:true,minutes:20,weather:'clear' as WeatherMode,weatherIntensity:100,weatherCycle:false,weatherMinutes:10,...touchDefaults};
const config={...defaults};
try{const saved=JSON.parse(localStorage.getItem('world-settings')??'{}');for(const key of Object.keys(config) as (keyof typeof config)[])if(typeof saved[key]===typeof defaults[key])Object.assign(config,{[key]:saved[key]});}catch{/* storage may be unavailable */}
if(![0,480,720].includes(config.resolution))config.resolution=defaults.resolution;
if(!['clear','rain','thunder','snow'].includes(config.weather))config.weather='clear';
if(!['joystick-tap','dpad-tap','joystick-crosshair'].includes(config.touchMode))config.touchMode=touchDefaults.touchMode;
let touch:TouchControls|undefined;
let world:World|null=null,player:Player|null=null,selected='',entered=false,request=0,ui='home-menu',settingsReturn='home-menu',debug=false,worldReady=false,defaultWorldName=true;
let presence:Presence|null=null,mpChannel:RTCDataChannel|null=null;
const remoteRoot=new Group();
function menu(id:string){if(id==='home-menu')refreshHomeLogo();ui=id;touch?.setScreen(id);if(id!=='playing'){document.body.classList.remove('playing');$('hud').hidden=true;$('menus').inert=false;player?.releaseInput();}document.querySelectorAll<HTMLElement>('[data-screen]').forEach(panel=>panel.hidden=panel.id!==id);const panorama=!entered&&['home-menu','skin-menu','settings-menu','video-menu','sound-menu','world-settings-menu','language-menu'].includes(id);document.body.classList.toggle('panorama-menu',panorama);document.body.classList.toggle('dirt-menu',!panorama&&(!entered||['map-menu','add-menu','loading-menu','pack-menu','delete-menu','multiplayer-menu','mp-world-menu','room-menu'].includes(id)));document.body.classList.toggle('pause-background',entered&&!document.body.classList.contains('dirt-menu'));}
function report(cause:unknown){console.warn('[World Viewer]',cause instanceof Event?'Unable to load an image.':cause);}
async function init() {
  const preferred=savedLanguage();await loadLanguage('en');bindLanguage(document.body);if(preferred!=='en'){try{await loadLanguage(preferred);renderLanguage(document.body);}catch(cause){report(cause);}}
  startupProgress.value=1;
  $<HTMLInputElement>('world-name').value=t('New World');
  $('world-name').addEventListener('input',()=>{defaultWorldName=false;});
  const renderer=createRenderer(canvas),viewRenderer=new ViewModelRenderer(),consoleGamma=new ConsoleGamma(document.body),scene=new Scene(),camera=new PerspectiveCamera(70,innerWidth/innerHeight,.05,350);
  const fog=new Fog('#bbd0dd',35,96);scene.fog=fog;scene.background=new Color('#89b7ef');scene.add(camera);
  const assets=await AssetManager.load(),sky=new Sky(assets),model=await PlayerModel.create(assets),weather=await Weather.create(assets),audio=new AudioManager(assets.manifest.audio,{...assets.manifest.effects,...weather.data.sounds});
  const mobileHome=new MobileHome(assets,model,$('home-player'));
  const skins=new SkinManager(assets,model,(texture,slim)=>{mobileHome.setSkin(texture,slim);sendPlayerSkin();});await skins.restore();
  const hud=await Hud.create(assets);let lastWorldError='',lastAudioError='';
  hud.setLanguage();
  startupProgress.value=2;
  audio.sources.menu=new URL(`${import.meta.env.BASE_URL}menu/menu.ogg`,location.href).href;audio.sounds.ui_click=[new URL(`${import.meta.env.BASE_URL}menu/click.ogg`,location.href).href];audio.select('menu');
  $('menus').addEventListener('click',event=>{const button=(event.target as HTMLElement).closest('button');if(button&&!button.disabled)void audio.start().then(()=>audio.effect('ui_click',.25,1)).catch(()=>{/* A later trusted click can resume audio. */});});
  const panorama=new Panorama(),store=new WorldStore(),resourcePack=new ResourcePack(assets),samples=structuredClone(assets.manifest.worlds),records=new Map<string,SavedWorld>();
  let listMode:'samples'|'local'='local',packReturn='settings-menu',pendingImport:ImportedWorld|undefined,importFiles:LocalFile[]=[],importPack:LocalFile|undefined,materialQueue:Promise<unknown>=Promise.resolve();
  const bitmap=new MinecraftText();
  await Promise.all([panorama.load(),bitmap.start($('menus')).catch(()=>{/* fallback to readable browser text */})]);
  startupProgress.value=3;
  const held=new HeldItem(assets),outline=new BlockOutline(),debris=new BlockParticles(assets);camera.add(held.root);scene.add(outline.mesh,debris.root);
  let destruction:Destruction|undefined;
  let fragments:Fragments|undefined;
  let lastWorldView:HTMLCanvasElement|undefined;
  const mode=$<HTMLInputElement>('destruction-mode'),importMode=$<HTMLInputElement>('import-destruction');
  const radiusField=$<HTMLInputElement>('blast-radius');
  const fireIntervalField=$<HTMLInputElement>('fire-interval');
  function disposeWorld(){
    destruction?.dispose();destruction=undefined;assets.surface.set([]);
    fragments?.dispose();fragments=undefined;
    if(world){
      scene.remove(world.root);world.dispose();
      if(!Object.hasOwn(samples,world.name))delete assets.manifest.worlds[world.name];
      world=null;
    }
    lastWorldView=undefined;
  }
  const listUrls:string[]=[],mpListUrls:string[]=[];
  const legacySampleKey=(sample:string)=>`local:legacy-sample:${sample}`;
  const isSavedWorld=(record:SavedWorld)=>!record.id.startsWith('sample:');
  const legacySample=(record:SavedWorld|undefined)=>record?.sample&&record.id===legacySampleKey(record.sample)?record.sample:undefined;
  function cacheWorldRecords(saved:SavedWorld[]){
    records.clear();
    for(const record of saved)records.set(record.id,record);
    // Older versions saved edits directly on the template. Keep them accessible
    // as a separate saved world without loading them into new sample sessions.
    for(const [sample,data] of Object.entries(samples)){
      const id=legacySampleKey(sample);
      if(records.has(id))continue;
      const edits=new EditStore(sample);
      if(edits.cells.size||edits.scorches.length)records.set(id,{
        id,name:data.name,added:0,files:[],sample,pack:records.get('sample:'+sample)?.pack,
      });
    }
  }
  // Preferences for a new hosted template never inherit a single-player session.
  // An explicitly selected save keeps its own settings in either mode.
  function preferenceId(name:string,hosting=mpActive&&mpRole==='host'){
    return hosting&&Object.hasOwn(samples,name)?'multiplayer:'+name:name;
  }
  function recordId(name:string,hosting=mpActive&&mpRole==='host'){
    return Object.hasOwn(samples,name)?'sample:'+preferenceId(name,hosting):name;
  }
  function destructionOptions(name:string,hosting=mpActive&&mpRole==='host'){
    const legacy=legacySample(records.get(name));
    return readDestruction(preferenceId(name,hosting),legacy?readDestruction(legacy):undefined);
  }
  async function savedSampleProgress(record:SavedWorld|undefined){
    const legacy=legacySample(record);
    if(record?.sampleProgress||!legacy)return record?.sampleProgress;
    const edits=new EditStore(legacy).snapshot();
    const rubble=edits.scorches.length?await readRubble(legacy).catch(error=>{report(error);return [];}):[];
    return {edits,rubble,hotbar:readHotbar(legacy),slot:0};
  }
  function sampleProgress(current:World):SampleProgress{
    fragments?.flush();
    return {edits:current.edits.snapshot(),rubble:fragments?.resting.snapshot()??[],hotbar:hud.inventory.hotbar.slice(),slot:hud.inventory.selected};
  }
  function clearListUrls(urls:string[]){for(const url of urls)URL.revokeObjectURL(url);urls.length=0;}
  function worldEntries(mode:'samples'|'local',urls:string[],hosting=false){
    if(mode==='samples')return Object.entries(samples).map(([id,data])=>({id,name:data.name,version:'Sample Worlds',created:'',pack:records.get(recordId(id,hosting))?.pack?.name,icon:assetUrl(`${id}-icon.png`)}));
    const date=new Intl.DateTimeFormat(locale(),{dateStyle:'short',timeStyle:'medium'});
    return [...records.values()].filter(isSavedWorld).map(record=>{
      const icon=record.icon?URL.createObjectURL(record.icon):record.sample?assetUrl(`${record.sample}-icon.png`):`${import.meta.env.BASE_URL}menu/dirt.png`;
      if(record.icon)urls.push(icon);
      return {id:record.id,name:record.name,version:record.sample?'Your Worlds':record.version??'Java Edition',created:record.added?date.format(record.added):'',pack:record.pack?.name,icon};
    });
  }
  function renderWorldList(list:HTMLElement,entries:ReturnType<typeof worldEntries>,onSelect:(id:string)=>void,onOpen?:()=>void){
    list.replaceChildren();
    for(const entry of entries){const button=document.createElement('button'),image=document.createElement('img'),info=document.createElement('div');button.className='world-entry';button.dataset.world=entry.id;button.setAttribute('role','option');image.src=entry.icon;image.alt='';info.className='world-info';
      const version=['Sample Worlds','Your Worlds','1.12 or earlier'].includes(entry.version)?t(entry.version):entry.version;
      const details=entry.created?`${version} · ${entry.created}`:version;
      for(const [index,text] of [entry.name,details,entry.pack??t('Creative Mode')].entries()){
        const line=document.createElement('p');
        setLiteral(line,text);
        if(index)line.className='world-details';
        info.append(line);
      }
      button.append(image,info);button.onclick=()=>onSelect(entry.id);if(onOpen)button.ondblclick=onOpen;list.append(button);}
    if(!entries.length){const empty=document.createElement('p');empty.className='empty-worlds';setText(empty,'No worlds found');list.append(empty);}
  }
  function markWorldSelection(list:HTMLElement,id:string){
    for(const button of list.querySelectorAll<HTMLButtonElement>('[data-world]')){const active=button.dataset.world===id;button.classList.toggle('selected',active);button.setAttribute('aria-selected',String(active));}
  }
  async function refreshList(mode=listMode){
    listMode=mode;clearListUrls(listUrls);
    try{cacheWorldRecords(await store.list());}catch(cause){report(`Unable to open browser storage: ${cause}`);}
    const entries=worldEntries(mode,listUrls);
    if(!entries.some(e=>e.id===selected))selected='';
    renderWorldList($('maps'),entries,selectEntry,()=>void openSelected());
    setText($('world-list-title'),mode==='samples'?'Sample Worlds':'Select World');setText($('switch-worlds'),mode==='samples'?'Your Worlds':'Samples');selectEntry(selected);
  }
  function selectEntry(id:string){
    selected=id;markWorldSelection($('maps'),id);enter.disabled=!id;$<HTMLButtonElement>('delete-world').disabled=!id||listMode==='samples';
    $<HTMLButtonElement>('map-pack').disabled=mode.disabled=!id;mode.checked=!!id&&destructionOptions(id).enabled;refreshOptions();
    refreshOfflineControls();
  }
  const offlineControls=$('offline-world-controls');
  const offlineStatus=$('offline-world-status');
  const downloadButton=$<HTMLButtonElement>('download-world-offline');
  let offlineCheck=0,failedOfflineSample:string|undefined;
  let offlineDownload:{sample:string;controller:AbortController;percent:number}|undefined;
  const sampleTheme=(sample?:string)=>sample?samples[sample]?.theme??(sample.startsWith('tutorial')?'vanilla':sample):'vanilla';
  const sampleFor=(id:string)=>Object.hasOwn(samples,id)?id:records.get(id)?.sample;
  function refreshOfflineControls(){
    const token=++offlineCheck;
    const sample=sampleFor(selected);
    offlineControls.hidden=!offlineSupported||!selected||(listMode==='samples'&&navigator.onLine);
    downloadButton.hidden=true;
    offlineStatus.hidden=true;
    if(offlineControls.hidden)return;
    const showStatus=(label:string,params?:Record<string,number>)=>{
      setText(offlineStatus,label,params);
      offlineStatus.hidden=false;
    };
    if(offlineDownload&&offlineDownload.sample===sample&&listMode==='local'){
      setText(downloadButton,'Cancel Download');
      downloadButton.disabled=offlineDownload.controller.signal.aborted;
      downloadButton.hidden=false;
      showStatus('Downloading World… {percent}%',{percent:offlineDownload.percent});
      return;
    }
    void (async()=>{
      const ready=await isOfflineReady(sample);
      const assetsReady=ready||await isOfflineReady();
      if(token!==offlineCheck)return;
      if(ready){showStatus('Available Offline');return;}
      if(navigator.onLine&&sample&&listMode==='local'&&assetsReady){
        setText(downloadButton,'Download for Offline Play');
        downloadButton.disabled=!!offlineDownload;
        downloadButton.hidden=false;
        if(failedOfflineSample===sample)showStatus('Download incomplete. Try again.');
      }else{
        showStatus(navigator.onLine?'Preparing Offline Play…':'Connect to prepare this world for offline play.');
      }
    })().catch(report);
  }
  downloadButton.onclick=()=>void (async()=>{
    const sample=sampleFor(selected);
    if(!sample||!samples[sample]||listMode!=='local')return;
    if(offlineDownload){
      if(offlineDownload.sample===sample)offlineDownload.controller.abort();
      refreshOfflineControls();
      return;
    }
    const job={sample,controller:new AbortController(),percent:0};
    failedOfflineSample=undefined;
    offlineDownload=job;
    refreshOfflineControls();
    void navigator.storage?.persist?.().catch(()=>{});
    try{
      await downloadOfflineWorld(sample,samples[sample],[
        weather.data.worlds[sample]?.climate,assets.manifest.audio[sample],
      ],job.controller.signal,percent=>{
        job.percent=percent;
        if(sampleFor(selected)===sample)refreshOfflineControls();
      });
    }catch(error){
      if(!job.controller.signal.aborted){failedOfflineSample=sample;report(error);}
    }finally{
      offlineDownload=undefined;
      refreshOfflineControls();
    }
  })();
  if(offlineSupported){
    navigator.serviceWorker.addEventListener('controllerchange',refreshOfflineControls);
    window.addEventListener('online',refreshOfflineControls);
    window.addEventListener('offline',refreshOfflineControls);
  }
  mode.addEventListener('input',()=>{
    if(selected)saveDestruction(selected,{...destructionOptions(selected),enabled:mode.checked});
  });
  const mpMode=$<HTMLInputElement>('mp-destruction');
  mpMode.addEventListener('input',()=>{
    if(mpWorld)saveDestruction(preferenceId(mpWorld,true),{...destructionOptions(mpWorld,true),enabled:mpMode.checked});
  });
  const mpWorldList=$('mp-world-list');
  let mpWorld='',mpWorldRefresh:Promise<void>|undefined;
  function syncMpWorld(){
    const candidate=mpWorld||'tutorial';
    const record=records.get(candidate);
    if(Object.hasOwn(samples,candidate)||record&&isSavedWorld(record))mpWorld=candidate;
    else mpWorld=Object.keys(samples)[0]??[...records.values()].find(isSavedWorld)?.id??'';
    setText($('mp-world-label'),mpWorld?(Object.hasOwn(samples,mpWorld)?'Sample Worlds':'Your Worlds'):'World');
    if(mpWorld)setLiteral($('mp-world'),worldLabel(mpWorld));else setText($('mp-world'),'Select World');
    $<HTMLButtonElement>('create-room').disabled=$<HTMLButtonElement>('mp-pack').disabled=mpMode.disabled=!mpWorld;
    mpMode.checked=!!mpWorld&&destructionOptions(mpWorld,true).enabled;
    refreshOptions();
  }
  function openMultiplayer(){
    entered=false;$('room-error').hidden=true;syncMpWorld();menu('multiplayer-menu');
    mpWorldRefresh=store.list().then(saved=>{
      if(ui!=='multiplayer-menu')return;
      cacheWorldRecords(saved);
    }).catch(()=>{/* Keep the in-memory world list when storage is unavailable. */})
      .finally(()=>{if(ui==='multiplayer-menu')syncMpWorld();});
  }
  function closeMpWorldPicker(){clearListUrls(mpListUrls);mpWorldList.replaceChildren();menu('multiplayer-menu');$('mp-world').focus();}
  function focusMpWorld(options:HTMLButtonElement[],active:HTMLButtonElement){
    for(const option of options)option.tabIndex=option===active?0:-1;
    active.focus({preventScroll:true});active.scrollIntoView({block:'nearest'});
  }
  $('mp-world').onclick=()=>void (async()=>{
    await mpWorldRefresh;
    if(ui!=='multiplayer-menu')return;
    const entries=[...worldEntries('samples',mpListUrls,true),...worldEntries('local',mpListUrls)];
    renderWorldList(mpWorldList,entries,id=>{mpWorld=id;syncMpWorld();closeMpWorldPicker();});
    markWorldSelection(mpWorldList,mpWorld);menu('mp-world-menu');
    const options=[...mpWorldList.querySelectorAll<HTMLButtonElement>('[data-world]')],active=options.find(option=>option.dataset.world===mpWorld)??options[0];
    if(active)focusMpWorld(options,active);else $('mp-world-back').focus();
  })();
  $('mp-world-back').onclick=closeMpWorldPicker;
  mpWorldList.addEventListener('keydown',event=>{
    const keys=['Home','ArrowUp','ArrowDown','End'];
    if(!keys.includes(event.key))return;
    event.preventDefault();
    const options=[...mpWorldList.querySelectorAll<HTMLButtonElement>('[data-world]')],index=options.findIndex(option=>option===document.activeElement);
    const next=event.key==='Home'?0:event.key==='End'?options.length-1:Math.max(0,Math.min(options.length-1,index+(event.key==='ArrowDown'?1:-1)));
    if(options[next])focusMpWorld(options,options[next]);
  });
  const showRoomError = (message='Invalid room code'): void => {
    const error = $('room-error');
    error.hidden = false;
    setText(error, message);
  };
  // Room code stays a plain <p> in Minecraft style: the bitmap font paints
  // text into canvas glyphs, so a <p> can never be selected. Tapping the
  // code itself copies it instead.
  // Room codes are short typed keys only: the hosted world is announced
  // in-band after the channel opens, so no world id ever enters the code.
  const showRoom = (code: string, worldName: string): void => {
    setLiteral($('room-code'), code);
    setLiteral($('room-world'), worldName);
    setText($('room-status'), 'Waiting for connection...');
    for(const id of ['manual-fields','manual-hint','signal-connect'])$(id).hidden=mpAutomatic;
    $('copy-invite').hidden=!mpAutomatic||mpRole!=='host'||!mpListening;
    $('invite-url').hidden=true;
    $<HTMLProgressElement>('transfer-progress').hidden = true;
    menu('room-menu');
  };
  const showRoomWorld = (worldId: string, name?: string): void => {
    const label = name ?? samples[worldId]?.name ?? records.get(worldId)?.name ?? worldId;
    setLiteral($('room-world'), label);
    if(name) mpWorldName = name;
  };
  const updateInviteStatus=()=>{
    $('copy-invite').hidden=!mpListening;
    setText($('room-steps'),mpListening?'Share the invite link and keep this tab open.':'Reconnecting to the signaling server...');
    syncMpEnter();
  };
  const startAutomatic=(key:string,host:boolean):void=>{
    mpAutomatic=true;mpNonce=key;mpActive=true;mpRole=host?'host':'guest';
    const session=mpSession=new AbortController();
    showRoom(key,host?worldLabel(mpHostedId):'');
    setText($('room-steps'),host?'Connecting to the signaling server...':'Connecting to the host...');
    syncMpEnter();
    void openInvite(key,host,session.signal,online=>{
      mpListening=online;updateInviteStatus();
    },(channel,peer)=>attachMpChannel(channel,host?'host':'guest',peer),message=>{
      if(ui==='room-menu'&&!entered){quitMpSession();showRoomError(message);menu('multiplayer-menu');}
      else leaveMultiplayer(message);
    });
  };
  const worldLabel=(id:string)=>samples[id]?.name??records.get(id)?.name??id;
  $('create-room').onclick=()=>void (async()=>{
    if(mpActive||!mpWorld||ui!=='multiplayer-menu')return;
    if(!window.isSecureContext||typeof RTCPeerConnection==='undefined'){showRoomError('WebRTC requires a supported browser and HTTPS.');return;}
    const worldId = mpWorld;
    $('room-error').hidden=true;
    mpHostedId=worldId;
    mpGate = new WorldGate({samples: Object.keys(samples), savedIds: records.keys(), roomWorld: worldId});
    if(!$<HTMLInputElement>('manual-connection').checked){startAutomatic(crypto.randomUUID().replaceAll('-',''),true);return;}
    const session=mpSession=new AbortController();mpActive=true;mpRole='host';
    showRoom('------',worldLabel(worldId));syncMpEnter();
    try {
      const room = await createRoom();
      if(session.signal.aborted){room.peer.close();return;}
      mpNonce = room.code;
      mpAcceptAnswer = room.acceptAnswer;
      selected = worldId;
      $<HTMLTextAreaElement>('signal-offer').value=room.offer;
      $<HTMLTextAreaElement>('signal-answer').value='';
      syncMpEnter();
      attachMpChannel(room.channel, 'host', room.peer);
      showRoom(room.code, worldLabel(worldId));
      setText($('room-steps'), 'Send the code and Offer, then paste their Answer and Connect.');
    } catch(cause) { if(!session.signal.aborted){quitMpSession();menu('multiplayer-menu');showRoomError(cause instanceof Error?cause.message:HOST_UNREACHABLE);} }
  })().catch(report);
  $('join-room').onclick=()=>{
    if(mpActive)return;
    const raw = $<HTMLInputElement>('room-code-input').value.trim();
    $('room-error').hidden=true;
    const automatic=keyFromLink(raw);
    if(automatic){startAutomatic(automatic,false);return;}
    let key: string;
    try { key = parseRoomCode(raw).key; }
    catch { showRoomError(); return; }
    mpNonce = key;
    mpRole = 'guest';
    mpActive=true;mpSession=new AbortController();
    mpWorldName = '';
    $<HTMLTextAreaElement>('signal-offer').value='';
    $<HTMLTextAreaElement>('signal-answer').value='';
    syncMpProgress();
    showRoom(raw, raw);
    syncMpEnter();
    setText($('room-steps'), 'Paste the host Offer, Connect, then send back your Answer.');
  };
  // Host pastes the guest answer; guest pastes the host offer and receives
  // the answer to copy back. Either side lands in attachMpChannel.
  $('signal-connect').onclick=()=>void (async()=>{
    const button=$<HTMLButtonElement>('signal-connect'),session=mpSession;
    if(button.disabled||!session)return;
    button.disabled=true;
    try {
      if(mpRole === 'host' && mpAcceptAnswer) {
        await mpAcceptAnswer($<HTMLTextAreaElement>('signal-answer').value.trim());
        if(session.signal.aborted)return;
        mpAcceptAnswer = null;
      } else if(mpRole === 'guest' && !mpPeer) {
        const code = $('room-code').textContent?.trim() ?? '';
        const offer = $<HTMLTextAreaElement>('signal-offer').value.trim();
        if(!offer) { setText($('room-status'), 'Paste the host offer first.'); return; }
        const room = await joinRoom(code, offer);
        if(session.signal.aborted){room.peer.close();return;}
        mpPeer=room.peer;
        $<HTMLTextAreaElement>('signal-answer').value=room.answer;
        $<HTMLTextAreaElement>('signal-answer').select();
        setText($('room-status'), 'Waiting for connection...');
        setText($('room-steps'), 'Send your Answer back and wait for World ready.');
        const waiting=setTimeout(()=>leaveMultiplayer(HOST_UNREACHABLE),120_000);
        session.signal.addEventListener('abort',()=>clearTimeout(waiting),{once:true});
        void room.channel.then(channel=>{if(!session.signal.aborted)attachMpChannel(channel,'guest',room.peer);},()=>{if(!session.signal.aborted)leaveMultiplayer(HOST_UNREACHABLE);}).finally(()=>clearTimeout(waiting));
      }
      syncMpEnter();
    } catch(cause) {
      if(session.signal.aborted)return;
      const message = String(cause instanceof Error ? cause.message : cause);
      if(message === 'That is not the host Offer. Copy the full text from the host screen.'
        || message === 'That is not the guest Answer. Copy the full text from the guest screen.') setText($('room-status'), message);
      // The data channel never opened: host gone, stale blob, or blocked
      // network. Say what to do instead of dumping the technical reason.
      if(message === HOST_UNREACHABLE) setText($('room-status'), HOST_UNREACHABLE);
      else setLiteral($('room-status'), message);
    } finally {button.disabled=false;}
  })().catch(report);
  $('room-play').onclick=()=>void openSelected();
  // Long signal blobs are painful to select by hand: tapping a box selects
  // it all, and the Copy buttons push it to the clipboard (with a manual
  // select fallback where the async clipboard is unavailable).
  const copyText = (text: string): void => {
    if(!text) return;
    const done = (): void => setText($('room-status'), 'Copied');
    if(navigator.clipboard?.writeText) void navigator.clipboard.writeText(text).then(done, () => { fallbackCopy(text); done(); });
    else { fallbackCopy(text); done(); }
  };
  // No selectable element in the Minecraft-style screens: copy through a
  // temporary textarea that never enters the visible menu.
  const fallbackCopy = (text: string): void => {
    const temp = document.createElement('textarea');
    temp.value = text;
    temp.setAttribute('aria-hidden', 'true');
    document.body.append(temp);
    temp.focus();
    temp.select();
    try { document.execCommand('copy'); } catch { /* manual copy */ }
    temp.remove();
  };
  const copySignal = (id: string): void => {
    const box = $<HTMLTextAreaElement>(id);
    if(!box.value) return;
    box.focus();
    box.select();
    copyText(box.value);
  };
  const copyRoomCode = (): void => {
    const text = $('room-code').textContent?.trim() ?? '';
    if(!text || /^-+$/.test(text)||mpAutomatic&&!mpListening) return;
    if(mpAutomatic){void copyInvite();return;}
    copyText(text);
  };
  const copyInvite=async()=>{
    const url=inviteLink(mpNonce),field=$<HTMLInputElement>('invite-url');
    try{await navigator.clipboard.writeText(url);setText($('room-status'),'Copied');}
    catch{field.value=url;field.hidden=false;field.focus();field.select();}
  };
  $('copy-invite').onclick=()=>void copyInvite();
  $('copy-offer').onclick=()=>copySignal('signal-offer');
  $('copy-answer').onclick=()=>copySignal('signal-answer');
  $('room-code').onclick=copyRoomCode;
  $('room-code').addEventListener('keydown', event => { if(event.code === 'Space' || event.code === 'Enter') { event.preventDefault(); copyRoomCode(); } });
  for(const id of ['signal-offer', 'signal-answer']) $(id).addEventListener('focus', event => (event.target as HTMLTextAreaElement).select());
  $('home-multiplayer').onclick=openMultiplayer;
  $('multiplayer-back').onclick=()=>menu('home-menu');
  $('room-back').onclick=()=>{if(entered){menu('pause-menu');return;}quitMpSession();enter.disabled=!selected;menu('multiplayer-menu');};
  // Task 5 seam: gate multiplayer join on full world receipt.
  // Local matches reload via choose() with zero transfer; custom worlds
  // buffer kind-tagged chunks in the gate and reach play() only at 100%.
  let mpGate: WorldGate | null = null, mpRole: 'host' | 'guest' = 'guest', mpActive = false;
  const simulateInMenu=()=>mpActive&&entered&&worldReady;
  // Announced world name for the guest's save record and room label.
  let mpWorldName = '';
  let mpHostedId='',mpGuestWorldId='',mpAutomatic=false,mpListening=false,mpSnapshotReady=false,mpAnnounced=false,mpServing=false;
  let mpSession:AbortController|undefined,mpGuestEdits:EditStore|undefined;
  let guestRadius=0;
  let guestFireInterval=defaultFireInterval;
  let mpPeer: RTCPeerConnection | null = null, mpEdit: EditSync | null = null, mpNonce = '';
  let mpAvatar:PlayerModel|undefined,mpSkin:{texture:Texture;model:SkinModel}|undefined;
  let peerHeld:HeldItem|undefined;
  let mpAcceptAnswer: ((answer: string) => Promise<RTCDataChannel>) | null = null;
  function sendPlayerSkin(){
    const channel=mpChannel;
    if(channel?.readyState!=='open'||!presence?.size)return;
    try{for(const packet of encodeSkin(skins.getPixels()))channel.send(packet);}catch{/* Connection teardown can interrupt a skin update. */}
  }
  const applyPeerSkin=(replica:PlayerModel)=>{
    const texture=mpSkin?.texture??skins.defaultTexture;
    replica.setSkin(texture.image.width,texture.image.height,assets.skinMaterial(texture),assets.skinMaterial(texture),mpSkin?.model==='slim');
  };
  const updatePeerSkin=(skin:SkinPixels|null)=>{
    const previous=mpSkin;
    mpSkin=skin?{texture:textureFromSkinPixels(skin),model:skin.model}:undefined;
    if(mpAvatar)applyPeerSkin(mpAvatar);
    previous?.texture.dispose();
  };
  // Edit identity is separate from presence: the host id derives from the room
  // code (known to both sides), so guests can filter on it without a handshake.
  const mpHostId = (): string => `host:${mpNonce}`;
  // Task 5 seam: gate multiplayer join on full world receipt.
  // Local matches reload via choose() with zero transfer; custom worlds
  // buffer kind-tagged chunks in the gate and reach play() only at 100%.
  // Task 6: progress re-enables enter; nothing to do without an active gate.
  const syncMpEnter = (): void => {
    $<HTMLButtonElement>('room-play').disabled=!entered&&(mpRole==='host'?!(mpListening||mpChannel?.readyState==='open'):!mpGate?.canEnter||!mpSnapshotReady);
  };
  const syncMpProgress = (): void => {
    const bar = $<HTMLProgressElement>('transfer-progress');
    if(!mpGate || mpRole !== 'guest' || mpGate.decision !== 'transfer') { bar.hidden = true; return; }
    bar.hidden = false;
    bar.value = Math.round(mpGate.progress() * 100);
    setText($('room-status'), mpGate.canPlay&&mpSnapshotReady ? 'World ready' : 'Receiving world...');
  };
  const gateJoinWorld = (roomWorldId: string): WorldGate => {
    mpGate = new WorldGate({samples: Object.keys(samples), savedIds: records.keys(), roomWorld: roomWorldId});
    syncMpEnter();
    return mpGate;
  };
  // Task 6: shared teardown for every world exit during a session
  // (change-map, cancel-loading, disconnect): no stale remotes, open
  // channel, or gate bytes survive. Touch/mobile share the same menu() path.
  const quitMpSession = (): void => {
    mpActive = false;
    const channel=mpChannel;mpChannel=null;
    channel?.close();
    try{mpPeer?.close();}catch{/* already closed */}
    mpPeer = null;
    mpSession?.abort();mpSession=undefined;
    mpAutomatic=mpListening=mpSnapshotReady=mpAnnounced=mpServing=false;mpHostedId='';mpGuestEdits=undefined;guestRadius=0;
    guestFireInterval=defaultFireInterval;
    if(mpGuestWorldId){records.delete(mpGuestWorldId);delete assets.manifest.worlds[mpGuestWorldId];mpGuestWorldId='';}
    mpAcceptAnswer = null;
    mpEdit = null;
    mpNonce = '';
    mpRole = 'guest';
    mpWorldName = '';
    presence?.clear();
    updatePeerSkin(null);
    if(mpGate){mpGate.cancel();mpGate = null;}
  };
  // Task 6: any transport drop returns every guest to the world list with a
  // localized reason; menu() keeps touch/mobile on the same path.
  const leaveMultiplayer = (messageKey: string): void => {
    if(!mpActive) return;
    quitMpSession();
    enter.disabled = !selected;
    entered = false;
    worldReady=false;request++;hud.hide();pendingImport?.dispose();pendingImport=undefined;
    disposeWorld();
    audio.select('menu');
    document.exitPointerLock?.();
    syncMpWorld();showRoomError(messageKey);menu('multiplayer-menu');
  };
  // World handshake: the host announces its world on channel open; the
  // guest gates on the announcement (local match or 100% transfer before
  // play). A zero-byte meta can never complete, so it drops the session
  // loudly instead.
  const handleMpWorld = (message: WorldGateMessage): void => {
    if(mpRole === 'host') { void serveWorld(message); return; }
    if(typeof message.worldId!=='string'||message.worldId.length>128)return;
    if(!mpGate) {
      if(message.kind !== 'world-announce' || mpRole !== 'guest') return;
      showRoomWorld(message.worldId, message.name);
      const gate = gateJoinWorld(message.worldId);
      if(gate.decision === 'transfer' && mpChannel?.readyState === 'open') {
        try { mpChannel.send(encodeGateMessage(gate.requestMessage())); } catch { /* request retries on reopen */ }
        setText($('room-status'), 'Receiving world...');
      }
      syncMpEnter();
      syncMpProgress();
      return;
    }
    if(message.worldId!==mpGate.roomWorld||mpGate.decision!=='transfer')return;
    try {
      if(message.kind === 'world-meta') {
        mpGate.beginTransfer(message.total, message.chunks);
        if(message.name) { mpWorldName = message.name; setLiteral($('room-world'), message.name); }
      }
      else if(message.kind === 'world-chunk') {
        if(!(message.data instanceof Uint8Array)) return;
        mpGate.receiveChunk(message.index, message.data);
      }
      else return;
    } catch(cause) { report(cause); leaveMultiplayer('Connection to the host was lost'); return; }
    syncMpEnter();
    syncMpProgress();
  };
  // Host path: serve the requested world from WorldStore bytes as base64
  // meta + chunks over the JSON transport. Samples need no serving: every
  // guest resolves them locally through its own asset catalog.
  const serveWorld = async (message: WorldGateMessage): Promise<void> => {
    const channel=mpChannel;
    if(message.kind!=='world-request'||message.worldId!==mpHostedId||mpServing||channel?.readyState!=='open')return;
    mpServing=true;
    try {
      if(samples[message.worldId] || samples[message.worldId.replace(/^sample:/, '')]) return;
      const record = records.get(message.worldId);
      if(!record?.files?.length) return;
      if(record.files.reduce((size,file)=>size+file.blob.size,0)>maxWorldTransfer){channel.send(JSON.stringify({kind:'world-error'}));return;}
      const parts = await Promise.all(record.files.map(async file => new Uint8Array(await file.blob.arrayBuffer())));
      const bytes = parts.length === 1 ? parts[0] : zipSync(Object.fromEntries(record.files.map((file, i) => [file.name, parts[i]])));
      if(!bytes.length||mpChannel!==channel||channel.readyState!=='open')return;
      const gate = new WorldGate({samples: Object.keys(samples), savedIds: [...records.keys()], roomWorld: message.worldId});
      gate.setSource(bytes);
      channel.send(encodeGateMessage(gate.metaMessage(record.name)));
      for(let i=0;i<gate.chunkCount;i++){
        while(mpChannel===channel&&channel.readyState==='open'&&channel.bufferedAmount>512*1024)await new Promise(resolve=>setTimeout(resolve,30));
        if(mpChannel!==channel||channel.readyState!=='open')return;
        channel.send(encodeGateMessage(gate.chunkMessage(i)));
      }
    } catch(cause) { if(mpChannel===channel&&channel.readyState==='open'){report(cause);try{channel.send(JSON.stringify({kind:'world-error'}));}catch{channel.close();}} }
    finally{if(mpChannel===channel)mpServing=false;}
  };
  // Host-side AABB guard mirroring Building's player-overlap rule, so the
  // host validate hook rejects exactly the edits the host could never place.
  const mpOverlapsPlayer = (change: BlockChange): boolean => {
    if(!player || !world) return false;
    const block = assets.manifest.blocks[change.id];
    if(!block?.solid) return false;
    const [px, py, pz] = player.position, min = [px - RADIUS, py, pz - RADIUS], max = [px + RADIUS, py + HEIGHT, pz + RADIUS];
    return min.every((n, i) => n < change.position[i] + 1 - 1e-6) && max.every((n, i) => n > change.position[i] + 1e-6);
  };
  // Host rejected a guest proposal (validate failed, not echo/replay): echo
  // the current authoritative voxels so the proposer reverts and peers converge.
  const correctGuestEdit = (data: unknown): void => {
    if(mpRole !== 'host' || !mpEdit || !world) return;
    const message = data as Partial<EditMessage>;
    if(message?.kind !== 'edit' || typeof message.sender !== 'string' || !message.sender || !Array.isArray(message.changes)) return;
    const corrections: BlockChange[] = [];
    for(const change of message.changes) {
      if(!change||!Array.isArray(change.position)||change.position.length!==3||!change.position.every(Number.isInteger)||!world.collision.loaded(change.position[0],change.position[2]))continue;
      const current = world.voxels.get(change.position[0], change.position[1], change.position[2]);
      if(current !== change.id) corrections.push({position: [...change.position] as Vec3, id: current});
    }
    if(corrections.length) mpEdit.broadcastEdit(corrections);
  };
  const sendMp=(text:string):void=>{if(mpChannel?.readyState==='open')mpChannel.send(text);};
  const announceWorld=():void=>{
    if(mpRole!=='host'||!worldReady||!world||mpAnnounced||mpChannel?.readyState!=='open')return;
    mpAnnounced=true;
    try{
      sendMp(JSON.stringify({kind:'world-announce',worldId:records.get(mpHostedId)?.sample??mpHostedId,name:world.data.name,release:import.meta.env.VITE_ASSET_BASE_URL,
        radius:destruction?.radius,fireInterval:destruction?.fireInterval,scorches:world.edits.scorches}));
      let items:[string,string|null][]=[];
      for(const entry of world.edits.cells){items.push(entry);if(items.length===32){sendMp(JSON.stringify({kind:'snapshot',items}));items=[];}}
      if(items.length)sendMp(JSON.stringify({kind:'snapshot',items}));
      sendMp(JSON.stringify({kind:'snapshot-ready'}));
      setText($('room-status'),'World ready');
    }catch{mpChannel?.close();}
  };
  function initMpEdit(){
    if(!mpActive)return;
    const id=mpRole==='host'?mpHostId():`guest:${crypto.randomUUID()}`;
    mpEdit=new EditSync(id,sendMp,{
      isHost:mpRole==='host',hostId:mpHostId(),validate:changes=>changes.every(change=>!mpOverlapsPlayer(change)),
      apply:changes=>{
        if(world&&(mpRole==='host'||world.edits===mpGuestEdits))return world.applyRemote(changes);
        if(!mpGuestEdits||!mpSnapshotReady)return false;
        if(changes.some(change=>change.id!==0&&!assets.manifest.blocks[change.id]))return false;
        for(const {position,id} of changes)mpGuestEdits.stage(position,id?assets.manifest.blocks[id].state:null);
        return true;
      },
    });
  }
  const attachMpChannel=(channel:RTCDataChannel|null,role:'host'|'guest'='guest',peer:RTCPeerConnection|null=null)=>{
    mpChannel=channel;mpRole=role;mpPeer=peer;mpActive=!!channel;
    if(!channel)return;
    const skinReceiver=new SkinReceiver();
    if(role==='guest')mpGuestEdits=new EditStore('multiplayer',null);
    initMpEdit();
    const opened=()=>{
      if(mpChannel!==channel)return;
      if(role==='guest')setText($('room-status'),'Waiting for the host to open the world.');
      announceWorld();syncMpEnter();
    };
    const closed=()=>{
      if(mpChannel!==channel)return;
      if(role==='host'&&mpAutomatic){mpChannel=null;mpPeer=null;mpAnnounced=mpServing=false;mpEdit=null;presence?.clear();updatePeerSkin(null);setText($('room-status'),'Waiting for connection...');syncMpEnter();}
      else leaveMultiplayer(entered&&worldReady?'Host left the session':'Connection to the host was lost');
    };
    channel.addEventListener('open',opened);
    channel.addEventListener('close',closed);
    channel.addEventListener('error',()=>{channel.close();closed();});
    peer?.addEventListener('connectionstatechange',()=>{if(peer.connectionState==='failed'){channel.close();closed();}});
    channel.addEventListener('message',event=>{
      if(mpChannel!==channel||typeof event.data!=='string'||event.data.length>65536)return;
      let data:unknown;try{data=JSON.parse(event.data);}catch{return;}
      if(!data||typeof data!=='object')return;
      const packet=data as {kind?:unknown;release?:unknown;items?:unknown;radius?:unknown;fireInterval?:unknown;scorches?:unknown};
      const kind=packet.kind;
      if(role==='guest'&&kind==='world-announce'&&packet.release!==import.meta.env.VITE_ASSET_BASE_URL){leaveMultiplayer('This room uses a different viewer version. Reload the viewer.');return;}
      if(role==='guest'&&kind==='world-announce'&&!mpSnapshotReady){
        guestRadius=packet.radius===blastRadius(packet.radius)?packet.radius:0;
        guestFireInterval=fireInterval(packet.fireInterval);
        if(Array.isArray(packet.scorches))for(const mark of packet.scorches.slice(-maxScorches))if(validScorch(mark))mpGuestEdits?.scorch(mark);
      }
      if(kind==='blast-radius'){
        if(role==='guest'&&guestRadius){
          guestRadius=blastRadius(packet.radius);
          if(destruction)destruction.radius=guestRadius;
        }
        return;
      }
      if(kind==='fire-interval'){
        if(role==='guest'&&guestRadius){
          guestFireInterval=fireInterval(packet.fireInterval);
          if(destruction)destruction.fireInterval=guestFireInterval;
        }
        return;
      }
      if(kind==='launch'){
        if(worldReady)destruction?.showLaunch(data,camera,peerHeld?.rocketPose(camera));
        return;
      }
      if(kind==='impact'){
        if(worldReady&&world&&destruction&&validScorch(packet)){
          const {position,face}=data as {position:Vec3;face:typeof FACES[number]};
          if(Array.isArray(position)&&position.length===3&&FACES.includes(face)&&position.every((n,i)=>Number.isInteger(n)&&packet.point[i]>=n&&packet.point[i]<=n+1)){
            const id=world.voxels.get(...position);
            if(id)destruction.showRemote({position,face,point:packet.point,id,distance:0},packet.radius,camera);
          }
        }
        return;
      }
      if(role==='guest'&&kind==='world-error'){leaveMultiplayer('Could not receive the shared world. Imported worlds must be 128 MiB or smaller.');return;}
      const gate=decodeGateMessage(data);if(gate){handleMpWorld(gate);return;}
      if(role==='guest'&&kind==='snapshot'&&mpGate&&!mpSnapshotReady&&Array.isArray(packet.items)&&packet.items.length<=32){
        for(const item of packet.items)if(Array.isArray(item)&&typeof item[0]==='string'&&/^-?\d{1,8},-?\d{1,8},-?\d{1,8}$/.test(item[0])&&(item[1]===null||typeof item[1]==='string'&&item[1].length<=256))mpGuestEdits?.cells.set(item[0],item[1]);
        if((mpGuestEdits?.cells.size??0)>50_000)leaveMultiplayer('The shared world has too many saved edits.');
        return;
      }
      if(role==='guest'&&kind==='snapshot-ready'&&mpGate){mpSnapshotReady=true;if(mpGate.canPlay)setText($('room-status'),'World ready');syncMpEnter();return;}
      if(kind==='env'){if(role==='guest'){const env=presence?.applyHostEnv(data as EnvMessage);if(env){sky.time=env.time;if(weather.mode!==env.weather)weather.setMode(env.weather);}}return;}
      if(kind==='edit'){try{if(!mpEdit?.applyRemoteEdit(data as EditMessage))correctGuestEdit(data);}catch{channel.close();}return;}
      if(kind==='skin'){
        const skin=skinReceiver.receive(data);
        if(skin!==undefined)updatePeerSkin(skin);
        return;
      }
      if(worldReady&&presence&&typeof (data as {id?:unknown}).id==='string'){
        // Each room accepts a single remote. Bind that channel to its first presence id.
        const pose=data as PresencePayload,first=!presence.size;
        if((first||presence.remote(pose.id))&&presence.applyRemote(pose)&&first)sendPlayerSkin();
      }
    });
    if(channel.readyState==='open')opened();
  };
  $('home-worlds').onclick=()=>{entered=false;menu('map-menu');void refreshList('local');};$('home-samples').onclick=()=>{entered=false;menu('map-menu');void refreshList('samples');};
  $('switch-worlds').onclick=()=>void refreshList(listMode==='samples'?'local':'samples');$('worlds-back').onclick=()=>menu('home-menu');
  function resetImport(){
    importFiles=[];importPack=undefined;importMode.checked=false;defaultWorldName=true;
    for(const id of ['world-zip','world-folder','import-pack-file'])$<HTMLInputElement>(id).value='';
    $<HTMLInputElement>('world-name').value=t('New World');
    setText($('world-file-name'),'None selected');setText($('import-pack-name'),'Default');
    $<HTMLButtonElement>('confirm-import').disabled=true;
  }
  $('add-world').onclick=()=>{resetImport();refreshOptions();menu('add-menu');$<HTMLInputElement>('world-name').focus();};$('cancel-import').onclick=()=>menu('map-menu');
  $('pick-world').onclick=()=>$('world-zip').click();$('pick-folder').onclick=()=>$('world-folder').click();$('pick-import-pack').onclick=()=>$('import-pack-file').click();
  for(const id of ['world-zip','world-folder'])$(id).onchange=()=>{const files=[...($<HTMLInputElement>(id).files??[])];importFiles=files.map(file=>({name:file.webkitRelativePath||file.name,blob:file}));if(files[0])setLiteral($('world-file-name'),id==='world-folder'?files[0].webkitRelativePath.split('/')[0]:files[0].name);else setText($('world-file-name'),'None selected');if(files[0])defaultWorldName=false;if(files[0])$<HTMLInputElement>('world-name').value=(id==='world-folder'?files[0].webkitRelativePath.split('/')[0]:files[0].name.replace(/\.zip$/i,''));$<HTMLButtonElement>('confirm-import').disabled=!importFiles.length;};
  $('import-pack-file').onchange=()=>{const file=$<HTMLInputElement>('import-pack-file').files?.[0];importPack=file?{name:file.name,blob:file}:undefined;if(file)setLiteral($('import-pack-name'),file.name);else setText($('import-pack-name'),'Default');};$('clear-import-pack').onclick=()=>{importPack=undefined;$<HTMLInputElement>('import-pack-file').value='';setText($('import-pack-name'),'Default');};
  $('confirm-import').onclick=()=>void (async()=>{captureLoading();const record:SavedWorld={id:'local:'+crypto.randomUUID(),name:$<HTMLInputElement>('world-name').value.trim()||t('New World'),added:Date.now(),files:importFiles.slice(),pack:importPack};records.set(record.id,record);selected=record.id;
    saveDestruction(record.id,{enabled:importMode.checked,radius:defaultBlastRadius,fireInterval:defaultFireInterval});
    const opened=await choose(record.id);
    if(!opened){saveDestruction(record.id);records.delete(record.id);return;}
    try{await store.put(record);}
    catch(cause){saveDestruction(record.id);records.delete(record.id);report(cause);if(world===opened){worldReady=false;disposeWorld();document.exitPointerLock?.();returnFromLoading();}return;}
    resetImport();if(world===opened)play();})().catch(report);
  $('delete-world').onclick=()=>{if(!selected||listMode==='samples')return;setLiteral($('delete-map-name'),records.get(selected)?.name??'');menu('delete-menu');};
  $('cancel-delete').onclick=()=>menu('map-menu');
  $('confirm-delete').onclick=()=>void (async()=>{
    if(selected&&!samples[selected]){
      const legacy=legacySample(records.get(selected));
      await store.delete(selected);saveDestruction(selected);
      for(const key of legacy?[selected,legacy]:[selected]){
        void writeRubble(key).catch(report);
        localStorage.removeItem('world-edits:'+key);
        localStorage.removeItem('hotbar:'+key);
      }
      selected='';
    }
    menu('map-menu');await refreshList();
  })().catch(report);
  let packWorld='',packBusy=false;
  function displayPack(pack?:LocalFile){
    const sample=sampleFor(packWorld);
    if(pack)setLiteral($('active-pack-name'),pack.name);
    else if(sample)setText($('active-pack-name'),'{name} (Included)',{name:samples[sample].name});
    else setText($('active-pack-name'),'Default');
  }
  function openPack(){
    packReturn=ui;
    packWorld=ui==='multiplayer-menu'?mpWorld:selected;
    displayPack(records.get(recordId(packWorld,ui==='multiplayer-menu'))?.pack);
    setLiteral($('pack-status'),worldLabel(packWorld));
    menu('pack-menu');
  }
  $('map-pack').onclick=openPack;$('mp-pack').onclick=openPack;
  $('settings-pack').onclick=openPack;$('pause-pack').onclick=openPack;$('pack-back').onclick=()=>menu(packReturn);$('pick-active-pack').onclick=()=>$('active-pack-file').click();
  async function changePack(pack?:LocalFile){
    if(!packWorld||packBusy)return;
    const hosting=packReturn==='multiplayer-menu';
    const sample=samples[packWorld],id=recordId(packWorld,hosting);
    const record=records.get(id)??(sample?{id,name:sample.name,added:Date.now(),files:[],sample:packWorld}:undefined);
    if(!record)return;
    if(hosting||packReturn==='map-menu'){
      packBusy=true;
      const buttons=$('pack-menu').querySelectorAll('button');
      buttons.forEach(button=>button.disabled=true);
      try{
        if(pack){
          const base=sampleFor(packWorld);
          await materialQueue.catch(()=>{});
          try{await resourcePack.apply(pack,message=>setMessage($('pack-status'),message),sampleTheme(base));}
          finally{resourcePack.reset();}
        }
        const updated={...record,pack};
        if(sample&&!pack){await store.delete(id);records.delete(id);}
        else{await store.put(updated);records.set(id,updated);}
        displayPack(pack);setLiteral($('pack-status'),worldLabel(packWorld));
        if(!hosting)await refreshList();
      }catch(cause){setMessage($('pack-status'),cause instanceof Error?cause.message:String(cause));}
      finally{packBusy=false;buttons.forEach(button=>button.disabled=false);}
      return;
    }
    const old=record.pack;record.pack=pack;records.set(id,record);
    const position=player?[...player.position]:undefined,yaw=player?.yaw,pitch=player?.pitch,returnEntered=entered;
    const progress=world?.name===selected&&record.sample?sampleProgress(world):undefined;
    const opened=await choose(selected,progress);
    if(!opened){record.pack=old;return;}
    if(position&&returnEntered&&player){player.position.splice(0,3,...position);player.yaw=yaw!;player.pitch=pitch!;player.update(0);}
    entered=returnEntered;await store.put(record);
    displayPack(pack);
    menu('pack-menu');
  }
  $('active-pack-file').onchange=()=>{const file=$<HTMLInputElement>('active-pack-file').files?.[0];$<HTMLInputElement>('active-pack-file').value='';if(file)void changePack({name:file.name,blob:file}).catch(report);};$('default-active-pack').onclick=()=>void changePack().catch(report);
  await sky.load();scene.add(sky.root,model.root,weather.root,remoteRoot);model.root.visible=false;
  const resize=()=>{const height=config.resolution?Math.min(innerHeight,config.resolution):innerHeight,width=Math.floor(height*innerWidth/innerHeight);renderer.setSize(width,height,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();document.documentElement.style.setProperty('--menu-scale',String(Math.max(1,Math.min(4,Math.floor(innerWidth/320),Math.floor(innerHeight/240)))));};
  window.addEventListener('resize',resize);
  const refreshOptions=nativeOptions($('menus'));
  const bindings=new KeyBindings(savedBindings()),bindingMenu=new KeyBindingMenu($('controls-menu'),bindings);
  let controlsReturn:'home-menu'|'settings-menu'='home-menu';
  const openControls=(from:typeof controlsReturn)=>{
    controlsReturn=from;menu('controls-menu');bindingMenu.close();refreshOptions();$('controls-title').focus();
  };
  const closeControls=()=>{
    bindingMenu.close();menu(controlsReturn);
    if(controlsReturn==='home-menu')$('home-help').focus();
    else document.querySelector<HTMLButtonElement>('[data-submenu="controls-menu"]')?.focus();
  };
  const closeTouchControls=()=>{menu('controls-menu');refreshOptions();$('controls-touch').focus();};
  $('home-help').onclick=()=>openControls('home-menu');$('controls-back').onclick=closeControls;$('touch-controls-back').onclick=closeTouchControls;
  document.querySelectorAll<HTMLButtonElement>('[data-submenu]').forEach(button=>button.onclick=()=>{
    const screen=button.dataset.submenu!;
    if(screen==='controls-menu'){openControls('settings-menu');return;}
    if(ui==='controls-menu')bindingMenu.close();
    menu(screen);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-options-back]').forEach(button=>button.onclick=()=>menu('settings-menu'));
  function refreshDestruction(){
    const showLauncherOptions=worldReady&&!!destruction&&!mpGuestEdits;
    $('blast-radius-option').hidden=!showLauncherOptions;
    $('fire-interval-option').hidden=!showLauncherOptions;
    const showScorchOptions=worldReady&&!!fragments;
    $('terrain-scorch-option').hidden=!showScorchOptions;
    $('debris-scorch-option').hidden=!showScorchOptions;
    const radius=destruction?.radius??defaultBlastRadius;
    radiusField.value=String(radius);
    setText($('blast-radius-value'),'{count} blocks',{count:radius});
    const interval=destruction?.fireInterval??defaultFireInterval;
    fireIntervalField.value=String(interval);
    setText($('fire-interval-value'),'{seconds} s',{seconds:new Intl.NumberFormat(locale()).format(interval)});
    refreshOptions();
  }
  function setLauncherSettings(radius:number,interval:number){
    if(!worldReady||!world||!destruction||mpGuestEdits)return;
    const nextRadius=blastRadius(radius);
    const nextInterval=fireInterval(interval);
    const radiusChanged=nextRadius!==destruction.radius;
    const intervalChanged=nextInterval!==destruction.fireInterval;
    destruction.radius=nextRadius;
    destruction.fireInterval=nextInterval;
    saveDestruction(preferenceId(world.name),{enabled:true,radius:nextRadius,fireInterval:nextInterval});
    if(mpActive)try{
      if(radiusChanged)sendMp(JSON.stringify({kind:'blast-radius',radius:nextRadius}));
      if(intervalChanged)sendMp(JSON.stringify({kind:'fire-interval',fireInterval:nextInterval}));
    }catch{/* The room is closing. */}
    refreshDestruction();
  }
  const updateLauncherSettings=()=>setLauncherSettings(Number(radiusField.value),Number(fireIntervalField.value));
  radiusField.addEventListener('input',updateLauncherSettings);
  fireIntervalField.addEventListener('input',updateLauncherSettings);
  let skinReturn='home-menu';
  function updateSkinUI(){if(skins.name==='Default')setText($('skin-name'),'Default');else setLiteral($('skin-name'),skins.name);const field=$<HTMLSelectElement>('skin-model');field.value=skins.model;field.disabled=!skins.canChangeModel;refreshOptions();}
  function openSkin(){skinReturn=ui;updateSkinUI();setLiteral($('skin-status'),'');menu('skin-menu');}
  $('home-skin').onclick=openSkin;$('settings-skin').onclick=openSkin;$('skin-back').onclick=()=>menu(skinReturn);
  $('pick-skin').onclick=()=>$('skin-file').click();
  $('skin-file').onchange=()=>void(async()=>{const field=$<HTMLInputElement>('skin-file'),file=field.files?.[0];field.value='';if(!file)return;
    try{await skins.import(file,file.name,$<HTMLSelectElement>('skin-model').value as SkinModel);updateSkinUI();if(!skins.persistent)setText($('skin-status'),'Skin applied for this session.');else setLiteral($('skin-status'),'');}
    catch(cause){setText($('skin-status'),cause instanceof Error?cause.message:'Choose a PNG skin.');}
  })();
  $('skin-model').addEventListener('input',()=>void(async()=>{await skins.setModel($<HTMLSelectElement>('skin-model').value as SkinModel);updateSkinUI();})());
  $('default-skin').onclick=()=>void(async()=>{await skins.reset();updateSkinUI();setLiteral($('skin-status'),'');})();
  function applySettings() {
    for(const [key,value] of Object.entries(config)) {
      const field=$<HTMLInputElement|HTMLSelectElement>(key);if(!field)continue;
      if(field instanceof HTMLInputElement&&field.type==='checkbox')field.checked=Boolean(value);else field.value=String(value);
      if(field instanceof HTMLInputElement&&field.type==='range')Object.assign(config,{[key]:Number(field.value)});
      const output=document.getElementById(`${key}-value`);if(output){
        let caption=`${config[key as keyof typeof config]}${['gamma','sensitivity','volume','effects','terrainScorch','debrisScorch','weatherIntensity','touchSensitivity','touchSize','touchOpacity'].includes(key)?'%':['minutes','weatherMinutes'].includes(key)?` ${t('min')}`:key==='view'?` ${t('chunks')}`:''}`;
        if(key==='fov')caption=config.fov===70?t('Normal'):config.fov===110?t('Quake Pro'):String(config.fov);
        if(key==='gamma'&&!config.legacy)caption=config.gamma===0?t('Moody'):config.gamma===100?t('Bright'):`+${config.gamma}%`;
        if((key==='volume'||key==='effects')&&value===0)caption=t('OFF');
        if(output.textContent!==caption)output.textContent=caption;
      }
    }
    assets.gamma.value=config.legacy?0:config.gamma/100;consoleGamma.set(config.gamma,config.legacy);const gammaLabel=config.legacy?'Gamma':'Brightness';setText($('gamma-label'),gammaLabel);
    assets.surface.scorch.value=config.terrainScorch/100;
    assets.debrisScorch.value=config.debrisScorch/100;
    const filter=config.mipmap?NearestMipmapLinearFilter:NearestFilter;if(assets.opaque.map!.minFilter!==filter){assets.opaque.map!.minFilter=filter;assets.opaque.map!.needsUpdate=true;}
    const guest=mpActive&&mpRole==='guest';
    sky.cycle=config.cycle&&!guest;sky.minutes=config.minutes;sky.clouds=config.clouds;
    hud.setLegacy(config.legacy);
    if(!guest)weather.setMode(config.weather);weather.intensity=config.weatherIntensity/100;weather.cycle=config.weatherCycle&&!guest;weather.minutes=config.weatherMinutes;
    for(const id of ['reset-map','pause-pack'])$<HTMLButtonElement>(id).disabled=mpActive;
    $<HTMLButtonElement>('pause-room').hidden=!(mpActive&&mpRole==='host'&&mpAutomatic);
    const timeWeather=document.querySelector<HTMLButtonElement>('[data-submenu="world-settings-menu"]');if(timeWeather)timeWeather.disabled=guest;
    audio.setVolume(config.volume/100);audio.setEffectVolume(config.effects/100);if(world)world.radius=config.view;
    if(player){player.fov=config.fov;player.motionEnabled=config.viewBobbing;player.sensitivity=config.sensitivity*.00002;}
    touch?.configure(config);
    resize();refreshDestruction();try{localStorage.setItem('world-settings',JSON.stringify(config));}catch{/* private mode */}
  }
  for(const key of Object.keys(config) as (keyof typeof config)[])$(key).addEventListener('input',event=>{
    const field=event.target as HTMLInputElement|HTMLSelectElement;
    Object.assign(config,{[key]:typeof defaults[key]==='boolean'?(field instanceof HTMLInputElement?field.checked:field.value==='true'):typeof defaults[key]==='string'?field.value:Number(field.value)});applySettings();
  });
  const updateTime=()=>{const hours=((sky.time+6000)%24000)/1000,text=`${String(Math.floor(hours)).padStart(2,'0')}:${String(Math.floor(hours%1*60)).padStart(2,'0')}`;if($('time-value').textContent!==text)$('time-value').textContent=text;refreshOptions();};
  $('time').addEventListener('input',event=>{sky.time=Number((event.target as HTMLInputElement).value);updateTime();});
  document.querySelectorAll<HTMLButtonElement>('[data-time]').forEach(button=>button.addEventListener('click',()=>{sky.time=Number(button.dataset.time);$<HTMLInputElement>('time').value=String(sky.time);updateTime();}));
  $('reset-settings').addEventListener('click',()=>{Object.assign(config,defaults);bindingMenu.reset();setLauncherSettings(defaultBlastRadius,defaultFireInterval);sky.time=6000;applySettings();updateTime();});
  let languageReturn='home-menu';
  function refreshLanguages(){for(const button of document.querySelectorAll<HTMLElement>('[data-language]')){const selected=button.dataset.language===locale();button.classList.toggle('selected',selected);button.setAttribute('aria-selected',String(selected));}}
  for(const [code,name] of languages){const button=document.createElement('button');button.className='language-entry';button.dataset.language=code;button.textContent=name;button.setAttribute('role','option');button.lang=code;button.onclick=()=>void (async()=>{if(!await loadLanguage(code as Locale))return;renderLanguage(document.body);hud.setLanguage();if(defaultWorldName)$<HTMLInputElement>('world-name').value=t('New World');applySettings();updateTime();refreshLanguages();})().catch(report);$('languages').append(button);}
  refreshLanguages();
  const openLanguage=()=>{languageReturn=ui;menu('language-menu');document.querySelector<HTMLButtonElement>('.language-entry.selected')?.focus();};
  $('home-language').onclick=openLanguage;$('settings-language').onclick=openLanguage;$('language-back').onclick=()=>{menu(languageReturn);$(languageReturn==='home-menu'?'home-language':'settings-language').focus();};
  const settings=()=>{settingsReturn=ui;$<HTMLButtonElement>('settings-pack').disabled=!worldReady||mpActive;menu('settings-menu');refreshDestruction();$('settings-back').focus();void audio.start().catch(cause=>report(`Unable to play audio: ${cause}`));};
  $('home-settings').addEventListener('click',settings);$('pause-settings').addEventListener('click',settings);$('settings-back').addEventListener('click',()=>{menu(settingsReturn);$(settingsReturn==='home-menu'?'home-settings':'pause-settings').focus();});
  const spawn=()=>{if(!player||!world)return;player.stop();player.position.splice(0,3,...world.data.spawn);player.yaw=Math.PI-world.data.yaw*Math.PI/180;player.pitch=0;player.movement.flying=false;player.movement.grounded=false;while(player.collision.overlaps(...player.position)&&player.position[1]<world.data.bounds.max[1])player.position[1]++;player.update(0);presence?.snapNextPose();};
  async function choose(name:string,progress?:SampleProgress) {
    const token=++request;selected=name;entered=false;hud.hide();enter.disabled=true;lastWorldError='';setMessage(loading,'Loading world...');menu('loading-menu');$<HTMLProgressElement>('load-progress').removeAttribute('value');
    worldReady=false;player?.stop();controls.reset();debris.clear();held.clear();presence?.clear();audio.weather([],camera,false);pendingImport?.dispose();pendingImport=undefined;disposeWorld();
    let imported:ImportResult|undefined,source:ImportedWorld|undefined;
    try {
      const fresh=Object.hasOwn(samples,name),record=records.get(recordId(name));
      const sampleId=fresh?name:record?.sample,template=sampleId?samples[sampleId]:undefined;
      const theme=sampleTheme(sampleId);
      let pack:Awaited<ReturnType<ResourcePack['apply']>>|undefined;
      const materials=materialQueue.catch(()=>{}).then(async()=>{if(token!==request)return;resourcePack.reset();if(record?.pack&&!mpGuestEdits)return resourcePack.apply(record.pack,message=>{if(token===request)setMessage(loading,message);},theme);});materialQueue=materials;pack=await materials;
      if(token!==request)return;
      if(template)assets.manifest.worlds[name]={...structuredClone(template),name:fresh?template.name:record!.name,theme};
      else {if(!record)throw new Error('Saved world not found');source=new ImportedWorld();pendingImport=source;source.progress=message=>{if(token===request)setMessage(loading,message);};imported=await source.load(record,assets.manifest);if(token!==request){source.dispose();return;}record.version=imported.version;if(!record.icon&&imported.icon)record.icon=new Blob([imported.icon],{type:'image/png'});assets.manifest.worlds[name]=imported.manifest;}
      if(pack){const original=assets.manifest.worlds[name].environment??{sun:'sun.png',moon:'moon.png',clouds:'clouds.png'};assets.manifest.worlds[name].environment={...original,...pack.environment};await sky.loadEnvironment(assets.manifest.worlds[name].environment!);}
      const restored=template&&!mpGuestEdits?(progress??(fresh?undefined:await savedSampleProgress(record))):undefined;
      if(token!==request){source?.dispose();return;}
      const modeSettings=mpGuestEdits
        ?{enabled:!!guestRadius,radius:guestRadius,fireInterval:guestFireInterval}
        :destructionOptions(name);
      const autoSave=!template&&!mpGuestEdits,edits=mpGuestEdits??(template?new EditStore(name,null,restored?.edits):undefined);
      held.clear();hud.selectWorld(autoSave?name:null,theme,modeSettings.enabled,restored);world=new World(assets,name,source,changes=>{try{mpEdit?.broadcastEdit(changes);}catch{/* drop edits when the channel is closing */}},edits);pendingImport=undefined;world.radius=config.view;scene.add(world.root);sky.select(name);const current=world;
      assets.surface.set(current.edits.scorches);
      if(modeSettings.enabled||current.edits.scorches.length||restored?.rubble.length)fragments=new Fragments(current,autoSave);
      if(modeSettings.enabled)destruction=new Destruction(current,audio,fragments!,modeSettings.radius,({point,position,face},radius)=>{
        if(mpActive)try{sendMp(JSON.stringify({kind:'impact',point,position,face,radius}));}catch{/* the room is closing */}
      },modeSettings.fireInterval);
      await Promise.all([fragments?.resting.restore(restored?.rubble),current.start((done,total)=>{if(token===request){setMessage(loading,`Loading world... ${Math.round(done/Math.max(1,total)*100)}%`);const bar=$<HTMLProgressElement>('load-progress');bar.max=total||1;bar.value=done;}}),weather.select(sampleId??name,imported?.climate)]);
      if(token!==request)return;
      if(!player){player=new Player(camera,model,current.collision,canvas,locked=>{
        if(!worldReady)return;document.body.classList.toggle('playing',locked);$('hud').hidden=!locked;$('menus').inert=locked;
        if(locked){entered=true;hud.hide();}else {if(entered&&ui!=='map-menu'&&ui!=='inventory')openPause();if(entered&&ui!=='inventory')$('resume').focus();}
      },{canControl:()=>ui==='playing',simulateInMenu,bindings,onInput:handleInput});player.viewModel.add(held.root);viewRenderer.attach(player.viewModel);}player.collision=current.collision;player.movement.collision=current.collision;
      if(!presence)presence=new Presence(crypto.randomUUID(),text=>{if(mpChannel?.readyState==='open')try{mpChannel.send(text);}catch{/* drop presence on a closing channel */}},{
        createModel:()=>{
          const replica=new PlayerModel();
          applyPeerSkin(replica);mpAvatar=replica;
          const replicaHeld=peerHeld=held.createReplica();
          remoteRoot.add(replica.root);
          return Object.assign(replica,{
            setHeldItem:(id:string|null)=>replicaHeld.showThirdPerson(replica,hud.item(id),hud.worldTheme),
            dispose:()=>{mpAvatar=undefined;peerHeld=undefined;replicaHeld.dispose();replica.disposeSkin();},
          });
        },
      });
      worldReady=true;spawn();audio.select(sampleId??'tutorial',modeSettings.enabled);applySettings();enter.disabled=false;setLiteral(loading,'');announceWorld();
      if(imported?.warnings.length)console.info('World import:',imported.warnings);
      return current;
    }catch(cause){
      if(pendingImport===source){pendingImport?.dispose();pendingImport=undefined;}
      if(token===request){disposeWorld();document.exitPointerLock?.();report(cause);returnFromLoading();}
    }
  }
  function captureLoading(){if(touch?.enabled||touchDevice())return;const token=request+1;void lockPointer(canvas).then(()=>{if(token!==request)document.exitPointerLock?.();}).catch(()=>{/* The canvas click can retry if this browser requires another gesture. */});}
  // Transfer bytes land under a fresh local id with the host-announced
  // name, never on the highlighted entry: the gate id is the join
  // contract, `selected` is just list state. The room code carries no
  // world id, so there is nothing else to map back onto.
  async function openSelected(){
    if(ui==='room-menu'&&entered){play();return;}
    if(ui==='room-menu'&&$<HTMLButtonElement>('room-play').disabled)return;
    if(ui==='map-menu'&&offlineSupported&&!navigator.onLine){
      const id=selected,sample=sampleFor(id);
      if(sample&&!await isOfflineReady(sample).catch(()=>false)){refreshOfflineControls();return;}
      if(ui!=='map-menu'||id!==selected)return;
    }
    if(mpGate?.roomWorld){
      const wid = mpGate.roomWorld, id = wid.startsWith('sample:') ? wid.slice(7) : wid;
      if(mpGate.decision==='transfer'){
        const bytes=mpGate.takeBytes();
        if(!bytes){syncMpEnter();return;}
        const nid = `local:${crypto.randomUUID()}`;
        records.set(nid,{id:nid,name:mpWorldName||wid,added:Date.now(),files:[{name:`${nid.split(':').pop()??nid}.zip`,blob:new Blob([bytes.buffer as ArrayBuffer])}]});
        selected=mpGuestWorldId=nid;
      } else selected=id;
    }
    if(!selected)return;mpGate=null;captureLoading();const opened=await choose(selected);if(opened&&world===opened)play();}
  const play=()=>{if(!player||!worldReady)return;if(mpGate&&!mpGate.canPlay)return;entered=true;menu('playing');document.body.classList.add('playing');document.body.classList.remove('pause-background');$('hud').hidden=false;$('menus').inert=true;hud.hide();canvas.focus({preventScroll:true});setText($('resume'),'Back to World');if(!touch?.enabled&&!player.locked)void player.lock().catch(()=>{/* Keep the world visible; a canvas click retries pointer lock. */});void audio.start().catch(report);};
  enter.addEventListener('click',()=>void openSelected());$('resume').addEventListener('click',play);
  $('pause-room').onclick=()=>{showRoom(mpNonce,worldLabel(mpHostedId));if(mpAnnounced)setText($('room-status'),'World ready');updateInviteStatus();};
  function returnFromLoading(){
    const multiplayer=mpActive;
    quitMpSession();
    if(multiplayer)openMultiplayer();
    else{menu('map-menu');void refreshList();}
  }
  const cancelLoading=()=>{request++;document.exitPointerLock?.();pendingImport?.dispose();pendingImport=undefined;worldReady=false;disposeWorld();entered=false;returnFromLoading();};$('cancel-loading').onclick=cancelLoading;
  $('respawn').addEventListener('click',()=>{spawn();play();});
  $('reset-map').addEventListener('click',()=>{if(!worldReady||!world)return;setLiteral($('reset-map-name'),world.data.name);menu('reset-menu');$('cancel-reset').focus();});
  const cancelReset=()=>{menu('pause-menu');$('reset-map').focus();};
  $('cancel-reset').addEventListener('click',cancelReset);
  $('confirm-reset').addEventListener('click',()=>{
    if(!worldReady||!world)return;
    const sample=Object.hasOwn(samples,selected)||records.get(selected)?.sample;
    fragments?.dispose();fragments=undefined;
    if(!sample)void writeRubble(selected).catch(report);
    world.edits.clear();
    captureLoading();void choose(selected,sample?sampleProgress(world):undefined).then(opened=>{if(opened&&world===opened)play();});
  });
  const quitButton=$<HTMLButtonElement>('change-map'),saveStatus=$('save-world-status');
  function captureWorldView(){
    try{
      const preview=document.createElement('canvas');preview.width=preview.height=128;
      const context=preview.getContext('2d');if(!context)return;
      // Copy immediately after the world render, before WebGL clears its frame.
      renderer.render(scene,camera);
      const side=Math.min(canvas.width,canvas.height);
      context.drawImage(canvas,(canvas.width-side)/2,(canvas.height-side)/2,side,side,0,0,128,128);
      return preview;
    }catch(error){report(error);}
  }
  function openPause(){
    if(ui==='playing'){
      if(!(mpActive&&mpRole==='guest'))lastWorldView=captureWorldView();
      saveStatus.hidden=true;
    }
    setText(quitButton,mpActive&&mpRole==='guest'?'Quit to Title':'Save and Quit to Title');
    menu('pause-menu');
  }
  async function captureWorldIcon(){
    const view=lastWorldView??captureWorldView();
    if(view)try{return await new Promise<Blob|null>(resolve=>view.toBlob(resolve,'image/png'))??undefined;}
    catch(error){report(error);}
  }
  async function saveAndQuit(){
    const current=world;
    if(!current||!worldReady||quitButton.disabled)return;
    const guest=mpActive&&mpRole==='guest';
    if(!guest){
      quitButton.disabled=true;$('menus').inert=true;saveStatus.hidden=true;
      setText(quitButton,'Saving World...');
      try{
        const name=current.name,template=samples[name];
        const record:SavedWorld|undefined=template?{id:'local:'+crypto.randomUUID(),name:template.name,added:Date.now(),files:[],sample:name,pack:records.get(recordId(name))?.pack}:records.get(name);
        if(!record)throw new Error('Saved world not found');
        const progress=record.sample?sampleProgress(current):undefined;
        if(!progress){fragments?.flush();current.edits.flush();}
        const icon=await captureWorldIcon();
        if(world!==current)return;
        const saved:SavedWorld={...record,icon:icon??record.icon,sampleProgress:progress};
        await store.put(saved);
        if(template)saveDestruction(saved.id,destructionOptions(name));
        records.set(saved.id,saved);
        if(world===current)selected=saved.id;
      }catch(error){
        report(error);setText(saveStatus,'Could not save this world.');saveStatus.hidden=false;return;
      }finally{
        quitButton.disabled=false;$('menus').inert=ui==='playing';setText(quitButton,'Save and Quit to Title');
      }
    }
    if(world!==current)return;
    entered=false;worldReady=false;hud.hide();controls.reset();debris.clear();quitMpSession();disposeWorld();
    audio.select('menu');menu('home-menu');document.exitPointerLock?.();$('home-worlds').focus();
  }
  quitButton.onclick=()=>void saveAndQuit();
  window.addEventListener('wheel',event=>{
    if(!player?.locked||!player.active||!event.deltaY)return;
    const input=event.deltaY<0?'WheelUp':'WheelDown';
    if(player.pressInput(input))event.preventDefault();
    player.releaseKey(input);
  },{passive:false});
  let touchAim:{x:number;y:number}|null=null;
  const targetRay=()=>{
    if(!player)return {eye:[0,0,0] as Vec3,look:[0,0,-1] as Vec3};
    if(!touchAim)return {eye:player.eye.toArray() as Vec3,look:player.look.toArray() as Vec3};
    const rect=canvas.getBoundingClientRect();camera.updateMatrixWorld();const look=new Vector3((touchAim.x-rect.left)/rect.width*2-1,1-(touchAim.y-rect.top)/rect.height*2,.5).unproject(camera).sub(camera.position).normalize();
    return {eye:camera.position.toArray() as Vec3,look:look.toArray() as Vec3};
  };
  function fireLauncher(repeating:boolean){
    if(!player?.active||!worldReady||!destruction||hud.selectedItem?.id!==launcherId)return false;
    if(destruction.reloading)return true;
    const {eye,look}=targetRay();
    if(destruction.fire(eye,look,camera,held.rocketPose(camera),{repeating})){
      model.swing();
      if(mpActive)try{sendMp(JSON.stringify({kind:'launch',eye,look}));}catch{/* the room is closing */}
    }
    return true;
  }
  const controls=new CreativeControls(()=>{
    if(!player?.active||!world||!worldReady)return;model.swing();const ray=targetRay(),hit=world.target(ray.eye,ray.look);
    if(!hit||hud.selectedItem?.id.endsWith('_sword'))return;const block=assets.manifest.blocks[hit.id],light=world.light(...hit.position);
    if(world.destroy(hit)){debris.break(hit,light,world);audio.effect(`dig_${soundGroup(block.name)}`,1,.8);}
  },()=>{
    if(!player?.active||!world||!worldReady)return;
    const ray=targetRay(),hit=world.target(ray.eye,ray.look);if(!hit)return;
    if(!player.sneaking){const sound=world.interact(ray.eye,ray.look);if(sound){model.swing();audio.effect(sound,.9);return;}}
    const item=hud.selectedItem;if(item&&world.place(item.id,hit,ray.look,player.position)){model.swing();const base=assets.manifest.blocks[assets.manifest.building?.[world.building.theme]?.[item.id]??0];const group=soundGroup(base?.name??'stone');audio.effect(group==='glass'?'stone':group,1,.8);}
  },()=>{if(player?.locked&&world){const hit=world.target(player.eye.toArray(),player.look.toArray());if(hit)hud.pick(assets.manifest.blocks[hit.id].name);}},fireLauncher);
  const pause=()=>{if(!worldReady)return;openPause();document.exitPointerLock?.();};
  const inventory=()=>{if(!worldReady)return;menu('inventory');hud.show(!touch?.enabled);document.exitPointerLock?.();};
  function handleInput(actions:readonly ControlAction[],pressed:boolean){
    if(pressed){
      const slot=hotbarSlots.findIndex(action=>actions.includes(action));
      if(slot>=0)hud.select(slot);
      if(actions.includes('previousSlot'))hud.select(hud.inventory.selected-1);
      if(actions.includes('nextSlot'))hud.select(hud.inventory.selected+1);
      if(actions.includes('debug')){debug=!debug;$('debug').hidden=!debug;}
    }
    if(player?.locked){
      for(const [action,button] of [['attack',0],['pick',1],['use',2]] as const){
        if(actions.includes(action)){if(pressed)controls.down(button);else controls.up(button);}
      }
    }
    if(pressed&&actions.includes('inventory'))inventory();
  }
  touch=new TouchControls(canvas,()=>player,controls,(x,y)=>{touchAim=x===null?null:{x,y:y!};},pause,inventory,play);
  canvas.addEventListener('pointerdown',event=>{if(event.pointerType!=='touch'&&ui==='playing'&&worldReady&&!player?.locked&&!touch?.enabled){event.preventDefault();play();}});
  canvas.addEventListener('mousedown',event=>{
    const input=mouseInput(event.button);
    if(input&&player?.locked&&player.pressInput(input))event.preventDefault();
  });
  window.addEventListener('mouseup',event=>{const input=mouseInput(event.button);if(input)player?.releaseKey(input);});
  canvas.addEventListener('auxclick',event=>{if(player?.locked&&player.active)event.preventDefault();});
  document.addEventListener('pointerlockchange',()=>controls.reset());window.addEventListener('blur',()=>controls.reset());window.addEventListener('pagehide',()=>{fragments?.flush();world?.edits.flush();});
  canvas.addEventListener('contextmenu',event=>event.preventDefault());
  window.addEventListener('keydown',event=>{
    if(event.defaultPrevented&&ui==='map-menu')return;
    if(event.code==='Escape'&&ui==='loading-menu'){event.preventDefault();cancelLoading();return;}
    if(event.code==='Escape'&&ui==='playing'&&!player?.locked){pause();$('resume').focus();return;}
    if(hud.open){if(hud.key(event,bindings.actions(event.code))==='close'&&!event.repeat){event.preventDefault();hud.hide();play();}return;}
    if(player?.active)return;
    if(event.code==='Escape'&&ui==='settings-menu')menu(settingsReturn);
    else if(event.code==='Escape'&&ui==='controls-menu')closeControls();
    else if(event.code==='Escape'&&ui==='touch-menu')closeTouchControls();
    else if(event.code==='Escape'&&ui==='skin-menu')menu(skinReturn);
    else if(event.code==='Escape'&&ui==='language-menu')menu(languageReturn);
    else if(event.code==='Escape'&&ui==='reset-menu')cancelReset();
    else if(event.code==='Escape'){if(ui==='loading-menu')cancelLoading();else if(ui==='pack-menu'){if(!packBusy)menu(packReturn);}else if(ui==='map-menu')menu('home-menu');else if(ui==='multiplayer-menu')menu('home-menu');else if(ui==='mp-world-menu')closeMpWorldPicker();else if(ui==='room-menu')$('room-back').click();else if(ui==='add-menu'||ui==='delete-menu')menu('map-menu');else if(ui.endsWith('-menu')&&ui!=='home-menu'&&ui!=='pause-menu')menu('settings-menu');}
    else if(ui==='map-menu'&&event.target instanceof HTMLElement&&!event.target.closest('input,select')){const buttons=[...$('maps').querySelectorAll<HTMLButtonElement>('[data-world]')];if(event.code==='ArrowDown'||event.code==='ArrowUp'){event.preventDefault();const index=buttons.findIndex(b=>b.dataset.world===selected),next=buttons[Math.max(0,Math.min(buttons.length-1,index+(event.code==='ArrowDown'?1:-1)))];if(next){selectEntry(next.dataset.world!);next.focus();next.scrollIntoView({block:'nearest'});}}else if(event.code==='Enter'&&selected&&!event.target.closest('.list-actions'))void openSelected();}
  });
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();pause();report('Rendering was interrupted. Please reload the page.');});
  applySettings();
  await refreshList();menu('home-menu');
  let focusInvite=false;
  if(location.hash.startsWith('#join=')){
    const key=keyFromLink(location.href);openMultiplayer();
    history.replaceState(history.state,'',location.pathname+location.search);
    if(key){$<HTMLInputElement>('room-code-input').value=key;focusInvite=true;}
    else showRoomError();
  }
  await $<HTMLImageElement>('home-logo').decode().catch(()=>{});
  let firstFrame=true,last=performance.now(),elapsed=0,frames=0,fps=0,fpsTime=0,stepPosition:number[]|null=null,stepDistance=0,wasGrounded=false;
  renderer.setAnimationLoop(time=>{
    const dt=Math.min((time-last)/1000,.1);last=time;if(document.hidden)return;
    elapsed+=dt;assets.time.value=elapsed;touch?.update();
    const advancing=!!player?.active||simulateInMenu();
    const selectedItem=player&&world?hud.selectedItem:undefined;
    if(player&&world&&worldReady){
      if(advancing)player.update(dt);
      if(advancing)destruction?.update(dt,camera);
      if(player.active)controls.update(dt);
      if(!destruction)fragments?.update(advancing?dt:0,camera.position);
      if(destruction)peerHeld?.setReloading(destruction.peerReloading);
      presence?.broadcastLocal(player,{crouching:player.sneaking&&!player.movement.flying,swingCount:model.swingCount,heldItem:selectedItem?.id??null});
      presence?.update(dt);
      world.update(player.position,advancing?world.radius:1);
      if(player.position[1]<world.data.bounds.min[1]-20)spawn();
      if(world.error&&world.error!==lastWorldError){lastWorldError=world.error;report(world.error);}
    }
    if(player&&world){held.select(selectedItem,hud.worldTheme);held.update(dt,model,player.active&&player.perspective===0,destruction?.reloading);outline.update(worldReady&&selectedItem?.id!==launcherId&&player.active&&(player.locked||touchAim||config.touchMode==='joystick-crosshair')?world.target(targetRay().eye,targetRay().look):null,assets.manifest.blocks,player.active);debris.update(dt,camera,world,advancing);}
    if(player&&world&&worldReady){
      const p=player.position,m=player.movement,distance=stepPosition?Math.hypot(p[0]-stepPosition[0],p[2]-stepPosition[2]):0;
      if(distance>2)stepDistance=0;else stepDistance+=distance;
      const landing=!!stepPosition&&!wasGrounded&&m.grounded&&p[1]<stepPosition[1];
      if(advancing&&!m.flying&&!player.sneaking&&(landing||stepDistance>1.65&&(m.grounded||m.swimming))){
        const block=assets.manifest.blocks[world.voxels.get(Math.floor(p[0]),Math.floor(p[1]-.1),Math.floor(p[2]))]?.name??'stone';
        const sound=m.swimming?'swim':/snow/.test(block)?'snow':/sand/.test(block)?'sand':/gravel/.test(block)?'gravel':/wool|carpet|bed$/.test(block)?'cloth':/planks|log|wood|oak|birch|spruce|jungle|acacia|fence/.test(block)?'wood':/grass|dirt|leaves/.test(block)?'grass':'stone';
        audio.effect(sound,landing?.6:.35);stepDistance=0;
      }
      stepPosition=[...p];wasGrounded=m.grounded;
    }
    if(audio.error&&audio.error!==lastAudioError){lastAudioError=audio.error;report(audio.error);}
    if(world&&worldReady){weather.update(dt,camera.position,world,advancing,camera);if(!(mpActive&&mpRole==='guest')&&weather.mode!==config.weather){config.weather=weather.mode;$<HTMLSelectElement>('weather').value=weather.mode;try{localStorage.setItem('world-settings',JSON.stringify(config));}catch{/* private mode */}}if(weather.consumeThunder())audio.effect('thunder',.8);}
    sky.update(advancing?dt:0,camera.position,fog,config.legacy,config.view*16,weather);
    if(worldReady&&mpRole==='host')presence?.broadcastEnv(sky.time,weather.mode);
    if(player&&world){const light=world.light(...player.eye.toArray());assets.entityLight.value.set((light>>4)/15,(light&15)/15);}
    const underwater=!!player&&world?.voxels.get(Math.floor(camera.position.x),Math.floor(camera.position.y),Math.floor(camera.position.z));
    const aboveWater=world?.voxels.get(Math.floor(camera.position.x),Math.floor(camera.position.y)+1,Math.floor(camera.position.z));
    const inWater=!!underwater&&camera.position.y-Math.floor(camera.position.y)<fluidHeight(assets.manifest.blocks[underwater],assets.manifest.blocks[aboveWater??0],'water');document.body.classList.toggle('underwater',inWater);
    if(inWater){fog.color.set(sky.environment?.water_fog_color??'#20417b');fog.near=0;fog.far=sky.environment?.water_fog_distance??24;}
    audio.weather(weather.consumeRainSounds(),camera,advancing&&worldReady&&!inWater);
    if(document.body.classList.contains('panorama-menu'))panorama.render(renderer,dt);else {renderer.render(scene,camera);if(player?.active&&player.perspective===0)viewRenderer.render(renderer,camera);}if(ui==='home-menu'||ui==='skin-menu')mobileHome.render(renderer,dt);frames++;fpsTime+=dt;if(fpsTime>1){fps=Math.round(frames/fpsTime);frames=0;fpsTime=0;}
    if(firstFrame){
      firstFrame=false;startupProgress.value=startupProgress.max;
      $('startup').hidden=true;$('menus').removeAttribute('aria-busy');
      if(focusInvite)$('join-room').focus();
      if(new URLSearchParams(location.search).has('debug'))Object.defineProperty(window,'mcViewer',{configurable:true,get:()=>({touch,player,world,renderer,viewRenderer,mobileHome,skins,scene,camera,assets,sky,audio,weather,hud,config,controls,held,outline,debris,destruction,fragments,store,resourcePack,records,presence,attachMpChannel,mpGate:()=>mpGate,gateJoinWorld})});
    }
    if(ui==='world-settings-menu'){$<HTMLInputElement>('time').value=String(sky.time);updateTime();}
    if(debug&&player&&world)$('debug').textContent=`${fps} FPS\nXYZ ${player.position.map(n=>n.toFixed(1)).join(' / ')}\n${world.data.name}\n${t(player.movement.flying?'Flying':player.movement.swimming?'Swimming':'Walking')}`;
  });
}
void init().catch(cause=>{
  report(cause);startupProgress.hidden=true;$('startup-error').hidden=false;
  const retry=$<HTMLButtonElement>('startup-retry');retry.onclick=()=>location.reload();retry.focus();
});
