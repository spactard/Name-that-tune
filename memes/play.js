// one player's phone
const asked=(new URLSearchParams(location.search).get('c')||'').toUpperCase();
let me=read('memePlayer',null),state=null,shown='',note='',picked=null,busy=false,ends=0,typed={code:asked,name:read('memeName','')};
if(me&&asked&&me.code!==asked)me=null;

async function join(e){
  e.preventDefault();if(busy)return;busy=true;
  const code=typed.code.trim().toUpperCase(),r=await api({action:'join',code,name:typed.name});busy=false;
  if(r.error)note=r.error;else{note='';me={code,...r};store('memePlayer',me);store('memeName',typed.name)}
  await poll();draw();
}
async function act(action,more){
  if(busy)return;busy=true;
  const r=await api({action,code:me.code,id:me.id,secret:me.secret,...more});
  if(!r.error)sfx.play('pop');
  note=r.error||'';picked=null;await poll();busy=false;draw();
}
function leave(){me=null;state=null;picked=null;store('memePlayer',null);draw()}
async function quit(){await api({action:'leave',code:me.code,id:me.id,secret:me.secret});leave()}
async function poll(){
  if(!me)return;
  const s=await api({action:'state',code:me.code,id:me.id,secret:me.secret});
  if(s.offline)return;
  if(s.error){note=s.error==='gone'?'You were removed. Join again to carry on.':s.error;return leave()}
  if(state&&(s.phase!==state.phase||s.round!==state.round)){picked=null;note=''}
  ends=s.deadline?s.deadline-s.now+Date.now():0;delete s.now;
  if(state&&(s.phase!==state.phase||s.round!==state.round)&&s.phase==='play'){sfx.play('round');navigator.vibrate?.(120)}
  state=s;draw();
}
const button=(text,onclick,primary,disabled)=>el('button',{className:primary?'primary':'',onclick,disabled:!!disabled},text);
const card=(text,key,can)=>el('button',{className:'card'+(picked===key?' on':''),disabled:can===false,onclick:()=>{picked=key;draw()}},text);
const timer=()=>ends?el('div',{className:'row'},clock(ends,n=>{if(n>0&&n<=5)navigator.vibrate?.(40)})):null;
const wait=(title,text)=>[el('h2',{},title),el('p',{className:'mute'},text||'Watch the big screen.')];

function screen(){
  if(!me||!state){
    const field=(key,placeholder,max)=>el('input',{id:key,value:typed[key],placeholder,maxLength:max,autocomplete:'off',required:true,oninput:e=>{typed[key]=e.target.value}});
    return[el('h1',{},'Meme Night'),el('form',{className:'stack',onsubmit:join},field('code','Room code',4),field('name','Your name',14),el('button',{className:'primary'},'Join'))];
  }
  const mine=state.me,self=state.players.find(p=>p.id===mine.id),top=el('div',{},chip(state.players,self,mine.name+' · '+self.score+(self.score===1?' point':' points')));
  if(state.phase==='lobby')return[top,...wait('You’re in!','Waiting for the game to start.'),el('div',{className:'row'},button('Leave',quit))];
  if(state.phase==='end')return[top,...wait('Game over','Final scores are on the big screen.')];
  if(state.phase==='result'){
    const won=state.entries.find(e=>e.name===mine.name&&e.points);
    return[top,...wait(won?'🎉 You scored '+won.points+'!':'Results are in')];
  }
  if(state.phase==='play'){
    if(mine.isJudge)return[top,...wait('You’re the judge 👑','Sit back while the others pick their cards.'),picture(state.meme)];
    if(mine.played)return[top,...wait('Card played ✓'),el('div',{className:'card'},mine.played)];
    return[top,timer(),picture(state.meme),el('p',{},'Tap a card, then play it.'),
      ...mine.hand.map((text,i)=>el('div',{className:'stack'},card(text,text),
        picked===text&&el('div',{className:'row'},button('Play this card',()=>act('play',{card:text}),true),button('Swap it ('+mine.swaps+' left)',()=>act('swap',{card:text}),false,!mine.swaps))))];
  }
  const judgeOnly=state.mode==='judge'&&!mine.isJudge,done=mine.isJudge?state.players.find(p=>p.id===mine.id)?.done:mine.voted;
  if(judgeOnly)return[top,...wait('The judge is deciding…')];
  if(done)return[top,...wait(mine.isJudge?'Winner chosen ✓':'Vote in ✓')];
  return[top,el('h2',{},mine.isJudge?'👑 Pick the winner':'Vote for your favourite'),timer(),picture(state.meme),
    ...state.entries.map(e=>el('div',{className:'stack'},card(e.mine?e.text+' (yours)':e.text,e.tok,!e.mine),
      picked===e.tok&&button(mine.isJudge?'This one wins':'Vote for this',()=>act('choose',{tok:e.tok}),true)))];
}
function draw(){
  const now=JSON.stringify([state,note,picked,!!me]);
  if(now===shown)return;shown=now;
  const y=scrollY;
  entering(state?state.phase+state.round:'',!!state&&state.phase==='result'&&state.entries.some(e=>e.name===state.me.name&&e.points));
  $('app').replaceChildren(...screen().filter(Boolean),el('p',{className:'mute'},note));
  scrollTo(0,y);
}
draw();poll();
(function tick(){setTimeout(async()=>{if(!document.hidden&&!busy)await poll();tick()},2000)})();
