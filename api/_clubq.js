// Puzzles written for this game. Percentages are a guide to difficulty, not polled.
// Pictures are drawn here in code, so the answers that depend on them are worked out, not typed.
const q = (text, answers, why, extra = {}) => ({ text, answers: [].concat(answers), why, ...extra });
const INK = '#17102e', PINK = '#ff3d8b', YEL = '#ffd23f', TEAL = '#22d3ee';
const ABCD = ['A', 'B', 'C', 'D'];
const svg = (w, h, body) => `<svg viewBox="0 0 ${w} ${h}" stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;
const txt = (x, y, t, size = 22, fill = INK) => `<text x="${x}" y="${y}" font-size="${size}" font-family="sans-serif" font-weight="700" text-anchor="middle" fill="${fill}" stroke="none">${t}</text>`;
const rect = (x, y, w, h, fill = '#fff') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
const line = (x1, y1, x2, y2, w = 3) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke-width="${w}" fill="none"/>`;
const dot = (x, y, r, fill = INK) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const poly = (pts, fill) => `<polygon points="${pts.map(p => p.join(',')).join(' ')}" fill="${fill}"/>`;
const shape = (kind, x, y, r, fill) => ({
  circle: () => dot(x, y, r, fill),
  square: () => rect(x - r * .85, y - r * .85, r * 1.7, r * 1.7, fill),
  triangle: () => poly([[x, y - r], [x + r, y + r * .8], [x - r, y + r * .8]], fill),
  star: () => poly([...Array(10)].map((_, i) => { const a = Math.PI * i / 5, d = i % 2 ? r * .45 : r * 1.1; return [x + d * Math.sin(a), y - d * Math.cos(a)]; }), fill),
  heart: () => `<path d="M${x} ${y + r}C${x - r * 1.8} ${y - r * .3} ${x - r * .7} ${y - r * 1.4} ${x} ${y - r * .4}C${x + r * .7} ${y - r * 1.4} ${x + r * 1.8} ${y - r * .3} ${x} ${y + r}Z" fill="${fill}"/>`,
  cross: () => poly([[-1, -.35], [-.35, -.35], [-.35, -1], [.35, -1], [.35, -.35], [1, -.35], [1, .35], [.35, .35], [.35, 1], [-.35, 1], [-.35, .35], [-1, .35]].map(([a, b]) => [x + a * r, y + b * r]), fill)
})[kind]();
// four pictures side by side in two rows, lettered A to D
const four = (draw, size = 130) => [0, 1, 2, 3].map(i => {
  const x = (i % 2) * (size + 40) + 30, y = Math.floor(i / 2) * (size + 10);
  return txt(x - 16, y + size / 2 + 8, ABCD[i], 24) + `<g transform="translate(${x} ${y})">${draw(i, size)}</g>`;
}).join('');
// put the right choice at position `at` among three wrong ones
const mix = (right, wrong, at) => { const out = [...wrong]; out.splice(at, 0, right); return out; };

// --- the same shape turned round, except one which is flipped ---
const mirrored = (cells, at) => {
  const turn = c => c.map(([x, y]) => [-y, x]);
  const norm = c => { const mx = Math.min(...c.map(p => p[0])), my = Math.min(...c.map(p => p[1])); return c.map(([x, y]) => [x - mx, y - my]); };
  const turns = [cells, turn(cells), turn(turn(cells)), turn(turn(turn(cells)))].map(norm);
  const odd = norm(turn(cells.map(([x, y]) => [-x, y])));
  const all = mix(odd, [turns[0], turns[1], turns[2]], at);
  return q('Three of these are the same shape turned round. Which one has been flipped over?', ABCD[at], `${ABCD[at]} is the mirror image, so turning it never makes it match.`, {
    options: ABCD,
    art: svg(370, 270, four(i => all[i].map(([x, y]) => rect(x * 30 + 10, y * 30 + 5, 30, 30, TEAL)).join('')))
  });
};

