let room=read('clubHost',null),state=null,shown='',note='',busy=false,ends=0,buzzed=0,game=read('clubGame',0);
const button=(text,onclick,primary)=>el('button',{className:primary?'primary':'',onclick},text);
async function create(){
  if(busy)return;busy=true;
  const r=await api({action:'create'});busy=false;
  if(r.error)note=r.error;else{note='';room=r;store('clubHost',r)}
  await poll();draw();
}
function leave(){room=null;state=null;note='';managing=false;store('clubHost',null);draw()}
let managing=false,chosen=false;
async function start(){
  const set=game;await act('start',{game:set});
  if(state&&state.phase!=='lobby'){store('clubPlayed',{...read('clubPlayed',{}),[set]:new Date().toLocaleDateString('en-GB',{day:'numeric',month:'short'})});chosen=false}
}
async function fresh(){
  if(state&&state.phase!=='lobby'&&state.phase!=='end'&&!confirm('Scrap this game and start a new room with a new code? Everyone will need to join again.'))return;
  leave();await create();
}
const newRoom=()=>button('🔄 New room and code',fresh);
// for testing, or someone who has gone home: tap a name to remove them
const manage=()=>button(managing?'Done removing':'👥 Remove players',()=>{managing=!managing;shown='';draw()});
const removeList=()=>managing?el('div',{className:'row'},state.players.length?state.players.map(p=>button('✖ '+p.name,()=>act('kick',{pid:p.id}))):el('p',{},'Nobody to remove.')):null;
async function act(action,more={}){
  if(busy)return;busy=true;
  const r=await api({action,code:room.code,key:room.key,...more});
  note=r.error||'';busy=false;await poll();draw();
}
const advance=()=>act('advance',{from:state.phase,n:state.n});
const sound=()=>button(sfx.muted?'🔇 Sound off':'🔊 Sound on',()=>{sfx.toggle();shown='';draw()});
async function poll(){
  if(!room)return;
  const s=await api({action:'state',code:room.code});
  if(s.offline)return;
  if(s.error){leave();note=s.error;return draw()}
  ends=s.deadline?s.deadline-s.now+Date.now():0;delete s.now;
  if(state){
    if(s.phase!==state.phase||s.n!==state.n){const n={ask:'round',reveal:'reveal',end:'win'}[s.phase];if(n)sfx.play(n)}
    else if(s.players.length>state.players.length)sfx.play('join');
    else if(s.players.filter(p=>p.done).length>state.players.filter(p=>p.done).length)sfx.play('pop');
  }
  state=s;draw();
  if(state.phase!=='ask')return;
  const late=Date.now()>=ends+800;
  if(late&&buzzed!==state.deadline){buzzed=state.deadline;sfx.play('buzzer')}
  if(late||state.players.length&&state.players.every(p=>p.done))await advance();
}
function qr(text){
  const q=new QR.QRCode(-1,QR.level.M);
  for(let size=2;size<12;size++){q.typeNumber=size;q.dataList=[];q.dataCache=null;q.addData(text);try{q.make();break}catch(e){}}
  const n=q.getModuleCount(),ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
  let d='';for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c))d+='M'+c+' '+r+'h1v1h-1z';
  svg.setAttribute('viewBox','0 0 '+n+' '+n);svg.setAttribute('class','qr');path.setAttribute('d',d);svg.append(path);
  return svg;
}
const timer=()=>ends?el('div',{className:'row'},clock(ends,n=>{if(n>0&&n<=5)sfx.play('tick');if(!n)setTimeout(poll,900)})):null;
const corner=()=>el('div',{className:'stack'},removeList(),el('div',{className:'row'},manage(),newRoom(),sound()));

