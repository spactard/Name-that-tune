// board rules shared by host.html and board.html
const C=['#ff8a8a','#ffb066','#ffd66b','#8ee39a','#6fe0d6','#7fc8ff','#c4a2ff'];
const D=['60s','70s','80s','90s','2000s','2010s','2020s'];
const P=['#d6336c','#1c7ed6','#2b8a3e','#e8590c','#7048e8','#0c8599'];
const LAST=29;
// every pair has at least one decade between its two choices
const pairs=[[0,2],[3,5],[1,4],[2,6],[0,3],[4,6],[1,5],[0,4],[2,5],[1,3],[0,6],[2,4],[1,6],[0,5],[3,6]];
const squares=[];let k=0;
for(let i=0;i<=LAST;i++){
  if(i===0||i===LAST||i%6===0)squares.push(null);
  else squares.push(pairs[k++%pairs.length]);
}