// --- a pile of cubes, some of them hidden ---
const iso = (x, y, z, ox, oy, s) => [ox + (x - y) * s * .87, oy + (x + y) * s * .5 - z * s];
const cubes = heights => {
  const s = 40, ox = 180, oy = s * Math.max(...heights.flat()) + 10; let body = '', total = 0;
  heights.forEach((row, y) => row.forEach((h, x) => {
    total += h;
    for (let z = 0; z < h; z++) {
      const p = (a, b, c) => iso(x + a, y + b, z + c, ox, oy, s);
      body += poly([p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)], YEL) + poly([p(0, 1, 1), p(1, 1, 1), p(1, 1, 0), p(0, 1, 0)], PINK) + poly([p(1, 0, 1), p(1, 1, 1), p(1, 1, 0), p(1, 0, 0)], TEAL);
    }
  }));
  return q('How many cubes are in this pile? None of them are floating.', String(total), `Counting the hidden ones, there are ${total}.`, { art: svg(360, oy + s * (heights.length + heights[0].length) / 2 + 10, body) });
};

// --- a stack of dice ---
const dice = (n, top, word) => {
  const s = 70, ox = 100, oy = s * n + 10; let body = '';
  const pips = { 1: [[.5, .5]], 2: [[.25, .25], [.75, .75]], 3: [[.25, .25], [.5, .5], [.75, .75]], 4: [[.25, .25], [.75, .25], [.25, .75], [.75, .75]], 5: [[.25, .25], [.75, .25], [.5, .5], [.25, .75], [.75, .75]], 6: [[.25, .22], [.75, .22], [.25, .5], [.75, .5], [.25, .78], [.75, .78]] };
  const face = (p, value) => poly([p(0, 0), p(1, 0), p(1, 1), p(0, 1)], '#fff') + pips[value].map(([a, b]) => dot(...p(a, b), 5)).join('');
  for (let z = 0; z < n; z++) {
    const up = z === n - 1 ? top : 1 + (z % 6), sides = [1, 2, 3, 4, 5, 6].filter(v => v !== up && v !== 7 - up);
    const a = sides[z % 4], b = sides.find(v => v !== a && v !== 7 - a);
    body += face((u, v) => iso(u, 1, 1 - v + z, ox, oy, s), a) + face((u, v) => iso(1, 1 - u, 1 - v + z, ox, oy, s), b);
    if (z === n - 1) body += face((u, v) => iso(u, v, n, ox, oy, s), up);
  }
  const hidden = 7 * n - top;
  return q(`Opposite sides of a dice add up to 7. In this stack of ${word} dice, what do all the hidden top and bottom faces add up to?`, String(hidden), `All the tops and bottoms make ${n} × 7 = ${7 * n}. Take away the ${top} you can see: ${hidden}.`, { art: svg(200, n * s + s + 20, body) });
};

// --- folding a net into a cube ---
const NET = ['star', 'circle', 'triangle', 'square', 'heart', 'cross'];
const net = (cells, ask) => {
  const roll = { e: ['e', 'u', 'w', 'd'], w: ['w', 'u', 'e', 'd'], s: ['s', 'u', 'n', 'd'], n: ['n', 'u', 's', 'd'] };
  const move = (o, dir) => { const [a, b, c, d] = roll[dir], r = { ...o }; r[d] = o[a]; r[a] = o[b]; r[b] = o[c]; r[c] = o[d]; return r; };
  const face = {}, seen = { 0: { d: 'd', u: 'u', n: 'n', s: 's', e: 'e', w: 'w' } }, todo = [0];
  while (todo.length) {
    const i = todo.pop(), [x, y] = cells[i]; face[i] = seen[i].d;
    for (const [dir, dx, dy] of [['e', 1, 0], ['w', -1, 0], ['s', 0, 1], ['n', 0, -1]]) {
      const j = cells.findIndex(c => c[0] === x + dx && c[1] === y + dy);
      if (j >= 0 && !seen[j]) { seen[j] = move(seen[i], dir); todo.push(j); }
    }
  }
  const other = { d: 'u', u: 'd', n: 's', s: 'n', e: 'w', w: 'e' };
  const answer = NET[cells.findIndex((_, i) => face[i] === other[face[NET.indexOf(ask)]])];
  const w = Math.max(...cells.map(c => c[0])) + 1, h = Math.max(...cells.map(c => c[1])) + 1, Name = s => s[0].toUpperCase() + s.slice(1);
  const colours = [YEL, PINK, TEAL, '#8ee04c', '#ff6b5e', '#b78cff'];
  return q(`This is folded up into a cube. Which shape ends up opposite the ${ask}?`, Name(answer), `Folded up, the ${answer} is directly opposite the ${ask}.`, {
    options: NET.filter(s => s !== ask).map(Name),
    art: svg(w * 70 + 10, h * 70 + 10, cells.map(([x, y], i) => rect(x * 70 + 5, y * 70 + 5, 70, 70) + shape(NET[i], x * 70 + 40, y * 70 + 40, 20, colours[i])).join(''))
  });
};

