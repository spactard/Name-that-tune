let songs=allSongs();
const $=id=>document.getElementById(id);
let shown=false,used=read('used',[]),song=null,player=null,ready=false,watch=null,thinking=null,playing=false,ctx=null;
const link=s=>linkFor(s);
const decades=[1960,1970,1980,1990,2000,2010,2020];
const pool=d=>songs.filter(s=>s.d===d&&!used.includes(s.id)&&($('all').checked||link(s)));
const state=()=>read('board',{S:null,hist:[]});

function drawGame(){
  const {S,hist}=state();
  $('setup').hidden=!!S;
  const over=S&&S.winner!==null;
  $('scoring').hidden=!S;
  let sq;
  if(!S)$('turn').textContent='No game yet.';
  else if(over)$('turn').textContent=S.players[S.winner].name+' wins!';
  else{
    const p=S.players[S.turn];sq=squares[p.pos];
    $('turn').textContent=showdown(S)?'Final showdown! '+p.name+' needs artist AND song to win':p.name+"'s turn: "+(sq?D[sq[0]]+' or '+D[sq[1]]:'free choice');
  }
  if(S){
    const move=(n,fn)=>{const b=document.createElement('button');b.innerHTML='<b>'+n+'</b><small>'+['missed','one right','both','+ trivia'][n]+'</small>';b.onclick=fn;return b};
    const btn=(text,fn)=>{const b=document.createElement('button');b.textContent=text;b.onclick=fn;return b};
    const last=(n,label)=>{const b=btn(label,()=>act(S.turn,n,true));b.className=n?'win':'';return b};
    $('moves').replaceChildren(...(over?[]:showdown(S)?[last(0,'Not this time'),last(2,'🏆 Got both: they win!')]:[0,1,2,3].map(n=>move(n,()=>act(S.turn,n,true)))));
    $('steals').replaceChildren(...(over?[]:S.players.map((p,i)=>i===S.turn?null:btn('Steal: '+p.name,()=>act(i,1,false))).filter(Boolean)));
    $('undo').disabled=!hist.length;
  }
  $('decades').replaceChildren(...decades.map((d,i)=>{const b=document.createElement('button');b.textContent=D[i];b.style.background=C[i];b.style.color='#14121d';if(sq&&!sq.includes(i))b.style.filter='brightness(.45)';b.disabled=!pool(d).length;if(sq&&sq.includes(i))b.className='turn';b.onclick=()=>pick(d);return b}));
  $('left').textContent=songs.filter(s=>!used.includes(s.id)&&($('all').checked||link(s))).length+' songs left to draw';
  $('count').textContent=songs.filter(link).length+' of '+songs.length+' songs have a YouTube link.';
}
function act(who,n,endTurn){
  const {S,hist}=state();
  hist.push(JSON.stringify(S));
  applyMove(S,who,n,endTurn);
  if(S.winner!==null)fanfare();
  write('board',{S,hist});
  if(endTurn&&song){stop();song=null;$('card').hidden=true}
  drawGame();
}
$('undo').onclick=()=>{const {hist}=state();if(hist.length){const S=JSON.parse(hist.pop());write('board',{S,hist});drawGame()}};
$('start').onclick=()=>{
  const n=$('names').value.split(',').map(x=>x.trim().slice(0,14)).filter(Boolean).slice(0,6);
  if(n.length<2){$('turn').textContent='Enter at least two names.';return}
  write('board',{S:{turn:0,winner:null,players:n.map((name,i)=>({name,icon:START[i],pos:0}))},hist:[]});drawGame();
};
addEventListener('storage',()=>{songs=allSongs();drawGame()});
addEventListener('dbchange',()=>{songs=allSongs();drawGame()});

// YouTube player
window.onYouTubeIframeAPIReady=()=>{
  player=new YT.Player('player',{playerVars:{playsinline:1,rel:0},events:{
    onReady:()=>{ready=true;cue()},
    onStateChange:e=>{if(e.data===YT.PlayerState.PLAYING&&playing)follow()},
    onError:()=>{stop();$('msg').textContent='This video will not play here. Paste a different link below.'}
  }});
};
const tag=document.createElement('script');tag.src='https://www.youtube.com/iframe_api';
tag.onerror=()=>{$('msg').textContent='YouTube did not load. Check the connection.'};
document.head.append(tag);

function cue(){
  if(!ready||!song)return;
  const l=link(song);
  if(l)player.cueVideoById({videoId:l.v,startSeconds:l.s||0});else player.stopVideo();
}
function follow(){
  clearInterval(watch);
  const from=link(song).s||0;
  watch=setInterval(()=>{
    const done=player.getCurrentTime()-from;
    $('clock').textContent=Math.max(0,Math.ceil(15-done));
    if(done>=15){stop();$('clock').textContent='Stop!'}
  },100);
}
function stop(){
  playing=false;clearInterval(watch);clearInterval(thinking);thinking=null;
  if(ready)player.pauseVideo();
  $('clock').textContent='15';$('play').textContent='Play 15 seconds';$('think').textContent='15s thinking time';
}
$('play').onclick=()=>{
  if(playing){stop();return}
  const l=song&&link(song);
  if(!ready){$('msg').textContent='The YouTube player is not ready yet.';return}
  if(!l){$('msg').textContent='No link yet. Add one below.';return}
  stop();playing=true;$('play').textContent='Stop';
  player.loadVideoById({videoId:l.v,startSeconds:l.s||0});
};
// pressing play inside the video still stops after 15 seconds
setInterval(()=>{if(ready&&song&&!playing&&link(song)&&player.getPlayerState?.()===1){playing=true;$('play').textContent='Stop';follow()}},200);

