interface InstallPrompt extends Event {
  prompt(): Promise<unknown>;
}

export function setupInstall(button:HTMLButtonElement){
  let pending:InstallPrompt|undefined;
  window.addEventListener('beforeinstallprompt',event=>{
    event.preventDefault();
    pending=event as InstallPrompt;
    button.hidden=false;
  });
  window.addEventListener('appinstalled',()=>{
    pending=undefined;
    button.hidden=true;
  });
  button.addEventListener('click',()=>{
    const prompt=pending;
    if(!prompt)return;
    pending=undefined;
    button.hidden=true;
    void prompt.prompt().catch(error=>console.warn('Could not open the install prompt',error));
  });
  if(import.meta.env.PROD&&'serviceWorker' in navigator){
    void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`)
      .catch(error=>console.warn('Could not register the app service worker',error));
  }
}