// --- 3 by 3 pattern with one missing ---
const matrix = (at, kinds, colours) => {
  const cell = (k, c, n, x, y, s) => rect(x, y, s, s) + [...Array(n)].map((_, i) => shape(kinds[k], x + s / 2 + (i - (n - 1) / 2) * s * .29, y + s / 2, s * .13, colours[c])).join('');
  const at_ = (r, c) => [(r + c) % 3, (r + 2 * c) % 3, 1 + (2 * r + c) % 3];
  let grid = '';
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++)
    grid += r === 2 && c === 2 ? rect(260, 160, 80, 80, YEL) + txt(300, 212, '?', 40) : cell(...at_(r, c), 100 + c * 80, r * 80, 80);
  const [k, c, n] = at_(2, 2);
  const all = mix([k, c, n], [[k, c, n % 3 + 1], [(k + 1) % 3, c, n], [k, (c + 1) % 3, n]], at);
  const opts = all.map((o, i) => txt(45 + i * 115, 370, ABCD[i], 24) + cell(...o, 5 + i * 115, 265, 80)).join('');
  return q('Which one fills the gap?', ABCD[at], `Every row has one of each shape, one of each colour and one each of 1, 2 and 3.`, { options: ABCD, art: svg(440, 385, grid + opts) });
};

// --- fold, punch, unfold ---
const punch = (holes, at) => {
  const key = h => h.map(p => p.join()).sort().join(';');
  const right = holes.flatMap(([x, y]) => [[x, y], [100 - x, y], [x, 100 - y], [100 - x, 100 - y]]);
  const slid = holes.flatMap(([x, y]) => [[x, y], [x + 50, y], [x, y - 50], [x + 50, y - 50]]);
  const half = holes.flatMap(([x, y]) => [[x, y], [100 - x, 100 - y], [y, x], [100 - y, 100 - x]]);
  const two = holes.flatMap(([x, y]) => [[x, y], [100 - x, y]]);
  const wrong = [slid, two, half];
  if (new Set([right, ...wrong].map(key)).size !== 4) throw new Error('punch choices clash');
  const all = mix(right, wrong, at);
  const paper = (x, y, w, h) => rect(x, y, w, h, '#fff3c4');
  const dashed = d => `<path d="${d}" stroke-dasharray="7 7" fill="none"/>`;
  const steps = paper(20, 5, 100, 100) + dashed('M70 5V105') + txt(140, 62, '➜', 26)
    + paper(160, 5, 50, 100) + dashed('M160 55H210') + txt(232, 62, '➜', 26)
    + paper(260, 55, 50, 50) + holes.map(([x, y]) => dot(260 + x, 5 + y, 6)).join('');
  const opts = `<g transform="translate(0 135)">${four((i, s) => paper(15, 5, 110, 110) + all[i].map(([x, y]) => dot(15 + x * 1.1, 5 + y * 1.1, 6)).join(''), 125)}</g>`;
  return q('A square of paper is folded right side over left, then top down over bottom, and punched. What does it look like unfolded?', ABCD[at], 'Each unfold makes a mirror image of the holes across the fold.', { options: ABCD, art: svg(360, 400, steps + opts) });
};

// --- lay one grid on another: matching squares cancel out ---
const overlay = (a, b, at) => {
  const grid = (bits, x, y, s) => bits.split('').map((v, i) => rect(x + (i % 3) * s, y + Math.floor(i / 3) * s, s, s, v === '1' ? PINK : '#fff')).join('');
  const zip = f => a.split('').map((v, i) => f(+v, +b[i]) ? '1' : '0').join('');
  const right = zip((x, y) => x !== y), wrong = [zip((x, y) => x || y), zip((x, y) => x && y), zip((x, y) => x === y)];
  const all = mix(right, wrong, at);
  const top = grid(a, 30, 5, 28) + txt(145, 55, '+', 34) + grid(b, 175, 5, 28) + txt(290, 55, '=', 34) + txt(325, 58, '?', 40);
  const opts = all.map((o, i) => txt(47 + i * 95, 225, ABCD[i], 24) + grid(o, 11 + i * 95, 132, 24)).join('');
  return q('Lay the first grid on top of the second. Matching pink squares cancel out. Which do you get?', ABCD[at], 'A square stays pink only if it is pink in just one of the two.', { options: ABCD, art: svg(390, 240, top + opts) });
};

