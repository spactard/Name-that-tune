// Shared song database. Needs a Redis store from the Vercel Marketplace and an EDIT_CODE variable.
const NAMES = ['links', 'custom', 'edits', 'lyrics'];

async function redis(commands) {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  const r = await fetch(url + '/pipeline', { method: 'POST', headers: { authorization: 'Bearer ' + token }, body: JSON.stringify(commands) });
  const out = await r.json();
  if (!r.ok || out.some(x => x.error)) throw new Error('storage error');
  return out.map(x => x.result);
}

module.exports = async (req, res) => {
  res.setHeader('cache-control', 'no-store');
  if (!(process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL)) return res.status(501).json({ error: 'no-storage' });
  try {
    if (req.method === 'GET') {
      const results = await redis(NAMES.map(n => ['HGETALL', 'ntt:' + n]));
      const data = {};
      NAMES.forEach((n, i) => {
        data[n] = {};
        const flat = results[i] || [];
        for (let j = 0; j < flat.length; j += 2) data[n][flat[j]] = JSON.parse(flat[j + 1]);
      });
      return res.status(200).json(data);
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
    if (!process.env.EDIT_CODE) return res.status(501).json({ error: 'no-code' });
    if (req.headers['x-edit-code'] !== encodeURIComponent(process.env.EDIT_CODE)) return res.status(401).json({ error: 'wrong-code' });
    const commands = [];
    for (const [id, value] of Object.entries(req.body || {})) {
      const cut = id.indexOf('|'), name = id.slice(0, cut), field = id.slice(cut + 1);
      if (!NAMES.includes(name) || !field || field.length > 300) continue;
      if (value === null) commands.push(['HDEL', 'ntt:' + name, field]);
      else if (JSON.stringify(value).length < 2000) commands.push(['HSET', 'ntt:' + name, field, JSON.stringify(value)]);
    }
    if (commands.length) await redis(commands);
    return res.status(200).json({ saved: commands.length });
  } catch (e) {
    return res.status(502).json({ error: 'storage' });
  }
};
