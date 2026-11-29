/* Luis Fader Música — instalación como aplicación (PWA) y uso sin conexión. Compartido por las dos páginas.
   Usa la función t() de cada página para los textos. */
(function(){
  const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const btn=document.getElementById('bInstall');let deferred=null;
  if('serviceWorker' in navigator&&location.protocol!=='file:'){
    navigator.serviceWorker.register('sw.js').then(reg=>{
      // guarda también el banco de alta calidad para poder usarlo sin conexión
      const ask=()=>{const w=reg.active||reg.waiting||reg.installing;if(w)w.postMessage({cache:['sonidos/GeneralUser-GS.sf2']})};
      if(reg.active)ask();else navigator.serviceWorker.ready.then(ask);
    }).catch(()=>{});
    navigator.serviceWorker.addEventListener('message',e=>{if(e.data&&e.data.cached&&!localStorage.getItem('lfm-offline')){
      try{localStorage.setItem('lfm-offline','1')}catch(err){}if(typeof toast==='function')toast(t('offlineReady'))}});
  }
  if(!btn)return;
  const show=v=>{btn.hidden=!v};
  show(false);
  if(standalone)return;
  addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;show(true)});
  addEventListener('appinstalled',()=>{deferred=null;show(false);if(typeof toast==='function')toast(t('installed'))});
  if(ios)show(true);
  btn.addEventListener('click',async()=>{
    if(deferred){deferred.prompt();const r=await deferred.userChoice.catch(()=>null);if(r&&r.outcome==='accepted')show(false);deferred=null;return}
    const d=document.getElementById('dlgInstall');if(d)d.showModal();
  });
})();
