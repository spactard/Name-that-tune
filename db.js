// song database: built-in songs plus your own changes, saved in this browser
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}};
const store=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
const SHARED=['links','custom','edits','lyrics'];
const write=(k,v)=>{if(SHARED.includes(k))queue(k,v);return store(k,v)};
const BASE=RAW.split('\n').map((l,i)=>{const [t,a,y,q,ans,lv]=l.split('|');const n=i%20;return{id:i,t,a,y:+y,q,ans,level:lv||(n<9?'Easy':n<18?'Medium':'Hard')}});
const norm=x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/&/g,'and').replace(/[^\p{L}\p{N}]/gu,'');
const same=(a,b)=>norm(a.t)===norm(b.t)&&norm(a.a)===norm(b.a);
const key=s=>s.a+' - '+s.t;
const allSongs=()=>{const e=read('edits',{});return BASE.map(s=>({...s,...e[s.id]})).concat(read('custom',[])).map(s=>({...s,d:Math.floor(s.y/10)*10}))};
const linkFor=(s,links=read('links',{}))=>{if(links[key(s)])return links[key(s)];const b=BASE[s.id],v=b&&(LINKS[key(b)]||BUILTIN[b.t]);return v?{v,s:0}:null};
const videoId=u=>(u.trim().match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/)([\w-]{11})(?![\w-])/)||[])[1];
const LEVELS=['Easy','Medium','Hard'];
// returns an error message, or '' once saved. old is the song being edited, if any
function saveSong(f,old){
  const s={t:f.t.trim(),a:f.a.trim(),y:parseInt(f.y,10),q:(f.q||'').trim(),ans:(f.ans||'').trim(),level:LEVELS.find(l=>l.toLowerCase()===(f.level||'').trim().toLowerCase())||'Medium'};
  if(!s.t||!s.a)return 'Add a song title and artist.';
  if(!(s.y>=1960&&s.y<=2029))return 'The year must be between 1960 and 2029.';
  const url=(f.url||'').trim(),v=url&&videoId(url);
  if(url&&!v)return 'That does not look like a YouTube video link.';
  if(allSongs().some(x=>same(x,s)&&(!old||x.id!==old.id)))return 'That song is already in the database.';
  const links=read('links',{}),was=old&&linkFor(old,links);
  if(old)delete links[key(old)];
  if(v)links[key(s)]={v,s:Math.max(0,parseInt(f.from,10)||0)};else if(was&&f.url===undefined)links[key(s)]=was;
  let ok;
  if(old&&typeof old.id==='number'){const e=read('edits',{});e[old.id]=s;ok=write('edits',e)}
  else{
    const c=read('custom',[]),id=old?old.id:'c'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
    const i=c.findIndex(x=>x.id===id);if(i<0)c.push({id,...s});else c[i]={id,...s};
    ok=write('custom',c);
  }
  return write('links',links)&&ok?'':'This browser would not save. Check it is not in private mode.';
}
function removeSong(s){
  write('custom',read('custom',[]).filter(x=>x.id!==s.id));
  const links=read('links',{});delete links[key(s)];write('links',links);
}
function backup(){return{links:read('links',{}),custom:read('custom',[]),edits:read('edits',{}),lyrics:read('lyrics',{})}}
function restore(data){
  const d=data.links||data.custom||data.edits?data:{links:data}; // also loads the old links-only file
  const links=read('links',{});
  for(const [k,l] of Object.entries(d.links||{}))if(l&&/^[\w-]{11}$/.test(l.v))links[k]={v:l.v,s:+l.s||0};
  write('links',links);
  write('edits',{...read('edits',{}),...(d.edits||{})});
  write('lyrics',{...read('lyrics',{}),...(d.lyrics||{})});
  const c=read('custom',[]);
  for(const s of d.custom||[])if(s&&s.t&&s.a&&+s.y&&!c.some(x=>x.id===s.id||same(x,s)))c.push(s);
  write('custom',c);
}

