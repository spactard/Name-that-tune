// menu bar shared by every page; it can be hidden and stays hidden until opened again
(()=>{
  if(window!==window.top)return; // not inside the panels of the one-screen page
  const PAGES=[['index.html','🏠 Home'],['tv.html','🎮 Game'],['board.html','📺 Board'],['host.html','🎤 Host'],['songs.html','🎵 Songs admin'],['lyrics.html','✏️ Lyrics test'],['memes/index.html','😂 Meme Night'],['club/index.html','🧠 1 in 100'],['night.html','🎉 Game Night']];
  const sub=location.pathname.match(/\/(memes|club)(\/|$)/)?.[1];
  const file=location.pathname.split('/').pop().replace(/\.html$/,'')||'index';
  const here=sub?sub+'/index':file;
  const style=document.createElement('style');
  style.textContent=`#navbar{position:fixed;top:0;left:0;right:0;height:42px;z-index:20;display:flex;align-items:center;gap:4px;padding:0 8px;overflow-x:auto;background:#0b0914;border-bottom:2px solid #a48bff;font:700 14px system-ui,sans-serif}
#navbar a,#navbar button,#navtab{flex:none;color:#f6f3ff;text-decoration:none;font:inherit;background:none;border:0;border-radius:99px;padding:5px 11px;cursor:pointer;white-space:nowrap}
#navbar a.on{background:#a48bff;color:#14121d}#navbar button{margin-left:auto;border:1px solid #4a4470}
#navtab{position:fixed;top:4px;left:4px;z-index:20;background:#0b0914cc;border:1px solid #4a4470;font:700 16px system-ui,sans-serif}
#navsongs{position:fixed;left:0;right:0;bottom:0;top:var(--nav,0px);width:100%;height:calc(100% - var(--nav,0px));border:0;background:#15131c;z-index:19}
[hidden]#navbar,[hidden]#navtab{display:none}
body.hasnav:not(:has(#game)):not(:has(iframe[title=Board])){padding-top:54px}`;
  document.head.append(style);
  const bar=document.createElement('nav'),tab=document.createElement('button');
  bar.id='navbar';tab.id='navtab';tab.textContent='☰';tab.setAttribute('aria-label','Show menu');
  let over=null;
  const mark=id=>bar.querySelectorAll('a').forEach(a=>a.classList.toggle('on',a.dataset.page===id));
  for(const [href,label] of PAGES){
    const a=document.createElement('a'),id=href.replace('.html','');a.href=(sub?'../':'')+href;a.textContent=label;a.dataset.page=id;bar.append(a);
    // during a game the song admin opens on top, so the current song is not lost
    if(here==='tv'&&(id==='songs'||id==='tv'))a.onclick=e=>{
      e.preventDefault();
      if(id==='songs'&&!over){over=document.createElement('iframe');over.id='navsongs';over.src='songs.html';over.title='Songs admin';document.body.append(over)}
      if(over)over.hidden=id!=='songs';
      if(over)over.style.display=id==='songs'?'':'none';
      mark(id);
    };
  }
  const hide=document.createElement('button');hide.textContent='Hide ✕';bar.append(hide);
  const show=on=>{
    bar.hidden=!on;tab.hidden=on;document.body.classList.toggle('hasnav',on);
    document.documentElement.style.setProperty('--nav',on?'42px':'0px');
    try{localStorage.setItem('nav',on?'':'hidden')}catch(e){}
  };
  hide.onclick=()=>show(false);tab.onclick=()=>show(true);
  document.body.append(bar,tab);mark(here);
  let hidden=false;try{hidden=localStorage.getItem('nav')==='hidden'}catch(e){}
  show(!hidden);
})();
