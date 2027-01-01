const asked=(new URLSearchParams(location.search).get('c')||'').toUpperCase();
let me=read('clubPlayer',null),state=null,shown='',note='',busy=false,ends=0,typed={code:asked,name:read('memeName',''),answer:''};
if(me&&asked&&me.code!==asked)me=null;
const button=(text,onclick,primary)=>el('button',{className:primary?'primary':'',onclick},text);
async function join(e){
  e.preventDefault();if(busy)return;busy=true;
  const code=typed.code.trim().toUpperCase(),r=await api({action:'join',code,name:typed.name});busy=false;
  if(r.error)note=r.error;else{note='';me={code,...r};store('clubPlayer',me);store('memeName',typed.name)}
  await poll();draw();
}
async function act(action,more){
  if(busy)return;busy=true;
  const r=await api({action,code:me.code,id:me.id,secret:me.secret,...more});
  note=r.error||'';if(!r.error)sfx.play('pop');busy=false;await poll();draw();
}
const send=value=>act('answer',{value,n:state.n});
function leave(){me=null;state=null;store('clubPlayer',null);draw()}
async function poll(){
  if(!me)return;
  const s=await api({action:'state',code:me.code,id:me.id,secret:me.secret});
  if(s.offline)return;
  if(s.error){note=s.error==='gone'?'Please join again.':s.error;return leave()}
  ends=s.deadline?s.deadline-s.now+Date.now():0;delete s.now;
  if(state&&(s.phase!==state.phase||s.n!==state.n)){note='';typed.answer='';if(s.phase==='ask')navigator.vibrate?.(120)}
  state=s;draw();
}
const timer=()=>ends?el('div',{className:'row'},clock(ends,n=>{if(n>0&&n<=5)navigator.vibrate?.(40)})):null;
function screen(){
  if(!me||!state){
    const field=(key,placeholder,max)=>el('input',{id:key,value:typed[key],placeholder,maxLength:max,autocomplete:'off',required:true,oninput:e=>{typed[key]=e.target.value}});
    return[el('h1',{},'One in a Hundred'),el('form',{className:'stack',onsubmit:join},field('code','Room code',4),field('name','Your name',14),el('button',{className:'primary'},'Join'))];
  }
  const mine=state.me,self=state.players.find(p=>p.id===mine.id);
  const top=el('div',{className:'row'},chip(state.players,self,self.name),tag(self.cashed?'Took £1,000':self.out?'Out: playing for pride':self.passed?'Pass used':'£1,000 at stake'));
  if(state.phase==='lobby')return[top,el('h2',{},'You’re in!'),el('p',{},'Waiting for the game to start.'),button('Leave',leave)];
  if(state.phase==='end')return[top,el('h2',{},self.winner?'🏆 You beat the 1%!':'Game over'),el('p',{},'You win '+money(self.prize)+' and got '+self.right+' of '+state.total+' right.')];
  if(state.phase==='offer')return[top,timer(),...mine.offered?[el('h2',{},'Take £1,000 and run?'),button('Take the money',()=>act('cash',{take:true})),button('Play on',()=>act('cash',{take:false}),true)]:[el('h2',{},'Waiting…')]];
  const q=state.question;
  if(state.phase==='reveal'){
    const r=state.results.find(r=>r.id===mine.id);
    return[top,el('h2',{},!r?'Watch the screen':r.passed?'You passed':r.ok?'✅ Correct!':'❌ Wrong'),el('div',{},el('div',{className:'answer'},state.answer)),el('p',{},state.why)];
  }
  const head=el('h2',{className:'pct'},'The '+state.pct+'% question');
  if(mine.answered!==null)return[top,head,questionBox(q),el('h2',{},'Locked in ✓'),el('p',{},mine.answered)];
  let form;
  if(q.options)form=el('div',{className:'stack'},q.options.map(o=>el('button',{className:'card',onclick:()=>send(o)},o)));
  else form=el('form',{className:'stack',onsubmit:e=>{e.preventDefault();send(typed.answer)}},
    el('input',{id:'answer',value:typed.answer,placeholder:'Your answer',maxLength:40,autocomplete:'off',ariaLabel:'Your answer',oninput:e=>{typed.answer=e.target.value}}),el('button',{className:'primary'},'Lock it in'));
  return[top,timer(),head,questionBox(q),form,mine.canPass?el('button',{className:'danger',onclick:()=>send('#pass')},'Use my pass (costs £1,000)'):null];
}
function draw(){
  // while answering, only redraw when something that matters to this phone changes, so typing is not interrupted
  const now=JSON.stringify([state&&state.phase==='ask'?[state.phase,state.n,state.me]:state,note,!!me]);
  if(now===shown)return;shown=now;
  entering(state?state.phase+state.n:'',!!state&&state.phase==='end'&&state.players.find(p=>p.id===state.me.id).winner);
  $('app').replaceChildren(...screen().filter(Boolean),el('p',{className:'mute'},note));
}
draw();poll();
(function tick(){setTimeout(async()=>{if(!document.hidden&&!busy)await poll();tick()},1500)})();
