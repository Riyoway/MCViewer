self.addEventListener('activate',event=>{
  event.waitUntil(self.clients.claim());
});

// Serve the current deployment online. Large world assets are fetched by the viewer.
self.addEventListener('fetch',event=>{
  if(event.request.mode!=='navigate')return;
  event.respondWith(fetch(event.request).catch(()=>new Response(`<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#262626">
<title>MCViewer is offline</title>
<style>
  body { min-height:100vh; margin:0; display:grid; place-items:center; background:#1c1c1b; color:#f2eee7; font:1rem system-ui,sans-serif; }
  main { margin:2rem; }
  a { color:#b4c889; }
</style>
<main>
  <h1>MCViewer is offline</h1>
  <p>Connect to the internet to load the viewer.</p>
  <a href="./">Try again</a>
</main>
</html>`,{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})));
});
