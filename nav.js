// menu bar shared by every page; it can be hidden and stays hidden until opened again
(()=>{
  if(window!==window.top)return; // not inside the panels of the one-screen page
  // each game lists its own pages; add new games or projects here
  const GAMES=[
    {label:'🎵 Tunes',name:'Name That Tune',pages:[['tune','▶ Play'],['tv','🎮 Game board (with host)'],['songs','🎵 Songs'],['board','📺 Board only'],['host','🎤 Host only'],['lyrics','✏️ Lyrics test']]},
    {label:'😂 Memes',name:'Meme Night',pages:[['memes/index','▶ Start'],['memes/practice','🧪 Solo test'],['memes/cards','🗂️ Captions and pictures']]},
    {label:'🧠 1 in 100',name:'One in a Hundred',pages:[['club/index','▶ Start']]}
  ];
  const url=id=>'/'+(id.endsWith('/index')?id.slice(0,-5):id+'.html');
  let here=location.pathname.replace(/^\/|\.html$/g,'')||'index';
  if(here==='memes'||here==='club')here+='/';
  if(here.endsWith('/'))here+='index';
  const section=GAMES.find(g=>g.pages.some(p=>p[0]===here));
  const style=document.createElement('style');
  style.textContent=`#navbar{position:fixed;top:0;left:0;right:0;height:42px;z-index:20;display:flex;align-items:center;gap:4px;padding:0 8px;background:#0b0914;border-bottom:2px solid #a48bff;font:700 14px system-ui,sans-serif;text-shadow:none}
#navbar a,#navbar button,#navtab{flex:none;width:auto;color:#f6f3ff;text-decoration:none;font:700 14px system-ui,sans-serif;letter-spacing:0;background:none;border:0;box-shadow:none;transform:none;border-radius:99px;padding:5px 10px;cursor:pointer;white-space:nowrap}
#navbar a.on,#navmenu a.on{background:#a48bff;color:#14121d}
#navbar .game{border:1px solid #4a4470;padding:5px 9px}#navbar .game.on{background:#a48bff;border-color:#a48bff;color:#14121d}
#navbar #navhide{margin-left:auto;border:1px solid #4a4470}
@media (max-width:360px){#navbar{gap:2px;padding:0 3px}#navbar a,#navbar button{font-size:11.5px;padding:4px 5px}#navbar .game{padding:4px 5px}}
.navmenu{position:fixed;top:44px;z-index:21;display:grid;gap:4px;padding:8px;min-width:200px;background:#0b0914;border:2px solid #a48bff;border-radius:14px;box-shadow:0 10px 30px #000a;font:700 14px system-ui,sans-serif;text-align:left}
.navmenu b{color:#b9b0da;font-size:12px;padding:2px 10px;text-shadow:none}
.navmenu a{color:#f6f3ff;text-decoration:none;font:700 15px system-ui,sans-serif;padding:9px 10px;border-radius:99px;white-space:nowrap;background:none;border:0;box-shadow:none;transform:none;text-shadow:none}
.navmenu a.on{background:#a48bff;color:#14121d}
#navtab{position:fixed;top:4px;left:4px;z-index:20;background:#0b0914cc;border:1px solid #4a4470;font-size:16px}
#navsongs{position:fixed;left:0;right:0;bottom:0;top:var(--nav,0px);width:100%;height:calc(100% - var(--nav,0px));border:0;background:#15131c;z-index:19}
[hidden]#navbar,[hidden]#navtab,[hidden].navmenu{display:none}
body.hasnav:not(:has(#game)):not(:has(iframe[title=Board])){padding-top:54px}`;
  document.head.append(style);
  const make=(tag,id,text)=>{const e=document.createElement(tag);if(id)e.id=id;if(text)e.textContent=text;return e};
  const bar=make('nav','navbar'),tab=make('button','navtab','☰'),menus=[];
  tab.setAttribute('aria-label','Show menu');
  const link=(id,label,on)=>{const a=make('a','',label);a.href=url(id);a.dataset.page=id;if(on)a.className='on';return a};
  bar.append(link('index','🏠',here==='index'));
  bar.firstChild.setAttribute('aria-label','Bonspace home');
  const closeAll=()=>menus.forEach(([button,menu])=>{menu.hidden=true;button.setAttribute('aria-expanded','false')});
  addEventListener('click',closeAll);
  addEventListener('keydown',e=>{if(e.key==='Escape')closeAll()});
  let over=null;
  const mark=id=>menus.forEach(([,menu])=>menu.querySelectorAll('a').forEach(a=>a.classList.toggle('on',a.dataset.page===id)));
  for(const game of GAMES){
    const on=game===section;
    // a game with only one page needs no drop-down
    if(game.pages.length===1){const a=link(game.pages[0][0],game.label,on);a.classList.add('game');bar.append(a);continue}
    const button=make('button','',game.label+' ▾'),menu=make('div');
    button.className='game'+(on?' on':'');button.setAttribute('aria-expanded','false');
    menu.className='navmenu';menu.hidden=true;menu.append(make('b','',game.name));
    for(const [id,label] of game.pages){
      const a=link(id,label,id===here);menu.append(a);
      // during a game the song admin opens on top, so the current song is not lost
      if(here==='tv'&&(id==='songs'||id==='tv'))a.onclick=e=>{
        e.preventDefault();
        if(id==='songs'&&!over){over=make('iframe','navsongs');over.src='/songs.html';over.title='Songs admin';document.body.append(over)}
        if(over)over.style.display=id==='songs'?'':'none';
        mark(id);
      };
    }
    button.onclick=e=>{
      e.stopPropagation();const show=menu.hidden;closeAll();if(!show)return;
      menu.hidden=false;button.setAttribute('aria-expanded','true');
      menu.style.left=Math.max(6,Math.min(button.getBoundingClientRect().left,innerWidth-menu.offsetWidth-6))+'px';
    };
    menus.push([button,menu]);bar.append(button);
  }
  const hide=make('button','navhide','✕');hide.setAttribute('aria-label','Hide menu');bar.append(hide);
  const show=on=>{
    bar.hidden=!on;tab.hidden=on;closeAll();document.body.classList.toggle('hasnav',on);
    document.documentElement.style.setProperty('--nav',on?'42px':'0px');
    try{localStorage.setItem('nav',on?'':'hidden')}catch(e){}
  };
  hide.onclick=()=>show(false);tab.onclick=e=>{e.stopPropagation();show(true)};
  document.body.append(bar,...menus.map(m=>m[1]),tab);
  let hidden=false;try{hidden=localStorage.getItem('nav')==='hidden'}catch(e){}
  show(!hidden);
})();
