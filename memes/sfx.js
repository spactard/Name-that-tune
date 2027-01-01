// little sound effects, made in the browser so there are no files to load
const sfx=(()=>{
  let ctx=null,muted=read('memeMuted',false);
  const audio=()=>{
    try{ctx??=new(window.AudioContext||window.webkitAudioContext)();if(ctx.state==='suspended')ctx.resume()}catch(e){}
    return ctx;
  };
  // browsers only allow sound after someone has tapped the page
  addEventListener('pointerdown',audio,{capture:true});
  function note(freq,at,length,type='square',volume=.12,to){
    const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+at;
    o.type=type;o.frequency.setValueAtTime(freq,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+length);
    g.gain.setValueAtTime(volume,t);g.gain.exponentialRampToValueAtTime(.001,t+length);
    o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+length);
  }
  const sounds={
    join:()=>{note(520,0,.1);note(780,.08,.14)},
    pop:()=>note(300,0,.12,'sine',.3,900),
    round:()=>[392,523,659,784].forEach((f,i)=>note(f,i*.09,.16)),
    cards:()=>note(200,0,.45,'sawtooth',.09,900),
    tick:()=>note(1200,0,.06,'square',.1),
    buzzer:()=>{note(150,0,.6,'sawtooth',.2);note(158,0,.6,'sawtooth',.2)},
    reveal:()=>{for(let i=0;i<12;i++)note(110,i*.05,.05,'triangle',.25);[523,659,784].forEach(f=>note(f,.65,.6,'square',.07))},
    win:()=>[[523,0],[523,.15],[523,.3],[659,.45],[587,.75],[659,.9],[784,1.1]].forEach(([f,t])=>note(f,t,t>1?.9:.18,'square',.12))
  };
  return{
    play(name){if(!muted&&audio())sounds[name]()},
    get muted(){return muted},
    toggle(){muted=!muted;store('memeMuted',muted);if(!muted)sfx.play('pop')}
  };
})();
// countdown circles: any .clock on the page ticks itself
function clock(end,onSecond){
  const left=()=>Math.max(0,Math.ceil((end-Date.now())/1000));
  const c=el('div',{className:'clock'+(left()<=5?' low':''),role:'timer'},String(left()));
  const timer=setInterval(()=>{
    if(!c.isConnected)return clearInterval(timer);
    const n=left();
    if(c.textContent!==String(n)){c.textContent=n;c.classList.toggle('low',n<=5);onSecond?.(n)}
  },200);
  return c;
}
