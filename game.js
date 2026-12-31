// board rules shared by host.html and board.html
const C=['#ff8a8a','#ffb066','#ffd66b','#8ee39a','#6fe0d6','#7fc8ff','#c4a2ff'];
const D=['60s','70s','80s','90s','2000s','2010s','2020s'];
const P=['#d6336c','#1c7ed6','#2b8a3e','#e8590c','#7048e8','#0c8599'];
const ART={
 "discoman": "<svg viewBox=\"0 0 40 40\" aria-hidden=\"true\"><circle cx=\"19\" cy=\"7.6\" r=\"5.2\" fill=\"#3a2414\"/><circle cx=\"19\" cy=\"9.6\" r=\"4.1\" fill=\"#f2c29b\"/><path d=\"M21 17 L27 13 L32 5 M17 17 L10.5 20.5 L15.5 24\" fill=\"none\" stroke=\"#14121d\" stroke-width=\"5.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M21 17 L27 13 L32 5 M17 17 L10.5 20.5 L15.5 24\" fill=\"none\" stroke=\"#ffffff\" stroke-width=\"3.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><circle cx=\"33\" cy=\"3.6\" r=\"2.1\" fill=\"#f2c29b\"/><path d=\"M15.5 14.5 H22.5 L22 24 L27 31 L30.5 37.5 H23 L22.5 33 L19 27.5 L15.5 33 L15.5 37.5 H8 L11.5 31 L16 24 Z\" fill=\"#ffffff\" stroke=\"#14121d\" stroke-width=\"1.1\" stroke-linejoin=\"round\"/><path d=\"M16.8 14.6 L19 19.5 L21.2 14.6 Z\" fill=\"#f2c29b\"/><path d=\"M16 23.6 H22\" stroke=\"#14121d\" stroke-width=\"2\"/></svg>",
 "discowoman": "<svg viewBox=\"0 0 40 40\" aria-hidden=\"true\"><circle cx=\"19\" cy=\"9\" r=\"7.6\" fill=\"#1d120c\"/><circle cx=\"19\" cy=\"9.6\" r=\"4.1\" fill=\"#a9673f\"/><path d=\"M21 17 L27 13 L32 5 M17 17 L10.5 20.5 L15.5 24\" fill=\"none\" stroke=\"#14121d\" stroke-width=\"5.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M21 17 L27 13 L32 5 M17 17 L10.5 20.5 L15.5 24\" fill=\"none\" stroke=\"#ff4fb0\" stroke-width=\"3.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><circle cx=\"33\" cy=\"3.6\" r=\"2.1\" fill=\"#a9673f\"/><path d=\"M15.5 14.5 H22.5 L22 24 L27 31 L30.5 37.5 H23 L22.5 33 L19 27.5 L15.5 33 L15.5 37.5 H8 L11.5 31 L16 24 Z\" fill=\"#ff4fb0\" stroke=\"#14121d\" stroke-width=\"1.1\" stroke-linejoin=\"round\"/><path d=\"M16.8 14.6 L19 19.5 L21.2 14.6 Z\" fill=\"#a9673f\"/><path d=\"M16 23.6 H22\" stroke=\"#ffd400\" stroke-width=\"2\"/></svg>",
 "ball": "<svg viewBox=\"0 0 40 40\" aria-hidden=\"true\"><defs><clipPath id=\"db\"><circle cx=\"20\" cy=\"22\" r=\"15\"/></clipPath></defs><path d=\"M20 0 V8\" stroke=\"#fff\" stroke-width=\"1.6\"/><circle cx=\"20\" cy=\"22\" r=\"15\" fill=\"#c9d3ea\"/><g clip-path=\"url(#db)\" fill=\"#8d9bc0\"><path d=\"M5 7h5v5H5zM15 7h5v5h-5zM25 7h5v5h-5zM10 12h5v5h-5zM20 12h5v5h-5zM30 12h5v5h-5zM5 17h5v5H5zM15 17h5v5h-5zM25 17h5v5h-5zM10 22h5v5h-5zM20 22h5v5h-5zM30 22h5v5h-5zM5 27h5v5H5zM15 27h5v5h-5zM25 27h5v5h-5zM10 32h5v5h-5zM20 32h5v5h-5z\"/><path d=\"M15 12h5v5h-5z\" fill=\"#fff\"/><path d=\"M25 22h5v5h-5z\" fill=\"#ff8ad0\"/><path d=\"M10 27h5v5h-5z\" fill=\"#6fe0d6\"/></g><path d=\"M34 6 l1.3 3.2 3.2 1.3 -3.2 1.3 -1.3 3.2 -1.3 -3.2 -3.2 -1.3 3.2 -1.3 z\" fill=\"#fff\"/></svg>",
 "cassette": "<svg viewBox=\"0 0 40 40\" aria-hidden=\"true\"><rect x=\"2\" y=\"8\" width=\"36\" height=\"24\" rx=\"3\" fill=\"#23202e\" stroke=\"#fff\" stroke-width=\"1.4\"/><rect x=\"6\" y=\"11\" width=\"28\" height=\"14\" rx=\"1.5\" fill=\"#ffd66b\"/><path d=\"M6 14.5 H34\" stroke=\"#ff5c8a\" stroke-width=\"2.4\"/><rect x=\"11\" y=\"17\" width=\"18\" height=\"6.4\" rx=\"3.2\" fill=\"#23202e\"/><circle cx=\"14.5\" cy=\"20.2\" r=\"2.2\" fill=\"#fff\"/><circle cx=\"25.5\" cy=\"20.2\" r=\"2.2\" fill=\"#fff\"/><path d=\"M11 32 L13.5 27 H26.5 L29 32 Z\" fill=\"#6b6685\"/></svg>"
};
const ICONS=['🎤','ball','cassette','discoman','discowoman','🎸','🥁','🎷','🎹','🎺','🎻','🪗','🎧','📻','💿','jukebox','boombox','gramophone'];
const NAMES={'🎤':'Microphone',ball:'Disco ball',cassette:'Cassette tape',discoman:'Disco man',discowoman:'Disco woman','🎸':'Guitar','🥁':'Drum','🎷':'Saxophone','🎹':'Keyboard','🎺':'Trumpet','🎻':'Violin','🪗':'Accordion','🎧':'Headphones','📻':'Radio','💿':'Disc',jukebox:'Jukebox',boombox:'Boombox',gramophone:'Gramophone'};
const START=['🎤','ball','cassette','discoman','discowoman','🎸'];
const iconOf=(p,i)=>p.icon||START[i];
const showIcon=(e,id)=>{if(ART[id])e.innerHTML=ART[id];else e.textContent=id;return e};
const V='<svg viewBox="0 0 40 40" width="100%" height="100%">';
ART.jukebox=V+'<path d="M7 37V17a13 13 0 0 1 26 0v20z" fill="#b3202a" stroke="#2b1408" stroke-width="2"/><path d="M11 20v-3a9 9 0 0 1 18 0v3z" fill="#ffd23f" stroke="#2b1408" stroke-width="1.5"/><path d="M15 20l2-10M25 20l-2-10M20 20V9" stroke="#e8710a" stroke-width="1.5"/><rect x="11" y="23" width="18" height="11" rx="2" fill="#2b1408"/><path d="M15 25v7M20 25v7M25 25v7" stroke="#ffd23f" stroke-width="2"/></svg>';
ART.boombox=V+'<path d="M11 14V8h18v6" fill="none" stroke="#222" stroke-width="3"/><rect x="2" y="13" width="36" height="22" rx="3" fill="#4a5563" stroke="#111" stroke-width="2"/><circle cx="11" cy="26" r="6.5" fill="#111" stroke="#e5e7eb" stroke-width="2"/><circle cx="29" cy="26" r="6.5" fill="#111" stroke="#e5e7eb" stroke-width="2"/><rect x="15" y="16" width="10" height="5" fill="#9ee6ff"/><path d="M17 26h6M17 30h6" stroke="#ffd23f" stroke-width="2"/></svg>';
ART.gramophone=V+'<path d="M19 22C19 12 26 4 37 3c2 8-2 17-12 17l-2 5z" fill="#ffd23f" stroke="#2b1408" stroke-width="2" stroke-linejoin="round"/><ellipse cx="31" cy="11" rx="5" ry="8.5" transform="rotate(40 31 11)" fill="#e8960a" stroke="#2b1408" stroke-width="1.5"/><ellipse cx="17" cy="26" rx="12" ry="3.5" fill="#111" stroke="#e5e7eb" stroke-width="1.5"/><rect x="4" y="28" width="28" height="10" rx="2" fill="#8a4b22" stroke="#2b1408" stroke-width="2"/><path d="M9 33h18" stroke="#ffd23f" stroke-width="2"/></svg>';
const LAST=29;
// every pair has at least one decade between its two choices
const pairs=[[0,2],[3,5],[1,4],[2,6],[0,3],[4,6],[1,5],[0,4],[2,5],[1,3],[0,6],[2,4],[1,6],[0,5],[3,6]];
const squares=[];let k=0;
for(let i=0;i<=LAST;i++){
  if(i===0||i===LAST||i%6===0)squares.push(null);
  else squares.push(pairs[k++%pairs.length]);
}
// final showdown: reaching FINISH is not enough, a team must then name artist AND song on its own turn
const showdown=S=>!!S&&S.winner===null&&S.players[S.turn].pos===LAST;
function applyMove(S,who,n,endTurn){
  const p=S.players[who];
  if(endTurn&&p.pos===LAST){if(n>=2)S.winner=who}else p.pos=Math.min(LAST,p.pos+n);
  if(endTurn&&S.winner===null)S.turn=(S.turn+1)%S.players.length;
}
function fanfare(){
  try{const a=new AudioContext();
    [[523,0,.16],[523,.18,.16],[523,.36,.16],[659,.54,.4],[587,.98,.16],[659,1.16,.16],[784,1.34,.9]].forEach(([f,at,len])=>{
      const o=a.createOscillator(),g=a.createGain(),t=a.currentTime+at;o.type='triangle';o.frequency.value=f;
      g.gain.setValueAtTime(.25,t);g.gain.exponentialRampToValueAtTime(.001,t+len);o.connect(g);g.connect(a.destination);o.start(t);o.stop(t+len)});
    setTimeout(()=>a.close(),3000);
  }catch(e){}
}
