// replaces the meme version of api() on these pages
async function api(body){
  try{const r=await fetch('/api/club',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});return await r.json()}
  catch(e){return{error:'No connection. Trying again…',offline:true}}
}
const money=n=>'£'+n.toLocaleString('en-GB');
function questionBox(q){
  const box=el('div',{className:'question'},q.text,q.show?el('pre',{},q.show):null);
  // the pictures are our own drawings from the server, never anything a player typed
  if(q.art){const a=el('div',{});a.innerHTML=q.art;box.append(a)}
  return box;
}
const tag=t=>el('span',{className:'tag'},t);
