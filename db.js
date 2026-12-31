// song database: built-in songs plus your own changes, saved in this browser
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}};
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
const BASE=RAW.split('\n').map((l,i)=>{const [t,a,y,q,ans,lv]=l.split('|');const n=i%20;return{id:i,t,a,y:+y,q,ans,level:lv||(n<9?'Easy':n<18?'Medium':'Hard')}});
const norm=x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/&/g,'and').replace(/[^\p{L}\p{N}]/gu,'');
const same=(a,b)=>norm(a.t)===norm(b.t)&&norm(a.a)===norm(b.a);
const key=s=>s.a+' - '+s.t;
const allSongs=()=>{const e=read('edits',{});return BASE.map(s=>({...s,...e[s.id]})).concat(read('custom',[])).map(s=>({...s,d:Math.floor(s.y/10)*10}))};
const linkFor=(s,links=read('links',{}))=>links[key(s)]||(BASE[s.id]&&BUILTIN[BASE[s.id].t]?{v:BUILTIN[BASE[s.id].t],s:0}:null);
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
function backup(){return{links:read('links',{}),custom:read('custom',[]),edits:read('edits',{})}}
function restore(data){
  const d=data.links||data.custom||data.edits?data:{links:data}; // also loads the old links-only file
  const links=read('links',{});
  for(const [k,l] of Object.entries(d.links||{}))if(l&&/^[\w-]{11}$/.test(l.v))links[k]={v:l.v,s:+l.s||0};
  write('links',links);
  write('edits',{...read('edits',{}),...(d.edits||{})});
  const c=read('custom',[]);
  for(const s of d.custom||[])if(s&&s.t&&s.a&&+s.y&&!c.some(x=>x.id===s.id||same(x,s)))c.push(s);
  write('custom',c);
}