function screen(){
  if(!room||!state)return[el('h1',{},'One in a Hundred'),el('p',{},'Put this screen on the TV, then everyone joins on their phone.'),el('div',{className:'row'},button('Create a room',create,true))];
  const P=state.players,standing=P.filter(p=>!p.out);
  if(state.phase==='lobby'){
    // this screen remembers which sets have been played, and starts on one that has not
    const played=read('clubPlayed',{});
    const sets=[...[0,1,2].map(i=>({id:i,name:'Set '+(i+1)})),...state.sets||[]];
    if(!sets.some(x=>x.id===game))game=0;
    if(!chosen&&played[game]){const next=sets.find(x=>!played[x.id]);if(next)game=next.id}
    const pick=el('div',{className:'row sets',role:'group',ariaLabel:'Which set of questions'},sets.map(({id,name})=>el('button',{className:id===game?'on':'',ariaPressed:String(id===game),onclick:()=>{game=id;chosen=true;store('clubGame',id);shown='';draw()}},
      el('b',{},name),el('small',{},played[id]?'Played '+played[id]:'Not played yet'))));
    return[el('h1',{},'One in a Hundred'),
      el('div',{className:'lobby'},qr(location.origin+'/club/play.html?c='+room.code),el('div',{className:'stack'},el('p',{},'Scan to join, or go to '+location.host.replace(/^www\./,'')+'/join'),el('p',{},'and enter the code'),el('div',{},el('div',{className:'code'},room.code)))),
      el('div',{className:'row'},P.length?P.map(p=>chip(P,p,p.name)):el('p',{className:'mute'},'Waiting for players…')),
      pick,el('div',{className:'row'},P.length?button('Start game',start,true):null),corner()];
  }
  const head=el('div',{className:'row'},tag('Question '+state.n+' of '+state.total),tag(standing.length+' still in'));
  const waiting=P.filter(p=>!p.done).length;
  const skip=()=>el('div',{className:'row'},button(waiting?'⏭ Skip the wait ('+waiting+' not answered)':'⏭ Show the answer',advance,!waiting));
  const ticks=el('div',{className:'row'},P.map(p=>{const c=chip(P,p,(p.done?'✓ ':'')+p.name,p.done);if(p.out)c.classList.add('out');return c}));
  const q=state.question;
  // picture questions sit beside the answers so it all fits on the TV
  const lay=(top,rest)=>q.art?[head,el('div',{className:'pics'},questionBox(q),el('div',{},...[top,...rest].filter(Boolean)))]:[head,top,questionBox(q),...rest];
  if(state.phase==='ask')return lay(el('h2',{className:'pct'},'The '+state.pct+'% question'),[
    q.options?el('div',{className:'opts'},q.options.map(o=>el('div',{className:'card'},o))):null,timer(),ticks,skip(),corner()]);
  if(state.phase==='reveal'){
    const fell=r=>r.alive&&!r.ok&&!r.passed,gone=state.results.filter(fell).length,left=state.results.filter(r=>r.alive&&!fell(r)).length;
    const result=r=>{
      const p=P.find(p=>p.id===r.id),c=chip(P,p,p.name+': '+(r.passed?'passed':(r.ok?'✓ ':'✗ ')+(r.value??'no answer')));
      const b=el('button',{className:c.className+(r.passed?'':r.ok?' done':' wrong'),title:'Tap to overrule',onclick:()=>act('overrule',{id:r.id})},...c.childNodes);
      if(!r.alive)b.classList.add('out');if(fell(r))b.classList.add('fell');return b};
    return lay(null,[el('div',{},el('div',{className:'answer'},state.answer)),el('p',{},state.why),
      el('h2',{},gone?gone+' knocked out · '+left+' still in':'Nobody knocked out · '+left+' still in'),
      el('div',{className:'row'},state.results.filter(r=>!fell(r)).map(result)),
      gone?el('div',{className:'row drop'},state.results.filter(fell).map(result)):null,
      el('p',{className:'mute'},'Close enough? Tap a name to change the ruling.'),
      el('div',{className:'row'},button(state.n===state.total?'Final results':'Next question',advance,true)),corner()]);
  }
  const winners=P.filter(p=>p.winner);
  return[el('h1',{},winners.length?'🏆 '+winners.map(p=>p.name).join(' & ')+'!':'Nobody beat the 1%'),
    podium(P,[...P].sort((a,b)=>a.place-b.place).map(p=>({p,place:p.place}))),
    leaderboard(P,state.total),
    el('div',{className:'row'},button('Play again',advance,true)),corner()];
}
function draw(){
  const now=JSON.stringify([state,note,!!room,managing]);
  if(now===shown)return;shown=now;
  entering(state?state.phase+state.n:'',!!state&&state.phase==='end');
  $('app').replaceChildren(...screen().filter(Boolean),el('p',{className:'mute'},note));
}
draw();poll();
(function tick(){setTimeout(async()=>{if(!document.hidden&&!busy)await poll();tick()},1500)})();
