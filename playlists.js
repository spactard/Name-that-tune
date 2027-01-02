// fills missing links from public YouTube playlists: far cheaper than searching song by song
let matching=false;
// a video title boiled down to the parts that could be the song's name
const strip=t=>t.replace(/[([{][^)\]}]*[)\]}]/g,' ');
const extras=/\b(official|music video|video|audio|lyric video|lyrics|visualiser|visualizer|hd|hq|4k|(\d{4} )?remaster(ed)?( \d{4})?)\b/gi;
function titleParts(title){
  const out=new Set();
  for(const bit of strip(plain(title)).split(/\s[-–—]\s|[|:"“”]/))
    for(const p of [bit,bit.replace(extras,' ')]){const n=norm(p.replace(/\s(ft|feat)\b.*$/i,''));if(n)out.add(n)}
  return out;
}
const songName=s=>norm(strip(s.t))||norm(s.t);
const playlistId=u=>(u.match(/[?&]list=([\w-]{10,})/)||u.match(/^\s*((?:PL|OL|RD)[\w-]{10,})\s*$/)||[])[1];

$('match').onclick=async()=>{
  if(matching){matching=false;return}
  const k=$('apiKey').value.trim(),msg=t=>$('matchMsg').textContent=t,pasted=$('playlist').value.trim();
  if(!k){msg('Paste your API key first.');return}
  if(pasted&&!playlistId(pasted)){msg('That does not look like a playlist link.');return}
  write('apiKey',k);
  const missing=allSongs().filter(s=>!linkFor(s));
  if(!missing.length){msg('Every song already has a link.');return}
  matching=true;$('match').textContent='Stop';
  const yt=async(what,params)=>{
    const r=await fetch('https://www.googleapis.com/youtube/v3/'+what+'?'+new URLSearchParams({...params,key:k}));
    const data=await r.json();
    if(!r.ok)throw Object.assign(new Error(data.error?.message||String(r.status)),{status:r.status,reason:data.error?.errors?.[0]?.reason||''});
    return data;
  };
  const spent=e=>/quota|rateLimit/i.test(e.reason+e.message);

  // 1. which playlists to read
  let lists=pasted?[playlistId(pasted)]:[],end='Finished.';
  try{
    if(!pasted){
      msg('Looking for playlists…');
      for(const d of [...new Set(missing.map(s=>s.d))].sort())
        for(const q of [d+'s greatest hits',d+'s UK number ones and top 40 hits']){
          if(!matching)break;
          const data=await yt('search',{part:'snippet',type:'playlist',maxResults:'10',regionCode:'GB',q});
          lists.push(...(data.items||[]).map(x=>x.id.playlistId));
        }
    }
  }catch(e){if(!lists.length)end=spent(e)?"Today's search limit is used up. You can still paste a playlist link.":'YouTube refused: '+e.message}
  lists=[...new Set(lists)].filter(Boolean);

  // 2. every video in them, filed under the names it could be
  const byName=new Map(),wanted=new Set(missing.map(songName));
  let read_=0;
  for(const playlist of lists){
    if(!matching){end='Stopped early.';break}
    msg('Reading playlist '+(++read_)+' of '+lists.length+'…');
    let page='';
    try{
      for(let n=0;n<10;n++){
        const data=await yt('playlistItems',{part:'snippet',maxResults:'50',playlistId:playlist,...(page&&{pageToken:page})});
        for(const {snippet:v} of data.items||[]){
          if(!v.videoOwnerChannelTitle)continue; // deleted or private
          const item={id:{videoId:v.resourceId.videoId},snippet:{title:v.title,channelTitle:v.videoOwnerChannelTitle}};
          for(const name of titleParts(v.title))if(wanted.has(name))(byName.get(name)||byName.set(name,[]).get(name)).push(item);
        }
        if(!(page=data.nextPageToken))break;
      }
    }catch(e){if(spent(e)){end="Today's reading limit is used up.";break}if(pasted)end='Could not read that playlist. Is it public?'}
  }

  // 3. pick the best video for each song, then drop any that will not play here
  const picks=new Map();
  for(const s of missing){const items=byName.get(songName(s))||[],ok=items.slice();
    // keep trying until a playable one is found
    const order=[];while(ok.length){const v=best(s,ok);if(!v)break;order.push(v);for(let i=ok.length;i--;)if(ok[i].id.videoId===v)ok.splice(i,1)}
    if(order.length)picks.set(s,order.slice(0,3));
  }
  const ids=[...new Set([...picks.values()].flat())],playable=new Set();
  try{
    for(let i=0;i<ids.length;i+=50){
      msg('Checking the videos play… '+i+' of '+ids.length);
      const data=await yt('videos',{part:'status,contentDetails',id:ids.slice(i,i+50).join(',')});
      for(const v of data.items||[]){
        const r=v.contentDetails?.regionRestriction;
        if(v.status?.embeddable&&!r?.blocked?.includes('GB')&&!(r?.allowed&&!r.allowed.includes('GB')))playable.add(v.id);
      }
    }
  }catch(e){end=spent(e)?"Today's reading limit is used up.":'YouTube refused: '+e.message}
  const links=read('links',{});let found=0;
  for(const [s,order] of picks){const v=order.find(v=>playable.has(v));if(v&&!links[key(s)]){links[key(s)]={v,s:0};found++}}
  if(found)write('links',links);
  matching=false;$('match').textContent='Match from playlists (try this first)';
  draw();msg(end+' Added '+found+(found===1?' link. ':' links. ')+(missing.length-found)+' songs still need one.');
};
