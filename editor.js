const $=id=>document.getElementById(id);
const el=(t,p={},...kids)=>{const e=Object.assign(document.createElement(t),p);e.append(...kids.filter(Boolean));return e};
const COLOURS={1960:'#ff8a8a',1970:'#ffb066',1980:'#ffd66b',1990:'#8ee39a',2000:'#6fe0d6',2010:'#7fc8ff',2020:'#c4a2ff'};
const short=d=>d<2000?String(d).slice(2)+'s':d+'s';
const thumb=v=>'https://i.ytimg.com/vi/'+v+'/mqdefault.jpg';
const clockText=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
let dec=null,limit=60; // dec: null shows the decade tiles, 0 is every song

// the add and edit form. When editing, the link and start time are handled by the player above it
function form(song,done){
  const f=el('form'),fields={};
  const add=(name,label,value,tag='input')=>{const i=el(tag,{placeholder:label});i.setAttribute('aria-label',label);i.value=value??'';fields[name]=i;f.append(i);return i};
  add('t','Song title',song?.t);add('a','Artist',song?.a).setAttribute('list','artists');add('y','Year of release',song?.y).inputMode='numeric';
  const lv=el('select');lv.setAttribute('aria-label','Difficulty');LEVELS.forEach(x=>lv.append(el('option',{textContent:x})));lv.value=song?.level||'Medium';fields.level=lv;f.append(lv);
  add('q','Trivia question',song?.q);add('ans','Answer',song?.ans);
  if(!song){add('url','YouTube link','');add('from','Start at (seconds)','').inputMode='numeric'}
  const msg=el('p',{className:'mute'});
  f.append(el('button',{className:'primary',textContent:song?'Save details':'Add song'}),msg);
  f.onsubmit=e=>{e.preventDefault();
    const data=Object.fromEntries(Object.entries(fields).map(([k,i])=>[k,i.value]));
    const err=saveSong(data,song);
    if(err){msg.textContent=err;return}
    if(!song){f.reset();lv.value='Medium';msg.textContent='Added '+data.t.trim()+'.'}
    draw();done?.();
  };
  if(song&&typeof song.id!=='number'){
    const del=el('button',{type:'button',textContent:'Delete song'});let armed=false;
    del.onclick=()=>{if(!armed){armed=true;del.textContent='Tap again to delete';return}removeSong(song);draw();done?.()};
    f.append(del);
  }
  return f;
}

// --- the player panel ---
let yt=null,player=null,ready=false,stopper=null;
function youtube(){
  return yt??=new Promise((yes,no)=>{
    if(window.YT?.Player)return yes();
    window.onYouTubeIframeAPIReady=yes;
    const s=el('script',{src:'https://www.youtube.com/iframe_api',onerror:()=>{yt=null;no()}});document.head.append(s);
  });
}
function closePlayer(){clearTimeout(stopper);try{player?.destroy()}catch(e){}player=null;ready=false}
$('editor').addEventListener('close',()=>{closePlayer();draw()});

