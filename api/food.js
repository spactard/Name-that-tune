// What's for tea: recipe search and a shared week plan, using Spoonacular.
// The key stays on the server (SPOONACULAR_KEY). Recipe data is cached for one hour at most, as their terms ask.
const HOUR = 3600;

async function redis(commands) {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  const r = await fetch(url + '/pipeline', { method: 'POST', headers: { authorization: 'Bearer ' + token }, body: JSON.stringify(commands) });
  const out = await r.json();
  if (!r.ok || out.some(x => x.error)) throw new Error('storage error');
  return out.map(x => x.result);
}
class Problem extends Error {}
async function spoon(path, params) {
  const r = await fetch('https://api.spoonacular.com/' + path + '?' + new URLSearchParams(params), { headers: { 'x-api-key': process.env.SPOONACULAR_KEY } });
  if (r.status === 402 || r.status === 429) throw new Problem('Today’s free recipe searches are used up. They reset at midnight.');
  if (r.status === 401 || r.status === 403) throw new Problem('The recipe service did not accept the key. Check SPOONACULAR_KEY in Vercel.');
  if (!r.ok) throw new Problem('The recipe service is not answering. Try again in a minute.');
  return r.json();
}

// American names on the way back, and British ones translated on the way out
const UK = [[/\bcilantro\b/gi, 'coriander'], [/\bground (beef|pork|turkey|lamb|chicken)\b/gi, '$1 mince'], [/\bzucchinis?\b/gi, 'courgette'], [/\beggplants?\b/gi, 'aubergine'],
  [/\barugula\b/gi, 'rocket'], [/\bshrimps?\b/gi, 'prawns'], [/\b(scallions?|green onions?)\b/gi, 'spring onions'], [/\bbell peppers?\b/gi, 'peppers'], [/\bheavy (whipping )?cream\b/gi, 'double cream'],
  [/\bbroth\b/gi, 'stock'], [/\ball[- ]purpose flour\b/gi, 'plain flour'], [/\b(powdered|confectioners'?) sugar\b/gi, 'icing sugar'], [/\bgarbanzo beans?\b/gi, 'chickpeas'],
  [/\bbaking soda\b/gi, 'bicarbonate of soda'], [/\bcorn ?starch\b/gi, 'cornflour'], [/\bskillet\b/gi, 'frying pan'], [/\bbroil(er)?\b/gi, 'grill']];
const US = [['coriander', 'cilantro'], ['beef mince', 'ground beef'], ['minced beef', 'ground beef'], ['pork mince', 'ground pork'], ['turkey mince', 'ground turkey'], ['lamb mince', 'ground lamb'], ['mince', 'ground beef'],
  ['courgettes', 'zucchini'], ['courgette', 'zucchini'], ['aubergine', 'eggplant'], ['rocket', 'arugula'], ['prawns', 'shrimp'], ['prawn', 'shrimp'], ['spring onions', 'green onions'], ['spring onion', 'green onion'],
  ['double cream', 'heavy cream'], ['plain flour', 'all purpose flour'], ['chickpeas', 'garbanzo beans']];
// a capital stays a capital: "Cilantro Rice" becomes "Coriander Rice"
const toUK = s => UK.reduce((t, [a, b]) => t.replace(a, (...m) => {
  const word = b.replace('$1', m[1]);
  return /^[A-Z]/.test(m[0]) ? word.replace(/\b[a-z]/g, c => c.toUpperCase()) : word.replace('$1', String(m[1]).toLowerCase());
}), String(s || ''));
const toUS = s => { const hit = US.find(([uk]) => uk === s); return hit ? hit[1] : s; };
const celsius = s => s.replace(/(\d{3})\s*(?:°\s*F\b|º\s*F\b|degrees?\s*F(?:ahrenheit)?\b|F\b)/g, (_, f) => Math.round((f - 32) * 5 / 9 / 10) * 10 + '°C')
  .replace(/\b([34]\d\d)\s*(?:degrees\b|°|º)(?!\s*C)/g, (_, f) => Math.round((f - 32) * 5 / 9 / 10) * 10 + '°C');

const web = u => /^https?:\/\//i.test(u || '') ? u : '';
function tidy(r) {
  const calories = (r.nutrition?.nutrients || []).find(n => n.name === 'Calories')?.amount;
  return {
    id: r.id, title: toUK(r.title), image: web(r.image), mins: r.readyInMinutes || 0, serves: r.servings || 1,
    calories: calories ? Math.round(calories) : 0,
    source: r.sourceName || r.creditsText || 'Source', url: web(r.sourceUrl) || web(r.spoonacularSourceUrl),
    have: r.usedIngredientCount, need: r.missedIngredientCount,
    ingredients: (r.extendedIngredients || []).map(i => ({ name: toUK(i.nameClean || i.name), amount: i.measures?.metric?.amount ?? i.amount ?? 0, unit: i.measures?.metric?.unitShort ?? i.unit ?? '' })),
    steps: (r.analyzedInstructions || []).flatMap(p => p.steps || []).map(s => celsius(toUK(s.step)))
  };
}
const keep = list => list.length ? redis(list.map(r => ['SET', 'ntt:food:r:' + r.id, JSON.stringify(r), 'EX', HOUR])) : null;

// recipes by number, from the one-hour cache where possible
async function recipes(ids) {
  if (!ids.length) return [];
  const cached = await redis(ids.map(id => ['GET', 'ntt:food:r:' + id]));
  const have = new Map(cached.filter(Boolean).map(x => JSON.parse(x)).map(r => [r.id, r]));
  const missing = ids.filter(id => !have.has(id));
  if (missing.length) {
    const fresh = (await spoon('recipes/informationBulk', { ids: missing.join(','), includeNutrition: 'true' })).map(tidy);
    await keep(fresh);
    fresh.forEach(r => have.set(r.id, r));
  }
  return ids.map(id => have.get(id)).filter(Boolean);
}

const whole = (v, min, max, other) => Number.isFinite(+v) && +v >= min && +v <= max ? Math.round(+v) : other;
function options(o = {}) {
  return { calories: whole(o.calories, 200, 1500, 0), serves: whole(o.serves, 1, 12, 2), quick: !!o.quick, veggie: !!o.veggie };
}
async function find(o, extra) {
  const params = { type: 'main course', instructionsRequired: 'true', addRecipeInformation: 'true', addRecipeInstructions: 'true', addRecipeNutrition: 'true', fillIngredients: 'true', ...extra };
  if (o.calories) params.maxCalories = o.calories;
  if (o.quick) params.maxReadyTime = 30;
  if (o.veggie) params.diet = 'vegetarian';
  const found = ((await spoon('recipes/complexSearch', params)).results || []).map(tidy);
  await keep(found);
  return found;
}

const ids = flat => { const out = []; for (let i = 0; i < (flat || []).length; i += 2) out.push([+flat[i], +flat[i + 1]]); return out.sort((a, b) => b[1] - a[1]).map(x => x[0]); };
const weekNow = async () => { const [w] = await redis([['GET', 'ntt:foodweek']]); return w ? JSON.parse(w) : null; };
const saveWeek = w => redis([['SET', 'ntt:foodweek', JSON.stringify(w)]]);
const favourites = async () => ids((await redis([['HGETALL', 'ntt:foodfavs']]))[0]);
const showWeek = async w => ({ week: w ? { serves: w.serves, options: w.options, recipes: await recipes(w.ids) } : null, favourites: await favourites() });

// the star rating the recipe's own website publishes, where it does
function rated(node) {
  if (Array.isArray(node)) { for (const n of node) { const found = rated(n); if (found) return found; } return null; }
  if (!node || typeof node !== 'object') return null;
  const a = node.aggregateRating;
  if (a && [].concat(node['@type']).includes('Recipe')) {
    const best = +a.bestRating || 5, value = +a.ratingValue / best * 5, count = +(a.ratingCount || a.reviewCount) || 0;
    if (value > 0 && value <= 5) return { stars: Math.round(value * 10) / 10, count };
  }
  return rated(node['@graph']);
}
async function rating(id) {
  const [saved, known] = await redis([['GET', 'ntt:food:r:' + id], ['GET', 'ntt:food:star:' + id]]);
  if (known) return JSON.parse(known);
  if (!saved) return { stars: 0 };
  let out = { stars: 0 };
  try {
    const url = new URL(JSON.parse(saved).url);
    // only ordinary public web addresses
    if (!/^https?:$/.test(url.protocol) || url.port || !/[a-z]/i.test(url.hostname.split('.').pop()) || !url.hostname.includes('.') || /\.(local|internal)$/i.test(url.hostname)) throw 0;
    const r = await fetch(url, { signal: AbortSignal.timeout(4000), headers: { accept: 'text/html', 'user-agent': 'Mozilla/5.0 (compatible; Bonspace recipe finder)' } });
    if (r.ok) {
      const html = (await r.text()).slice(0, 2000000);
      for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
        try { const found = rated(JSON.parse(m[1])); if (found) { out = found; break; } } catch (e) { /* a broken block: try the next */ }
      }
    }
  } catch (e) { /* no rating is fine */ }
  await redis([['SET', 'ntt:food:star:' + id, JSON.stringify(out), 'EX', HOUR]]);
  return out;
}

const actions = {
  async search({ ingredients, opts }) {
    const o = options(opts);
    const list = (Array.isArray(ingredients) ? ingredients : []).map(x => toUS(String(x).toLowerCase().replace(/[^\p{L}\p{N} '-]/gu, '').trim().slice(0, 30))).filter(Boolean).slice(0, 12);
    const extra = list.length ? { includeIngredients: list.join(','), sort: 'max-used-ingredients', number: 6 } : { sort: 'random', number: 6 };
    return { recipes: await find(o, extra), favourites: await favourites() };
  },
  async week() { return showWeek(await weekNow()); },
  async plan({ days, opts }) {
    const o = options(opts), found = await find(o, { sort: 'random', number: whole(days, 3, 7, 5) });
    if (!found.length) return { error: 'Nothing matched. Try a higher calorie limit or fewer filters.' };
    const w = { ids: found.map(r => r.id), serves: o.serves, options: o };
    await saveWeek(w);
    return showWeek(w);
  },
  async swap({ id }) {
    const w = await weekNow(), at = w ? w.ids.indexOf(+id) : -1;
    if (at < 0) return showWeek(w);
    const found = (await find(options(w.options), { sort: 'random', number: 3 })).find(r => !w.ids.includes(r.id));
    if (!found) return { error: 'Could not find a different one. Try again.' };
    w.ids[at] = found.id;
    await saveWeek(w);
    return showWeek(w);
  },
  // put a recipe from a search or the favourites on a day of the week
  async use({ id, day }) {
    const w = await weekNow() || { ids: [], serves: 2, options: options() };
    if (!(+id > 0)) return { error: 'No recipe to add.' };
    const at = whole(day, 0, 6, w.ids.length);
    if (at >= 7) return { error: 'The week is full. Pick a day to replace.' };
    w.ids[Math.min(at, w.ids.length)] = +id;
    await saveWeek(w);
    return { ok: true };
  },
  async favourite({ id, on }) {
    if (!(+id > 0)) return { error: 'No recipe to save.' };
    await redis([on ? ['HSET', 'ntt:foodfavs', String(+id), String(Date.now())] : ['HDEL', 'ntt:foodfavs', String(+id)]]);
    return { favourites: await favourites() };
  },
  async favourites() { const list = await favourites(); return { favourites: list, recipes: await recipes(list.slice(0, 20)), week: (await weekNow())?.ids.length || 0 }; },
  async rating({ id }) { return rating(+id || 0); }
};

module.exports = async (req, res) => {
  res.setHeader('cache-control', 'no-store');
  if (!(process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL)) return res.status(501).json({ error: 'The online database is not set up.' });
  try {
    if (req.method === 'GET') return res.status(200).json({ ready: !!process.env.SPOONACULAR_KEY });
    const body = req.body || {}, action = Object.hasOwn(actions, body.action) && actions[body.action];
    if (!action) return res.status(400).json({ error: 'Unknown action.' });
    // the daily allowance is small and the plan is shared, so this needs your edit code
    if (!process.env.EDIT_CODE || req.headers['x-edit-code'] !== encodeURIComponent(process.env.EDIT_CODE)) return res.status(200).json({ error: 'wrong-code' });
    if (!process.env.SPOONACULAR_KEY) return res.status(200).json({ error: 'no-key' });
    return res.status(200).json(await action(body));
  } catch (e) {
    return res.status(200).json({ error: e instanceof Problem ? e.message : 'Something went wrong. Try again.' });
  }
};
