const assert=require('node:assert/strict');
const {mkdirSync}=require('node:fs');
const {chromium}=require('playwright');
const {writeUncompressed}=require('prismarine-nbt');
const {gzipSync,zlibSync,zipSync}=require('fflate');

// A flat imported chunk keeps the expected contact and edit bounds independent
// of sample worlds, with enough space to fire from beyond creative reach.
function fixture(){
  const tag=(type,value)=>({type,value}),compound=value=>tag('compound',value);
  const nbt=value=>writeUncompressed({name:'',type:'compound',value});
  const level=nbt({Data:compound({SpawnX:tag('int',8),SpawnY:tag('int',16),SpawnZ:tag('int',3),DataVersion:tag('int',3465)})});
  const chunk=zlibSync(nbt({DataVersion:tag('int',3465),xPos:tag('int',0),zPos:tag('int',0),isLightOn:tag('byte',0),
    sections:tag('list',{type:'compound',value:[{Y:tag('byte',0),block_states:compound({
      palette:tag('list',{type:'compound',value:[{Name:tag('string','minecraft:stone')}]})
    })}]})}));
  const region=new Uint8Array(12288),view=new DataView(region.buffer);
  view.setUint32(0,513);view.setUint32(8192,chunk.length+1);region[8196]=2;region.set(chunk,8197);
  return Buffer.from(zipSync({'level.dat':gzipSync(level),'region/r.0.0.mca':region}));
}

