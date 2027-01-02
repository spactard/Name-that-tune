// What's for tea: one script for the search, week and favourites pages
const $=id=>document.getElementById(id);
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}};
const store=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
function el(tag,props,...kids){
  const e=Object.assign(document.createElement(tag),props);
  e.append(...kids.flat().filter(k=>k!==null&&k!==false&&k!==undefined&&k!==''));
  return e;
}
const NO_KEY='Nearly there: the recipe key still needs adding. Get a free key at spoonacular.com/food-api, add it in Vercel as SPOONACULAR_KEY, then redeploy.';
async function send(body){
  try{const r=await fetch('/api/food',{method:'POST',headers:{'content-type':'application/json','x-edit-code':encodeURIComponent(read('editCode',''))},body:JSON.stringify(body)});return await r.json()}
  catch(e){return{error:'No connection. Try again.'}}
}
async function api(body){
  let r=await send(body);
  if(r.error==='wrong-code'){
    const code=prompt('Type your edit code (the same one as the song database)');
    if(!code)return{error:'This needs your edit code.'};
    store('editCode',code.trim());r=await send(body);
    if(r.error==='wrong-code'){store('editCode','');r={error:'That edit code was not accepted.'}}
  }
  if(r.error==='no-key')r.error=NO_KEY;
  return r;
}
const page=document.body.dataset.page,say=t=>{$('msg').textContent=t||''};
const DAYS=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
let favs=new Set(),busy=false;
const opts={calories:600,serves:2,quick:false,veggie:false,...read('foodOpts',{})};
const keepOpts=()=>store('foodOpts',opts);

// sensible numbers rather than 236.59 ml
function amount(n,unit){
  if(!n)return'';
  const u=unit.toLowerCase();
  if(u==='g'||u==='ml')n=n>=100?Math.round(n/10)*10:n>=20?Math.round(n/5)*5:Math.max(1,Math.round(n));
  else n=Math.max(.25,Math.round(n*4)/4);
  const whole=Math.floor(n),part={.25:'¼',.5:'½',.75:'¾'}[n-whole]||'';
  const word={tbsps:'tbsp',tbs:'tbsp',tsps:'tsp',servings:'',serving:'',larges:'large',mediums:'medium',smalls:'small'}[u]??unit;
  return(part?(whole||'')+part:String(n))+(word?(u==='g'||u==='ml'||u==='kg'?'':' ')+word:'');
}
const line=(i,scale)=>[amount(i.amount*scale,i.unit),i.name].filter(Boolean).join(' ');

function card(r,action){
  const stars=el('em',{},r.source+' ↗');
  const open=el('button',{className:'open',onclick:()=>detail(r)},
    r.image?el('img',{src:r.image,alt:'',loading:'lazy',referrerPolicy:'no-referrer'}):el('span',{className:'noimg'}),
    el('span',{className:'t'},el('b',{},r.title),
      el('small',{},[r.calories&&r.calories+' cals',r.mins&&r.mins+' mins',r.have>0&&'you have '+r.have+', need '+r.need].filter(Boolean).join(' · ')),stars));
  send({action:'rating',id:r.id}).then(x=>{if(x.stars)stars.textContent='★ '+x.stars+(x.count?' ('+x.count+')':'')+' · '+r.source+' ↗'});
  return el('div',{className:'r'},open,action||heart(r));
}
function heart(r){
  const b=el('button',{className:'icon',ariaLabel:'Favourite'},favs.has(r.id)?'♥':'♡');
  b.setAttribute('aria-pressed',String(favs.has(r.id)));
  b.onclick=async()=>{
    const on=!favs.has(r.id),x=await api({action:'favourite',id:r.id,on});
    if(x.error)return say(x.error);
    favs=new Set(x.favourites);b.textContent=on?'♥':'♡';b.setAttribute('aria-pressed',String(on));
    if(page==='favourites'&&!on)b.closest('.r').remove();
  };
  return b;
}
function detail(r,serves=opts.serves){
  const scale=serves/r.serves,box=$('recipe');
  const day=el('select',{ariaLabel:'Day'},DAYS.map((d,i)=>el('option',{value:i},d)));
  box.replaceChildren(el('div',{className:'in'},
    el('button',{className:'btn alt small',onclick:()=>box.close()},'✕ Close'),
    el('h2',{},r.title),
    r.image?el('img',{src:r.image,alt:'',referrerPolicy:'no-referrer'}):null,
    el('p',{},[r.calories&&r.calories+' cals a serving',r.mins&&r.mins+' mins','amounts for '+serves].filter(Boolean).join(' · ')),
    el('span',{className:'lab'},'Ingredients'),el('ul',{},r.ingredients.map(i=>el('li',{},line(i,scale)))),
    el('span',{className:'lab'},'Method'),r.steps.length?el('ol',{},r.steps.map(s=>el('li',{},s))):el('p',{},'See the method on the website.'),
    r.url?el('a',{href:r.url,target:'_blank',rel:'noopener noreferrer'},'Full recipe at '+r.source+' ↗'):null,
    el('p',{className:'sub'},'Converted amounts are approximate. Check the website if something looks odd.'),
    page!=='week'?el('div',{className:'box'},el('span',{className:'lab'},'Put it in this week'),day,
      el('button',{className:'btn small',onclick:async e=>{const x=await api({action:'use',id:r.id,day:+day.value});e.target.textContent=x.error||'Added ✓'}},'Add to week')):null));
  box.showModal();box.scrollTop=0;
}
async function working(text,job){
  if(busy)return;busy=true;say(text);document.body.style.cursor='progress';
  document.querySelectorAll('.btn').forEach(b=>b.disabled=true);
  const x=await job();
  busy=false;say(x.error);document.body.style.cursor='';
  document.querySelectorAll('.btn').forEach(b=>b.disabled=false);
  return x.error?null:x;
}

