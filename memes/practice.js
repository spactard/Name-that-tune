// try the game on your own: one phone, no room, nothing is saved
let pictures=[],deck=[],spare=[],hand=[],turn=0,picked=null,played=null,late=false,swaps=2,end=0,note='',busy=false;
let spice='mixed',seconds=45;

const button=(text,onclick,primary,disabled)=>el('button',{className:primary?'primary':'',onclick,disabled:!!disabled},text);
const take=()=>{if(!deck.length)deck=spare.slice().sort(()=>Math.random()-.5);return deck.pop()};

async function start(){
  if(busy)return;busy=true;note='Dealing…';draw();
  const r=await api({action:'practice',spice});busy=false;
  if(r.error){note=r.error;return draw()}
  note='';pictures=r.pictures;spare=r.cards;deck=r.cards.slice();hand=Array.from({length:8},take);turn=0;swaps=2;
  next();
}
function next(){
  turn++;note='';picked=played=null;late=false;end=seconds?Date.now()+seconds*1000:0;
  sfx.play('round');draw();scrollTo(0,0);
}
function play(){
  played=picked;hand[hand.indexOf(picked)]=take();picked=null;end=0;
  sfx.play('reveal');confetti();draw();scrollTo(0,0);
}
function swap(){hand[hand.indexOf(picked)]=take();picked=null;swaps--;sfx.play('pop');draw()}
const second=n=>{
  if(n>0&&n<=5)sfx.play('tick');
  if(n===0&&!played){late=true;sfx.play('buzzer');draw();scrollTo(0,0)}
};
function choose(key,label,list,value,set){
  const s=el('select',{ariaLabel:label},list.map(([v,t])=>el('option',{value:v},t)));
  s.value=value;s.onchange=()=>set(s.value);return s;
}
function finish(){turn=0;end=0;picked=played=null;late=false;note='';draw();scrollTo(0,0)}
async function never(){
  if(busy)return;busy=true;
  const meme=pictures[(turn-1)%pictures.length];
  const r=await apiWithCode({action:'hidePicture',url:meme.url,name:meme.name});busy=false;
  if(r.error){note=r.error;return draw()}
  pictures.splice(pictures.indexOf(meme),1);
  if(!pictures.length)return finish();
  // same turn, new picture and a fresh countdown
  picked=played=null;late=false;end=seconds?Date.now()+seconds*1000:0;
  note='Picture hidden. You can bring it back under Captions and pictures.';draw();scrollTo(0,0);
}
const extras=()=>el('div',{className:'row'},button('🚫 Never show this picture again',never),button('✖ End game',finish),sound());
const sound=()=>button(sfx.muted?'🔇 Sound off':'🔊 Sound on',()=>{sfx.toggle();draw()});

function screen(){
  if(!turn)return[el('h1',{},'Solo test'),el('p',{},'See the pictures and cards as a player would. Nothing is scored.'),
    choose('spice','Spice',[['mild','Mild'],['mixed','Mixed'],['filthy','Filthy']],spice,v=>{spice=v}),
    choose('timer','Timer',[['0','No timer'],['30','30 seconds'],['45','45 seconds'],['60','60 seconds'],['90','90 seconds']],String(seconds),v=>{seconds=+v}),
    button('Deal me in',start,true,busy),sound()];
  const meme=pictures[(turn-1)%pictures.length];
  if(played)return[el('h2',{},'On the big screen'),picture(meme),el('div',{className:'card on'},played),button('Next picture',next,true),extras()];
  if(late)return[el('h2',{},'⏰ Time’s up!'),picture(meme),button('Next picture',next,true),extras()];
  return[el('div',{className:'row'},el('span',{className:'tag'},'Picture '+turn),end?clock(end,second):null),picture(meme),el('p',{},'Tap a card, then play it.'),
    ...hand.map(text=>el('div',{className:'stack'},
      el('button',{className:'card'+(picked===text?' on':''),onclick:()=>{picked=text;sfx.play('pop');draw()}},text),
      picked===text&&el('div',{className:'row'},button('Play this card',play,true),button('Swap it ('+swaps+' left)',swap,false,!swaps)))),
    extras()];
}
function draw(){
  const y=scrollY;
  $('app').replaceChildren(...screen().filter(Boolean),el('p',{className:'mute'},note));
  scrollTo(0,y);
}
draw();
