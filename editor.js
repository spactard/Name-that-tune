const $=id=>document.getElementById(id);
const el=(t,p={})=>Object.assign(document.createElement(t),p);
let limit=50;
function form(song){
  const f=el('form'),l=song&&linkFor(song),fields={};
  const add=(name,label,value,tag='input')=>{const i=el(tag,{placeholder:label});i.setAttribute('aria-label',label);i.value=value??'';fields[name]=i;f.append(i);return i};
  add('t','Song title',song?.t);add('a','Artist',song?.a).setAttribute('list','artists');add('y','Year of release',song?.y).inputMode='numeric';
  const lv=el('select');lv.setAttribute('aria-label','Difficulty');LEVELS.forEach(x=>lv.append(el('option',{textContent:x})));lv.value=song?.level||'Medium';fields.level=lv;f.append(lv);
  add('q','Trivia question',song?.q);add('ans','Answer',song?.ans);
  add('url','YouTube link',l?'https://youtu.be/'+l.v:'');
  add('from','Start at (seconds)',l?.s||'').inputMode='numeric';
  const find=el('button',{type:'button',textContent:'Search YouTube'});
  find.onclick=()=>open('https://www.youtube.com/results?search_query='+encodeURIComponent(fields.a.value+' '+fields.t.value+' official audio'),'_blank','noopener');
  const msg=el('p',{className:'mute'});
  f.append(find,el('button',{className:'primary',textContent:song?'Save changes':'Add song'}),msg);
  f.onsubmit=e=>{e.preventDefault();
    const data=Object.fromEntries(Object.entries(fields).map(([k,i])=>[k,i.value]));
    const err=saveSong(data,song);
    if(err){msg.textContent=err;return}
    if(song)draw();else{f.reset();lv.value='Medium';msg.textContent='Added '+data.t.trim()+'.';draw()}
  };
  if(song&&typeof song.id!=='number'){
    const del=el('button',{type:'button',textContent:'Delete song'});let armed=false;
    del.onclick=()=>{if(!armed){armed=true;del.textContent='Tap again to delete';return}removeSong(song);draw()};
    f.append(del);
  }
  return f;
}
function draw(){
  let names=$('artists');if(!names){names=el('datalist',{id:'artists'});document.body.append(names)}
  names.replaceChildren(...[...new Set(allSongs().map(s=>s.a))].sort().map(a=>el('option',{value:a})));
  const songs=allSongs(),links=read('links',{}),text=norm($('q').value),dec=$('dec').value,show=$('show').value;
  const found=songs.filter(s=>(!text||norm(s.t).includes(text)||norm(s.a).includes(text))&&(!dec||s.d===+dec)&&(!show||!!linkFor(s,links)===(show==='linked')));
  $('count').textContent=songs.length+' songs, '+songs.filter(s=>linkFor(s,links)).length+' with a YouTube link.';
  $('list').replaceChildren(...found.slice(0,limit).map(s=>{
    const d=el('details'),head=el('summary',{textContent:s.t+' · '+s.a+' '});
    head.append(el('span',{className:'tag',textContent:s.y+(linkFor(s,links)?' · linked':' · no link')}));
    d.append(head);d.ontoggle=()=>{if(d.open&&d.children.length===1)d.append(form(s))};
    return d;
  }));
  if(!found.length)$('list').append(el('p',{className:'mute',textContent:'No songs match.'}));
  $('more').hidden=found.length<=limit;
}
$('addForm').append(form());
['q','dec','show'].forEach(id=>$(id).oninput=()=>{limit=50;draw()});
$('more').onclick=()=>{limit+=50;draw()};
$('bulkGo').onclick=()=>{
  let added=0;const failed=[],why=[];
  $('bulk').value.split('\n').filter(l=>l.trim()).forEach(line=>{
    const [t='',a='',y='',q='',ans='',url='',level='']=line.split(line.includes('\t')?'\t':'|').map(x=>x.trim());
    const err=saveSong({t,a,y,q,ans,url,level});
    if(err){failed.push(line);why.push((t||line)+': '+err)}else added++;
  });
  $('bulk').value=failed.join('\n');
  $('bulkMsg').textContent='Added '+added+'.'+(why.length?' Not added: '+why.join(' '):'');
  draw();
};
$('export').onclick=()=>{
  const a=el('a',{href:URL.createObjectURL(new Blob([JSON.stringify(backup(),null,1)],{type:'application/json'})),download:'music-game-backup.json'});a.click();
};
$('import').onchange=async e=>{
  try{restore(JSON.parse(await e.target.files[0].text()));$('backupMsg').textContent='Backup loaded.';draw()}
  catch(err){$('backupMsg').textContent='Could not read that file.'}
  e.target.value='';
};
addEventListener('storage',draw);
// do not redraw while a song is open for editing
addEventListener('dbchange',()=>{if(!document.querySelector('#list details[open]'))draw()});
addEventListener('syncstatus',()=>$('syncMsg').textContent=syncStatus);
$('code').value=read('editCode','');
$('connect').onclick=()=>{store('editCode',$('code').value.trim());sync()};
draw();
