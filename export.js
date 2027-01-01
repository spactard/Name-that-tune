// download the whole song database as an Excel file, without any outside library
function zip(files){
  const text=new TextEncoder(),table=Array.from({length:256},(_,n)=>{for(let k=8;k--;)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
  const crc=d=>{let c=~0;for(const b of d)c=table[(c^b)&255]^(c>>>8);return ~c>>>0};
  const head=(size,fields)=>{const a=new Uint8Array(size),v=new DataView(a.buffer);for(const [at,n,value] of fields)n===2?v.setUint16(at,value,true):v.setUint32(at,value,true);return a};
  const parts=[],index=[];let at=0;
  for(const [name,content] of Object.entries(files)){
    const n=text.encode(name),d=text.encode(content),sum=crc(d);
    const common=o=>[[o,2,20],[o+2,2,0x800],[o+6,4,0x210000],[o+10,4,sum],[o+14,4,d.length],[o+18,4,d.length],[o+22,2,n.length]];
    parts.push(head(30,[[0,4,0x04034b50],...common(4)]),n,d);
    index.push(head(46,[[0,4,0x02014b50],[4,2,20],...common(6),[42,4,at]]),n);
    at+=30+n.length+d.length;
  }
  const size=index.reduce((t,p)=>t+p.length,0),count=index.length/2;
  return new Blob([...parts,...index,head(22,[[0,4,0x06054b50],[8,2,count],[10,2,count],[12,4,size],[16,4,at]])],
    {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
function workbook(){
  const xml=v=>String(v).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
  const head=['Song','Artist','Year','Decade','YouTube link','Start at (seconds)','Find on YouTube','Trivia question','Answer','Difficulty'];
  const widths=[34,30,7,9,34,18,17,60,30,11],links=read('links',{});
  // songs without a link first, then by decade and artist
  const songs=allSongs().map(s=>({s,l:linkFor(s,links)})).sort((a,b)=>!!a.l-!!b.l||a.s.d-b.s.d||a.s.a.localeCompare(b.s.a));
  const cell=(col,row,v,style=0)=>{
    const r=' r="'+'ABCDEFGHIJ'[col]+row+'"'+(style?' s="'+style+'"':'');
    return typeof v==='number'?'<c'+r+'><v>'+v+'</v></c>':'<c'+r+' t="inlineStr"><is><t>'+xml(v)+'</t></is></c>';
  };
  const search=(row,s)=>'<c r="G'+row+'" s="2" t="str"><f>'+xml('HYPERLINK("https://www.youtube.com/results?search_query='+encodeURIComponent((s.a+' '+s.t).slice(0,60)+' official audio')+'","Search")')+'</f><v>Search</v></c>';
  const rows=['<row r="1">'+head.map((h,i)=>cell(i,1,h,1)).join('')+'</row>'];
  songs.forEach(({s,l},i)=>{
    const n=i+2,values=[s.t,s.a,s.y,s.d+'s',l?'https://youtu.be/'+l.v:'',l&&l.s?l.s:''];
    rows.push('<row r="'+n+'">'+values.map((v,c)=>cell(c,n,v,c===4?3:0)).join('')+search(n,s)+cell(7,n,s.q||'')+cell(8,n,s.ans||'')+cell(9,n,s.level)+'</row>');
  });
  const ns='xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const pack='application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const fill=c=>'<fill><patternFill patternType="solid"><fgColor rgb="FF'+c+'"/></patternFill></fill>';
  return zip({
    '[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="'+pack+'sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="'+pack+'worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="'+pack+'styles+xml"/></Types>',
    '_rels/.rels':'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml':'<?xml version="1.0" encoding="UTF-8"?><workbook '+ns+' xmlns:r="'+rel+'"><sheets><sheet name="Songs" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">Songs!$A$1:$J$'+rows.length+'</definedName></definedNames></workbook>',
    'xl/_rels/workbook.xml.rels':'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>',
    'xl/styles.xml':'<?xml version="1.0" encoding="UTF-8"?><styleSheet '+ns+'><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><u/><sz val="11"/><color rgb="FF0563C1"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'+fill('4A4470')+fill('FFF2CC')+'</fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf fontId="2" applyFont="1"/><xf fillId="3" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
    'xl/worksheets/sheet1.xml':'<?xml version="1.0" encoding="UTF-8"?><worksheet '+ns+'><sheetViews><sheetView workbookViewId="0"><pane xSplit="1" ySplit="1" topLeftCell="B2" activePane="bottomRight" state="frozen"/></sheetView></sheetViews><cols>'+widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols><sheetData>'+rows.join('')+'</sheetData><autoFilter ref="A1:J'+rows.length+'"/></worksheet>'
  });
}
$('download').onclick=()=>{
  const a=document.createElement('a');a.href=URL.createObjectURL(workbook());a.download='Name that tune songs.xlsx';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
};