// --- clocks ---
const clock = (x, y, r, h, m) => {
  const hand = (deg, len, w) => line(x, y, x + len * Math.sin(deg * Math.PI / 180), y - len * Math.cos(deg * Math.PI / 180), w);
  return dot(x, y, r, '#fff') + [...Array(12)].map((_, i) => dot(x + r * .84 * Math.sin(i * Math.PI / 6), y - r * .84 * Math.cos(i * Math.PI / 6), i % 3 ? 1.5 : 3)).join('')
    + hand((h % 12) * 30 + m / 2, r * .48, 6) + hand(m * 6, r * .72, 3) + dot(x, y, 4);
};
const times = (h, m) => { const mm = String(m).padStart(2, '0'); return [`${h}:${mm}`, `${h}.${mm}`, `${h}${mm}`]; };
const clocks = (list, answer, gap, say) => q('What time should the last clock show?', [...times(...answer), ...say], `Each clock is ${gap} later than the one before.`, {
  art: svg(440, 120, list.map(([h, m], i) => clock(55 + i * 110, 60, 50, h, m)).join('') + dot(385, 60, 50, YEL) + txt(385, 76, '?', 44))
});
const mirrorClock = q('This clock with no numbers is seen in a mirror. What is the real time?', [...times(9, 25), 'twenty five past nine', '25 past 9'], 'Flip it left to right and the hands read 9:25.', { art: svg(220, 220, clock(110, 110, 104, 2, 35)) });

// --- counting shapes ---
const triangles = q('How many triangles of any size are in this picture?', ['18', 'eighteen'], '6 different points at the top, each using any of the 3 flat lines: 18.', {
  art: svg(300, 250, ['M150 10L20 240H280Z', 'M150 10L106 240', 'M150 10L194 240', `M${150 - 130 / 3} ${10 + 230 / 3}H${150 + 130 / 3}`, `M${150 - 260 / 3} ${10 + 460 / 3}H${150 + 260 / 3}`].map(d => `<path d="${d}" fill="none"/>`).join(''))
});
const rectangles = q('How many rectangles are in this picture? Squares count too.', ['18', 'eighteen'], 'Pick any 2 of the 4 upright lines (6 ways) and any 2 of the 3 flat lines (3 ways).', {
  art: svg(320, 220, [...Array(6)].map((_, i) => rect(10 + (i % 3) * 100, 10 + Math.floor(i / 3) * 100, 100, 100)).join(''))
});

// --- routes across a grid with a road closed ---
const routes = (w, h, bx, by, at) => {
  const ways = [...Array(h + 1)].map(() => Array(w + 1).fill(0));
  for (let y = 0; y <= h; y++) for (let x = 0; x <= w; x++) ways[y][x] = x === bx && y === by ? 0 : !x && !y ? 1 : (x ? ways[y][x - 1] : 0) + (y ? ways[y - 1][x] : 0);
  const s = 70, X = x => 40 + x * s, Y = y => 20 + (h - y) * s;
  let body = '';
  for (let x = 0; x <= w; x++) body += line(X(x), Y(0), X(x), Y(h), 5);
  for (let y = 0; y <= h; y++) body += line(X(0), Y(y), X(w), Y(y), 5);
  body += dot(X(0), Y(0), 14, TEAL) + txt(X(0) - 24, Y(0) + 8, 'A') + dot(X(w), Y(h), 14, YEL) + txt(X(w) + 24, Y(h) + 8, 'B')
    + dot(X(bx), Y(by), 16, PINK) + txt(X(bx), Y(by) + 8, '✕', 22, '#fff');
  return q('Going only right or up, how many different routes are there from A to B? You can’t pass the ✕.', String(ways[h][w]), `Add up the ways into each corner in turn and you reach ${ways[h][w]}.`, { art: svg(w * s + 80, h * s + 40, body) });
};

