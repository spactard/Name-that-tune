// Finish the Lyric test page. Full lyrics are only held while choosing; just the chosen line is saved.
const $=id=>document.getElementById(id);
let mode='set',player=null,ready=false,watch=null;
let song=null,versions=[],v=0,cut=null,current=null,used=[];
const saved=()=>read('lyrics',{});
const linked=()=>allSongs().filter(s=>linkFor(s));
const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');

window.onYouTubeIframeAPIReady=()=>{
  player=new YT.Player('player',{playerVars:{playsinline:1,rel:0},events:{
    onReady:()=>{ready=true},
    onError:()=>{stop();$('msg').textContent=$('prompt').textContent='This video will not play here. Pick another song.'}
  }});
};
const tag=document.createElement('script');tag.src='https://www.youtube.com/iframe_api';document.head.append(tag);

function stop(){clearInterval(watch);$('cover').classList.remove('spin');if(ready)player.pauseVideo()}
// play part of the song, then stop on the dot
function play(from,to,done){
  if(!ready||!song)return;
  stop();$('cover').classList.add('spin');
  player.loadVideoById({videoId:linkFor(song).v,startSeconds:Math.max(0,from)});
  if(to==null)return;
  watch=setInterval(()=>{
    if(player.getPlayerState()===1&&player.getCurrentTime()>=to){stop();done&&done()}
  },50);
}
const lead=()=>cut.start??cut.at-12;

function list(){
  const text=norm($('q').value),have=saved(),was=$('song').value;
  $('song').replaceChildren(...linked().filter(s=>!text||norm(s.t+s.a).includes(text))
    .sort((a,b)=>a.a.localeCompare(b.a))
    .map(s=>new Option((have[key(s)]?'✅ ':'')+s.t+' · '+s.a,key(s))));
  $('song').value=was;
  const n=Object.keys(have).length;
  $('tabPlay').textContent='2 · Test round ('+n+')';
  $('artists').replaceChildren(...[...new Set(linked().map(s=>s.a))].sort().map(a=>new Option(a)));
}
function choose(){
  song=linked().find(s=>key(s)===$('song').value)||null;
  stop();versions=[];$('lines').replaceChildren();$('other').hidden=true;$('msg').textContent='';
  if(!song){$('edit').hidden=true;return}
  const had=saved()[key(song)];
  cut=had?{...had}:{start:null,at:null,end:null,line:''};
  $('edit').hidden=false;$('cover').hidden=true; // uncovered, so you can scrub it
  showCut();
}
// times are typed as 65.5 or 1:05.5
const stamp=t=>t==null?'':Math.floor(t/60)+':'+(t%60).toFixed(1).padStart(4,'0');
function seconds(text){
  const m=text.trim().replace(',','.').match(/^(?:(\d+):)?(\d+(?:\.\d+)?)$/);
  return m?(+m[1]||0)*60+ +m[2]:null;
}
function setTime(which,t){
  cut[which]=t;
  if(which==='at'&&t!=null){if(cut.end==null||cut.end<=t)cut.end=t+6;if(cut.start!=null&&cut.start>=t)cut.start=null}
  showCut();
}
function showCut(){
  $('line').value=cut.line;
  $('tStart').value=stamp(cut.start);$('tAt').value=stamp(cut.at);$('tEnd').value=stamp(cut.end);
  $('times').textContent=cut.at==null?'No cut-off yet. Tap a line above, or set one here.':cut.start==null?'With no start time, the clip begins 12 seconds before the cut-off.':'';
  for(const id of ['test','testAnswer','save'])$(id).disabled=cut.at==null;
  document.querySelectorAll('[data-nudge]').forEach(b=>b.disabled=cut.at==null);
  $('remove').hidden=!saved()[key(song)];
}
const parse=text=>text.split('\n').map(l=>{const m=l.match(/^\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)$/);return m&&{at:+m[1]*60+ +m[2],text:m[3].trim()}}).filter(Boolean);
function showLines(){
  const all=parse(versions[v].syncedLyrics);
  $('lines').replaceChildren(...all.map((l,i)=>{
    if(!l.text)return '';
    const b=document.createElement('button'),t=document.createElement('b'),x=document.createElement('span');
    t.textContent=clock(l.at);x.textContent=l.text;b.append(t,x);
    b.onclick=()=>{
      $('lines').querySelectorAll('.on').forEach(o=>o.classList.remove('on'));b.classList.add('on');
      const next=all[i+1];
      cut={start:cut.start!=null&&cut.start<l.at?cut.start:null,at:l.at,end:next?next.at:l.at+6,line:l.text};showCut();
      $('edit').scrollIntoView({behavior:'smooth'});
    };
    return b;
  }));
  $('msg').textContent='Tap the line to hide. Version '+(v+1)+' of '+versions.length+'. Choruses work best.';
  $('other').hidden=versions.length<2;
}
$('get').onclick=async()=>{
  if(!song){$('msg').textContent='Pick a song first.';return}
  const asked=song;$('msg').textContent='Looking…';
  const q=new URLSearchParams({track_name:asked.t.replace(/\(.*?\)/g,'').trim(),artist_name:asked.a.split(/ ft\. | and |,| & /)[0]});
  try{
    const r=await fetch('https://lrclib.net/api/search?'+q);if(!r.ok)throw 0;
    const found=(await r.json()).filter(x=>x.syncedLyrics);
    if(asked!==song)return;
    // closest running time to the linked video first, if the video has told us its length
    const length=ready&&player.getVideoData?.().video_id===linkFor(song).v?player.getDuration():0;
    versions=length?found.sort((a,b)=>Math.abs(a.duration-length)-Math.abs(b.duration-length)):found;v=0;
    if(versions.length)showLines();else $('msg').textContent='No timed lines for this one. Mark it by hand below.';
  }catch(e){$('msg').textContent='Could not reach LRCLIB. Try again, or mark it by hand below.'}
};
$('other').onclick=()=>{v=(v+1)%versions.length;showLines()};
$('q').oninput=list;
$('song').onchange=()=>{choose();if(song&&ready)player.cueVideoById(linkFor(song).v)};
$('line').oninput=()=>{cut.line=$('line').value};
document.querySelectorAll('[data-nudge]').forEach(b=>b.onclick=()=>{const d=+b.dataset.nudge;cut.at=Math.max(0,cut.at+d);cut.end=Math.max(cut.at+1,cut.end+d);showCut()});
for(const [id,which] of [['tStart','start'],['tAt','at'],['tEnd','end']])$(id).onchange=()=>{
  const text=$(id).value,t=seconds(text);
  if(text.trim()&&t==null){showCut();$('times').textContent='Type a time like 65.5 or 1:05.5';return}
  setTime(which,t);
};
document.querySelectorAll('[data-now]').forEach(b=>b.onclick=()=>{if(ready&&song){const t=Math.round(player.getCurrentTime()*10)/10;stop();setTime(b.dataset.now,t)}});
setInterval(()=>{if(ready&&song&&mode==='set')$('now').textContent='Video time '+stamp(player.getCurrentTime()||0)},200);
$('test').onclick=()=>play(lead(),cut.at);
$('testAnswer').onclick=()=>play(cut.at,cut.end+.5);
$('save').onclick=()=>{
  if(cut.start!=null&&cut.start>=cut.at){$('times').textContent='The clip must start before the cut-off.';return}
  if(cut.end==null||cut.end<=cut.at)cut.end=cut.at+6;
  if(!cut.line.trim()){$('times').textContent='Type the missing line first.';return}
  const all=saved();all[key(song)]={start:cut.start??null,at:cut.at,end:cut.end,line:cut.line.trim()};
  if(!write('lyrics',all)){$('times').textContent='This browser would not save.';return}
  stop();list();showCut();$('times').textContent='Saved. It is in your test round.';
};
$('remove').onclick=()=>{const all=saved();delete all[key(song)];write('lyrics',all);list();showCut()};

