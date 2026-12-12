const assert=require('node:assert/strict');
const {mkdirSync}=require('node:fs');
const {chromium}=require('playwright');

const url=process.env.CONTROLS_TEST_URL||'http://127.0.0.1:5180/?debug';
const screenshots='test-results/controls';
mkdirSync(screenshots,{recursive:true});

async function ready(page){
  await page.goto(url);
  await page.waitForFunction(()=>window.mcViewer,null,{timeout:90_000});
}

async function checkLayout(page){
  const fits=await page.locator('#controls-menu').evaluate(panel=>{
    const footer=panel.querySelector('.controls-actions').getBoundingClientRect();
    const list=panel.querySelector('.binding-list');
    const style=getComputedStyle(list);
    return style.borderTopWidth==='0px'&&style.borderBottomWidth==='0px'&&footer.bottom<=innerHeight&&list.clientHeight>0&&list.scrollHeight>list.clientHeight&&list.scrollWidth<=list.clientWidth;
  });
  assert(fits,'Bindings scroll within the viewport while the footer stays visible');
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
  try{
    const desktop=await browser.newPage({viewport:{width:1280,height:720}});
    const errors=[];
    desktop.on('pageerror',error=>errors.push(error.message));
    await desktop.addInitScript(()=>localStorage.setItem('world-settings',JSON.stringify({volume:0,effects:0,view:1})));
    await ready(desktop);
    const binding=action=>desktop.locator(`[data-rebind="${action}"]`);
    const bindKey=async(action,key)=>{
      await binding(action).click();
      await desktop.keyboard.press(key);
      assert.equal(await binding(action).getAttribute('data-listening'),null);
    };
    await desktop.locator('#home-help').click();
    await checkLayout(desktop);
    await desktop.locator('.binding-caption .bitmap-glyphs').first().waitFor();
    assert.match(await desktop.locator('#menus').evaluate(menu=>getComputedStyle(menu).backgroundImage),/\/menu\/dirt\.png/);
    assert.match(await binding('forward').evaluate(button=>getComputedStyle(button).borderImageSource),/\/menu\/button\.png/);
    assert.equal(await binding('forward').textContent(),'W / ↑');
    await bindKey('forward','i');
    await bindKey('back','i');
    assert.equal(await binding('forward').getAttribute('data-conflict'),'');
    assert.match(await binding('forward').getAttribute('aria-label'),/Also assigned to Move Back/);
    await desktop.screenshot({path:`${screenshots}/conflict.png`});
    await desktop.getByRole('button',{name:'Reset Move Back',exact:true}).click();
    assert.equal(await binding('forward').getAttribute('data-conflict'),null);
    await bindKey('debug','Escape');
    assert.equal(await binding('debug').textContent(),'Unbound');
    assert(await desktop.locator('#controls-menu').isVisible(),'Esc clears a binding without leaving the screen');
    await bindKey('attack','x');
    await bindKey('inventory','j');
    await bindKey('slot2','c');
    await bindKey('perspective','p');
    await binding('pick').click();
    await binding('pick').click({button:'right'});
    assert.equal(await binding('pick').textContent(),'Right Mouse');
    await desktop.getByRole('button',{name:'Reset Pick Block',exact:true}).click();
    await binding('use').click();
    await binding('use').click({button:'left'});
    assert.equal(await binding('use').textContent(),'Left Mouse');
    assert.equal(await binding('use').getAttribute('data-listening'),null,'A click used as a bind is consumed');
    await desktop.locator('#controls-touch').click();
    await desktop.locator('#touch-controls-back').click();
    assert(await desktop.locator('#controls-menu').isVisible(),'Touch settings return to Controls');
    await desktop.keyboard.press('Escape');
    assert(await desktop.locator('#home-menu').isVisible());
    await desktop.reload();
    await desktop.waitForFunction(()=>window.mcViewer,null,{timeout:90_000});
    await desktop.locator('#home-settings').click();
    await desktop.locator('[data-submenu="controls-menu"]').click();
    assert.equal(await binding('forward').textContent(),'I');
    assert.equal(await binding('debug').textContent(),'Unbound');
    assert.equal(await binding('use').textContent(),'Left Mouse');
    await desktop.locator('#controls-back').click();
    assert(await desktop.locator('#settings-menu').isVisible());
    await desktop.locator('#settings-back').click();
    await desktop.locator('#home-samples').click();
    await desktop.locator('#maps [role=option]').first().click();
    await desktop.locator('#enter').click();
    await desktop.waitForFunction(()=>document.body.classList.contains('playing'),null,{timeout:90_000});
    if(!await desktop.evaluate(()=>window.mcViewer.player.locked))await desktop.locator('#world').click();
    await desktop.waitForFunction(()=>window.mcViewer.player.locked);
    await desktop.evaluate(()=>{
      const {player}=window.mcViewer;
      player.stop();player.movement.flying=true;player.position[1]+=8;player.update(0);
      window.controlStart=[...player.position];
    });
    await desktop.keyboard.down('w');
    assert.equal(await desktop.evaluate(()=>window.mcViewer.player.keys.has('KeyW')),false);
    await desktop.keyboard.up('w');
    await desktop.keyboard.down('i');
    await desktop.waitForFunction(()=>{
      const [x,,z]=window.mcViewer.player.position,[sx,,sz]=window.controlStart;
      return Math.hypot(x-sx,z-sz)>.25;
    });
    await desktop.keyboard.up('i');
    assert.equal(await desktop.evaluate(()=>window.mcViewer.player.keys.has('KeyI')),false);
    await desktop.keyboard.press('p');
    assert.equal(await desktop.evaluate(()=>window.mcViewer.player.perspective),1);
    await desktop.keyboard.press('c');
    assert.equal(await desktop.evaluate(()=>window.mcViewer.hud.inventory.selected),1);
    await desktop.mouse.wheel(0,120);
    await desktop.waitForFunction(()=>window.mcViewer.hud.inventory.selected===2);
    const swings=await desktop.evaluate(()=>window.mcViewer.player.model.swingCount);
    await desktop.keyboard.press('x');
    assert.equal(await desktop.evaluate(()=>window.mcViewer.player.model.swingCount),swings+1);
    await desktop.evaluate(()=>{window.inputCalls=[];const {controls}=window.mcViewer;const down=controls.down.bind(controls);controls.down=button=>{window.inputCalls.push(button);down(button);};});
    await desktop.mouse.down({button:'left'});
    await desktop.mouse.up({button:'left'});
    assert.deepEqual(await desktop.evaluate(()=>window.inputCalls),[2],'Remapped primary mouse button invokes Use');
    await desktop.keyboard.press('j');
    await desktop.locator('#inventory-screen').waitFor();
    assert(await desktop.locator('#item-search').evaluate(field=>document.activeElement===field));
    await desktop.keyboard.press('j');
    assert(await desktop.locator('#inventory-screen').isVisible(),'The inventory shortcut can be typed into search');
    await desktop.keyboard.press('Escape');
    await desktop.waitForFunction(()=>window.mcViewer.player.active);
    await desktop.keyboard.press('Escape');
    await desktop.locator('#pause-menu').waitFor();
    await desktop.locator('#pause-settings').click();
    await desktop.locator('[data-submenu="controls-menu"]').click();
    assert(await desktop.evaluate(()=>document.body.classList.contains('pause-background')&&!document.body.classList.contains('dirt-menu')));
    await desktop.locator('#reset-key-bindings').click();
    assert.equal(await binding('forward').textContent(),'W / ↑');
    assert.equal(await binding('inventory').textContent(),'E');
    assert(await desktop.locator('#reset-key-bindings').isDisabled());
    assert.deepEqual(await desktop.evaluate(()=>JSON.parse(localStorage.getItem('viewer-key-bindings'))),{});
    await desktop.locator('#controls-back').click();
    await desktop.locator('#settings-back').click();
    await desktop.locator('#resume').click();
    await desktop.waitForFunction(()=>window.mcViewer.player.active);
    await desktop.keyboard.press('e');
    assert(await desktop.locator('#inventory-screen').isVisible(),'Restoring controls takes effect without reloading');
    await desktop.close();

    const mobile=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
    mobile.on('pageerror',error=>errors.push(error.message));
    await mobile.addInitScript(()=>{
      localStorage.setItem('viewer-language','ja');
      Object.defineProperty(HTMLElement.prototype,'requestFullscreen',{value:()=>Promise.reject(new Error('Fullscreen unavailable')),configurable:true});
    });
    await ready(mobile);
    await mobile.locator('#home-settings').tap();
    await mobile.locator('[data-submenu="controls-menu"]').tap();
    assert.equal(await mobile.locator('#control-bindings').getAttribute('aria-label'),'キー割り当て');
    await checkLayout(mobile);
    await mobile.setViewportSize({width:390,height:844});
    await checkLayout(mobile);
    await mobile.screenshot({path:`${screenshots}/portrait-ja.png`});
    await mobile.locator('#controls-touch').tap();
    await mobile.locator('#touch-menu').waitFor();
    assert.deepEqual(errors,[]);
    console.log('Controls passed: keyboard and mouse bindings, duplicate warnings, unbind, persistence, gameplay input, resets, touch navigation and Japanese layout.');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
