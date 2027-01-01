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
const picture=(meme,extra='')=>el('img',{className:'meme '+extra,src:meme.url,alt:meme.name,referrerPolicy:'no-referrer'});