// test round
const ready2=()=>linked().filter(s=>saved()[key(s)]);
function next(){
  const all=ready2();
  if(!all.length){$('prompt').textContent='Set up a song or two first';return}
  let left=all.filter(s=>!used.includes(key(s)));
  if(!left.length){used=[];left=all}
  song=current=left[Math.floor(Math.random()*left.length)];used.push(key(song));cut=saved()[key(song)];
  $('chip').hidden=false;$('chip').textContent=D[(song.d-1960)/10];$('chip').style.background=C[(song.d-1960)/10];
  $('title').textContent=song.t+' · '+song.a;
  $('count').textContent='Song '+used.length+' of '+all.length;
  clip();
}
function clip(){
  if(!current)return;
  $('answer').hidden=true;$('cover').hidden=false;$('prompt').textContent='🎧 Listen…';
  play(lead(),cut.at,()=>{$('prompt').textContent='🎤 What comes next?'});
}
$('next').onclick=next;
$('replay').onclick=clip;
$('reveal').onclick=()=>{
  if(!current)return;
  $('prompt').textContent='The line was…';$('answer').textContent='“'+cut.line+'”';$('answer').hidden=false;
  play(cut.at,cut.end+.5);
};
function tab(to){
  mode=to;stop();song=current=null;
  $('setup').hidden=to!=='set';$('round').hidden=$('playBar').hidden=to!=='play';$('edit').hidden=true;$('cover').hidden=false;$('videoBox').hidden=false;
  $('tabSet').className=to==='set'?'on':'';$('tabPlay').className=to==='play'?'on':'';
  if(to==='set'){$('song').value='';$('lines').replaceChildren();$('msg').textContent='';$('other').hidden=true;list()}
  else{$('prompt').textContent=ready2().length?'Ready?':'Set up a song or two first';$('title').textContent='';$('chip').hidden=$('answer').hidden=true;$('count').textContent=ready2().length+' songs ready'}
}
$('tabSet').onclick=()=>tab('set');$('tabPlay').onclick=()=>tab('play');
addEventListener('dbchange',list);
const showSync=()=>{$('sync').textContent=syncStatus};
addEventListener('syncstatus',showSync);showSync();
tab('set');
