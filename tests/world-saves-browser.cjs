const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const sharp=require('sharp');

const url=process.env.WORLD_SAVES_TEST_URL||'http://127.0.0.1:5180/?debug';

async function ready(page){
  await page.waitForFunction(()=>window.mcViewer,null,{timeout:90_000});
}

async function playWorld(page,id){
  await page.locator(`#maps [data-world="${id}"]`).tap();
  await page.locator('#enter').tap();
  await page.waitForFunction(id=>mcViewer.world?.name===id&&mcViewer.player?.active,id,{timeout:90_000});
}

async function startSample(page){
  await page.locator('#home-samples').tap();
  await playWorld(page,'tutorial');
}

async function savedWorld(page){
  return page.evaluate(async()=>{
    const [record]=await mcViewer.store.list();
    return {id:record.id,sample:record.sample,count:(await mcViewer.store.ids()).length,icon:[...new Uint8Array(await record.icon.arrayBuffer())]};
  });
}

async function checkIcon(record,expected){
  const {data,info}=await sharp(Buffer.from(record.icon)).removeAlpha().raw().toBuffer({resolveWithObject:true});
  assert.deepEqual([info.width,info.height,info.channels],[128,128,3]);
  assert.deepEqual([...data.subarray(0,3)],expected,'Thumbnail is from the final play view');
}

async function paintView(page,color){
  await page.evaluate(color=>{
    const {scene}=mcViewer;
    for(const child of scene.children)child.visible=false;
    scene.background.set(color);
  },color);
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
  try{
    const page=await browser.newPage({viewport:{width:844,height:540},hasTouch:true,isMobile:true});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.addInitScript(()=>localStorage.setItem('world-settings',JSON.stringify({view:1,volume:0,effects:0,cycle:false})));
    await page.goto(url);
    await ready(page);
    await startSample(page);
    const edit=await page.evaluate(()=>{
      const {world,hud}=mcViewer,[x,y,z]=world.data.spawn.map(Math.floor);
      for(let dx=2;dx<9;dx++)for(let level=y+3;level>=y-10;level--){
        const position=[x+dx,level,z],id=world.voxels.get(...position);
        if(id&&world.destroy({position,id})){
          hud.pick('oak_planks');
          return {position,id};
        }
      }
      throw new Error('No editable block at the sample spawn');
    });
    await page.evaluate(()=>{mcViewer.world.edits.flush();window.dispatchEvent(new Event('pagehide'));});
    assert.equal(await page.evaluate(()=>localStorage.getItem('world-edits:tutorial')),null);
    assert.equal(await page.evaluate(()=>localStorage.getItem('hotbar:tutorial')),null);
    assert.deepEqual(await page.evaluate(()=>mcViewer.store.ids()),[]);
    await page.reload();await ready(page);
    await startSample(page);
    assert.equal(await page.evaluate(({position})=>mcViewer.world.voxels.get(...position),edit),edit.id);
    assert(await page.evaluate(()=>mcViewer.hud.inventory.hotbar.every(item=>item===null)));

    assert(await page.evaluate(edit=>mcViewer.world.destroy(edit)&&mcViewer.hud.pick('oak_planks'),edit));
    await paintView(page,'#245a9e');
    await page.locator('.touch-pause').tap();
    await page.locator('#pause-menu').waitFor();
    await paintView(page,'#9e5a24');
    await page.evaluate(()=>{
      const {store}=mcViewer,put=store.put.bind(store);
      store.put=()=>{store.put=put;return Promise.reject(new Error('Test save failure'));};
    });
    await page.locator('#change-map').tap();
    await page.locator('#save-world-status').waitFor();
    assert.equal(await page.evaluate(()=>mcViewer.world.name),'tutorial','A failed save keeps the current world open');
    assert.deepEqual(await page.evaluate(()=>mcViewer.store.ids()),[]);
    await page.locator('#change-map').tap();
    await page.locator('#home-menu').waitFor();
    const save=await savedWorld(page);
    assert.equal(save.sample,'tutorial');
    assert.equal(save.count,1);
    await checkIcon(save,[36,90,158]);

    await page.locator('#home-multiplayer').tap();
    await page.locator('#mp-world').tap();
    const active=page.locator('#mp-world-list [aria-selected=true]');
    assert.equal(await active.getAttribute('data-world'),'tutorial','Hosting starts from a clean template after a single-player save');
    const saved=page.locator(`#mp-world-list [data-world="${save.id}"]`);
    assert.notEqual(await saved.innerText(),await active.innerText());
    await active.tap();
    await page.locator('label:has(#mp-destruction)').tap();
    await page.locator('#mp-world').tap();
    await saved.tap();
    assert.equal(await page.isChecked('#mp-destruction'),false);
    await page.locator('#mp-world').tap();
    await page.locator('#mp-world-list [data-world="tutorial"]').tap();
    assert.equal(await page.isChecked('#mp-destruction'),true);
    await page.locator('#multiplayer-back').tap();
    await startSample(page);
    assert.equal(await page.evaluate(()=>!!mcViewer.destruction),false);
    assert.equal(await page.evaluate(({position})=>mcViewer.world.voxels.get(...position),edit),edit.id,'Sample Worlds always opens the template');
    await page.reload();await ready(page);
    await page.locator('#home-worlds').tap();
    const thumbnail=page.locator(`#maps [data-world="${save.id}"] img`);
    assert.match(await thumbnail.getAttribute('src'),/^blob:/);
    assert.equal(await thumbnail.evaluate(async image=>{await image.decode();return image.naturalWidth;}),128);
    await playWorld(page,save.id);
    assert.equal(await page.evaluate(({position})=>mcViewer.world.voxels.get(...position),edit),0);
    assert.equal(await page.evaluate(()=>mcViewer.hud.selectedItem?.id),'oak_planks');
    await page.locator('.touch-pause').tap();
    await page.locator('#reset-map').tap();
    await page.locator('#confirm-reset').tap();
    await page.waitForFunction(({position,id})=>mcViewer.player?.active&&mcViewer.world?.voxels.get(...position)===id,edit);
    await paintView(page,'#875725');
    await page.locator('.touch-pause').tap();
    await page.locator('#change-map').tap();
    await page.locator('#home-menu').waitFor();
    const updated=await savedWorld(page);
    assert.equal(updated.id,save.id);
    assert.equal(updated.count,1);
    await checkIcon(updated,[135,87,37]);

    await page.evaluate(({position})=>localStorage.setItem('world-edits:tutorial',JSON.stringify({version:1,cells:{[position.join(',')]:null}})),edit);
    await startSample(page);
    assert.equal(await page.evaluate(({position})=>mcViewer.world.voxels.get(...position),edit),edit.id,'The template ignores edits saved by older versions');
    await page.reload();await ready(page);
    await page.locator('#home-worlds').tap();
    await playWorld(page,'local:legacy-sample:tutorial');
    assert.equal(await page.evaluate(({position})=>mcViewer.world.voxels.get(...position),edit),0,'Older sample edits can be opened from Select World');
    assert.deepEqual(errors,[]);
    console.log('Sample saves passed: clean templates, no autosave, explicit saves, last-view PNGs, reopening, resetting, and old sample recovery.');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