$('think').onclick=()=>{
  const was=thinking;stop();if(was)return;
  try{ctx=ctx||new AudioContext();ctx.resume()}catch(e){}
  const end=Date.now()+15000;$('think').textContent='Cancel timer';
  thinking=setInterval(()=>{
    const left=Math.max(0,Math.ceil((end-Date.now())/1000));$('clock').textContent=left||'Time!';
    if(!left){clearInterval(thinking);thinking=null;$('think').textContent='Restart thinking time';
      if(ctx){const o=ctx.createOscillator();o.frequency.value=880;o.connect(ctx.destination);o.start();o.stop(ctx.currentTime+.8)}}
  },100);
};

$('watch').onclick=()=>stop();
function pick(d){
  const p=pool(d);if(!p.length)return;
  stop();
  song=p[Math.floor(Math.random()*p.length)];used.push(song.id);write('used',used);
  $('card').hidden=false;
  $('meta').textContent=d+'s · '+song.level+' · released '+song.y;
  $('title').textContent=song.t;$('artist').textContent=song.a;
  $('q').textContent=song.q||'No trivia question for this song yet.';$('a').firstChild.textContent=song.ans;
  $('q').hidden=$('showA').hidden=$('a').hidden=true;$('showQ').hidden=false;
  showLink();shown=false;
  if(tv)conceal(true);else{$('reveal').hidden=false;$('reveal').textContent='Show song on the TV board'}
  cue();drawGame();
}
function showLink(){
  const l=link(song);
  $('startRow').hidden=!l;
  if(l)$('startAt').textContent='Clip starts at '+Math.floor((l.s||0)/60)+':'+String((l.s||0)%60).padStart(2,'0');
  $('msg').textContent=l?'':'No link yet. Add one below.';
  $('url').value=l?'https://youtu.be/'+l.v:'';$('from').value=l?l.s||0:0;
  $('search').href='https://www.youtube.com/results?search_query='+encodeURIComponent(song.a+' '+song.t+' official audio');
}
// move where this song's clip begins, and remember it
document.querySelectorAll('[data-shift]').forEach(b=>b.onclick=()=>{
  const l=song&&link(song);if(!l)return;
  const from=Math.max(0,(l.s||0)+ +b.dataset.shift),again=playing;
  const links=read('links',{});links[key(song)]={v:l.v,s:from};write('links',links);
  stop();showLink();
  if(again)$('play').click();else cue();
});
$('saveLink').onclick=()=>{
  const v=videoId($('url').value);
  if(!v){$('msg').textContent='That does not look like a YouTube video link.';return}
  const links=read('links',{});links[key(song)]={v,s:Math.max(0,parseInt($('from').value,10)||0)};write('links',links);
  stop();cue();drawGame();showLink();$('msg').textContent='Saved.';
};
$('showQ').onclick=()=>{$('q').hidden=$('showA').hidden=false;$('showQ').hidden=true};
$('showA').onclick=()=>{$('a').hidden=false;$('showA').hidden=true};
$('all').onchange=drawGame;
// one-screen mode: the song stays hidden until it is revealed
const tv=new URLSearchParams(location.search).has('tv');
function conceal(hide){
  shown=!hide;
  $('cover').hidden=!hide;$('reveal').hidden=$('peek').hidden=!hide;
  $('title').hidden=$('artist').hidden=hide;
  $('meta').textContent=hide?song.d+'s':song.d+'s · '+song.level+' · released '+song.y;
}
$('reveal').onclick=()=>{if(tv)conceal(false);else{shown=true;$('reveal').hidden=true}};
$('peek').onclick=()=>{$('cover').hidden=!$('cover').hidden};
$('skip').onclick=()=>{const d=song.d;if(pool(d).length)pick(d);else{stop();$('msg').textContent='No other songs left in this decade.'}};
if(tv){
  document.body.classList.add('tv');$('full').hidden=false;
  $('full').onclick=()=>parent.document.documentElement.requestFullscreen?.().catch(()=>{});
}
const twoTap=(id,fn)=>{let armed=false;const label=$(id).textContent;$(id).onclick=()=>{
  if(!armed){armed=true;$(id).textContent='Tap again';setTimeout(()=>{armed=false;$(id).textContent=label},3000);return}
  armed=false;$(id).textContent=label;fn()}};
twoTap('reset',()=>{used=[];write('used',used);drawGame()});
twoTap('end',()=>{write('board',{S:null,hist:[]});drawGame()});
drawGame();

// tell the board what to show in the middle
let sent;
const publish=()=>{
  // once the song is revealed, offer the whole video
  const full=song&&shown&&link(song);
  $('watch').hidden=!full;
  if(full)$('watch').href='https://www.youtube.com/watch?v='+full.v+(full.s?'&t='+full.s:'');
  const v=song?{d:(song.d-1960)/10,label:playing?'Listen':thinking?'Thinking time':'',clock:playing||thinking?$('clock').textContent:'',
    song:shown?{t:song.t,a:song.a,y:song.y}:null,q:$('q').hidden?'':$('q').textContent,ans:$('a').hidden?'':$('a').textContent}:null;
  const text=JSON.stringify(v);
  if(text!==sent){sent=text;write('stage',v)}
};
setInterval(publish,200);publish();
