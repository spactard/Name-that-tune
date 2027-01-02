// One in a Hundred: a logic quiz with knock-outs. Rooms share the song database's Redis store.
const { games } = require('./_clubq.js');
const PCT = [90, 80, 70, 60, 50, 45, 40, 35, 30, 25, 20, 15, 10, 5, 1];
const TTL = 43200, SECONDS = 30, PASS_FROM = 6;

async function redis(commands) {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  const r = await fetch(url + '/pipeline', { method: 'POST', headers: { authorization: 'Bearer ' + token }, body: JSON.stringify(commands) });
  const out = await r.json();
  if (!r.ok || out.some(x => x.error)) throw new Error('storage error');
  return out.map(x => x.result);
}
const random = (n = 10) => [...require('crypto').randomBytes(n)].map(b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
const put = (code, field, value, command = 'HSET') => [command, 'ntt:c:' + code, field, JSON.stringify(value)];
const tidy = s => String(s).toLowerCase().replace(/[£°%!?'’"“”]/g, '').replace(/,/g, '').trim().replace(/^(the|a|an) /, '').replace(/\s+/g, ' ').replace(/\.$/, '');
const correct = (question, value) => question.answers.some(a => tidy(a) === tidy(value));
const players = all => Object.keys(all).filter(k => k.startsWith('p:')).map(k => ({ id: k.slice(2), ...all[k] })).sort((a, b) => a.at - b.at);
const status = (m, id) => m.st[id] || { out: 0, passed: false, right: 0 };
const alive = s => !s.out;
const questionNow = all => (all.set || games[all.meta.game])[all.meta.n - 1];

// your own question sets: 15 questions each, easiest first
const LIMIT = 20;
const flat = list => { const out = {}; for (let i = 0; i < (list || []).length; i += 2) out[list[i]] = JSON.parse(list[i + 1]); return out; };
const clean = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max + 1);
function check(rows) {
  if (!Array.isArray(rows) || rows.length !== PCT.length) return { error: 'A set needs exactly ' + PCT.length + ' questions. This one has ' + (Array.isArray(rows) ? rows.length : 0) + '.' };
  const questions = [];
  for (const [i, r] of rows.entries()) {
    const no = 'Question ' + (i + 1) + ': ';
    const text = clean(r.text, 400), why = clean(r.why, 300), picture = clean(r.picture, 600);
    let options = (Array.isArray(r.options) ? r.options : []).map(o => clean(o, 40)).filter(Boolean).slice(0, 4);
    let answers = [r.answer, ...(Array.isArray(r.others) ? r.others : [])].map(a => clean(a, 40)).filter(Boolean).slice(0, 10);
    if (!text || !answers.length) return { error: no + 'it needs a question and an answer.' };
    if (text.length > 400 || why.length > 300) return { error: no + 'the question or explanation is too long.' };
    if ([...answers, ...options].some(a => a.length > 40)) return { error: no + 'answers and options can be 40 characters at most.' };
    if (picture && (picture.length > 600 || !/^https:\/\/[^\s"'<>\\]+$/.test(picture))) return { error: no + 'the picture link needs to start with https://' };
    if (options.length) {
      if (options.length < 2) return { error: no + 'give at least two options, or none.' };
      let right = options.find(o => tidy(o) === tidy(answers[0]));
      // the answer can also be given as the letter of the option
      if (!right && /^[a-d]$/i.test(answers[0])) right = options['abcd'.indexOf(answers[0].toLowerCase())];
      if (!right) return { error: no + 'the answer is not one of the options.' };
      answers = [right];
    }
    questions.push({ text, answers, why, options: options.length ? options : null, art: picture ? '<img src="' + picture.replace(/&/g, '&amp;') + '" alt="Picture for this question" referrerpolicy="no-referrer">' : null, picture });
  }
  return { questions };
}

// how each player did on the question in play, including any overruling by the host
function results(all) {
  const m = all.meta, question = questionNow(all);
  return players(all).map(p => {
    const value = all['a:' + m.run + ':' + m.n + ':' + p.id], s = status(m, p.id);
    const passed = value === '#pass';
    const ok = !passed && (m.fix[p.id] ?? (value !== undefined && correct(question, value)));
    return { id: p.id, value: passed ? null : value ?? null, ok, passed, alive: alive(s) };
  });
}
// after the reveal: knock people out, or use up their pass
function settle(all) {
  const m = all.meta;
  for (const r of results(all)) {
    const s = { ...status(m, r.id) };
    if (r.ok) s.right++;
    if (alive(s)) {
      if (r.passed) s.passed = true;
      else if (!r.ok) s.out = m.n;
    }
    if (m.n === PCT.length) s.final = r.ok;
    m.st[r.id] = s;
  }
}
const ask = m => { m.phase = 'ask'; m.fix = {}; m.deadline = Date.now() + SECONDS * 1000; };
function finish(all) {
  const m = all.meta;
  m.winners = m.n === PCT.length ? players(all).filter(p => { const s = status(m, p.id); return !s.out && s.final; }).map(p => p.id) : [];
  m.phase = 'end';
}
// finishing order: winners, then how far they got, then how many they answered correctly
function places(m, list) {
  const rows = list.map(p => {
    const s = status(m, p.id), winner = m.winners.includes(p.id);
    const reached = s.out || PCT.length + 1;
    return { id: p.id, score: [winner ? 1 : 0, reached, s.right] };
  });
  const beats = (a, b) => a.score[0] - b.score[0] || a.score[1] - b.score[1] || a.score[2] - b.score[2];
  return Object.fromEntries(rows.map(r => [r.id, 1 + rows.filter(o => beats(o, r) > 0).length]));
}
function view(all, me) {
  const m = all.meta, list = players(all);
  const order = m.phase === 'end' ? places(m, list) : {};
  const out = {
    phase: m.phase, n: m.n, total: PCT.length, pct: PCT[m.n - 1],
    deadline: m.phase === 'ask' ? m.deadline : 0, now: Date.now(),
    players: list.map(p => {
      const s = status(m, p.id);
      return {
        id: p.id, name: p.name, out: s.out, passed: s.passed, right: s.right,
        done: m.phase === 'ask' && all['a:' + m.run + ':' + m.n + ':' + p.id] !== undefined,
        winner: m.phase === 'end' && m.winners.includes(p.id), place: order[p.id]
      };
    })
  };
  if (m.phase === 'ask' || m.phase === 'reveal') {
    const q = questionNow(all);
    out.question = { text: q.text, show: q.show || null, art: q.art || null, options: q.options || null };
    if (m.phase === 'reveal') { out.answer = q.answers[0]; out.why = q.why; out.results = results(all); }
  }
  if (me) {
    const s = status(m, me), value = all['a:' + m.run + ':' + m.n + ':' + me];
    out.me = {
      id: me, answered: value === undefined ? null : value === '#pass' ? '(passed)' : value,
      canPass: m.phase === 'ask' && alive(s) && !s.passed && m.n >= PASS_FROM && m.n < PCT.length
    };
  }
  return out;
}

const actions = {
  async sets() {
    const [names] = await redis([['HGETALL', 'ntt:clubsetnames']]);
    return { sets: Object.entries(flat(names)).map(([id, name]) => ({ id, name })) };
  },
  async getSet({ set }) {
    const [saved, name] = await redis([['HGET', 'ntt:clubsets', String(set)], ['HGET', 'ntt:clubsetnames', String(set)]]);
    return saved ? { name: JSON.parse(name), questions: JSON.parse(saved) } : { error: 'That set has been deleted.' };
  },
  async saveSet({ name, rows }) {
    name = clean(name, 30).slice(0, 30);
    if (!name) return { error: 'Give the set a name.' };
    const { questions, error } = check(rows);
    if (error) return { error };
    const [names] = await redis([['HGETALL', 'ntt:clubsetnames']]);
    const existing = Object.entries(flat(names)).find(([, n]) => n.toLowerCase() === name.toLowerCase());
    if (!existing && Object.keys(flat(names)).length >= LIMIT) return { error: 'You have ' + LIMIT + ' sets already. Delete one first.' };
    const id = existing ? existing[0] : 'u' + random(8);
    await redis([['HSET', 'ntt:clubsets', id, JSON.stringify(questions)], ['HSET', 'ntt:clubsetnames', id, JSON.stringify(name)]]);
    return { ok: true, replaced: !!existing };
  },
  async deleteSet({ set }) {
    await redis([['HDEL', 'ntt:clubsets', String(set)], ['HDEL', 'ntt:clubsetnames', String(set)]]);
    return { ok: true };
  },
  async create() {
    const code = random(4).toUpperCase(), key = random(16);
    const meta = { key, phase: 'lobby', game: 0, n: 0, run: 0, st: {}, fix: {} };
    await redis([put(code, 'meta', meta), ['EXPIRE', 'ntt:c:' + code, TTL]]);
    return { code, key };
  },
  async join({ code, name }, all) {
    name = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 14);
    if (!name) return { error: 'Type your name.' };
    const list = players(all);
    if (list.some(p => p.name.toLowerCase() === name.toLowerCase())) return { error: 'Someone already has that name.' };
    if (list.length >= 30) return { error: 'This room is full.' };
    const id = random(6), secret = random(16);
    await redis([put(code, 'p:' + id, { name, secret, at: Date.now() })]);
    return { id, secret };
  },
  async state({ id, secret }, all) {
    const p = id && all['p:' + id];
    if (id && (!p || p.secret !== secret)) return { error: 'gone' };
    const out = view(all, p ? id : null);
    if (out.phase === 'lobby') {
      const [names] = await redis([['HGETALL', 'ntt:clubsetnames']]);
      out.sets = Object.entries(flat(names)).map(([id, name]) => ({ id, name }));
    }
    return out;
  },
  async start({ code, key, game }, all) {
    const m = all.meta;
    if (key !== m.key) return { error: 'Not the host.' };
    if (!players(all).length) return { error: 'Nobody has joined yet.' };
    const own = String(game).startsWith('u');
    let set = null;
    if (own) {
      const [saved] = await redis([['HGET', 'ntt:clubsets', String(game)]]);
      if (!saved) return { error: 'That set has been deleted.' };
      set = JSON.parse(saved);
    }
    Object.assign(m, { game: own ? String(game) : games[game] ? +game : 0, n: 1, run: m.run + 1, st: {} });
    ask(m);
    // the room keeps its own copy, so changing a set cannot upset a game in progress
    await redis([set ? put(code, 'set', set) : ['HDEL', 'ntt:c:' + code, 'set'], put(code, 'meta', m)]);
    return { ok: true };
  },
  // only the TV moves the game on
  async advance({ code, key, from, n }, all) {
    const m = all.meta;
    if (key !== m.key) return { error: 'Not the host.' };
    if (m.phase !== from || m.n !== n) return { ok: true };
    if (from === 'ask') m.phase = 'reveal';
    else if (from === 'reveal') {
      settle(all);
      if (m.n === PCT.length) finish(all);
      else { m.n++; ask(m); }
    } else if (from === 'end') Object.assign(m, { phase: 'lobby', n: 0 });
    await redis([put(code, 'meta', m)]);
    return { ok: true };
  },
  async answer({ code, id, secret, value, n }, all) {
    const m = all.meta, p = all['p:' + id];
    if (!p || p.secret !== secret) return { error: 'gone' };
    if (m.phase !== 'ask' || m.n !== n || Date.now() > m.deadline + 2000) return { error: 'Too late for that one.' };
    value = String(value ?? '').trim().slice(0, 40);
    if (!value) return { error: 'Type an answer.' };
    if (value === '#pass' && !view(all, id).me.canPass) return { error: 'You cannot pass now.' };
    // first answer counts
    await redis([put(code, 'a:' + m.run + ':' + m.n + ':' + id, value, 'HSETNX')]);
    return { ok: true };
  },
  // take someone out of the room: the host can remove anyone, a player can remove themselves
  async kick({ code, key, pid }, all) {
    if (key !== all.meta.key) return { error: 'Not the host.' };
    if (!all['p:' + pid]) return { ok: true };
    await redis([['HDEL', 'ntt:c:' + code, 'p:' + pid]]);
    return { ok: true };
  },
  async leave({ code, id, secret }, all) {
    const p = all['p:' + id];
    if (p && p.secret === secret) await redis([['HDEL', 'ntt:c:' + code, 'p:' + id]]);
    return { ok: true };
  },
  // settle arguments: the host can flip a ruling before moving on
  async overrule({ code, key, id }, all) {
    const m = all.meta;
    if (key !== m.key || m.phase !== 'reveal') return { error: 'Not now.' };
    const r = results(all).find(r => r.id === id);
    if (!r || r.passed) return { error: 'Nothing to change.' };
    m.fix[id] = !r.ok;
    await redis([put(code, 'meta', m)]);
    return { ok: true };
  }
};

module.exports = async (req, res) => {
  res.setHeader('cache-control', 'no-store');
  if (!(process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL)) return res.status(501).json({ error: 'The online database is not set up.' });
  try {
    if (req.method === 'GET') return res.status(200).json({ games: games.length, questions: games.flat().length });
    const body = req.body || {}, action = Object.hasOwn(actions, body.action) && actions[body.action];
    if (!action) return res.status(400).json({ error: 'Unknown action.' });
    body.code = String(body.code || '').toUpperCase().slice(0, 4);
    // changing or reading your own sets needs the same edit code as the song database
    if (['getSet', 'saveSet', 'deleteSet'].includes(body.action)) {
      if (!process.env.EDIT_CODE || req.headers['x-edit-code'] !== encodeURIComponent(process.env.EDIT_CODE)) return res.status(200).json({ error: 'wrong-code' });
    }
    let all = null;
    if (!['create', 'sets', 'getSet', 'saveSet', 'deleteSet'].includes(body.action)) {
      const [flat] = await redis([['HGETALL', 'ntt:c:' + body.code]]);
      all = {};
      for (let i = 0; i < (flat || []).length; i += 2) all[flat[i]] = JSON.parse(flat[i + 1]);
      if (!all.meta) return res.status(200).json({ error: 'No room with that code.' });
    }
    return res.status(200).json(await action(body, all));
  } catch (e) {
    return res.status(502).json({ error: 'Something went wrong. Try again.' });
  }
};
