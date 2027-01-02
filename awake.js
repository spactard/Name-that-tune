// stop the screen dozing off while a game page is open
(()=>{
  if(!('wakeLock' in navigator))return;
  let lock=null,asking=false;
  async function stayAwake(){
    if(asking||(lock&&!lock.released)||document.visibilityState!=='visible')return;
    asking=true;
    try{lock=await navigator.wakeLock.request('screen')}catch{} // e.g. low battery mode
    asking=false;
  }
  // the lock drops when the page is hidden, and some browsers want a tap first
  document.addEventListener('visibilitychange',stayAwake);
  document.addEventListener('click',stayAwake,true);
  stayAwake();
})();
