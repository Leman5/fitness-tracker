// Netlify Function: sends meal photos/descriptions to an OpenRouter model.
// The API key never reaches the browser. Set in Netlify > Site configuration > Environment variables:
//   OPENROUTER_API_KEY (required), OPENROUTER_MODEL (optional, default google/gemma-4-31b-it:free),
//   APP_PIN (optional, stops strangers using your key)
const API = 'https://openrouter.ai/api/v1/chat/completions';
const DEFAULT_MODEL = 'google/gemma-4-31b-it:free';
// Tried in order when the main model is busy (free models are often rate-limited by their provider).
const DEFAULT_FALLBACKS = 'google/gemma-4-26b-a4b-it:free';

const SYSTEM = `You are a careful nutrition analyst for a person in India who is losing weight.
Estimate calories and macros for the meal described and/or shown in the photo.
Rules:
- Break the meal into individual items with realistic portions (grams / pieces / katori). Use the photo for portion size cues (plate, spoon, hand size).
- Prefer Indian food knowledge (IFCT / standard recipes). For packaged or branded foods, use the brand's label values if you know them.
- Raw vs cooked weights matter: if the user says "raw", use raw values. Include cooking oil/ghee/sugar when likely used.
- Be honest about uncertainty. If portion size is unclear, assume a typical single serving and say so in "notes".
- Reply with ONLY one JSON object, no markdown, in this exact shape:
{"meal_name":string,"items":[{"name":string,"quantity":string,"kcal":number,"protein_g":number,"carbs_g":number,"fat_g":number,"fibre_g":number}],"confidence":"low"|"medium"|"high","notes":string}`;

const COACH = `You are a friendly, practical diet coach for a person in India on a calorie-deficit plan.
Given today's numbers, suggest what to eat next to stay within the calorie target and hit protein.
Give 2-3 specific Indian-friendly options with approximate kcal and protein. Keep it under 110 words, plain simple English, no markdown headings or bold.`;

const json = (code, obj) => ({ statusCode: code, headers: { 'content-type': 'application/json' }, body: JSON.stringify(obj) });

function parseJSON(text) {
  const s = text.indexOf('{'), e = text.lastIndexOf('}');
  if (s < 0 || e < 0) throw new Error('The AI did not return a meal breakdown. Try again or add more detail.');
  return JSON.parse(text.slice(s, e + 1));
}

async function callModel({ key, model, fallbacks, system, text, image, wantJSON, site }) {
  const content = [{ type: 'text', text }];
  if (image) content.push({ type: 'image_url', image_url: { url: image } });
  const body = { model, temperature: 0.2, max_tokens: 1500, messages: [{ role: 'system', content: system }, { role: 'user', content }] };
  if (fallbacks.length) body.models = [model, ...fallbacks];
  if (wantJSON) body.response_format = { type: 'json_object' };
  const headers = { 'content-type': 'application/json', authorization: `Bearer ${key}`, 'X-Title': 'Fitness Tracker' };
  if (site) headers['HTTP-Referer'] = site;

  let r = await fetch(API, { method: 'POST', headers, body: JSON.stringify(body) });
  // Some providers reject response_format; retry once without it.
  if (!r.ok && wantJSON && r.status === 400) { delete body.response_format; r = await fetch(API, { method: 'POST', headers, body: JSON.stringify(body) }); }
  if (r.status === 429) {
    let why = ''; try { why = (await r.json()).error?.message || ''; } catch {}
    throw Object.assign(new Error(`The free AI model is busy or your daily free limit is used up. Wait a minute and try again, or enter the meal manually.${why ? ` (OpenRouter: ${why.slice(0, 200)})` : ''}`), { code: 429 });
  }
  if (!r.ok) throw new Error(`OpenRouter ${r.status}: ${(await r.text()).slice(0, 300)}`);
  const data = await r.json();
  if (data.error) throw new Error(`OpenRouter: ${data.error.message || 'unknown error'}`);
  const msg = data.choices?.[0]?.message;
  const out = typeof msg?.content === 'string' ? msg.content : (msg?.content || []).map(c => c.text || '').join('\n');
  if (!out.trim()) throw new Error('The AI sent an empty reply. Try again.');
  return out;
}

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'POST only' });
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) return json(500, { error: 'OPENROUTER_API_KEY is not set in Netlify environment variables.' });
  const pin = process.env.APP_PIN;
  if (pin && event.headers['x-app-pin'] !== pin) return json(401, { error: 'Wrong or missing app PIN (set it in Settings).' });

  let req;
  try { req = JSON.parse(event.body || '{}'); } catch { return json(400, { error: 'Bad JSON' }); }
  const model = process.env.OPENROUTER_MODEL || DEFAULT_MODEL;
  const site = process.env.URL || '';
  const fallbacks = (process.env.OPENROUTER_FALLBACK_MODELS ?? DEFAULT_FALLBACKS).split(',').map(s => s.trim()).filter(Boolean);

  try {
    if (req.mode === 'coach') {
      const tip = await callModel({ key, model, fallbacks, site, system: COACH, text: String(req.summary || '').slice(0, 2000) });
      return json(200, { tip: tip.trim() });
    }
    const desc = String(req.description || '').slice(0, 2000);
    const image = typeof req.image === 'string' && req.image.startsWith('data:image/') && req.image.length < 5_000_000 ? req.image : null;
    if (!desc && !image) return json(400, { error: 'Add a photo or a description.' });
    const prompt = `Meal type: ${req.meal || 'unknown'}.\nDescription: ${desc || '(none, use the photo)'}\nReturn the JSON now.`;
    const out = parseJSON(await callModel({ key, model, fallbacks, site, system: SYSTEM, text: prompt, image, wantJSON: true }));
    const items = (out.items || []).map(i => ({
      name: String(i.name || 'Item'), quantity: String(i.quantity || ''),
      kcal: Math.max(0, Math.round(+i.kcal || 0)), protein_g: +(+i.protein_g || 0).toFixed(1),
      carbs_g: +(+i.carbs_g || 0).toFixed(1), fat_g: +(+i.fat_g || 0).toFixed(1), fibre_g: +(+i.fibre_g || 0).toFixed(1)
    }));
    return json(200, { meal_name: out.meal_name || desc.slice(0, 60) || 'Meal', items, confidence: out.confidence || 'medium', notes: out.notes || '', model });
  } catch (e) {
    return json(e.code === 429 ? 429 : 502, { error: String(e.message || e) });
  }
};
