// manage captions and pictures. Reuses the spreadsheet reader and writer from the song pages.
let lib={cards:[],mine:[],hidden:[],pictures:0};
const say=t=>{$('msg').textContent=t};
const tidy=t=>String(t??'').replace(/\s+/g,' ').trim();

function row(p,label,action){
  return el('div',{className:'thumb'},el('img',{src:p.url,alt:'',referrerPolicy:'no-referrer'}),el('span',{},p.name),
    el('button',{onclick:async()=>{const r=await apiWithCode({action,url:p.url});say(r.error||'Done.');load()}},label));
}
async function load(){
  const r=await api({action:'library'});
  if(r.error){$('count').textContent=r.error;return}
  lib=r;
  const on=r.cards.filter(c=>c.on);
  $('count').textContent=on.filter(c=>c.spice==='mild').length+' mild and '+on.filter(c=>c.spice==='filthy').length+' filthy captions · '+r.pictures+' pictures';
  $('mine').replaceChildren(...r.mine.map(p=>row(p,'Remove','removePicture')));
  $('hidden').replaceChildren(...r.hidden.length?r.hidden.map(p=>row(p,'Bring back','unhide')):[el('p',{className:'mute'},'None yet.')]);
}
async function save(changes){
  if(!changes.length){say('Nothing new to save.');return true}
  const r=await apiWithCode({action:'cards',changes});
  say(r.error||'Saved '+r.saved+' captions.'+(r.saved<changes.length?' Some were too long (140 characters at most).':''));
  await load();return !r.error;
}
$('add').onclick=async()=>{
  const changes=$('lines').value.split('\n').map(tidy).filter(Boolean).map(text=>({text,spice:$('spice').value,on:true}));
  if(await save(changes))$('lines').value='';
};
$('url').oninput=()=>{
  const url=$('url').value.trim(),img=$('preview');
  $('addPicture').disabled=true;img.hidden=true;
  if(!url.startsWith('https://'))return;
  img.onload=()=>{img.hidden=false;$('addPicture').disabled=false;say('')};
  img.onerror=()=>say('That link does not show a picture. Use the link to the image itself.');
  img.src=url;
};
$('addPicture').onclick=async()=>{
  const r=await apiWithCode({action:'addPicture',url:$('url').value,name:$('name').value});
  say(r.error||'Picture added.');
  if(!r.error){$('url').value=$('name').value='';$('preview').hidden=true;$('addPicture').disabled=true;load()}
};

// spreadsheet columns: Caption, Spice, Use
function columns(rows){
  const head=Array.from(rows[0]||[],x=>tidy(x).toLowerCase());
  const c={text:head.indexOf('caption'),spice:head.indexOf('spice'),use:head.indexOf('use')};
  return c.text>=0?c:null;
}
$('sheet').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{
    const rows=/\.csv$/i.test(f.name)?csvRows((await f.text()).replace(/^\uFEFF/,'')):await xlsxRows(await f.arrayBuffer());
    const c=columns(rows);
    if(!c)throw new Error('no caption column');
    const now=new Map(lib.cards.map(x=>[x.text,x])),changes=[];
    for(const r of rows.slice(1)){
      const text=tidy(r[c.text]);if(!text)continue;
      const was=now.get(text),cell=tidy(r[c.spice]).toLowerCase();
      const spice=cell==='mild'?'mild':cell==='filthy'?'filthy':was?.spice||'filthy';
      const use=tidy(r[c.use]).toLowerCase(),on=use==='no'?false:use==='yes'?true:was?was.on:true;
      if(!was||was.spice!==spice||was.on!==on)changes.push({text,spice,on});
    }
    await save(changes);
  }catch(err){console.error(err);say('Could not read that file. It needs a column headed Caption, saved as .xlsx or .csv.')}
  e.target.value='';
};
$('download').onclick=()=>{
  const xml=v=>String(v).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
  const rows=[['Caption','Spice','Use'],...lib.cards.map(c=>[c.text,c.spice==='mild'?'Mild':'Filthy',c.on?'Yes':'No'])];
  const sheet=rows.map((r,i)=>'<row r="'+(i+1)+'">'+r.map((v,col)=>'<c r="'+'ABC'[col]+(i+1)+'" t="inlineStr"><is><t>'+xml(v)+'</t></is></c>').join('')+'</row>').join('');
  const ns='xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pack='application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const a=document.createElement('a');
  a.href=URL.createObjectURL(zip({
    '[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="'+pack+'sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="'+pack+'worksheet+xml"/></Types>',
    '_rels/.rels':'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml':'<?xml version="1.0" encoding="UTF-8"?><workbook '+ns+' xmlns:r="'+rel+'"><sheets><sheet name="Captions" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels':'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    'xl/worksheets/sheet1.xml':'<?xml version="1.0" encoding="UTF-8"?><worksheet '+ns+'><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="80" customWidth="1"/><col min="2" max="3" width="10" customWidth="1"/></cols><sheetData>'+sheet+'</sheetData></worksheet>'
  }));
  a.download='Meme Night captions.xlsx';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
};
load();
