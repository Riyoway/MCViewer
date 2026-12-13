const config=/* offline build */ null;
const scope=new URL(self.registration.scope);
const indexURL=new URL('index.html',scope).href;
const indexURLs=new Set([indexURL,scope.href]);
const shellPrefix='mcviewer-shell-';
const shellName=shellPrefix+config.version;
const assetCacheName='mcviewer-assets-v1';
const shellFiles=new Set(config.files.map(file=>new URL(file,scope).href));

async function storeAssets(cache,files){
  const urls=[...new Set(files.filter(Boolean).map(file=>new URL(file,config.assetBase).href))]
    .filter(url=>url.startsWith(config.assetBase));
  let next=0;
  await Promise.all(Array.from({length:6},async()=>{
    for(let index=next++;index<urls.length;index=next++){
      const url=urls[index];
      if(await cache.match(url,{ignoreVary:true}))continue;
      const response=await fetch(url,{mode:'cors',credentials:'omit'});
      if(!response.ok)throw new Error('Unable to prepare '+url+' for offline play');
      await cache.put(url,response);
    }
  }));
}

async function prepareAssets(){
  const cache=await caches.open(assetCacheName);
  const marker=new URL('offline/ready',config.assetBase).href;
  if(await cache.match(marker))return;
  const catalogues=['manifest.json','ui/assets.json','weather/assets.json'];
  await storeAssets(cache,catalogues);
  const [manifest,ui,weather]=await Promise.all(catalogues.map(async file=>{
    return (await cache.match(new URL(file,config.assetBase).href,{ignoreVary:true})).json();
  }));
  const sky=Object.values(manifest.worlds).flatMap(({environment})=>
    environment?[environment.sun,environment.moon,environment.clouds]:[]);
  const hud=Object.values(ui.themes).flatMap(theme=>
    [theme.hotbar,theme.selection,theme.legacySelection,theme.crosshair,theme.inventory,theme.scroller,theme.particles,theme.itemsTexture]);
  const precipitation=Object.values(weather.worlds).flatMap(world=>[world.rain,world.snow]);
  await storeAssets(cache,[
    'atlas.png','steve.png','sun.png','moon.png','clouds.png',
    ...sky,...hud,...precipitation,...Object.keys(manifest.worlds).map(id=>id+'-icon.png'),
    manifest.audio.tutorial,...Object.values(manifest.effects).flat(),...Object.values(weather.sounds).flat(),
  ]);
  await cache.put(marker,new Response('ready'));
}

self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const shell=await caches.open(shellName);
    await Promise.all([
      shell.addAll([...shellFiles].map(url=>new Request(url,{cache:'reload'}))),
      prepareAssets(),
    ]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    // Keep one previous build for workers and other hashed files in open tabs.
    const previous=(await caches.keys()).filter(key=>key.startsWith(shellPrefix)&&key!==shellName);
    await Promise.all(previous.slice(0,-1).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});

async function cachedAsset(request){
  const cache=await caches.open(assetCacheName);
  const cached=await cache.match(request.url,{ignoreVary:true});
  if(!cached)return fetch(request);
  const range=request.headers.get('range');
  const match=range?.match(/^bytes=(\d+)-(\d*)$/i);
  if(!match)return cached;
  const body=await cached.blob();
  const start=Number(match[1]),end=match[2]?Math.min(Number(match[2]),body.size-1):body.size-1;
  if(start>end)return new Response(null,{status:416,headers:{'Content-Range':`bytes */${body.size}`}});
  const headers=new Headers({
    'Content-Type':body.type,'Accept-Ranges':'bytes','Content-Length':String(end-start+1),
    'Content-Range':`bytes ${start}-${end}/${body.size}`,
  });
  return new Response(body.slice(start,end+1),{status:206,headers});
}

self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(url.href.startsWith(config.assetBase)){
    event.respondWith(cachedAsset(request));
    return;
  }
  url.search='';
  const file=request.mode==='navigate'&&indexURLs.has(url.href)?indexURL:url.href;
  if(!shellFiles.has(file)&&!file.startsWith(new URL('assets/',scope).href))return;
  event.respondWith((async()=>{
    const shell=await caches.open(shellName);
    return await shell.match(file)??await caches.match(file)??fetch(request);
  })());
});
