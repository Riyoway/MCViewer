const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {writeUncompressed}=require('prismarine-nbt');
const {gzipSync,zlibSync,zipSync}=require('fflate');
const {baseUrl}=require('../deployment/asset-release.json');

const url=process.env.OFFLINE_TEST_URL||'http://127.0.0.1:4173/?debug';
const manifestURL=baseUrl+'/manifest.json';

function importedWorld(){
  const tag=(type,value)=>({type,value});
  const compound=value=>tag('compound',value);
  const nbt=value=>writeUncompressed({name:'',type:'compound',value});
  const level=nbt({Data:compound({SpawnX:tag('int',8),SpawnY:tag('int',16),SpawnZ:tag('int',3),DataVersion:tag('int',3465)})});
  const chunk=zlibSync(nbt({DataVersion:tag('int',3465),xPos:tag('int',0),zPos:tag('int',0),isLightOn:tag('byte',0),
    sections:tag('list',{type:'compound',value:[{Y:tag('byte',0),block_states:compound({
      palette:tag('list',{type:'compound',value:[{Name:tag('string','minecraft:stone')}]}),
    })}]})}));
  const region=new Uint8Array(12288),view=new DataView(region.buffer);
  view.setUint32(0,513);view.setUint32(8192,chunk.length+1);region[8196]=2;region.set(chunk,8197);
  return Buffer.from(zipSync({'level.dat':gzipSync(level),'region/r.0.0.mca':region}));
}

async function appReady(page){
  await page.waitForFunction(()=>window.mcViewer&&navigator.serviceWorker.controller,null,{timeout:120000});
}

async function choose(page,id){
  await page.locator('#home-worlds').click();
  await page.locator(`#maps [data-world="${id}"]`).click();
}

(async()=>{
  const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader']});
  try{
    const context=await browser.newContext({hasTouch:true,isMobile:true,viewport:{width:960,height:540}});
    await context.addInitScript(()=>{
      localStorage.setItem('viewer-language','en');
      localStorage.setItem('world-settings',JSON.stringify({view:3,volume:0,effects:0}));
    });
    // Keep real terrain and CDN responses but shrink the sample to one spawn
    // column and one column beyond the streaming radius.
    const manifest=await (await context.request.get(manifestURL)).json();
    const sample=manifest.worlds.tutorial;
    const [sx,,sz]=sample.spawn.map(n=>Math.floor(n/16));
    const origin=sample.chunks.find(chunk=>chunk.origin[0]===sx*16&&chunk.origin[2]===sz*16);
    const remote=sample.chunks.find(chunk=>Math.hypot(chunk.origin[0]/16-sx,chunk.origin[2]/16-sz)>6);
    assert(origin&&remote);
    sample.chunks=[origin,remote];
    await context.route(manifestURL,route=>route.fulfill({json:manifest,headers:{'access-control-allow-origin':'*'}}));
    let page=await context.newPage();
    await page.goto(url);
    await appReady(page);
    await page.locator('#home-worlds').tap();
    await page.locator('#add-world').tap();
    await page.locator('#world-zip').setInputFiles({name:'Imported.zip',mimeType:'application/zip',buffer:importedWorld()});
    await page.locator('#confirm-import').tap();
    await page.waitForFunction(()=>mcViewer.player?.active&&mcViewer.world?.stats.loaded===1);
    const imported=await page.evaluate(()=>mcViewer.world.name);
    await page.locator('.touch-pause').tap();
    await page.locator('#change-map').tap();
    await page.locator('#home-menu').waitFor();
    await page.evaluate(async()=>{
      for(const [id,sample] of [['local:cached-sample','tutorial'],['local:uncached-sample','tutorial1']]){
        await mcViewer.store.put({
          id,sample,name:id,added:Date.now(),files:[],
          sampleProgress:{edits:{version:1,cells:{},scorches:[]},rubble:[],hotbar:[],slot:0},
        });
      }
    });
    await choose(page,'local:cached-sample');
    await page.locator('#download-world-offline').tap();
    await page.locator('#offline-world-status').filter({hasText:'Available Offline'}).waitFor({timeout:90000});
    await page.close();
    await context.setOffline(true);
    await context.route(baseUrl+'/**',route=>route.abort('internetdisconnected'));

    page=await context.newPage();
    await page.goto(url);
    await appReady(page);
    await choose(page,imported);
    await page.locator('#offline-world-status').filter({hasText:'Available Offline'}).waitFor();
    await page.locator('#enter').click();
    await page.waitForFunction(id=>mcViewer.player?.active&&mcViewer.world?.name===id,imported);
    await page.waitForFunction(()=>mcViewer.world.stats.loaded===1);
    await page.locator('.touch-pause').tap();
    await page.locator('#change-map').tap();
    await page.locator('#home-menu').waitFor();

    await choose(page,'local:uncached-sample');
    await page.locator('#enter').click();
    await page.locator('#offline-world-status').filter({hasText:'Connect to prepare this world for offline play.'}).waitFor();
    await page.locator('#maps [data-world="local:cached-sample"]').click();
    await page.locator('#enter').click();
    await page.waitForFunction(()=>mcViewer.player?.active&&mcViewer.world?.name==='local:cached-sample');
    assert.equal(await page.evaluate(()=>mcViewer.world.stats.loaded),1);
    await page.evaluate(([x,,z])=>{
      const {player,world}=mcViewer;
      player.position.splice(0,3,x+8,world.data.spawn[1]+12,z+8);
      player.movement.flying=true;
    },remote.origin);
    await page.waitForFunction(([x,,z])=>mcViewer.world.collision.loaded(x,z),remote.origin);
    assert.equal(await page.evaluate(()=>mcViewer.world.error),'');
    console.log('Offline cold launch, imported save, uncached sample guidance and downloaded sample streaming passed.');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
