// upload links from a spreadsheet (.xlsx or .csv) without any outside library
async function unzip(buf){
  const v=new DataView(buf),files={},text=new TextDecoder();
  let e=buf.byteLength-22;while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;
  if(e<0)throw 0;
  let p=v.getUint32(e+16,true);
  for(let n=v.getUint16(e+10,true);n--;){
    const method=v.getUint16(p+10,true),size=v.getUint32(p+20,true),len=v.getUint16(p+28,true),local=v.getUint32(p+42,true);
    const name=text.decode(new Uint8Array(buf,p+46,len));
    const start=local+30+v.getUint16(local+26,true)+v.getUint16(local+28,true);
    files[name]=async()=>{const data=new Blob([new Uint8Array(buf,start,size)]);
      return method?new Response(data.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text():data.text()};
    p+=46+len+v.getUint16(p+30,true)+v.getUint16(p+32,true);
  }
  return files;
}
async function xlsxRows(buf){
  const files=await unzip(buf),xml=async n=>files[n]?new DOMParser().parseFromString(await files[n](),'application/xml'):null;
  const tags=(node,t)=>[...node.getElementsByTagNameNS('*',t)];
  const texts=node=>tags(node,'t').map(t=>t.textContent).join('');
  const shared=await xml('xl/sharedStrings.xml'),strings=shared?tags(shared,'si').map(texts):[];
  const sheets=Object.keys(files).filter(n=>/^xl\/worksheets\/[^/]+\.xml$/.test(n)).sort();
  let rows=[];
  for(const n of sheets){ // first sheet that has the right headings
    rows=tags(await xml(n),'row').map(row=>{const out=[];for(const c of tags(row,'c')){
      const col=[...c.getAttribute('r').match(/^[A-Z]+/)[0]].reduce((t,l)=>t*26+l.charCodeAt(0)-64,0)-1;
      const type=c.getAttribute('t'),val=tags(c,'v')[0]?.textContent??'';
      out[col]=type==='s'?strings[+val]:type==='inlineStr'?texts(c):val;
    }return out});
    if(columns(rows))break;
  }
  return rows;
}
function csvRows(text){
  const sep=text.split('\n')[0].includes('\t')?'\t':',',rows=[[]];let cell='',quoted=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(quoted){if(c!=='"')cell+=c;else if(text[i+1]==='"'){cell+='"';i++}else quoted=false}
    else if(c==='"')quoted=true;
    else if(c===sep){rows.at(-1).push(cell);cell=''}
    else if(c==='\n'){rows.at(-1).push(cell);cell='';rows.push([])}
    else if(c!=='\r')cell+=c;
  }
  rows.at(-1).push(cell);return rows;
}
function columns(rows){
  const head=Array.from(rows[0]||[],x=>norm(String(x??'')));
  const find=(...names)=>head.findIndex(h=>names.includes(h));
  const c={t:find('song','songtitle','title'),a:find('artist'),url:find('youtubelink','link'),from:find('startatseconds','startat')};
  return c.t>=0&&c.a>=0&&c.url>=0?c:null;
}
function importRows(rows){
  const c=columns(rows);
  if(!c)return 'Could not find columns headed Song, Artist and YouTube link.';
  const songs=new Map(allSongs().map(s=>[norm(s.a)+'|'+norm(s.t),s])),links=read('links',{});
  let saved=0,same=0;const bad=[],unknown=[];
  for(const r of rows.slice(1)){
    const get=i=>String(r[i]??'').trim(),url=get(c.url);
    if(!url)continue;
    const name=get(c.t)+' · '+get(c.a),s=songs.get(norm(get(c.a))+'|'+norm(get(c.t))),v=videoId(url);
    if(!s){unknown.push(name);continue}
    if(!v){bad.push(name);continue}
    const was=linkFor(s,links),from=c.from>=0?Math.max(0,parseInt(get(c.from),10)||0):was?.v===v?was.s:0;
    if(was&&was.v===v&&was.s===from){same++;continue}
    links[key(s)]={v,s:from};saved++;
  }
  if(saved&&!write('links',links))return 'This browser would not save. Check it is not in private mode.';
  const list=a=>a.slice(0,5).join('; ')+(a.length>5?' and '+(a.length-5)+' more':'');
  return 'Saved '+saved+' links. '+same+' were already there.'+(bad.length?' Not a YouTube video link: '+list(bad)+'.':'')+(unknown.length?' Song not found: '+list(unknown)+'.':'');
}
$('sheet').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{
    const rows=/\.csv$/i.test(f.name)?csvRows((await f.text()).replace(/^\uFEFF/,'')):await xlsxRows(await f.arrayBuffer());
    $('sheetMsg').textContent=importRows(rows);draw();
  }catch(err){console.error(err);$('sheetMsg').textContent='Could not read that file. Save it as .xlsx or .csv and try again.'}
  e.target.value='';
};
