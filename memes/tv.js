// the big screen creates the room and is the only thing that moves the game on
let room=read('memeHost',null),state=null,shown='',note='',busy=false;
const opts={mode:'judge',spice:'mixed',rounds:10,timer:45,...read('memeOpts',{})};
let ends=0,buzzed=0; // this screen's idea of when the countdown finishes

async function create(){
  if(busy)return;busy=true;note='Setting up…';draw();
  const r=await api({action:'create'});busy=false;
  if(r.error){note=r.error}else{note='';room=r;store('memeHost',r)}
  poll();draw();
}
function leave(){room=null;state=null;managing=false;note='';store('memeHost',null);draw()}
async function act(action,more={}){
  const r=await api({action,code:room.code,key:room.key,...more});
  note=r.error||'';await poll();draw();
}
const advance=()=>act('advance',{from:state.phase,round:state.round});
async function never(){
  if(busy)return;busy=true;
  const r=await apiWithCode({action:'hide',code:room.code,key:room.key,url:state.meme.url});
  busy=false;note=r.error||'Picture hidden for good.';await poll();draw();
}
async function poll(){
  if(!room)return;
  const s=await api({action:'state',code:room.code});
  if(s.offline)return;
  if(s.error){leave();note=s.error;return draw()}
  ends=s.deadline?s.deadline-s.now+Date.now():0;delete s.now;
  noises(state,s);
  state=s;draw();
  // move on by itself once everyone has done their bit
  const waiting=state.players.filter(p=>state.mode==='vote'||p.id!==state.judge);
  const judged=state.mode==='vote'||state.players.find(p=>p.id===state.judge)?.done;
  const finished=state.phase==='play'?waiting.length&&waiting.every(p=>p.done)
    :state.phase==='pick'?judged&&(state.mode==='judge'||waiting.every(p=>p.done)):false;
  // time up: move on with whatever is in, but never skip a judge who has not picked
  const late=ends&&Date.now()>=ends;
  if(late&&buzzed!==state.deadline){buzzed=state.deadline;sfx.play('buzzer')}
  const timedOut=late&&(state.phase==='play'?state.players.some(p=>p.done):state.phase==='pick'&&judged);
  if((finished||timedOut)&&!busy){busy=true;await advance();busy=false}
}
function noises(was,now){
  if(!was)return;
  const done=s=>s.players.filter(p=>p.done).length;
  if(now.phase!==was.phase||now.round!==was.round){
    const name={play:'round',pick:'cards',result:'reveal',end:'win'}[now.phase];if(name)sfx.play(name);
  }else if(now.players.length>was.players.length)sfx.play('join');
  else if(done(now)>done(was))sfx.play('pop');
}
const sound=()=>button(sfx.muted?'🔇 Sound off':'🔊 Sound on',()=>{sfx.toggle();shown='';draw()});
const timer=()=>ends?el('div',{className:'row'},clock(ends,n=>{if(n>0&&n<=5)sfx.play('tick');if(!n)poll()})):null;
function qr(text){
  const q=new QR.QRCode(-1,QR.level.M);
  // pick the smallest size that fits the address
  for(let size=2;size<12;size++){q.typeNumber=size;q.dataList=[];q.dataCache=null;q.addData(text);try{q.make();break}catch(e){}}
  const n=q.getModuleCount(),ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
  let d='';for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c))d+='M'+c+' '+r+'h1v1h-1z';
  svg.setAttribute('viewBox','0 0 '+n+' '+n);svg.setAttribute('class','qr');path.setAttribute('d',d);svg.append(path);
  return svg;
}
function choice(key,label,list){
  const s=el('select',{id:key,ariaLabel:label},list.map(([v,t])=>el('option',{value:v},t)));
  s.value=opts[key];s.onchange=()=>{opts[key]=s.value;store('memeOpts',opts)};
  return s;
}
const button=(text,onclick,primary,disabled)=>el('button',{className:primary?'primary':'',onclick,disabled:!!disabled},text);
const scores=()=>el('div',{className:'row'},[...state.players].sort((a,b)=>b.score-a.score).map(p=>chip(state.players,p,p.name+' · '+p.score)));
let managing=false;
async function fresh(){
  if(state&&state.phase!=='lobby'&&state.phase!=='end'&&!confirm('Scrap this game and start a new room with a new code? Everyone will need to join again.'))return;
  leave();await create();
}
const newRoom=()=>button('🔄 New room and code',fresh);
// for someone who has gone home or joined twice: tap a name to remove them
const manage=()=>button(managing?'Done removing':'👥 Remove players',()=>{managing=!managing;shown='';draw()});
const removeList=()=>managing?el('div',{className:'row'},state.players.length?state.players.map(p=>button('✖ '+p.name,()=>act('kick',{pid:p.id}))):el('p',{},'Nobody to remove.')):null;
const quit=()=>el('div',{className:'corner top'},button('✖ End game',()=>{if(confirm('End the game now and show the final scores?'))act('finish')}),sound(),newRoom(),manage(),removeList());