// --- shared online database (the browser copy still works if it is unavailable) ---
// custom songs are a list, the others are objects: compare them all as objects
const toMap=(k,v)=>k==='custom'?Object.fromEntries(v.map(s=>[s.id,s])):v;
const local=k=>toMap(k,read(k,k==='custom'?[]:{}));
const canon=m=>JSON.stringify(Object.keys(m).sort().map(i=>[i,m[i]]));
let syncStatus='Checking…',syncing=Promise.resolve(),soon;
function queue(k,v){
  const before=local(k),after=toMap(k,v),pending=read('pending',{});
  for(const id in after)if(JSON.stringify(after[id])!==JSON.stringify(before[id]))pending[k+'|'+id]=after[id];
  for(const id in before)if(!(id in after))pending[k+'|'+id]=null;
  store('pending',pending);
  clearTimeout(soon);soon=setTimeout(sync,600);
}
const say=t=>{syncStatus=t;dispatchEvent(new Event('syncstatus'))};
const sync=()=>syncing=syncing.then(runSync).catch(()=>say('Offline. Changes are kept on this device.'));
async function runSync(){
  const code=read('editCode','');
  let problem='';
  // send this device's changes first
  const entries=Object.entries(read('pending',{}));
  if(code)for(let i=0;i<entries.length;i+=200){
    const batch=entries.slice(i,i+200);
    const r=await fetch('/api/db',{method:'POST',headers:{'content-type':'application/json','x-edit-code':encodeURIComponent(code)},body:JSON.stringify(Object.fromEntries(batch))});
    if(!r.ok){problem=r.status===401?'Wrong edit code. Changes are only on this device.':'Could not save online yet.';break}
    const left=read('pending',{});
    for(const [id,v] of batch)if(JSON.stringify(left[id])===JSON.stringify(v))delete left[id];
    store('pending',left);
  }
  const r=await fetch('/api/db',{cache:'no-store'});
  if(!r.ok){say(r.status===501||r.status===404?'Shared database not set up yet. Changes are saved on this device.':'Could not reach the shared database.');return}
  const online=await r.json();
  // first time: keep whatever this device already had, and send it up
  if(!read('syncInit',false)){
    const pending=read('pending',{});
    for(const k of SHARED){const mine=local(k);for(const id in mine)if(!(id in online[k]))pending[k+'|'+id]=mine[id]}
    store('pending',pending);store('syncInit',true);
    if(code&&Object.keys(pending).length)setTimeout(sync,0);
  }
  // lyric cuts were once kept on one device only: send any of those up, once
  if(online.lyrics&&!read('lyricsInit',false)){
    const pending=read('pending',{}),mine=local('lyrics');
    for(const id in mine)if(!(id in online.lyrics))pending['lyrics|'+id]=mine[id];
    store('pending',pending);store('lyricsInit',true);
    if(code&&Object.keys(pending).length)setTimeout(sync,0);
  }
  for(const k of SHARED)online[k]??=local(k);
  const pending=read('pending',{});
  for(const [key,v] of Object.entries(pending)){
    const cut=key.indexOf('|'),k=key.slice(0,cut),id=key.slice(cut+1);
    if(v===null)delete online[k][id];else online[k][id]=v;
  }
  let changed=false;
  for(const k of SHARED)if(canon(online[k])!==canon(local(k))){
    store(k,k==='custom'?Object.keys(online[k]).sort().map(id=>online[k][id]):online[k]);changed=true;
  }
  const waiting=Object.keys(pending).length;
  say(problem||(waiting?(code?'Saving '+waiting+(waiting===1?' change…':' changes…'):waiting+(waiting===1?' change':' changes')+' only on this device. Enter the edit code to share them.'):code?'Connected: changes save online.':'Showing the shared songs. Enter the edit code to make changes.'));
  if(changed)dispatchEvent(new Event('dbchange'));
}
addEventListener('focus',sync);
setInterval(sync,60000);
setTimeout(sync,0);
