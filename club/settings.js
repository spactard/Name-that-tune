// your own question sets. Reuses the spreadsheet reader and writer from the song pages.
const say=t=>{$('msg').textContent=t;if(t)$('msg').scrollIntoView({block:'nearest'})};
const tidy=t=>String(t??'').replace(/\s+/g,' ').trim();
const PCT=[90,80,70,60,50,45,40,35,30,25,20,15,10,5,1];
const HEAD=['Level','Question','Answer','Other accepted answers','Option A','Option B','Option C','Option D','Why','Picture link'];

// a plain Excel file from rows of text
function excel(rows,filename){
  const xml=v=>String(v).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
  const widths=[8,60,20,24,14,14,14,14,50,30];
  const sheet=rows.map((r,i)=>'<row r="'+(i+1)+'">'+r.map((v,col)=>'<c r="'+'ABCDEFGHIJ'[col]+(i+1)+'" t="inlineStr"><is><t>'+xml(v)+'</t></is></c>').join('')+'</row>').join('');
  const ns='xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pack='application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const a=document.createElement('a');
  a.href=URL.createObjectURL(zip({
    '[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="'+pack+'sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="'+pack+'worksheet+xml"/></Types>',
    '_rels/.rels':'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml':'<?xml version="1.0" encoding="UTF-8"?><workbook '+ns+' xmlns:r="'+rel+'"><sheets><sheet name="Questions" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels':'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    'xl/worksheets/sheet1.xml':'<?xml version="1.0" encoding="UTF-8"?><worksheet '+ns+'><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols>'+widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols><sheetData>'+sheet+'</sheetData></worksheet>'
  }));
  a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
$('download').onclick=()=>excel([HEAD,...PCT.map(p=>[p+'%',...Array(9).fill('')])],'Quiz question set.xlsx');

function columns(rows){
  const head=Array.from(rows[0]||[],x=>tidy(x).toLowerCase());
  const c=Object.fromEntries(HEAD.map(h=>[h,head.indexOf(h.toLowerCase())]));
  return c.Question>=0&&c.Answer>=0?c:null;
}
$('sheet').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  const name=tidy($('name').value)||f.name.replace(/\.\w+$/,'').slice(0,30);
  let list;
  try{
    const rows=/\.csv$/i.test(f.name)?csvRows((await f.text()).replace(/^\uFEFF/,'')):await xlsxRows(await f.arrayBuffer());
    const c=columns(rows);if(!c)throw new Error('no columns');
    const get=(r,h)=>tidy(r[c[h]]);
    list=rows.slice(1).filter(r=>r&&(get(r,'Question')||get(r,'Answer'))).map(r=>({
      text:get(r,'Question'),answer:get(r,'Answer'),others:get(r,'Other accepted answers').split(';'),
      options:['A','B','C','D'].map(x=>get(r,'Option '+x)),why:get(r,'Why'),picture:get(r,'Picture link')}));
  }catch(err){console.error(err);return say('Could not read that file. Use the template, saved as .xlsx or .csv.')}
  say('Saving…');
  const r=await apiWithCode({action:'saveSet',name,rows:list});
  say(r.error||(r.replaced?'Replaced “':'Saved “')+name+'”.');
  if(!r.error){$('name').value='';load()}
};

async function download(set){
  const r=await apiWithCode({action:'getSet',set});
  if(r.error)return say(r.error);
  excel([HEAD,...r.questions.map((q,i)=>[PCT[i]+'%',q.text,q.answers[0],q.answers.slice(1).join('; '),...[0,1,2,3].map(n=>q.options?.[n]||''),q.why||'',q.picture||''])],r.name.replace(/[^\p{L}\p{N} _-]/gu,'')+'.xlsx');
}
async function remove(set,name){
  if(!confirm('Delete “'+name+'”? This cannot be undone.'))return;
  const r=await apiWithCode({action:'deleteSet',set});
  say(r.error||'Deleted.');load();
}
async function load(){
  const r=await api({action:'sets'});
  if(r.error)return $('sets').replaceChildren(el('p',{className:'mute'},r.error));
  $('sets').replaceChildren(...r.sets.length?r.sets.map(s=>el('div',{className:'set'},el('b',{},s.name),
    el('button',{onclick:()=>download(s.id)},'Download'),el('button',{onclick:()=>remove(s.id,s.name)},'Delete'))):[el('p',{className:'mute'},'None yet.')]);
}
load();
