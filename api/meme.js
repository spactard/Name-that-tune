// Meme night: rooms live in the same Redis store as the song database and expire after 12 hours.
const cards = require('./_cards.js');
const HAND = 8, SWAPS = 2, TTL = 43200;

async function redis(commands) {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  const r = await fetch(url + '/pipeline', { method: 'POST', headers: { authorization: 'Bearer ' + token }, body: JSON.stringify(commands) });
  const out = await r.json();
  if (!r.ok || out.some(x => x.error)) throw new Error('storage error');
  return out.map(x => x.result);
}
const random = (n = 10) => [...require('crypto').randomBytes(n)].map(b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
const shuffle = (list, seed) => {
  const out = list.slice();
  let x = seed >>> 0 || 1;
  for (let i = out.length - 1; i > 0; i--) {
    x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0;
    const j = x % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};
const deck = m => shuffle(m.spice === 'mild' ? cards.mild : m.spice === 'filthy' ? cards.filthy : cards.mild.concat(cards.filthy), m.seed);

async function memes() {
  const r = await fetch('https://api.imgflip.com/get_memes');
  const j = await r.json();
  return j.data.memes.map(m => ({ url: m.url, name: m.name }));
}
async function load(code) {
  const [flat] = await redis([['HGETALL', 'ntt:m:' + code]]);
  if (!flat || !flat.length) return null;
  const all = {};
  for (let i = 0; i < flat.length; i += 2) all[flat[i]] = JSON.parse(flat[i + 1]);
  return all;
}
const put = (code, field, value, command = 'HSET') => [command, 'ntt:m:' + code, field, JSON.stringify(value)];
// draw n unused cards from the shuffled deck (the counter is atomic, so two phones never get the same one)
async function draw(code, meta, n) {
  const [end] = await redis([['HINCRBY', 'ntt:m:' + code, 'drawn', n]]);
  const d = deck(meta);
  return Array.from({ length: n }, (_, i) => d[(end - n + i) % d.length]);
}
const players = all => Object.keys(all).filter(k => k.startsWith('p:')).map(k => ({ id: k.slice(2), ...all[k] })).sort((a, b) => a.at - b.at);
const entries = (all, round) => Object.keys(all).filter(k => k.startsWith('s:' + round + ':')).map(k => ({ pid: k.split(':')[2], ...all[k] })).sort((a, b) => a.tok < b.tok ? -1 : 1);
const votes = (all, round) => Object.fromEntries(Object.keys(all).filter(k => k.startsWith('v:' + round + ':')).map(k => [k.split(':')[2], all[k]]));

// what one screen is allowed to see
function view(all, me) {
  const m = all.meta, round = m.round, list = players(all), subs = entries(all, round), v = votes(all, round);
  const judging = m.mode !== 'vote', voting = m.mode !== 'judge';
  const out = {
    phase: m.phase, mode: m.mode, round, rounds: m.rounds, meme: m.meme, judge: m.judge,
    players: list.map(p => ({
      id: p.id, name: p.name, score: m.scores[p.id] || 0,
      done: m.phase === 'play' ? subs.some(s => s.pid === p.id) : m.phase === 'pick' ? (p.id === m.judge ? !!m.choice : !!v[p.id]) : false
    }))
  };
  if (m.phase === 'pick') out.entries = subs.map(s => ({ tok: s.tok, text: s.text, mine: !!me && s.pid === me }));
  if (m.phase === 'result' || m.phase === 'end') out.entries = subs.map(s => ({
    tok: s.tok, text: s.text, name: (all['p:' + s.pid] || {}).name, votes: Object.values(v).filter(t => t === s.tok).length, points: (m.gained || {})[s.pid] || 0, judged: m.choice === s.tok
  }));
  if (me) {
    const p = all['p:' + me];
    out.me = { id: me, name: p.name, hand: p.hand, swaps: p.swaps, played: subs.find(s => s.pid === me)?.text || null, voted: v[me] || null, isJudge: judging && m.judge === me };
    out.canVote = voting && !out.me.isJudge;
  }
  return out;
}

function score(all) {
  const m = all.meta, subs = entries(all, m.round), v = votes(all, m.round), gained = {};
  const add = (pid, n) => { gained[pid] = (gained[pid] || 0) + n; };
  if (m.mode !== 'vote') { const s = subs.find(s => s.tok === m.choice); if (s) add(s.pid, m.mode === 'both' ? 2 : 1); }
  if (m.mode !== 'judge') {
    const count = s => Object.values(v).filter(t => t === s.tok).length;
    const best = Math.max(0, ...subs.map(count));
    if (best) subs.filter(s => count(s) === best).forEach(s => add(s.pid, 1));
  }
  for (const id in gained) m.scores[id] = (m.scores[id] || 0) + gained[id];
  m.gained = gained;
}

async function next(code, all) {
  const m = all.meta, list = players(all);
  if (m.round >= m.rounds) { m.phase = 'end'; return; }
  m.round++;
  m.phase = 'play';
  m.choice = null;
  m.gained = {};
  m.judge = m.mode === 'vote' ? null : list[(m.round - 1) % list.length].id;
  const pictures = all.memes;
  m.meme = pictures[m.picture++ % pictures.length];
}

const actions = {
  async create() {
    let pictures;
    try { pictures = await memes(); } catch (e) { return { error: 'Could not fetch the meme pictures. Try again in a minute.' }; }
    const code = random(4).toUpperCase(), key = random(16), seed = require('crypto').randomBytes(4).readUInt32LE(0);
    const meta = { key, seed, phase: 'lobby', mode: 'judge', spice: 'mixed', rounds: 10, round: 0, picture: 0, scores: {}, judge: null };
    await redis([put(code, 'meta', meta), put(code, 'memes', shuffle(pictures, seed)), ['EXPIRE', 'ntt:m:' + code, TTL]]);
    return { code, key };
  },
  async join({ code, name }, all) {
    name = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 14);
    if (!name) return { error: 'Type your name.' };
    const list = players(all);
    if (list.some(p => p.name.toLowerCase() === name.toLowerCase())) return { error: 'Someone already has that name.' };
    if (list.length >= 16) return { error: 'This room is full.' };
    const id = random(6), secret = random(16);
    // cards are dealt when the game starts, so that the chosen spice level applies
    const hand = all.meta.phase === 'lobby' ? [] : await draw(code, all.meta, HAND);
    await redis([put(code, 'p:' + id, { name, secret, hand, swaps: SWAPS, at: Date.now() })]);
    return { id, secret };
  },
  async state({ id, secret }, all) {
    const p = id && all['p:' + id];
    if (id && (!p || p.secret !== secret)) return { error: 'gone' };
    return view(all, p ? id : null);
  },
  async start({ code, key, mode, spice, rounds }, all) {
    const m = all.meta, list = players(all);
    if (key !== m.key) return { error: 'Not the host.' };
    if (list.length < 3) return { error: 'You need at least 3 players.' };
    m.mode = ['judge', 'vote', 'both'].includes(mode) ? mode : 'judge';
    m.spice = ['mild', 'filthy', 'mixed'].includes(spice) ? spice : 'mixed';
    m.rounds = Math.min(30, Math.max(1, +rounds || 10));
    m.round = 0; m.scores = {};
    // forget the answers from any earlier game in this room
    const old = Object.keys(all).filter(k => /^[svj]:/.test(k));
    const commands = old.length ? [['HDEL', 'ntt:m:' + code, ...old]] : [];
    old.forEach(k => delete all[k]);
    for (const p of list) {
      const { id, ...rest } = p;
      commands.push(put(code, 'p:' + id, { ...rest, hand: await draw(code, m, HAND), swaps: SWAPS }));
    }
    await next(code, all);
    await redis([...commands, put(code, 'meta', m)]);
    return { ok: true };
  },
  // only the TV moves the game on, so two phones can never do it at once
  async advance({ code, key, from, round }, all) {
    const m = all.meta;
    if (key !== m.key) return { error: 'Not the host.' };
    if (m.phase !== from || m.round !== round) return { ok: true };
    if (from === 'play') {
      if (!entries(all, m.round).length) return { error: 'Nobody has played a card yet.' };
      m.phase = 'pick';
    } else if (from === 'pick') { score(all); m.phase = 'result'; }
    else if (from === 'result') await next(code, all);
    else if (from === 'end') { m.phase = 'lobby'; m.round = 0; m.scores = {}; }
    await redis([put(code, 'meta', m)]);
    return { ok: true };
  },
  async picture({ code, key }, all) {
    const m = all.meta;
    if (key !== m.key || m.phase !== 'play') return { error: 'Not now.' };
    m.meme = all.memes[m.picture++ % all.memes.length];
    await redis([put(code, 'meta', m)]);
    return { ok: true };
  },
  async play({ code, id, secret, card }, all) {
    const m = all.meta, p = all['p:' + id];
    if (!p || p.secret !== secret) return { error: 'gone' };
    if (m.phase !== 'play' || (m.mode !== 'vote' && m.judge === id) || !p.hand.includes(card)) return { error: 'You cannot play that now.' };
    const [first] = await redis([put(code, 's:' + m.round + ':' + id, { text: card, tok: random(8) }, 'HSETNX')]);
    if (!first) return { ok: true };
    p.hand[p.hand.indexOf(card)] = (await draw(code, m, 1))[0];
    await redis([put(code, 'p:' + id, p)]);
    return { ok: true };
  },
  async swap({ code, id, secret, card }, all) {
    const p = all['p:' + id];
    if (!p || p.secret !== secret) return { error: 'gone' };
    if (p.swaps < 1 || !p.hand.includes(card)) return { error: 'No swaps left.' };
    p.hand[p.hand.indexOf(card)] = (await draw(code, all.meta, 1))[0];
    p.swaps--;
    await redis([put(code, 'p:' + id, p)]);
    return { ok: true };
  },
  // the judge's choice, or an ordinary vote
  async choose({ code, id, secret, tok, as }, all) {
    const m = all.meta, p = all['p:' + id];
    if (!p || p.secret !== secret) return { error: 'gone' };
    const s = entries(all, m.round).find(s => s.tok === tok);
    if (m.phase !== 'pick' || !s || s.pid === id) return { error: 'You cannot pick that one.' };
    const isJudge = m.mode !== 'vote' && m.judge === id;
    if (!isJudge && m.mode === 'judge') return { error: 'Only the judge picks.' };
    // the judge's pick has its own field, so it never overwrites the round the TV is saving
    await redis([isJudge ? put(code, 'j:' + m.round, tok) : put(code, 'v:' + m.round + ':' + id, tok)]);
    return { ok: true };
  }
};

module.exports = async (req, res) => {
  res.setHeader('cache-control', 'no-store');
  if (!(process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL)) return res.status(501).json({ error: 'The online database is not set up.' });
  try {
    if (req.method === 'GET') return res.status(200).json({ pictures: (await memes()).length, mild: cards.mild.length, filthy: cards.filthy.length });
    const body = req.body || {}, action = Object.hasOwn(actions, body.action) && actions[body.action];
    if (!action) return res.status(400).json({ error: 'Unknown action.' });
    body.code = String(body.code || '').toUpperCase().slice(0, 4);
    let all = null;
    if (body.action !== 'create') {
      all = await load(body.code);
      if (!all || !all.meta) return res.status(200).json({ error: 'No room with that code.' });
      all.meta.choice = all['j:' + all.meta.round] || null;
    }
    return res.status(200).json(await action(body, all));
  } catch (e) {
    return res.status(502).json({ error: 'Something went wrong. Try again.' });
  }
};
