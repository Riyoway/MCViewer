const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const sharp=require('sharp');

const base=process.env.MULTIPLAYER_TEST_URL||'http://127.0.0.1:5180/';
const debugUrl=(link=base)=>{const url=new URL(link);url.searchParams.set('debug','');return url.href;};

async function ready(page,url){
  await page.goto(url);await page.waitForFunction(()=>window.mcViewer,null,{timeout:90_000});
}

async function importSkin(page,{width,height,red,slim}){
  const png=await sharp({create:{width,height,channels:4,background:{r:red,g:92,b:127,alpha:1}}}).png().toBuffer();
  await page.evaluate(async({png,slim})=>{
    const bytes=Uint8Array.from(atob(png),character=>character.charCodeAt(0));
    await window.mcViewer.skins.import(new Blob([bytes],{type:'image/png'}),'Multiplayer fixture',slim?'slim':'classic',false);
  },{png:png.toString('base64'),slim});
}

async function expectSkins(page,local,remote){
  await page.waitForFunction(({local,remote})=>{
    const {player,presence,skins}=window.mcViewer;
    const matches=(model,appearance)=>{
      const texture=model.head.children.find(child=>child.isMesh).material.map;
      if(!appearance)return texture===skins.defaultTexture&&!model.slim;
      const canvas=texture.image;
      return canvas instanceof HTMLCanvasElement&&canvas.width===appearance.width&&canvas.height===appearance.height
        &&canvas.getContext('2d').getImageData(8,8,1,1).data[0]===appearance.red&&model.slim===appearance.slim;
    };
    const peer=presence.remotes.values().next().value?.model;
    return !!peer&&matches(player.model,local)&&matches(peer,remote);
  },{local,remote},{timeout:10_000});
}

async function setHeldItemSlots(page){
  await page.evaluate(()=>{
    const {hud}=window.mcViewer;
    if(hud.item('oak_planks')?.block===undefined||hud.item('diamond_sword')?.icon===undefined)throw new Error('Missing held-item fixtures');
    hud.inventory.assign('oak_planks',0);
    hud.inventory.assign('diamond_sword',1);
    hud.inventory.assign(null,2);
    hud.select(0);
  });
}

async function expectHeldItem(sender,receiver,item,block=false){
  const senderId=await sender.evaluate(()=>window.mcViewer.presence.localId);
  await receiver.waitForFunction(({senderId,item,block})=>{
    const entry=window.mcViewer.presence.remotes.get(senderId);
    if(!entry||entry.heldItem!==item)return false;
    const holder=entry.model.rightArm.children.find(child=>child.isGroup);
    if(item===null)return !entry.model.holding&&holder?.children.length===0;
    const mesh=holder?.children[0];
    return holder?.visible&&holder.children.length===1&&entry.model.holding&&mesh.material.depthTest
      &&!!mesh.geometry.getAttribute('tileInfo')===block;
  },{senderId,item,block},{timeout:10_000});
}