async function exercise(browser,touch){
  const name=touch?'touch':'desktop';
  const page=await browser.newPage({viewport:{width:960,height:540},hasTouch:touch,isMobile:touch});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',msg=>{if(msg.type()==='error'&&msg.text().includes('THREE.'))errors.push(msg.text());});
  const activate=selector=>page.locator(selector)[touch?'tap':'click']();
  const capture=phase=>page.screenshot({path:'test-results/destruction/'+name+'-'+phase+'.png'});
  const ready=async()=>{
    await page.waitForFunction(()=>mcViewer.player?.active&&mcViewer.world?.stats.loaded===1,null,{timeout:60000});
    await page.waitForFunction(()=>!mcViewer.world.stats.editing);
  };
  const pause=async()=>{
    if(touch)await activate('.touch-pause');else await page.keyboard.press('Escape');
    await page.locator('#pause-menu').waitFor({state:'visible'});
  };
  await page.addInitScript(()=>{
    localStorage.setItem('viewer-language','ja');
    if(!localStorage.getItem('world-settings')){
      localStorage.setItem('world-settings',JSON.stringify({volume:0,effects:30,view:3,cycle:false}));
    }
  });
  await page.goto(process.env.DESTRUCTION_TEST_URL||'http://127.0.0.1:5180/?debug');
  await page.waitForFunction(()=>window.mcViewer,null,{timeout:90000});
  await activate('#home-worlds');await activate('#add-world');
  assert.equal(await page.isChecked('#import-destruction'),false);
  await page.locator('#world-zip').setInputFiles({name:'Test.zip',mimeType:'application/zip',buffer:fixture()});
  await activate('label:has(#import-destruction)');await capture('import');
  await activate('#confirm-import');await ready();
  assert.equal(await page.evaluate(()=>mcViewer.hud.selectedItem?.id),'rocket_launcher');
  if(touch)await activate('.touch-inventory');else await page.keyboard.press('e');
  await page.locator('#item-search').fill('ロケット');
  assert.equal(await page.locator('#inventory-panel [data-item=rocket_launcher]').count(),2);
  await capture('inventory');
  if(touch)await activate('#touch-inventory-close');else await page.keyboard.press('Escape');
  await ready();
  await pause();await activate('#pause-settings');
  assert.equal(await page.inputValue('#blast-radius'),'3');
  await page.locator('#blast-radius').press('End');
  assert.equal(await page.inputValue('#blast-radius'),'6');
  const interval=page.locator('#fire-interval');
  assert.equal(await interval.inputValue(),'0.65');
  await interval.press('Home');
  assert.equal(await interval.getAttribute('aria-valuetext'),'0.05秒');
  await interval.press('End');
  assert.equal(await interval.inputValue(),'2');
  assert.equal(await page.evaluate(()=>mcViewer.destruction.fireInterval),2);
  assert.equal(await page.inputValue('#terrainScorch'),'100');
  assert.equal(await page.inputValue('#debrisScorch'),'100');
  if(!touch){
    await page.setViewportSize({width:960,height:480});
    const slider=await page.locator('#terrain-scorch-option').boundingBox();
    const done=await page.locator('#settings-back').boundingBox();
    assert(slider.y+slider.height<done.y,'the scorch sliders fit above Done on a short display');
    await page.setViewportSize({width:960,height:540});
  }
  await capture('settings');
  await activate('#settings-back');await activate('#resume');await ready();
  await page.evaluate(()=>{
    const p=mcViewer.player;
    p.position.splice(0,3,8,20,3);
    p.movement.flying=true;p.yaw=Math.PI;p.pitch=-Math.PI/4;p.update(.1);
    const d=mcViewer.destruction,tick=d.update.bind(d);
    window.flight=[];
    d.update=(dt,camera)=>{
      tick(dt,camera);
      if(d.rockets.length)window.flight.push({distance:d.rockets[0].distance,instances:d.bodies.count,reloading:d.reloading});
    };
  });
  await capture('before');
  if(touch)await page.touchscreen.tap(480,270);else await page.mouse.click(480,270);
  await page.waitForFunction(()=>mcViewer.world.edits.scorches.length===1);
  const flight=await page.evaluate(()=>window.flight);
  assert(flight.length>=2&&flight[0].distance<flight.at(-1).distance);
  assert(flight.every(frame=>frame.instances===1&&frame.reloading),'one flying red tip while the hand is empty');
  await capture('impact');
  await page.waitForFunction(()=>!mcViewer.world.stats.editing&&!mcViewer.destruction.cloud.mesh.visible&&!mcViewer.fragments.stats.active,null,{timeout:60000});
  const result=await page.evaluate(()=>{
    const {world,fragments,camera}=mcViewer;
    const near=fragments.stats;
    fragments.update(0,camera.position.clone().addScalar(100));
    const far=fragments.stats;
    fragments.update(0,camera.position);
    return {cells:world.edits.cells.size,mark:world.edits.scorches[0],error:world.error,
      bottom:world.voxels.get(8,10,8),rim:world.voxels.get(1,15,8),near,far,back:fragments.stats};
  });
  assert.equal(result.error,'');assert.equal(result.mark.radius,6);
  assert(result.cells>256);assert.equal(result.bottom,0);assert(result.rim);
  assert(result.near.drawn>0);
  assert.equal(result.far.drawn,0);
  assert.equal(result.far.settled,result.near.settled);
  assert.deepEqual(result.back,result.near);
  const clips=await page.evaluate(async()=>{
    const audio=mcViewer.audio;
    return Promise.all(['launch','impact'].map(async key=>{
      const [clip]=await audio.buffers.get(key);
      return [clip.numberOfChannels,clip.duration];
    }));
  });
  assert(clips.every(([channels,duration])=>channels===2&&duration>1)&&clips[1][1]>3);
  await capture('after');
  await pause();
  await activate('#pause-settings');
  if(!touch){
    // Render the same settled crater under each setting. Comparing on the
    // same frame rules out lighting and camera movement between samples.
    const changes=await page.evaluate(()=>{
      const {world,fragments,assets,renderer,scene,camera}=mcViewer;
      const set=(id,value)=>{
        const field=document.getElementById(id);
        field.value=String(value);
        field.dispatchEvent(new Event('input',{bubbles:true}));
      };
      const frame=()=>{
        renderer.render(scene,camera);
        return renderer.domElement.toDataURL();
      };
      fragments.root.visible=false;
      try{
        const terrainFull=frame();
        set('debrisScorch',0);
        const terrainIndependent=frame()===terrainFull;
        set('terrainScorch',50);
        const terrainHalf=frame();
        set('terrainScorch',0);
        const terrainClean=frame();
        assets.surface.set([]);
        const noMarks=frame();
        fragments.root.visible=true;
        const debrisClean=frame();
        set('debrisScorch',50);
        const debrisHalf=frame();
        set('debrisScorch',100);
        const debrisFull=frame();
        return {
          terrainIndependent,
          terrainBlend:new Set([terrainFull,terrainHalf,terrainClean]).size===3,
          terrainClean:terrainClean===noMarks,
          debrisBlend:new Set([debrisFull,debrisHalf,debrisClean]).size===3,
        };
      }finally{
        assets.surface.set(world.edits.scorches);
        fragments.root.visible=true;
        set('terrainScorch',100);
        set('debrisScorch',100);
      }
    });
    assert.deepEqual(changes,{terrainIndependent:true,terrainBlend:true,terrainClean:true,debrisBlend:true});
  }
  await page.locator('#terrainScorch').press('Home');
  await page.locator('#debrisScorch').press('Home');
  await page.locator('#debrisScorch').press('ArrowRight');
  assert.equal(await page.locator('#terrainScorch').getAttribute('aria-valuetext'),'0%');
  assert.equal(await page.locator('#debrisScorch').getAttribute('aria-valuetext'),'1%');
  await activate('#settings-back');
  // Simulate a pre-fix save with a piece suspended five blocks above the
  // crater. The player should not have to reset the rest of the world.
  await page.evaluate(()=>{
    const {fragments,camera}=mcViewer,store=fragments.resting;
    const pieces=store.lift(camera.position.clone().set(8,10,8),24);
    pieces[0].center.set(8.25,15,8.25);
    store.deposit(pieces);
  });
  await activate('#change-map');
  await page.locator('#home-worlds').waitFor({state:'visible'});
  await page.reload();
  await page.waitForFunction(()=>window.mcViewer,null,{timeout:90000});
  await activate('#home-worlds');
  const thumbnail=page.locator('#maps [role=option] img');
  assert.match(await thumbnail.getAttribute('src'),/^blob:/,'The imported world shows its saved thumbnail');
  assert.equal(await thumbnail.evaluate(async image=>{await image.decode();return image.naturalWidth;}),128);
  await activate('#maps [role=option]');
  assert(await page.isChecked('#destruction-mode'));
  await activate('#enter');await ready();
  await pause();await activate('#pause-settings');
  assert.equal(await interval.inputValue(),'2','the world restores its firing interval after reload');
  assert.equal(await page.inputValue('#terrainScorch'),'0');
  assert.equal(await page.inputValue('#debrisScorch'),'1');
  await activate('#settings-back');await activate('#resume');await ready();
  assert.deepEqual(await page.evaluate(()=>[mcViewer.destruction.radius,mcViewer.world.edits.cells.size,mcViewer.world.edits.scorches.length]),[6,result.cells,1]);
  await page.waitForFunction(()=>mcViewer.fragments.stats.drawn>0&&!mcViewer.fragments.stats.active);
  assert.equal(await page.evaluate(()=>mcViewer.fragments.stats.settled),result.near.settled,'reload restores the rubble');
  const repaired=await page.evaluate(()=>{
    const {fragments,camera}=mcViewer,store=fragments.resting;
    const pieces=store.lift(camera.position.clone().set(8,10,8),24);
    const piece=pieces.find(p=>p.center.x===8.25&&p.center.z===8.25);
    store.deposit(pieces);
    return piece?.center.y;
  });
  assert(repaired>=10&&repaired<10.5,'unsupported saved debris fell to the crater floor');
  await pause();await activate('#reset-map');await activate('#confirm-reset');await ready();
  assert.deepEqual(await page.evaluate(()=>[mcViewer.world.edits.cells.size,mcViewer.world.edits.scorches.length]),[0,0]);
  assert.equal(await page.evaluate(()=>mcViewer.fragments.stats.settled),0);
  await pause();await activate('#pause-settings');
  await activate('#reset-settings');
  assert.equal(await interval.inputValue(),'0.65');
  await interval.press('Home');
  await activate('#settings-back');await activate('#resume');await ready();
  await page.evaluate(()=>{
    const {player,destruction}=mcViewer;
    player.pitch=Math.PI/2-.01;
    player.update(0);
    const fire=destruction.fire.bind(destruction);
    window.shots=[];
    destruction.fire=(...args)=>{
      const launched=fire(...args);
      if(launched)window.shots.push(destruction.time);
      return launched;
    };
  });
  if(touch){
    const cdp=await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:480,y:270}]});
    try{await page.waitForFunction(()=>window.shots.length>=3);}
    finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
  }else{
    await page.mouse.down();
    try{await page.waitForFunction(()=>window.shots.length>=3);}
    finally{await page.mouse.up();}
  }
  const [shot1,shot2,shot3]=await page.evaluate(()=>window.shots);
  for(const gap of [shot2-shot1,shot3-shot2]){
    assert(gap>0&&gap<=.1+1e-8,'holding fires again at the configured interval or on the next available frame');
  }
  await pause();await activate('#change-map');await activate('#home-worlds');
  await activate('#maps [role=option]');await activate('label:has(#destruction-mode)');
  assert.equal(await page.isChecked('#destruction-mode'),false);
  await activate('#enter');await ready();
  assert.equal(await page.evaluate(()=>!!mcViewer.destruction||!!mcViewer.hud.item('rocket_launcher')),false);
  await pause();await activate('#pause-settings');
  assert.equal(await page.isVisible('#blast-radius-option'),false);
  assert.equal(await interval.isVisible(),false);
  assert.equal(await page.isVisible('#terrainScorch'),false);
  assert.equal(await page.isVisible('#debrisScorch'),false);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(name,'import, inventory, radius, impact, restore, reset and opt-out passed.',result);
}

(async()=>{
  mkdirSync('test-results/destruction',{recursive:true});
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL,headless:true,args:['--enable-unsafe-swiftshader']});
  try{for(const touch of [false,true])await exercise(browser,touch);}
  finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
