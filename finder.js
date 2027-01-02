// fills in missing links using the person's own YouTube Data API key
$('apiKey').value=read('apiKey','');
let finding=false;
const plain=x=>x.replace(/&#39;/g,"'").replace(/&quot;/g,'"').replace(/&amp;/g,'&');
function best(song,items){
  const want=norm(song.t.replace(/\(.*?\)/g,'')),who=norm(song.a.replace(/^The /,'').split(/ ft\. | and |,| & /)[0]);
  let top=null,score=0;
  for(const x of items){
    const title=plain(x.snippet.title),ch=plain(x.snippet.channelTitle),n=norm(title);
    // skip other versions, unless the song's own name has that word
    if(/\b(live|cover|karaoke|remix|instrumental|reaction|tribute|sped up|slowed)\b/i.test(title.replace(song.t,'')))continue;
    if(!n.includes(want)||!norm(title+ch).includes(who))continue;
    const pts=1+(/ - Topic$/.test(ch)?4:0)+(/official audio/i.test(title)?3:0)+(/official/i.test(title)?1:0)+(norm(ch).includes(who)?2:0);
    if(pts>score){score=pts;top=x.id.videoId}
  }
  return top;
}
$('find').onclick=async()=>{
  if(finding){finding=false;return}
  const k=$('apiKey').value.trim(),msg=t=>$('findMsg').textContent=t;
  if(!k){msg('Paste your API key first.');return}
  write('apiKey',k);finding=true;$('find').textContent='Stop';
  // decades with the fewest linked songs go first, so none gets left behind
  const have={},todo=[],waiting={};
  for(const s of allSongs())if(linkFor(s))have[s.d]=(have[s.d]||0)+1;else(waiting[s.d]??=[]).push(s);
  for(let left=Object.values(waiting).flat().length;left--;){
    const d=Object.keys(waiting).filter(d=>waiting[d].length).sort((a,b)=>(have[a]||0)-(have[b]||0)||b-a)[0];
    todo.push(waiting[d].shift());have[d]=(have[d]||0)+1;
  }
  // songs YouTube could not match before go to the back, so they do not eat into new ones
  const missed=read('notFound',{});
  todo.sort((a,b)=>(missed[key(a)]||0)-(missed[key(b)]||0));
  let found=0,done=0,end='Finished.';
  for(const s of todo){
    if(!finding){end='Stopped.';break}
    try{
      const r=await fetch('https://www.googleapis.com/youtube/v3/search?'+new URLSearchParams({part:'snippet',type:'video',videoEmbeddable:'true',maxResults:'8',q:s.a+' '+s.t+' official audio',key:k}));
      const data=await r.json();
      if(!r.ok){const why=data.error?.errors?.[0]?.reason||'';const spent=/quota|rateLimit/i.test(why+data.error?.message);if(spent)store('quotaUntil',Date.now()+untilReset()*1000);end=spent?"Today's search limit is used up.":'YouTube refused: '+(data.error?.message||r.status);break}
      const v=best(s,data.items||[]);
      if(v){const links=read('links',{});links[key(s)]={v,s:0};write('links',links);found++}
      else{missed[key(s)]=(missed[key(s)]||0)+1;store('notFound',missed)}
    }catch(e){end='Could not reach YouTube.';break}
    msg('Searched '+(++done)+' of '+todo.length+', found '+found+'…');
  }
  finding=false;$('find').textContent='Search song by song';
  draw();msg(end+' Added '+found+' links.');
};

// Google resets the daily search limit at midnight Pacific time
function untilReset(){
  const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',hourCycle:'h23',hour:'numeric',minute:'numeric',second:'numeric'}).formatToParts(new Date()).map(x=>[x.type,+x.value]));
  return 86400-(p.hour*3600+p.minute*60+p.second);
}
function countdown(){
  const left=Math.ceil((read('quotaUntil',0)-Date.now())/1000),spent=left>0,secs=spent?left:untilReset();
  const two=n=>String(n).padStart(2,'0');
  const clock=Math.floor(secs/3600)+'h '+two(Math.floor(secs/60)%60)+'m '+two(secs%60)+'s';
  const at=new Date(Date.now()+secs*1000).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
  $('resetMsg').textContent=(spent?'⏳ Find links available again in ':'Daily search limit resets in ')+clock+' (at '+at+').';
}
setInterval(countdown,1000);countdown();
