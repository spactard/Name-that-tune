// One in a Hundred: a logic quiz with knock-outs. Rooms share the song database's Redis store.
const { games } = require('./_clubq.js');
const PCT = [90, 80, 70, 60, 50, 45, 40, 35, 30, 25, 20, 15, 10, 5, 1];
const TTL = 43200, STAKE = 1000, SECONDS = 30, PASS_FROM = 6, OFFER = 9;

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
const status = (m, id) => m.st[id] || { out: 0, passed: false, cashed: false, right: 0 };
const alive = s => !s.out && !s.cashed;

// how each player did on the question in play, including any overruling by the host
function results(all) {
  const m = all.meta, question = games[m.game][m.n - 1];
  return players(all).map(p => {
    const value = all['a:' + m.run + ':' + m.n + ':' + p.id], s = status(m, p.id);
    const passed = value === '#pass';
    const ok = !passed && (m.fix[p.id] ?? (value !== undefined && correct(question, value)));
    return { id: p.id, value: passed ? null : value ?? null, ok, passed, alive: alive(s) };
  });
}
// after the reveal: knock people out, take their stakes
function settle(all) {
  const m = all.meta;
  for (const r of results(all)) {
    const s = { ...status(m, r.id) };
    if (r.ok) s.right++;
    if (alive(s)) {
      if (r.passed) { s.passed = true; m.pot += STAKE; }
      else if (!r.ok) {
        s.out = m.n;
        // reaching the last question with the pass unused keeps the £1,000 safe
        if (m.n < PCT.length || s.passed) { if (!s.passed) m.pot += STAKE; }
      }
    }
    if (m.n === PCT.length) s.final = r.ok;
    m.st[r.id] = s;
  }
}
const ask = m => { m.phase = 'ask'; m.fix = {}; m.deadline = Date.now() + SECONDS * 1000; };
function finish(all) {
  const m = all.meta, list = players(all);
  const winners = m.n === PCT.length ? list.filter(p => { const s = status(m, p.id); return !s.out && !s.cashed && s.final && !status(m, p.id).skipped; }) : [];
  m.prizes = {};
  for (const p of list) {
    const s = status(m, p.id);
    let money = 0;
    if (s.cashed) money = STAKE;
    else if (winners.some(w => w.id === p.id)) money = Math.floor(m.pot / winners.length) + (s.passed ? 0 : STAKE);
    else if (!s.passed && (s.out === PCT.length || (!s.out && m.n === PCT.length))) money = STAKE;
    m.prizes[p.id] = money;
  }
  m.winners = winners.map(w => w.id);
  m.phase = 'end';
}

function view(all, me) {
  const m = all.meta, list = players(all);
  const out = {
    phase: m.phase, n: m.n, total: PCT.length, pct: PCT[m.n - 1], game: m.game + 1, pot: m.pot,
    deadline: m.phase === 'ask' || m.phase === 'offer' ? m.deadline : 0, now: Date.now(),
    players: list.map(p => {
      const s = status(m, p.id);
      return {
        id: p.id, name: p.name, out: s.out, passed: s.passed, cashed: s.cashed, right: s.right,
        done: m.phase === 'ask' ? all['a:' + m.run + ':' + m.n + ':' + p.id] !== undefined : m.phase === 'offer' ? !eligible(m, p.id) || all['o:' + m.run + ':' + p.id] !== undefined : false,
        prize: m.phase === 'end' ? m.prizes[p.id] : undefined, winner: m.phase === 'end' && m.winners.includes(p.id)
      };
    })
  };
  if (m.phase === 'ask' || m.phase === 'reveal') {
    const q = games[m.game][m.n - 1];
    out.question = { text: q.text, show: q.show || null, art: q.art || null, options: q.options || null };
    if (m.phase === 'reveal') { out.answer = q.answers[0]; out.why = q.why; out.results = results(all); }
  }
  if (me) {
    const s = status(m, me), value = all['a:' + m.run + ':' + m.n + ':' + me];
    out.me = {
      id: me, answered: value === undefined ? null : value === '#pass' ? '(passed)' : value,
      canPass: m.phase === 'ask' && alive(s) && !s.passed && m.n >= PASS_FROM && m.n < PCT.length,
      offered: m.phase === 'offer' && eligible(m, me) && all['o:' + m.run + ':' + me] === undefined
    };
  }
  return out;
}
const eligible = (m, id) => { const s = status(m, id); return alive(s) && !s.passed; };

const actions = {
  async create() {
    const code = random(4).toUpperCase(), key = random(16);
    const meta = { key, phase: 'lobby', game: 0, n: 0, run: 0, pot: 0, st: {}, fix: {} };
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
    return view(all, p ? id : null);
  },
  async start({ code, key, game }, all) {
    const m = all.meta;
    if (key !== m.key) return { error: 'Not the host.' };
    if (!players(all).length) return { error: 'Nobody has joined yet.' };
    Object.assign(m, { game: games[game] ? +game : 0, n: 1, run: m.run + 1, pot: 0, st: {}, offered: false });
    ask(m);
    await redis([put(code, 'meta', m)]);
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
      else {
        m.n++;
        if (m.n === OFFER && players(all).some(p => eligible(m, p.id))) { m.phase = 'offer'; m.deadline = Date.now() + SECONDS * 1000; }
        else ask(m);
      }
    } else if (from === 'offer') {
      for (const p of players(all)) if (all['o:' + m.run + ':' + p.id] === true && eligible(m, p.id)) m.st[p.id] = { ...status(m, p.id), cashed: true };
      ask(m);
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
  async cash({ code, id, secret, take }, all) {
    const m = all.meta, p = all['p:' + id];
    if (!p || p.secret !== secret) return { error: 'gone' };
    if (m.phase !== 'offer' || !eligible(m, id)) return { error: 'The offer has closed.' };
    await redis([put(code, 'o:' + m.run + ':' + id, !!take, 'HSETNX')]);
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
    let all = null;
    if (body.action !== 'create') {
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
