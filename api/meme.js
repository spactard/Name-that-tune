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
const shuffle = list => {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = require('crypto').randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};
const hash = flat => {
  const out = {};
  for (let i = 0; i < (flat || []).length; i += 2) out[flat[i]] = JSON.parse(flat[i + 1]);
  return out;
};
// built-in captions, with your own additions and removals laid over the top
async function library() {
  const [flat] = await redis([['HGETALL', 'ntt:memecards']]);
  const all = new Map([...cards.mild.map(t => [t, 'mild']), ...cards.filthy.map(t => [t, 'filthy'])].map(([t, spice]) => [t, { text: t, spice, on: true }]));
  for (const [text, c] of Object.entries(hash(flat))) all.set(text, { text, spice: c.spice, on: c.on });
  return [...all.values()];
}
const pool = async spice => shuffle((await library()).filter(c => c.on && (spice === 'mixed' || c.spice === spice)).map(c => c.text));

async function imgflip() {
  const j = await (await fetch('https://api.imgflip.com/get_memes')).json();
  return j.data.memes.map(m => ({ url: m.url, name: m.name }));
}
async function memegen() {
  const j = await (await fetch('https://api.memegen.link/templates/')).json();
  return j.map(m => ({ url: m.blank, name: m.name }));
}
const plain = name => String(name).toLowerCase().replace(/[^a-z0-9]/g, '');
// your own pictures first, then both free services, without repeats or anything you have hidden
async function pictures() {
  const [mine, hidden] = (await redis([['HGETALL', 'ntt:mememine'], ['HGETALL', 'ntt:memehide']])).map(hash);
  const found = await Promise.allSettled([imgflip(), memegen()]);
  const urls = new Set(), names = new Set(Object.values(hidden).map(plain)), out = [];
  const add = (p, own) => {
    if (!p.url || hidden[p.url] || urls.has(p.url) || (!own && names.has(plain(p.name)))) return;
    urls.add(p.url); names.add(plain(p.name)); out.push({ url: p.url, name: p.name });
  };
  Object.entries(mine).forEach(([url, name]) => add({ url, name }, true));
  found.forEach(f => f.status === 'fulfilled' && f.value.forEach(p => add(p)));
  return { list: out, hidden: Object.entries(hidden).map(([url, name]) => ({ url, name })), mine: Object.entries(mine).map(([url, name]) => ({ url, name })) };
}
async function load(code) {
  const [flat] = await redis([['HGETALL', 'ntt:m:' + code]]);
  if (!flat || !flat.length) return null;
  const all = {};
  for (let i = 0; i < flat.length; i += 2) all[flat[i]] = JSON.parse(flat[i + 1]);
  return all;
}
const put = (code, field, value, command = 'HSET') => [command, 'ntt:m:' + code, field, JSON.stringify(value)];
// take n cards off the top of the shuffled deck (atomic, so two phones never get the same one)
async function draw(code, meta, n) {
  const key = 'ntt:m:' + code + ':deck';
  let [got] = await redis([['LPOP', key, n]]);
  got = got || [];
  if (got.length < n) { // run out: shuffle a fresh one
    const [, , more] = await redis([['RPUSH', key, ...await pool(meta.spice)], ['EXPIRE', key, TTL], ['LPOP', key, n - got.length]]);
    got = got.concat(more);
  }
  return got;
}
async function picture(code, m) {
  const [item] = await redis([['LINDEX', 'ntt:m:' + code + ':pics', m.picture++ % m.pictures]]);
  return JSON.parse(item);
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
    // the server's clock travels with the deadline, so phones with the wrong time still count correctly
    deadline: m.phase === 'play' || m.phase === 'pick' ? m.deadline || 0 : 0, now: Date.now(),
    players: list.map(p => ({
      id: p.id, name: p.name, score: m.scores[p.id] || 0,
      done: m.phase === 'play' ? subs.some(s => s.pid === p.id) : m.phase === 'pick' ? (p.id === m.judge ? !!m.choice : !!v[p.id]) : false
    }))
  };
  if (m.phase === 'pick') out.entries = subs.map(s => ({ tok: s.tok, text: s.text, mine: !!me && s.pid === me }));
  if (m.phase === 'result' || m.phase === 'end') out.entries = subs.map(s => ({
    tok: s.tok, text: s.text, name: s.pid === 'house' ? 'The house' : (all['p:' + s.pid] || {}).name, votes: Object.values(v).filter(t => t === s.tok).length, points: (m.gained || {})[s.pid] || 0, judged: m.choice === s.tok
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

const deadline = m => m.timer ? Date.now() + m.timer * 1000 : 0;
async function next(code, all) {
  const m = all.meta, list = players(all);
  if (m.round >= m.rounds) { m.phase = 'end'; return; }
  m.round++;
  m.phase = 'play';
  m.choice = null;
  m.gained = {};
  m.judge = m.mode === 'vote' ? null : list[(m.round - 1) % list.length].id;
  m.meme = await picture(code, m);
  m.deadline = deadline(m);
}

// take a player out, mid-game too; the round carries on without them
async function remove(code, all, pid) {
  if (!all['p:' + pid]) return { ok: true };
  const m = all.meta, drop = [];
  const forget = field => { if (all[field] !== undefined) { drop.push(field); delete all[field]; } };
  forget('p:' + pid);
  forget('s:' + m.round + ':' + pid);
  forget('v:' + m.round + ':' + pid);
  const commands = [];
  // if the judge goes, the job passes to someone else, who cannot also have a card in
  if (m.judge === pid && (m.phase === 'play' || m.phase === 'pick')) {
    const list = players(all);
    m.judge = list.length ? list[(m.round - 1) % list.length].id : null;
    forget('s:' + m.round + ':' + m.judge);
    forget('v:' + m.round + ':' + m.judge);
    forget('j:' + m.round);
    m.choice = null;
    commands.push(put(code, 'meta', m));
  }
  await redis([['HDEL', 'ntt:m:' + code, ...drop], ...commands]);
  return { ok: true };
}

const actions = {
  // the host can remove anyone, a player can remove themselves
  async kick({ code, key, pid }, all) {
    if (key !== all.meta.key) return { error: 'Not the host.' };
    return remove(code, all, String(pid));
  },
  async leave({ code, id, secret }, all) {
    const p = all['p:' + id];
    return p && p.secret === secret ? remove(code, all, id) : { ok: true };
  },
  async create() {
    const { list } = await pictures();
    if (!list.length) return { error: 'Could not fetch the meme pictures. Try again in a minute.' };
    const code = random(4).toUpperCase(), key = random(16), pics = 'ntt:m:' + code + ':pics';
    const meta = { key, phase: 'lobby', mode: 'judge', spice: 'mixed', rounds: 10, round: 0, picture: 0, pictures: list.length, scores: {}, judge: null };
    await redis([put(code, 'meta', meta), ['RPUSH', pics, ...shuffle(list).map(p => JSON.stringify(p))], ['EXPIRE', pics, TTL], ['EXPIRE', 'ntt:m:' + code, TTL]]);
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
  async start({ code, key, mode, spice, rounds, test, timer }, all) {
    const m = all.meta, list = players(all);
    if (key !== m.key) return { error: 'Not the host.' };
    if (list.length < (test ? 2 : 3)) return { error: 'You need at least 3 players.' };
    // a two-player trial: a random card from "the house" joins each round so there is something to beat
    m.test = !!test && list.length === 2;
    m.mode = ['judge', 'vote', 'both'].includes(mode) ? mode : 'judge';
    m.spice = ['mild', 'filthy', 'mixed'].includes(spice) ? spice : 'mixed';
    m.rounds = Math.min(30, Math.max(1, +rounds || 10));
    m.timer = [0, 30, 45, 60, 90].includes(+timer) ? +timer : 45;
    m.round = 0; m.scores = {};
    await redis([['DEL', 'ntt:m:' + code + ':deck']]);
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
      if (m.test) await redis([put(code, 's:' + m.round + ':house', { text: (await draw(code, m, 1))[0], tok: random(8) })]);
      m.phase = 'pick';
      m.deadline = deadline(m);
    } else if (from === 'pick') { score(all); m.phase = 'result'; }
    else if (from === 'result') await next(code, all);
    else if (from === 'end') { m.phase = 'lobby'; m.round = 0; m.scores = {}; }
    await redis([put(code, 'meta', m)]);
    return { ok: true };
  },
  // stop early and show the scores as they stand
  async finish({ code, key }, all) {
    const m = all.meta;
    if (key !== m.key || m.phase === 'lobby') return { error: 'Not now.' };
    m.phase = 'end';
    await redis([put(code, 'meta', m)]);
    return { ok: true };
  },
  async picture({ code, key }, all) {
    const m = all.meta;
    if (key !== m.key || m.phase !== 'play') return { error: 'Not now.' };
    m.meme = await picture(code, m);
    m.deadline = deadline(m);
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
  // "never show this again": gone from this game and every future one
  async hide({ code, key, url }, all) {
    const m = all.meta;
    if (key !== m.key || !m.meme || m.meme.url !== url) return { error: 'Not now.' };
    const pics = 'ntt:m:' + code + ':pics';
    const [, , left] = await redis([['HSET', 'ntt:memehide', url, JSON.stringify(m.meme.name)], ['LREM', pics, 0, JSON.stringify(m.meme)], ['LLEN', pics]]);
    if (!left) return { error: 'That was the last picture.' };
    m.pictures = left;
    if (m.phase === 'play') m.meme = await picture(code, m);
    await redis([put(code, 'meta', m)]);
    return { ok: true };
  },
  // pictures and captions for trying the game alone; no room needed
  async practice({ spice }) {
    const { list } = await pictures();
    if (!list.length) return { error: 'Could not fetch the meme pictures. Try again in a minute.' };
    return { pictures: shuffle(list).slice(0, 40), cards: await pool(['mild', 'filthy'].includes(spice) ? spice : 'mixed') };
  },
  // the same, from the solo test, where there is no room
  async hidePicture({ url, name }) {
    url = String(url || '');
    if (!url || url.length > 600) return { error: 'No picture to hide.' };
    await redis([['HSET', 'ntt:memehide', url, JSON.stringify(String(name || 'Hidden picture').slice(0, 60))]]);
    return { ok: true };
  },
  async library() {
    const { list, hidden, mine } = await pictures();
    return { cards: await library(), pictures: list.length, hidden, mine };
  },
  async cards({ changes }) {
    const set = (Array.isArray(changes) ? changes : []).slice(0, 2000)
      .map(c => ({ text: String(c.text || '').replace(/\s+/g, ' ').trim(), spice: c.spice === 'mild' ? 'mild' : 'filthy', on: c.on !== false }))
      .filter(c => c.text && c.text.length <= 140);
    if (set.length) await redis(set.map(c => ['HSET', 'ntt:memecards', c.text, JSON.stringify({ spice: c.spice, on: c.on })]));
    return { saved: set.length };
  },
  async addPicture({ url, name }) {
    url = String(url || '').trim(); name = String(name || '').trim().slice(0, 60) || 'My meme';
    if (!/^https:\/\/\S{4,600}$/.test(url)) return { error: 'The link needs to start with https://' };
    await redis([['HSET', 'ntt:mememine', url, JSON.stringify(name)], ['HDEL', 'ntt:memehide', url]]);
    return { ok: true };
  },
  async removePicture({ url }) { await redis([['HDEL', 'ntt:mememine', String(url)]]); return { ok: true }; },
  async unhide({ url }) { await redis([['HDEL', 'ntt:memehide', String(url)]]); return { ok: true }; },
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
    if (req.method === 'GET') return res.status(200).json({ pictures: (await pictures()).list.length, mild: cards.mild.length, filthy: cards.filthy.length });
    const body = req.body || {}, action = Object.hasOwn(actions, body.action) && actions[body.action];
    if (!action) return res.status(400).json({ error: 'Unknown action.' });
    body.code = String(body.code || '').toUpperCase().slice(0, 4);
    // anything that changes the saved collection needs the same edit code as the song database
    if (['hide', 'hidePicture', 'cards', 'addPicture', 'removePicture', 'unhide'].includes(body.action)) {
      if (!process.env.EDIT_CODE || req.headers['x-edit-code'] !== encodeURIComponent(process.env.EDIT_CODE)) return res.status(200).json({ error: 'wrong-code' });
    }
    let all = null;
    if (!['create', 'practice', 'hidePicture', 'library', 'cards', 'addPicture', 'removePicture', 'unhide'].includes(body.action)) {
      all = await load(body.code);
      if (!all || !all.meta) return res.status(200).json({ error: 'No room with that code.' });
      all.meta.choice = all['j:' + all.meta.round] || null;
    }
    return res.status(200).json(await action(body, all));
  } catch (e) {
    return res.status(502).json({ error: 'Something went wrong. Try again.' });
  }
};