// queue is set in fill-the-gaps mode: one unlinked song after another
function openSong(song,autoplay,queue){
  closePlayer();
  const box=$('editor'),saved=linkFor(song);
  let v=saved?.v||'',from=saved?.s||0,made=0;
  const screen=el('div',{className:'screen'}),msg=el('p',{className:'mute'});msg.setAttribute('role','status');
  const url=el('input',{placeholder:'Paste a YouTube link',value:v?'https://youtu.be/'+v:'',autocomplete:'off'});url.setAttribute('aria-label','YouTube link');
  const at=el('span');
  const changed=()=>!!v&&(v!==saved?.v||from!==(saved?.s||0));
  const play=()=>{if(ready&&v){clearTimeout(stopper);player.loadVideoById({videoId:v,startSeconds:from})}};
  const refresh=()=>{
    at.textContent='Starts at '+clockText(from);save.disabled=!changed();
    playButton.disabled=!v;playButton.textContent='▶ Play 15 seconds';
  };
  async function load(now){
    closePlayer();const turn=++made;
    if(!v){screen.replaceChildren('No video yet');return}
    const holder=el('div');screen.replaceChildren(holder);
    try{await youtube()}catch(e){screen.replaceChildren(el('a',{href:'https://youtu.be/'+v,target:'_blank',rel:'noopener',textContent:'Open on YouTube'}));return}
    if(turn!==made||!box.open||!holder.isConnected)return;
    player=new YT.Player(holder,{videoId:v,playerVars:{start:from,playsinline:1,rel:0},events:{
      onReady:()=>{ready=true;if(now)play()},
      onError:()=>{msg.textContent='That video will not play here. Try another link.'},
      onStateChange:e=>{clearTimeout(stopper);if(e.data===1)stopper=setTimeout(()=>player?.pauseVideo(),15000)}
    }});
  }
  const move=to=>{from=Math.max(0,to);refresh();play()};
  const playButton=el('button',{type:'button',className:'primary',onclick:play});
  const startRow=el('div',{className:'row'},at,
    ...[-2,2,10].map(n=>el('button',{type:'button',textContent:(n>0?'+':'−')+Math.abs(n)+'s',onclick:()=>move(from+n)})),
    el('button',{type:'button',textContent:'Start here',title:'Use the time the video is at now',onclick:()=>{if(ready)move(Math.floor(player.getCurrentTime()))}}));
  url.oninput=()=>{
    const id=videoId(url.value);msg.textContent=url.value&&!id?'That does not look like a YouTube video link.':'';
    if(id&&id!==v){v=id;from=0;refresh();load(false)}
  };
  const next=()=>{const rest=queue.slice(1);if(rest.length)openSong(rest[0],false,rest);else box.close()};
  const save=el('button',{type:'button',className:'primary',textContent:queue?'Save and next':'Save link and start',onclick:()=>{
    const links=read('links',{});links[key(song)]={v,s:from};
    if(!write('links',links)){msg.textContent='This browser would not save. Check it is not in private mode.';return}
    if(queue)return next();
    openSong(song);$('editor').querySelector('[role=status]').textContent='Saved.';
  }});
  const search=el('button',{type:'button',textContent:'🔍 Search YouTube',onclick:()=>open('https://www.youtube.com/results?search_query='+encodeURIComponent(song.a+' '+song.t+' official audio'),'_blank','noopener')});
  const details=el('details',{},el('summary',{textContent:'Edit song details'}));
  details.ontoggle=()=>{if(details.open&&details.children.length===1)details.append(form(song,()=>box.close()))};
  box.replaceChildren(el('div',{className:'box'},
    el('div',{className:'head'},el('div',{},el('h1',{textContent:song.t}),el('p',{className:'mute',textContent:song.a+' · '+song.y+' · '+song.level+(queue?' · '+queue.length+' to go':'')})),
      el('button',{type:'button',textContent:'✕',ariaLabel:'Close',onclick:()=>box.close()})),
    screen,playButton,startRow,el('div',{className:'row'},url,search),msg,
    el('div',{className:'row'},save,queue?el('button',{type:'button',textContent:'Skip',onclick:next}):null),
    queue?null:details));
  if(!box.open)box.showModal();
  refresh();load(autoplay);
}