// filters shared by the search and week pages
function filters(){
  const label=el('span',{className:'lab'}),range=el('input',{type:'range',min:300,max:1200,step:50,value:opts.calories||1200,ariaLabel:'Maximum calories per serving'});
  const show=()=>label.textContent=opts.calories?'Max calories per serving: '+opts.calories:'Calories: no limit';
  range.oninput=()=>{opts.calories=+range.value>=1200?0:+range.value;show();keepOpts()};show();
  const serves=el('select',{ariaLabel:'How many people'},[1,2,3,4,5,6,8].map(n=>el('option',{value:n},'Serves '+n)));
  serves.value=opts.serves;serves.onchange=()=>{opts.serves=+serves.value;keepOpts()};
  const toggle=(key,text)=>{const b=el('button',{type:'button',className:'chip'+(opts[key]?' on':'')},text);b.setAttribute('aria-pressed',String(opts[key]));
    b.onclick=()=>{opts[key]=!opts[key];b.classList.toggle('on',opts[key]);b.setAttribute('aria-pressed',String(opts[key]));keepOpts()};return b};
  $('filters').replaceChildren(label,range,serves,el('div',{className:'chips'},toggle('quick','Under 30 mins'),toggle('veggie','Veggie')));
}

if(page==='search'){
  let items=read('foodIn',[]);
  const chips=()=>{$('in').replaceChildren(...items.map((t,i)=>el('button',{type:'button',className:'chip on',ariaLabel:'Remove '+t,onclick:()=>{items.splice(i,1);store('foodIn',items);chips()}},t+' ✕')))};
  const add=()=>{for(const t of $('add').value.split(',').map(x=>x.trim().toLowerCase()).filter(Boolean))if(!items.includes(t)&&items.length<12)items.push(t);$('add').value='';store('foodIn',items);chips()};
  $('addForm').onsubmit=e=>{e.preventDefault();add()};
  $('find').onclick=async()=>{
    add();
    const x=await working('Looking…',()=>api({action:'search',ingredients:items,opts}));
    if(!x)return;
    favs=new Set(x.favourites);
    $('results').replaceChildren(...x.recipes.map(r=>card(r)));
    say(x.recipes.length?'':'Nothing matched. Try fewer ingredients or a higher calorie limit.');
    $('results').scrollIntoView({behavior:'smooth'});
  };
  chips();filters();
}

if(page==='week'){
  let week=null;
  const draw=()=>{
    const rs=week?week.recipes:[];
    $('results').replaceChildren(...rs.flatMap((r,i)=>[el('span',{className:'day'},DAYS[i]),
      card({...r,have:0},el('button',{className:'icon',ariaLabel:'Swap '+DAYS[i],onclick:async()=>show(await working('Finding another…',()=>api({action:'swap',id:r.id})))},'🔄'))]));
    $('results').querySelectorAll('.open').forEach((b,i)=>b.onclick=()=>detail(rs[i],week.serves));
    $('shop').hidden=!rs.length;
  };
  const show=x=>{if(!x)return;week=x.week;favs=new Set(x.favourites);draw()};
  $('plan').onclick=async()=>{
    if(week&&!confirm('Replace this week’s dinners with new ones?'))return;
    show(await working('Planning your week…',()=>api({action:'plan',days:+$('days').value,opts})));
  };
  $('shop').onclick=()=>{
    const total=new Map();
    for(const r of week.recipes)for(const i of r.ingredients){
      const k=i.name+'|'+i.unit.toLowerCase().replace(/s$/,'');
      const t=total.get(k)||total.set(k,{...i,amount:0}).get(k);t.amount+=i.amount*week.serves/r.serves;
    }
    const ticked=new Set(read('foodTicked',[])),box=$('recipe');
    const items=[...total.values()].sort((a,b)=>a.name.localeCompare(b.name)).map(i=>line(i,1));
    box.replaceChildren(el('div',{className:'in'},el('button',{className:'btn alt small',onclick:()=>box.close()},'✕ Close'),el('h2',{},'Shopping list'),
      el('ul',{className:'list'},items.map(text=>el('li',{},el('label',{},el('input',{type:'checkbox',checked:ticked.has(text),onchange:e=>{e.target.checked?ticked.add(text):ticked.delete(text);store('foodTicked',[...ticked])}}),el('span',{},text)))))));
    box.showModal();
  };
  filters();
  working('Loading your week…',()=>api({action:'week'})).then(show);
}

if(page==='favourites'){
  working('Loading…',()=>api({action:'favourites'})).then(x=>{
    if(!x)return;
    favs=new Set(x.favourites);
    $('results').replaceChildren(...x.recipes.map(r=>card(r)));
    if(!x.recipes.length)say('No favourites yet. Tap ♡ on any recipe to keep it here.');
  });
}