// --- a word coiled up in a square ---
const SPIRAL = [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [0, 1], [1, 1]];
const coil = (word, flipX, flipY) => q('A nine letter word is coiled up in this square. What is it?', word, `Start in a corner and spiral inwards: ${word.toUpperCase()}.`, {
  art: svg(220, 220, SPIRAL.map(([x, y], i) => { const a = flipX ? 2 - x : x, b = flipY ? 2 - y : y; return rect(5 + a * 70, 5 + b * 70, 70, 70) + txt(40 + a * 70, 53 + b * 70, word[i].toUpperCase(), 36); }).join(''))
});

// --- scales ---
const balance = (() => {
  const row = (y, left, right) => {
    const pan = (items, cx) => items.map((k, i) => shape(k, cx + (i - (items.length - 1) / 2) * 34, y + 18, 15, { circle: PINK, square: TEAL, triangle: YEL }[k])).join('') + line(cx - 75, y + 38, cx + 75, y + 38, 5);
    return pan(left, 90) + (right ? pan(right, 290) : txt(290, y + 32, '? triangles', 24)) + line(90, y + 38, 290, y + 38, 2) + poly([[190, y + 39], [172, y + 68], [208, y + 68]], INK);
  };
  return q('Every scale balances. How many triangles go on the last one?', ['8', 'eight'], 'A square is 2 triangles and a circle is 3, so 3 + 3 + 2 = 8.', {
    art: svg(380, 250, row(0, ['circle', 'square'], ['triangle', 'triangle', 'triangle', 'triangle', 'triangle']) + row(85, ['circle'], ['square', 'triangle']) + row(170, ['circle', 'circle', 'square']))
  });
})();

const gears = (() => {
  const gear = (x, y, fill) => poly([...Array(40)].map((_, i) => { const a = Math.PI * i / 20, d = i % 4 < 2 ? 50 : 40; return [x + d * Math.sin(a), y - d * Math.cos(a)]; }), fill) + dot(x, y, 9, '#fff');
  const R = 78, pts = [...Array(5)].map((_, i) => [150 + R * Math.sin(i * Math.PI * .4), 140 - R * Math.cos(i * Math.PI * .4)]);
  return q('The top gear is turned clockwise. Which way does the gear marked ? turn?', 'It can’t turn', 'Neighbouring gears turn opposite ways. With 5 in a ring, two neighbours clash, so the lot jams.', {
    options: ['Clockwise', 'Anticlockwise', 'It can’t turn'],
    art: svg(300, 300, '<g transform="translate(0 35)">' + pts.map(([x, y], i) => gear(x, y, [YEL, TEAL, PINK, TEAL, PINK][i])).join('') + txt(pts[0][0], pts[0][1] - 55, '↻', 32) + dot(pts[3][0], pts[3][1], 17, '#fff') + txt(pts[3][0], pts[3][1] + 9, '?', 28) + '</g>')
  });
})();

// --- word pictures ---
const rebus = (body, answers, why, h = 150) => q('What well known word or phrase is this?', answers, why, { art: svg(360, h, body) });