// --- the tiles and cards ---
function card(s,l){
  const art=l?el('img',{className:'art',src:thumb(l.v),alt:'',loading:'lazy'}):el('span',{className:'art',textContent:'+ Add link'});
  const main=el('button',{type:'button',onclick:()=>openSong(s)},art,
    el('span',{className:'info'},el('b',{textContent:s.t}),el('span',{textContent:s.a+' · '+s.y}),el('span',{className:'badge',textContent:(l?'✓ Ready':'● Needs link')+' · '+s.level})));
  return el('div',{className:'song'+(l?'':' empty')},main,l?el('button',{type:'button',className:'play',textContent:'▶',ariaLabel:'Play '+s.t,onclick:()=>openSong(s,true)}):null);
}
const sortName=s=>norm(s.a.replace(/^The /i,''));
let gaps=[];
function draw(){
  let names=$('artists');if(!names){names=el('datalist',{id:'artists'});document.body.append(names)}
  const links=read('links',{}),songs=allSongs().map(s=>({s,l:linkFor(s,links)})),text=norm($('q').value),show=$('show').value,az=$('sort').value==='az';
  names.replaceChildren(...[...new Set(songs.map(x=>x.s.a))].sort().map(a=>el('option',{value:a})));
  $('count').textContent=songs.length+' songs, '+songs.filter(x=>x.l).length+' ready to play.';
  const tiles=dec===null&&!text;
  $('tiles').hidden=!tiles;$('tools').hidden=tiles;$('back').hidden=dec===null;
  const inside=songs.filter(({s})=>(!dec||s.d===dec)&&(!text||norm(s.t).includes(text)||norm(s.a).includes(text)));
  gaps=inside.filter(x=>!x.l).map(x=>x.s).sort((a,b)=>a.y-b.y||sortName(a).localeCompare(sortName(b)));
  $('fill').hidden=!gaps.length;$('fill').textContent='🧩 Fill the gaps ('+gaps.length+' need a link)';
  if(tiles){
    $('tiles').replaceChildren(...[0,...Object.keys(COLOURS).map(Number)].map(d=>{
      const set=songs.filter(x=>!d||x.s.d===d),have=set.filter(x=>x.l).length,fill=el('i');
      fill.style.width=(set.length?100*have/set.length:0)+'%';
      const t=el('button',{type:'button',className:'tile',onclick:()=>{dec=d;limit=60;draw()}},el('b',{textContent:d?short(d):'All'}),el('small',{textContent:set.length+' songs · '+have+' ready'}),el('span',{className:'bar'},fill));
      t.style.setProperty('--c',d?COLOURS[d]:'#f1eef8');return t;
    }));
    $('list').replaceChildren();$('more').hidden=true;return;
  }
  const found=inside.filter(x=>!show||!!x.l===(show==='linked')).sort((a,b)=>az?sortName(a.s).localeCompare(sortName(b.s))||a.s.y-b.s.y:a.s.y-b.s.y||sortName(a.s).localeCompare(sortName(b.s)));
  let group=null;const out=[];
  for(const {s,l} of found.slice(0,limit)){
    const first=sortName(s).charAt(0).toUpperCase(),g=az?(/[A-Z]/.test(first)?first:'0–9'):String(s.y);
    if(g!==group){group=g;const h=el('h2',{className:'group',textContent:g});if(dec)h.style.color=COLOURS[dec];out.push(h)}
    out.push(card(s,l));
  }
  if(!found.length)out.push(el('p',{className:'mute',textContent:'No songs match.'}));
  $('list').replaceChildren(...out);
  $('more').hidden=found.length<=limit;
}
$('addForm').append(form());
['q','show','sort'].forEach(id=>$(id).oninput=()=>{limit=60;draw()});
$('back').onclick=()=>{dec=null;$('q').value='';$('show').value='';draw();scrollTo(0,0)};
$('fill').onclick=()=>{if(gaps.length)openSong(gaps[0],false,gaps.slice())};
$('more').onclick=()=>{limit+=60;draw()};
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>document.querySelectorAll('[data-tab]').forEach(t=>{
  t.setAttribute('aria-selected',t===b);$('tab-'+t.dataset.tab).hidden=t!==b;
}));
$('bulkGo').onclick=()=>{
  let added=0;const failed=[],why=[];
  $('bulk').value.split('\n').filter(l=>l.trim()).forEach(line=>{
    const [t='',a='',y='',q='',ans='',url='',level='']=line.split(line.includes('\t')?'\t':'|').map(x=>x.trim());
    const err=saveSong({t,a,y,q,ans,url,level});
    if(err){failed.push(line);why.push((t||line)+': '+err)}else added++;
  });
  $('bulk').value=failed.join('\n');
  $('bulkMsg').textContent='Added '+added+'.'+(why.length?' Not added: '+why.join(' '):'');
  draw();
};
$('export').onclick=()=>{
  const a=el('a',{href:URL.createObjectURL(new Blob([JSON.stringify(backup(),null,1)],{type:'application/json'})),download:'music-game-backup.json'});a.click();
};
$('import').onchange=async e=>{
  try{restore(JSON.parse(await e.target.files[0].text()));$('backupMsg').textContent='Backup loaded.';draw()}
  catch(err){$('backupMsg').textContent='Could not read that file.'}
  e.target.value='';
};
addEventListener('storage',draw);
// the open panel is left alone when the shared songs arrive
addEventListener('dbchange',()=>{if(!$('editor').open)draw()});
addEventListener('syncstatus',()=>$('syncMsg').textContent=syncStatus);
$('code').value=read('editCode','');
$('connect').onclick=()=>{store('editCode',$('code').value.trim());sync()};
draw();
