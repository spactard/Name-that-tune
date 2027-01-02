const $=id=>document.getElementById(id);
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}};
const store=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
async function api(body){
  try{const r=await fetch('/api/meme',{method:'POST',headers:{'content-type':'application/json','x-edit-code':encodeURIComponent(read('editCode',''))},body:JSON.stringify(body)});return await r.json()}
  catch(e){return{error:'No connection. Trying again…',offline:true}}
}
// for changes to the saved collection: ask for the edit code if this device does not have it yet
async function apiWithCode(body){
  let r=await api(body);
  if(r.error==='wrong-code'){
    const code=prompt('Type your edit code (the same one as the song database)');
    if(code){store('editCode',code.trim());r=await api(body)}
    if(r.error==='wrong-code'){store('editCode','');r={error:'That edit code was not accepted.'}}
  }
  return r;
}
// build an element; names and captions only ever go in as text
function el(tag,props,...kids){
  const e=Object.assign(document.createElement(tag),props);
  e.append(...kids.flat().filter(k=>k!==null&&k!==false&&k!==undefined));
  return e;
}
// each player gets their own colour, by the order they joined
const COLOURS=['#ff3d8b','#27d3ea','#ffd23f','#8be04e','#ff8a3d','#b78bff','#ff6b6b','#4dd6a8'];
const chip=(players,p,text,done)=>el('span',{className:'chip'+(done?' done':'')},
  el('b',{style:'--c:'+COLOURS[players.findIndex(x=>x.id===p.id)%COLOURS.length]},[...p.name][0].toUpperCase()),text);
function confetti(){
  const box=el('div',{className:'confetti'},Array.from({length:90},(_,i)=>el('i',{style:'left:'+Math.random()*100+'%;background:'+COLOURS[i%COLOURS.length]+';animation-duration:'+(2+Math.random()*2.5)+'s;animation-delay:'+Math.random()*.8+'s'})));
  document.body.append(box);setTimeout(()=>box.remove(),6000);
}
// bounce things in only when the screen changes
let stage='';
function entering(now,party){
  const fresh=now!==stage;stage=now;
  if(fresh){$('app').classList.add('enter');if(party)confetti()}else $('app').classList.remove('enter');
}
const picture=(meme,extra='')=>el('img',{className:'meme '+extra,src:meme.url,alt:meme.name,referrerPolicy:'no-referrer'});

// top three on steps: second, first, third. ranked is a list of {p, place}, best first
function podium(players,ranked){
  if(ranked.length<2)return null;
  const top=ranked.slice(0,3);
  return el('div',{className:'podium'},[top[1],top[0],top[2]].filter(Boolean).map(({p,place})=>el('div',{className:'p'+Math.min(place,3)},
    el('i',{style:'background:'+COLOURS[players.findIndex(x=>x.id===p.id)%COLOURS.length]},[...p.name][0].toUpperCase()),el('span',{},p.name),el('b',{},String(place)))));
}