exports.games = [
  [
    rebus(txt(180, 60, 'STAND', 48) + line(70, 78, 290, 78, 5) + txt(180, 128, 'I', 48), ['I understand', 'understand'], '“I” is under “STAND”.'),
    mirrored([[0, 0], [0, 1], [0, 2], [1, 2], [1, 3]], 2),
    q('A clock takes 5 seconds to strike six. How many seconds does it take to strike twelve?', ['11', 'eleven'], 'Six strikes have 5 gaps of 1 second. Twelve strikes have 11 gaps.'),
    cubes([[4, 3, 2], [3, 2, 1], [2, 1, 0]]),
    matrix(1, ['circle', 'square', 'triangle'], [PINK, TEAL, YEL]),
    q('A bat and a ball cost £1.10. The bat costs £1 more than the ball. How many pence is the ball?', ['5', '5p', 'five', '5 pence', 'five pence'], 'Ball 5p and bat £1.05.'),
    gears,
    dice(3, 5, 'three'),
    q('Which country is hidden in this sentence?', 'Panama', 'maP AN AMAzing holds PANAMA.', { show: 'Bring the map, an amazing view awaits.' }),
    triangles,
    q('What letter comes next?', ['D', 'December', 'Dec'], 'The months with 31 days: January, March, May, July, August, October, December.', { show: 'J  M  M  J  A  O  ?' }),
    coil('butterfly', true, false),
    q('Ten people in a room all shake hands with each other once. How many handshakes is that?', ['45', 'forty five', 'forty-five'], '9 + 8 + 7 + 6 + 5 + 4 + 3 + 2 + 1.'),
    net([[0, 0], [1, 0], [1, 1], [2, 1], [2, 2], [3, 2]], 'circle'),
    q('What number comes next?', '121', 'Each is the number sixteen written in a smaller base: 16, 15, 14 and so on. Next is base 3.', { show: '10, 11, 12, 13, 14, 15, 16, 17, 20, 22, 24, 31, 100, ?' })
  ],
  [
    rebus([0, 1].map(i => line(40, 25 + i * 55, 320, 25 + i * 55, 5)).join('') + txt(180, 65, 'READING', 36), ['reading between the lines', 'read between the lines', 'between the lines'], 'The word READING sits between the lines.'),
    q('What letter comes next?', 'O', 'The top row of a keyboard.', { show: 'Q  W  E  R  T  Y  U  I  ?' }),
    mirrored([[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]], 0),
    rectangles,
    q('What number comes next?', ['33', 'thirty three', 'thirty-three'], 'The gaps double: 1, 2, 4, 8, then 16.', { show: '2, 3, 5, 9, 17, ?' }),
    balance,
    mirrorClock,
    matrix(3, ['star', 'heart', 'cross'], [TEAL, YEL, PINK]),
    punch([[14, 66]], 2),
    q('Priya is twice Tom’s age. Ten years ago she was three times his age. How old is Priya now?', ['40', 'forty'], 'Priya 40, Tom 20. Ten years ago: 30 and 10.'),
    routes(3, 3, 1, 1),
    q('You drive to the coast at 30mph and come home the same way at 60mph. What was your average speed in mph?', ['40', '40mph', 'forty'], 'The slow half takes twice as long. 60 miles each way takes 2 hours plus 1: 120 ÷ 3.'),
    net([[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [3, 2]], 'triangle'),
    q('Find the word. Its first 2 letters are a man, its first 3 a woman, its first 4 a great man, and the whole word a great woman.', 'Heroine', 'He, her, hero, heroine.'),
    q('If 8809 = 6, 7111 = 0, 2172 = 0, 6666 = 4 and 9313 = 1, what is 2581?', ['2', 'two'], 'Count the closed loops in the digits. Only the 8 has any, and it has two.')
  ],
  [
    rebus(['T', 'O', 'W', 'N'].map((c, i) => txt(180, 40 + i * 44, c, 44)).join(''), ['downtown', 'down town'], 'TOWN written downwards.', 185),
    cubes([[3, 3, 3, 1], [3, 2, 1, 1], [2, 2, 1, 0], [1, 0, 0, 0]]),
    q('If the day before the day after tomorrow is Friday, what day is it today?', ['Thursday', 'Thurs', 'Thu'], 'The day before the day after tomorrow is simply tomorrow.'),
    clocks([[11, 50], [1, 5], [2, 20]], [3, 35], 'an hour and a quarter', ['twenty five to four', '25 to 4']),
    overlay('110010101', '010111001', 1),
    q('A knockout tournament has 67 players. How many matches are needed to find a winner?', ['66', 'sixty six', 'sixty-six'], 'Every match knocks out one player, and 66 must go.'),
    dice(4, 2, 'four'),
    punch([[12, 60], [36, 88]], 0),
    q('What letter comes next?', ['N', 'Neptune'], 'Planets in order from the Sun: Neptune.', { show: 'M  V  E  M  J  S  U  ?' }),
    routes(4, 3, 2, 1),
    q('Which five letter word becomes shorter when you add two letters to it?', 'Short', 'SHORT plus ER is SHORTER.'),
    coil('crocodile', false, true),
    q('Writing every number from 1 to 200, how many times do you write the digit 1?', ['140', 'one hundred and forty'], '20 up to 99, then 100 hundreds digits and 20 more from 100 to 199.'),
    net([[0, 1], [1, 1], [1, 0], [2, 1], [2, 2], [3, 1]], 'star'),
    q('What number comes next?', ['1806', '1,806'], 'Multiply each number by the one after it: 42 × 43.', { show: '1, 2, 6, 42, ?' })
  ]
];