function screen(){
  if(!room||!state)return[el('h1',{},'Meme Night'),el('p',{className:'mute'},'Put this screen on the TV, then everyone joins on their phone.'),
    el('div',{className:'row'},button('Create a room',create,true,busy))];
  const name=id=>state.players.find(p=>p.id===id)?.name||'';
  const head=t=>[el('div',{},el('span',{className:'tag'},'Round '+state.round+' of '+state.rounds+(state.judge?' · '+name(state.judge)+' is judging':'')+' · Room '+room.code)),el('h2',{},t)];
  if(state.phase==='lobby'){
    const join=location.origin+'/memes/play.html?c='+room.code;
    return[el('h1',{},'Meme Night'),
      el('div',{className:'lobby'},qr(join),el('div',{className:'stack'},el('p',{},'Scan to join, or go to '+location.host.replace(/^www\./,'')+'/join'),el('p',{},'and enter the code'),el('div',{},el('div',{className:'code'},room.code)))),
      el('div',{className:'row'},state.players.length?state.players.map(p=>chip(state.players,p,p.name)):el('p',{className:'mute'},'Waiting for players…')),
      el('div',{className:'row'},
        choice('mode','Judging',[['judge','Judge picks'],['vote','Everyone votes'],['both','Judge + crowd']]),
        choice('spice','Spice',[['mild','Mild'],['mixed','Mixed'],['filthy','Filthy']]),
        choice('timer','Timer',[['0','No timer'],['30','30 seconds'],['45','45 seconds'],['60','60 seconds'],['90','90 seconds']]),
        choice('rounds','Rounds',[['6','6 rounds'],['10','10 rounds'],['15','15 rounds'],['20','20 rounds']]),
        button(state.players.length<3?'Need '+(3-state.players.length)+' more':'Start game',()=>act('start',opts),true,state.players.length<3),
        state.players.length===2&&button('Start 2-player test',()=>act('start',{...opts,test:true}))),
      removeList(),
      el('div',{className:'row'},manage(),newRoom(),sound(),button('Close this room',leave))];
  }
  const ticks=el('div',{className:'row'},state.players.filter(p=>state.mode==='vote'||state.phase!=='play'||p.id!==state.judge).map(p=>chip(state.players,p,(p.done?'✓ ':'')+p.name,p.done)));
  if(state.phase==='play')return[...head('Play your funniest card'),timer(),el('div',{},picture(state.meme,'big')),ticks,
    el('div',{className:'row'},button('Show the cards now',advance),button('Change the picture',()=>act('picture')),button('🚫 Never show this again',never)),quit()];
  if(state.phase==='pick'){
    const title=state.mode==='vote'?'Vote on your phone':state.mode==='judge'?name(state.judge)+', pick the winner':name(state.judge)+' picks, everyone else votes';
    return[...head(title),timer(),el('div',{className:'split'},picture(state.meme),el('div',{className:'cards'},state.entries.map(e=>el('div',{className:'card'},e.text)))),
      ticks,el('div',{className:'row'},button('Reveal the winner now',advance)),quit()];
  }
  if(state.phase==='result'){
    const list=[...state.entries].sort((a,b)=>b.points-a.points||b.votes-a.votes);
    return[...head('And the winner is…'),el('div',{className:'split'},picture(state.meme),el('div',{className:'cards'},list.map(e=>el('div',{className:'card'+(e.points?' on':'')},e.text,
        el('small',{},e.name+(e.judged?' · 👑 judge’s pick':'')+(state.mode!=='judge'?' · '+e.votes+' vote'+(e.votes===1?'':'s'):'')+(e.points?' · +'+e.points:'')))))),
      scores(),el('div',{className:'row'},button(state.round>=state.rounds?'Final scores':'Next round',advance,true),button('🚫 Never show this picture again',never)),quit()];
  }
  const ranked=[...state.players].sort((a,b)=>b.score-a.score),top=ranked[0]?.score;
  return[el('h1',{},top?'🏆 '+ranked.filter(p=>p.score===top).map(p=>p.name).join(' & ')+' wins!':'Game over'),top&&podium(state.players,ranked.map(p=>({p,place:1+ranked.filter(x=>x.score>p.score).length}))),scores(),el('div',{className:'row'},button('Play again',advance,true),button('Close this room',leave)),
    removeList(),el('div',{className:'row'},manage(),newRoom())];
}
function draw(){
  const now=JSON.stringify([state,note,busy&&!room,!!room]);
  if(now===shown)return;shown=now;
  entering(state?state.phase+state.round:'',state&&(state.phase==='result'||state.phase==='end'));
  $('app').replaceChildren(...screen().filter(Boolean),el('p',{className:'mute'},note));
}
draw();poll();
(function tick(){setTimeout(async()=>{if(!document.hidden&&!busy)await poll();tick()},2000)})();
