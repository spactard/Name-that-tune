// replaces the meme version of api() on these pages
async function api(body){
  try{const r=await fetch('/api/club',{method:'POST',headers:{'content-type':'application/json','x-edit-code':encodeURIComponent(read('editCode',''))},body:JSON.stringify(body)});return await r.json()}
  catch(e){return{error:'No connection. Trying again…',offline:true}}
}
function questionBox(q){
  const box=el('div',{className:'question'},q.text,q.show?el('pre',{},q.show):null);
  // the pictures are our own drawings from the server, never anything a player typed
  if(q.art){const a=el('div',{});a.innerHTML=q.art;box.append(a)}
  return box;
}
function leaderboard(players,total,me){
  const how=p=>p.winner?'Beat the 1%':p.out?'Out on Q'+p.out:'Still in';
  return el('table',{className:'board'},
    el('thead',{},el('tr',{},...['Place','Player','Finished','Right'].map(t=>el('th',{},t)))),
    el('tbody',{},[...players].sort((a,b)=>a.place-b.place||a.name.localeCompare(b.name)).map(p=>
      el('tr',{className:p.id===me?'me':''},el('td',{},['🥇','🥈','🥉'][p.place-1]||String(p.place)),el('td',{},p.name),el('td',{},how(p)),el('td',{},p.right+'/'+total)))));
}
const tag=t=>el('span',{className:'tag'},t);
