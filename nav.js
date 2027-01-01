// menu bar shared by every page; it can be hidden and stays hidden until opened again
(()=>{
  if(window!==window.top)return; // not inside the panels of the one-screen page
  // each game lists its own pages; add new games or projects here
  const GAMES=[
    {label:'🎵 Name That Tune',pages:[['tune','Start'],['tv','🎮 Game'],['board','📺 Board'],['host','🎤 Host'],['songs','🎵 Songs'],['lyrics','✏️ Lyrics test']]},
    {label:'😂 Meme Night',pages:[['memes/index','Start'],['memes/practice','🧪 Solo test'],['memes/cards','🗂️ Captions']]},
    {label:'🧠 One in a Hundred',pages:[['club/index','Start']]}
  ];
  const url=id=>'/'+(id.endsWith('/index')?id.slice(0,-5):id+'.html');
  let here=location.pathname.replace(/^\/|\.html$/g,'')||'index';
  if(here==='memes'||here==='club')here+='/';
  if(here.endsWith('/'))here+='index';
  const section=GAMES.find(g=>g.pages.some(p=>p[0]===here));
  const style=document.createElement('style');
  style.textContent=`#navbar{position:fixed;top:0;left:0;right:0;height:42px;z-index:20;display:flex;align-items:center;gap:4px;padding:0 8px;background:#0b0914;border-bottom:2px solid #a48bff;font:700 14px system-ui,sans-serif;text-shadow:none}
#navbar a,#navbar button,#navtab,#navmenu a{flex:none;width:auto;color:#f6f3ff;text-decoration:none;font:700 14px system-ui,sans-serif;letter-spacing:0;background:none;border:0;box-shadow:none;transform:none;border-radius:99px;padding:5px 10px;cursor:pointer;white-space:nowrap}
#navbar a.on,#navmenu a.on{background:#a48bff;color:#14121d}
#navpages{display:flex;flex:1;min-width:0;overflow-x:auto;gap:2px;border-left:1px solid #4a4470;margin-left:2px;padding-left:4px;scrollbar-width:none}
#navbar #navgames{border:1px solid #4a4470}#navbar #navhide{margin-left:auto;border:1px solid #4a4470}
#navmenu{position:fixed;top:44px;left:8px;z-index:21;display:grid;gap:4px;padding:8px;background:#0b0914;border:2px solid #a48bff;border-radius:14px;box-shadow:0 10px 30px #000a}
#navtab{position:fixed;top:4px;left:4px;z-index:20;background:#0b0914cc;border:1px solid #4a4470;font-size:16px}
#navsongs{position:fixed;left:0;right:0;bottom:0;top:var(--nav,0px);width:100%;height:calc(100% - var(--nav,0px));border:0;background:#15131c;z-index:19}
[hidden]#navbar,[hidden]#navtab,[hidden]#navmenu{display:none}
body.hasnav:not(:has(#game)):not(:has(iframe[title=Board])){padding-top:54px}`;
  document.head.append(style);
  const make=(tag,id,text)=>{const e=document.createElement(tag);if(id)e.id=id;if(text)e.textContent=text;return e};
  const bar=make('nav','navbar'),menu=make('div','navmenu'),tab=make('button','navtab','☰');
  tab.setAttribute('aria-label','Show menu');menu.hidden=true;
  const link=(id,label,on)=>{const a=make('a','',label);a.href=url(id);a.dataset.page=id;if(on)a.className='on';return a};
  bar.append(link('index','🏠',here==='index'));
  bar.firstChild.setAttribute('aria-label','Bonspace home');
  const games=make('button','navgames','🎲 Games ▾');games.setAttribute('aria-expanded','false');bar.append(games);
  GAMES.forEach(g=>menu.append(link(g.pages[0][0],g.label,g===section)));
  const open=on=>{menu.hidden=!on;games.setAttribute('aria-expanded',on)};
  games.onclick=e=>{e.stopPropagation();open(menu.hidden)};
  addEventListener('click',()=>open(false));
  addEventListener('keydown',e=>{if(e.key==='Escape')open(false)});
  let over=null;
  const mark=id=>bar.querySelectorAll('#navpages a').forEach(a=>a.classList.toggle('on',a.dataset.page===id));
  if(section){
    const pages=make('div','navpages');
    for(const [id,label] of section.pages){
      const a=link(id,label,id===here);pages.append(a);
      // during a game the song admin opens on top, so the current song is not lost
      if(here==='tv'&&(id==='songs'||id==='tv'))a.onclick=e=>{
        e.preventDefault();
        if(id==='songs'&&!over){over=make('iframe','navsongs');over.src='/songs.html';over.title='Songs admin';document.body.append(over)}
        if(over)over.style.display=id==='songs'?'':'none';
        mark(id);
      };
    }
    bar.append(pages);
  }
  const hide=make('button','navhide','✕');hide.setAttribute('aria-label','Hide menu');bar.append(hide);
  const show=on=>{
    bar.hidden=!on;tab.hidden=on;open(false);document.body.classList.toggle('hasnav',on);
    document.documentElement.style.setProperty('--nav',on?'42px':'0px');
    try{localStorage.setItem('nav',on?'':'hidden')}catch(e){}
  };
  hide.onclick=()=>show(false);tab.onclick=e=>{e.stopPropagation();show(true)};
  document.body.append(bar,menu,tab);
  let hidden=false;try{hidden=localStorage.getItem('nav')==='hidden'}catch(e){}
  show(!hidden);
})();
