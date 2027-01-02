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
async function quit(){await api({action:'leave',code:me.code,id:me.id,secret:me.secret});leave()}
async function poll(){
  if(!me)return;
  const s=await api({action:'state',code:me.code,id:me.id,secret:me.secret});
  if(s.offline)return;
  if(s.error){note=s.error==='gone'?'You were removed. Join again to carry on.':s.error;return leave()}
  ends=s.deadline?s.deadline-s.now+Date.now():0;delete s.now;
  if(state&&(s.phase!==state.phase||s.n!==state.n)){note='';typed.answer='';if(s.phase==='ask')navigator.vibrate?.(120)}
  state=s;draw();
}
function screen(){
  if(!me||!state){
    const field=(key,placeholder,max)=>el('input',{id:key,value:typed[key],placeholder,maxLength:max,autocomplete:'off',required:true,oninput:e=>{typed[key]=e.target.value}});
    return[el('h1',{},'One in a Hundred'),el('form',{className:'stack',onsubmit:join},field('code','Room code',4),field('name','Your name',14),el('button',{className:'primary'},'Join'))];
  }
  const mine=state.me,self=state.players.find(p=>p.id===mine.id);
  const top=el('div',{className:'row'},chip(state.players,self,self.name),tag(self.out?'Out: playing for pride':self.passed?'Pass used':'Pass unused'));
  if(state.phase==='lobby')return[top,el('h2',{},'You’re in!'),el('p',{},'Waiting for the game to start.'),button('Leave',quit)];
  if(state.phase==='end')return[top,el('h2',{},self.winner?'🏆 You beat the 1%!':'Game over'),el('p',{},'You got '+self.right+' of '+state.total+' right.'),leaderboard(state.players,state.total,mine.id)];
  const q=state.question;
  if(state.phase==='reveal'){
    const r=state.results.find(r=>r.id===mine.id);
    return[top,el('h2',{},!r?'Watch the screen':r.passed?'You passed':r.ok?'✅ Correct!':'❌ Wrong'),el('div',{},el('div',{className:'answer'},state.answer)),el('p',{},state.why)];
  }
  const left=Math.max(0,(ends-Date.now())/1000);
  const head=el('div',{className:'ask-top'},el('b',{},state.pct+'%'),
    el('div',{className:'bar'},ends?el('i',{style:'animation-delay:-'+Math.max(0,30-left).toFixed(1)+'s'}):null),
    ends?clock(ends,n=>{if(n>0&&n<=5)navigator.vibrate?.(40)}):null,
    mine.canPass&&mine.answered===null?el('button',{className:'pass',onclick:()=>send('#pass')},'Pass'):self.out?el('span',{className:'tag'},'Out'):null);
  if(mine.answered!==null)return[head,questionBox(q),el('h2',{},'Locked in ✓ '+mine.answered)];
  let form;
  if(q.options)form=el('div',{className:q.options.every(o=>o.length===1)?'answers letters':'answers'},q.options.map(o=>el('button',{onclick:()=>send(o)},o)));
  else form=el('form',{className:'typed',onsubmit:e=>{e.preventDefault();send(typed.answer)}},
    el('input',{id:'answer',value:typed.answer,placeholder:'Your answer',maxLength:40,autocomplete:'off',ariaLabel:'Your answer',oninput:e=>{typed.answer=e.target.value}}),el('button',{className:'primary'},'Lock in'));
  return[head,questionBox(q),form];
}
function draw(){
  // while answering, only redraw when something that matters to this phone changes, so typing is not interrupted
  const now=JSON.stringify([state&&state.phase==='ask'?[state.phase,state.n,state.me]:state,note,!!me]);
  if(now===shown)return;shown=now;
  document.body.classList.toggle('asking',!!me&&state?.phase==='ask');
  entering(state?state.phase+state.n:'',!!state&&state.phase==='end'&&state.players.find(p=>p.id===state.me.id).winner);
  $('app').replaceChildren(...screen().filter(Boolean),el('p',{className:'mute'},note));
}
draw();poll();
(function tick(){setTimeout(async()=>{if(!document.hidden&&!busy)await poll();tick()},1500)})();
