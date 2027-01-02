// menu bar shared by every page; it can be hidden and stays hidden until opened again
(()=>{
  if(window!==window.top)return; // not inside the panels of the one-screen page
  // each game lists its own pages; add new games or projects here
  const GAMES=[
    {label:'Tunes',colour:'#ff7ab6',name:'Name That Tune',pages:[['tune','Play'],['tv','Game board (with host)'],['songs','Settings'],['board','Board only'],['host','Host only'],['lyrics','Lyrics test']]},
    {label:'Memes',colour:'#ffd66b',name:'Meme Night',pages:[['memes/index','Play'],['memes/practice','Solo test'],['memes/cards','Settings']]},
    {label:'Quiz',colour:'#7fc8ff',name:'One in a Hundred',pages:[['club/index','Play'],['club/settings','Settings']]},
    {label:'Food',colour:'#ff7a4d',name:'What’s for tea?',pages:[['food/index','Find recipes'],['food/week','This week'],['food/favourites','Favourites']]}
  ];
  const url=id=>'/'+(id.endsWith('/index')?id.slice(0,-5):id+'.html');
  let here=location.pathname.replace(/^\/|\.html$/g,'')||'index';
  if(here==='memes'||here==='club'||here==='food')here+='/';
  if(here.endsWith('/'))here+='index';
  const section=GAMES.find(g=>g.pages.some(p=>p[0]===here));
  const style=document.createElement('style');
  style.textContent=`@font-face{font-family:'NavTitle';src:url(/fonts/anton.ttf);font-display:swap}
@font-face{font-family:'NavText';src:url(/fonts/dmsans.ttf);font-weight:100 900;font-display:swap}
#navbar{position:fixed;top:0;left:0;right:0;height:48px;z-index:20;display:flex;align-items:stretch;gap:18px;padding:0 10px 0 16px;background:#0e0b1bf2;border-bottom:1px solid #ffffff1a;text-shadow:none}
#navbar a,#navbar button,#navtab{flex:none;display:flex;align-items:center;width:auto;margin:0;color:#bdb6da;text-decoration:none;font:700 14px NavText,system-ui,sans-serif;letter-spacing:0;text-transform:none;background:none;border:0;border-radius:0;box-shadow:none;transform:none;padding:0;cursor:pointer;white-space:nowrap}
#navbar #navhome{margin-right:auto;color:#f6f3ff;font:400 19px NavTitle,Impact,sans-serif;letter-spacing:1px;text-transform:uppercase}
#navbar .game{border-top:3px solid transparent;border-bottom:3px solid transparent}
#navbar .game.on,#navbar .game[aria-expanded=true]{color:#fff;border-bottom-color:var(--c)}
#navbar #navhide{color:#8f88b5;font-size:17px;padding:0 6px}
@media (max-width:370px){#navbar{gap:7px!important;padding-left:6px!important}#navbar #navhome{font-size:14px!important}}
@media (max-width:430px){#navbar{gap:11px;padding:0 4px 0 10px}#navbar a,#navbar button{font-size:13px}#navbar #navhome{font-size:16px}}
.navmenu{position:fixed;top:49px;z-index:21;display:grid;min-width:240px;max-height:calc(100vh - 60px);overflow:auto;padding:6px 0;background:#17132b;border:1px solid #ffffff1f;border-top:3px solid var(--c);border-radius:0 0 14px 14px;box-shadow:0 18px 40px #000b;text-align:left}
.navmenu a{color:#f6f3ff;text-decoration:none;font:600 15px NavText,system-ui,sans-serif;padding:11px 18px;white-space:nowrap;background:none;border:0;border-radius:0;box-shadow:none;transform:none;text-shadow:none}
.navmenu a.on{color:var(--c)}
.navmenu a:hover{background:#ffffff12}
#navtab{position:fixed;top:6px;left:6px;z-index:20;background:#0e0b1be6;border:1px solid #ffffff33;border-radius:99px;padding:6px 12px;color:#f6f3ff;font-size:16px}
#navsongs{position:fixed;left:0;right:0;bottom:0;top:var(--nav,0px);width:100%;height:calc(100% - var(--nav,0px));border:0;background:#15131c;z-index:19}
[hidden]#navbar,[hidden]#navtab,[hidden].navmenu{display:none}
body.hasnav:not(:has(#game)):not(:has(iframe[title=Board])){padding-top:60px}
body.navoff:not(:has(#game)):not(:has(iframe[title=Board])){padding-top:46px}`;
  document.head.append(style);
  const make=(tag,id,text)=>{const e=document.createElement(tag);if(id)e.id=id;if(text)e.textContent=text;return e};
  const bar=make('nav','navbar'),tab=make('button','navtab','☰'),menus=[];
  tab.setAttribute('aria-label','Show menu');
  const link=(id,label,on)=>{const a=make('a','',label);a.href=url(id);a.dataset.page=id;if(on)a.className='on';return a};
  bar.append(link('index','Bonspace',here==='index'));
  bar.firstChild.id='navhome';
  bar.firstChild.setAttribute('aria-label','Bonspace home');
  const closeAll=()=>menus.forEach(([button,menu])=>{menu.hidden=true;button.setAttribute('aria-expanded','false')});
  addEventListener('click',closeAll);
  addEventListener('keydown',e=>{if(e.key==='Escape')closeAll()});
  let over=null;
  const mark=id=>menus.forEach(([,menu])=>menu.querySelectorAll('a').forEach(a=>a.classList.toggle('on',a.dataset.page===id)));
  for(const game of GAMES){
    const on=game===section;
    // a game with only one page needs no drop-down
    if(game.pages.length===1){const a=link(game.pages[0][0],game.label,on);a.classList.add('game');a.style.setProperty('--c',game.colour);bar.append(a);continue}
    const button=make('button','',game.label+' ▾'),menu=make('div');
    button.className='game'+(on?' on':'');button.setAttribute('aria-expanded','false');
    menu.className='navmenu';menu.hidden=true;menu.setAttribute('aria-label',game.name);
    button.style.setProperty('--c',game.colour);menu.style.setProperty('--c',game.colour);
    for(const [id,label] of game.pages){
      const a=link(id,label,id===here);menu.append(a);
      // during a game the song admin opens on top, so the current song is not lost
      if(here==='tv'&&(id==='songs'||id==='tv'))a.onclick=e=>{
        e.preventDefault();
        if(id==='songs'&&!over){over=make('iframe','navsongs');over.src='/songs.html';over.title='Settings';document.body.append(over)}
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
    bar.hidden=!on;tab.hidden=on;closeAll();document.body.classList.toggle('hasnav',on);document.body.classList.toggle('navoff',!on);
    document.documentElement.style.setProperty('--nav',on?'48px':'0px');
    try{localStorage.setItem('nav',on?'':'hidden')}catch(e){}
  };
  hide.onclick=()=>show(false);tab.onclick=e=>{e.stopPropagation();show(true)};
  document.body.append(bar,...menus.map(m=>m[1]),tab);
  let hidden=false;try{hidden=localStorage.getItem('nav')==='hidden'}catch(e){}
  show(!hidden);
})();