async function checkRemoteAnimations(actor,observer){
  const id=await actor.evaluate(()=>window.mcViewer.presence.localId);
  const sneak=actor.locator('.touch-sneak');
  await sneak.tap();
  await observer.waitForFunction(id=>window.mcViewer.presence.remotes.get(id)?.model.upper.rotation.x===-.5,id,{timeout:10_000});
  await sneak.tap();
  await observer.waitForFunction(id=>window.mcViewer.presence.remotes.get(id)?.model.upper.rotation.x===0,id,{timeout:10_000});

  await observer.evaluate(id=>{
    const {model}=window.mcViewer.presence.remotes.get(id);
    window.remoteSwingFinished=false;
    let armSwung=false;
    const watch=()=>{
      armSwung ||= model.rightArm.rotation.z<-.12;
      if(armSwung&&model.swingProgress===1)window.remoteSwingFinished=true;
      else requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
  },id);
  await actor.locator('.touch-attack').tap();
  await observer.waitForFunction(()=>window.remoteSwingFinished,null,{timeout:10_000});
}

async function openMenuWhileFalling(page,peer,menuButton,menu){
  const id=await page.evaluate(()=>window.mcViewer.presence.localId);
  await peer.evaluate(id=>{
    const entry=()=>window.mcViewer.presence.remotes.get(id);
    let lastX=entry().model.root.position.x;
    window.interpolatedFrames=0;
    const deadline=performance.now()+10_000;
    const watch=()=>{
      const pose=entry();
      const x=pose.model.root.position.x;
      if(x>lastX+.005&&x<pose.x-.005)window.interpolatedFrames++;
      lastX=x;
      if(window.interpolatedFrames<2&&performance.now()<deadline)requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
  },id);
  const button=page.locator(menuButton);
  await button.evaluate(element=>element.addEventListener('pointerdown',()=>{
    const {player,world}=window.mcViewer;
    player.position[1]=Math.max(player.position[1],world.data.spawn[1])+12;
    player.update(0);
    Object.assign(player.movement,{vx:.16,vy:-.15,vz:0,flying:false,grounded:false});
    player.keys.add('KeyW');
    player.touch.jump=true;
    window.menuStart=[...player.position];
  },{once:true,capture:true}));
  await button.tap();
  await page.locator(menu).waitFor();
  const {x,y}=await page.evaluate(()=>{
    const {player}=window.mcViewer;
    if(player.active||player.keys.size||player.touch.jump)throw new Error('Gameplay input must be released while the menu is open');
    return {x:window.menuStart[0],y:window.menuStart[1]};
  });
  await page.waitForFunction(({x,y})=>{
    const {position}=window.mcViewer.player;
    return position[0]>x+.05&&position[1]<y-.5;
  },{x,y});
  await peer.waitForFunction(({id,x,y})=>{
    const pose=window.mcViewer.presence.remote(id);
    return pose&&pose.x>x+.05&&pose.y<y-.5;
  },{id,x,y});
  await peer.waitForFunction(()=>window.interpolatedFrames>=2,null,{timeout:10_000});
  assert(await page.locator(menu).isVisible());
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
  try{
    const host=await browser.newPage({viewport:{width:960,height:540},hasTouch:true});
    const guest=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    const hostSkin={width:128,height:128,red:204,slim:true};
    const guestSkin={width:64,height:32,red:36,slim:false};
    const errors=[];
    const testRetry=process.env.MULTIPLAYER_TEST_SIGNAL_RETRY==='1';
    const savedSample=process.env.MULTIPLAYER_TEST_SAVED_SAMPLE==='1'?'local:saved-sample-fixture':null;
    let guestSockets=0,hostSockets=0,closeHostSignal;
    if(testRetry){
      const isBroker=url=>url.hostname==='0.peerjs.com';
      await guest.routeWebSocket(isBroker,async socket=>{
        if(++guestSockets===1)await socket.close({code:1012,reason:'Simulated signaling interruption'});
        else socket.connectToServer();
      });
      await host.routeWebSocket(isBroker,socket=>{
        const server=socket.connectToServer();hostSockets++;
        if(hostSockets===1)closeHostSignal=async()=>{
          await Promise.all([socket.close({code:1012}),server.close({code:1012})]);
        };
      });
    }
    for(const page of [host,guest]){
      page.on('pageerror',error=>errors.push(error.message));
      await page.addInitScript(()=>{
        localStorage.setItem('world-settings',JSON.stringify({volume:0,effects:0,view:1,touchMode:'joystick-crosshair'}));
        Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw new Error('Clipboard denied');}}});
      });
    }
    await ready(host,debugUrl());
    if(savedSample)await host.evaluate(id=>mcViewer.store.put({
      id,name:'Saved sample fixture',sample:'tutorial',added:Date.now(),files:[],
      sampleProgress:{edits:{version:1,cells:{},scorches:[]},rubble:[],hotbar:[],slot:0},
    }),savedSample);
    await importSkin(host,hostSkin);
    await host.locator('#home-multiplayer').click();
    const worldButton=host.locator('#mp-world');
    await worldButton.click();
    const hostOptions=host.locator('#mp-world-list .world-entry');
    const selected=host.locator('#mp-world-list .world-entry[aria-selected=true]');
    const sample=await selected.getAttribute('data-world');
    assert.equal(await hostOptions.count(),savedSample?15:14);
    assert(await selected.evaluate(option=>document.activeElement===option));
    const nextWorld=await selected.evaluate(option=>option.nextElementSibling?.dataset.world??option.dataset.world);
    await host.keyboard.press('ArrowDown');
    assert.equal(await host.evaluate(()=>document.activeElement.dataset.world),nextWorld);
    await host.keyboard.press('Escape');
    assert(await worldButton.evaluate(button=>document.activeElement===button));
    await worldButton.click();
    await selected.waitFor();
    await host.keyboard.press('Enter');
    await host.locator('#multiplayer-menu').waitFor();
    if(savedSample){
      await worldButton.click();
      await host.locator(`#mp-world-list [data-world="${savedSample}"]`).click();
    }
    await host.locator('label:has(#mp-destruction)').click();
    await host.locator('#create-room').click();
    await host.locator('#copy-invite').waitFor({timeout:30_000});
    await host.locator('#copy-invite').click();
    const invite=await host.locator('#invite-url').inputValue();
    assert.match(new URL(invite).hash,/^#join=[a-f0-9]{32}$/);
    await host.locator('#room-play').click();
    await host.waitForFunction(()=>document.body.classList.contains('playing'),null,{timeout:90_000});
    assert(await host.evaluate(()=>!!mcViewer.destruction),'The host uses the chosen world settings');
    if(savedSample)assert.equal(await host.evaluate(()=>mcViewer.world.name),savedSample);
    await setHeldItemSlots(host);
    const edit=await host.evaluate(()=>{
      const {world,player,assets}=window.mcViewer;
      const [x,y,z]=world.data.spawn.map(Math.floor);
      for(let dx=3;dx<=9;dx++)for(let yy=y+4;yy>=y-10;yy--){
        const hit=[x+dx,yy,z],id=world.voxels.get(...hit),position=[hit[0],yy+1,z];
        if(!id||world.voxels.get(...position))continue;
        if(world.place('stone',{position:hit,id,point:[hit[0]+.5,yy+1,z+.5],face:'up',distance:3},[0,0,-1],player.position)){
          const placed=world.voxels.get(...position);return {position,id:placed,state:assets.manifest.blocks[placed].state};
        }
      }
      throw new Error('No editable block found near spawn');
    });
    await guest.addInitScript(({sample,edit})=>localStorage.setItem(`world-edits:${sample}`,JSON.stringify({version:1,cells:{[edit.position.join(',')]:null}})),{sample,edit});
    await ready(guest,debugUrl(invite));
    await importSkin(guest,guestSkin);
    await guest.locator('#multiplayer-menu').waitFor();
    await guest.locator('#mp-world').tap();
    const other=guest.locator('#mp-world-list .world-entry').nth(1);
    const otherName=await other.locator('.world-info p').first().textContent();
    await other.tap();
    assert.equal(await guest.locator('#mp-world').textContent(),otherName);
    await guest.locator('#join-room').tap();
    await guest.waitForFunction(()=>!document.querySelector('#room-play').disabled,null,{timeout:35_000});
    await guest.locator('#room-play').tap();
    await guest.waitForFunction(({position,id})=>window.mcViewer.world?.voxels.get(...position)===id,edit,{timeout:90_000});
    if(savedSample)assert.equal(await guest.evaluate(()=>mcViewer.world.name),sample,'The guest loads the base template for a saved sample');
    await host.waitForFunction(()=>window.mcViewer.presence?.size===1,null,{timeout:15_000});
    await guest.waitForFunction(()=>window.mcViewer.presence?.size===1,null,{timeout:15_000});
    await expectSkins(host,hostSkin,guestSkin);
    await expectSkins(guest,guestSkin,hostSkin);
    await expectHeldItem(host,guest,'oak_planks',true);
    await setHeldItemSlots(guest);
    await expectHeldItem(guest,host,'oak_planks',true);
    await guest.evaluate(()=>window.mcViewer.skins.reset());
    await expectSkins(host,hostSkin,null);
    await expectSkins(guest,null,hostSkin);
    await expectHeldItem(guest,host,'oak_planks',true);
    await host.evaluate(()=>window.mcViewer.skins.setModel('classic'));
    await expectSkins(guest,null,{...hostSkin,slim:false});
    console.log('Host and guest keep their own skins, see the other player’s custom skin and arm model, and sync a live reset and arm model change.');
    for(const [sender,receiver] of [[host,guest],[guest,host]]){
      await sender.locator('.hotbar-item').nth(1).tap();
      await expectHeldItem(sender,receiver,'diamond_sword');
      await sender.locator('.hotbar-item').nth(2).tap();
      await expectHeldItem(sender,receiver,null);
    }
    console.log('Both players see blocks and tools in the other player’s right hand, including an existing item on join and an empty slot on switch.');
    await checkRemoteAnimations(host,guest);
    await checkRemoteAnimations(guest,host);
    console.log('Both players see the other crouch, stand up, and play a complete arm swing.');
    await openMenuWhileFalling(host,guest,'.touch-pause','#pause-menu');
    await host.evaluate(()=>{
      const {sky,weather}=window.mcViewer;
      sky.time=6000;
      sky.cycle=true;
      weather.setMode('clear');
      Object.assign(weather,{cycle:true,minutes:1,cycleTime:59.99});
    });
    await guest.waitForFunction(()=>{
      const {sky,weather}=window.mcViewer;
      return sky.time>6005&&sky.time<6200&&weather.mode!=='clear';
    });
    assert(await host.locator('#pause-menu').isVisible());
    await host.evaluate(()=>{
      const {weather}=window.mcViewer;
      weather.cycle=false;
      weather.setMode('clear');
    });
    await host.locator('#resume').tap();
    await openMenuWhileFalling(guest,host,'.touch-inventory','#inventory-screen');
    await guest.locator('#touch-inventory-close').tap();
    console.log('Both players saw smoothly interpolated movement while the host paused and the guest opened the inventory. Daylight and weather stayed in sync.');
    if(testRetry){
      assert(guestSockets>=2,'The guest retries a failed first signaling connection');
      await closeHostSignal();
      await host.keyboard.press('Escape');
      await host.locator('#pause-room').click();
      await host.locator('#copy-invite').waitFor({timeout:35_000});
      assert(hostSockets>=2,'The active host re-registers with the signaling server');
      await host.locator('#copy-invite').click();
      assert.equal(await host.locator('#invite-url').inputValue(),invite,'The host keeps the same invite link');
      await host.locator('#room-play').click();
      assert.equal(await guest.evaluate(()=>window.mcViewer.presence.size),1,'The live WebRTC session survives the signaling restart');
    }
    assert(await guest.evaluate(({position,id})=>window.mcViewer.world.destroy({position,id}),edit));
    await host.waitForFunction(({position})=>window.mcViewer.world.voxels.get(...position)===0,edit,{timeout:15_000});
    await guest.keyboard.press('Escape');
    await guest.locator('#change-map').click();
    await host.waitForFunction(()=>window.mcViewer.presence?.size===0,null,{timeout:15_000});
    assert.equal(await guest.evaluate(sample=>Object.values(JSON.parse(localStorage.getItem(`world-edits:${sample}`)).cells)[0],sample),null);
    if(process.env.MULTIPLAYER_WORLD_ZIP){
      await host.keyboard.press('Escape');
      await host.locator('#change-map').click();
      await host.locator('#home-worlds').click();
      await host.locator('#add-world').click();
      await host.locator('#world-zip').setInputFiles(process.env.MULTIPLAYER_WORLD_ZIP);
      await host.locator('#world-name').fill('Shared ZIP fixture');
      await host.locator('#confirm-import').click();
      await host.waitForFunction(()=>document.body.classList.contains('playing'),null,{timeout:90_000});
      await host.keyboard.press('Escape');
      await host.locator('#change-map').click();
      await host.locator('#home-multiplayer').click();
      await host.locator('#mp-world').click();
      await host.locator('#mp-world-list .world-entry').filter({hasText:'Shared ZIP fixture'}).click();
      await host.locator('#manual-connection').check();
      await host.locator('#create-room').click();
      await host.waitForFunction(()=>document.querySelector('#signal-offer').value.length>0);
      const code=(await host.locator('#room-code').textContent()).trim();
      const offer=await host.locator('#signal-offer').inputValue();
      await guest.locator('#home-multiplayer').tap();
      await guest.locator('#room-code-input').fill(code);
      await guest.locator('#join-room').tap();
      await guest.locator('#signal-offer').fill(offer);
      await guest.locator('#signal-connect').tap();
      await guest.waitForFunction(()=>document.querySelector('#signal-answer').value.length>0);
      await host.locator('#signal-answer').fill(await guest.locator('#signal-answer').inputValue());
      await host.locator('#signal-connect').click();
      await host.locator('#room-play').click();
      await guest.locator('#room-play').tap({timeout:90_000});
      await guest.waitForFunction(()=>document.body.classList.contains('playing')&&window.mcViewer.world?.data.name==='Shared ZIP fixture',null,{timeout:90_000});
      assert.equal(await guest.evaluate(async()=> (await window.mcViewer.store.list()).some(world=>world.name==='Shared ZIP fixture')),false);
      console.log('Manual WebRTC exchange transferred and opened the host’s imported ZIP without saving a copy in the guest’s library.');
    }
    assert.deepEqual(errors,[]);
    if(savedSample)console.log('A saved sample room reuses the guest template and synchronizes the host changes.');
    if(testRetry)console.log('Invite recovered after an initial guest outage and a live host signaling disconnect.');
    console.log('WebRTC invite opened a two-player room, loaded host edits, synced a guest edit, and removed the guest on departure.');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
