// PAPER NEST WORKER — serves the app (public/) and its small AI doors, in one file with no imports.
//
// The same approach as Vault's ai-proxy: the OpenAI key lives here as a secret and never reaches a phone,
// and every call must carry a signed-in Zoomtil user's token, which is checked with Supabase first.
//
//   POST /api/voice   (form: file)            → { text }          speech to text (whisper-1)
//   POST /api/ai/tasks { text, squares, now } → { items: [...] }  a brain dump split into separate tasks
//   POST /api/ai/steps { task, note }         → { steps: [...] }  one task broken into small steps
//   POST /api/ai/list  { ask }                → { title, items }  a whole list made from a description
//
// Secret, set once in the Cloudflare dashboard (paper-nest → Settings → Variables and Secrets):
//   OPENAI_API_KEY
// Without it every AI door answers 501 "not set up yet", and the app says so plainly.

import { mcp, wellKnown } from './mcp.js';

const SUPABASE_URL = 'https://ovoaerswrzgedqnfnpju.supabase.co';
const SUPABASE_KEY = 'sb_publishable_ql0g-e6lu90WS7L4FOLeBw_E_pONguk';
const MODEL = 'gpt-4o-mini';

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const err = (status, message) => json({ error: message }, status);

// A SIGNED-IN USER, asked of Supabase itself: a bad or expired token is refused there, not guessed at here.
const seen = new Map();   // token → [user id, checked at], so a burst of calls asks once
async function who(req) {
  const t = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!t) return null;
  const had = seen.get(t);
  if (had && Date.now() - had[1] < 5 * 60e3) return had[0];
  const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${t}` } });
  if (!r.ok) return null;
  const u = await r.json().catch(() => null);
  if (!u?.id) return null;
  if (seen.size > 500) seen.clear();
  seen.set(t, [u.id, Date.now()]);
  return u.id;
}

// APPROVAL: every new account waits until Eric taps Approve in the email it triggers (supabase/0002_approval.sql).
const NOTIFY_TO = 'ginzgroup@gmail.com', NOTIFY_FROM = 'Zoomtil <signups@zoomtil.com>';
const rpc = (fn, tok, body = {}) => fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${tok || SUPABASE_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const bearer = (req) => (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
const okSeen = new Map();
async function approved(req) {
  const t = bearer(req), had = okSeen.get(t);
  if (had && Date.now() - had < 5 * 60e3) return true;
  const r = await rpc('pn_ok', t);
  const ok = r.ok && (await r.json().catch(() => false)) === true;
  if (ok) { if (okSeen.size > 500) okSeen.clear(); okSeen.set(t, Date.now()); }
  return ok;
}
const esc = (x) => String(x || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const page = (title, line) => new Response(`<!DOCTYPE html><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><body style="font:18px/1.5 -apple-system,system-ui,sans-serif;background:#f7f1ea;color:#2a1f19;display:grid;place-items:center;min-height:90vh;margin:0;text-align:center;padding:20px"><div><div style="font:500 30px Georgia,serif;margin-bottom:8px">${esc(title)}</div><div style="color:#8a7668">${esc(line)}</div></div>`, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });

async function signedUp(req, env, url) {
  if (req.method !== 'POST') return err(405, 'post only');
  if (!(await who(req))) return err(401, 'sign in first');
  const r = await rpc('pn_request_approval', bearer(req));
  if (!r.ok) return err(502, `approval check failed (${r.status})`);
  const row = (await r.json().catch(() => []))[0];
  if (!row) return json({ sent: false });          // already approved, or Eric was already told
  if (!env.EMAIL) return err(501, 'email is not set up yet');
  const link = `${url.origin}/api/approve?t=${row.token}`;
  await env.EMAIL.send({
    to: NOTIFY_TO, from: NOTIFY_FROM,
    subject: `New Zoomtil sign-up: ${row.email}`,
    text: `${row.email} just made a Zoomtil account.\n\nApprove them: ${link}\n\nUntil you do, their lists stay on their own device.`,
    html: `<div style="font:16px/1.5 -apple-system,system-ui,sans-serif;color:#2a1f19"><p><b>${esc(row.email)}</b> just made a Zoomtil account.</p><p><a href="${link}" style="display:inline-block;background:#c8714f;color:#fff;text-decoration:none;padding:12px 22px;border-radius:99px;font-weight:600">Approve</a></p><p style="color:#8a7668;font-size:14px">Until you do, their lists stay on their own device: no syncing, sharing or AI.</p></div>`,
  });
  return json({ sent: true });
}

// opening the link only shows a button: mail apps that pre-open links must not approve anyone by themselves
async function approve(req, url) {
  const t = url.searchParams.get('t') || '';
  if (!/^[0-9a-f-]{36}$/i.test(t)) return page('Link not valid', 'This approve link is broken.');
  if (req.method !== 'POST') return new Response(`<!DOCTYPE html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Approve sign-up</title><body style="font:18px/1.5 -apple-system,system-ui,sans-serif;background:#f7f1ea;color:#2a1f19;display:grid;place-items:center;min-height:90vh;margin:0;text-align:center"><form method="post"><div style="font:500 30px Georgia,serif;margin-bottom:18px">Approve this sign-up?</div><button style="font:600 18px -apple-system,system-ui,sans-serif;background:#c8714f;color:#fff;border:0;border-radius:99px;padding:14px 34px">Approve</button></form>`, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
  const r = await rpc('pn_approve', null, { t });
  if (!r.ok) return page('Couldn’t approve', `Supabase said ${r.status}.`);
  const email = await r.json().catch(() => null);
  return email ? page('Approved', `${email} can now sync, share and use AI.`) : page('Link not valid', 'Nobody matches this link.');
}

// ONE TOOL CALL: the model must answer through the tool, so the reply is always the shape the app expects.
async function tool(env, system, user, fn, maxTokens = 900) {
  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: MODEL, temperature: 0.2, max_tokens: maxTokens,
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      tools: [{ type: 'function', function: fn }], tool_choice: { type: 'function', function: { name: fn.name } } }),
  });
  if (!r.ok) throw new Error(`the AI said ${r.status}`);
  const d = await r.json();
  return JSON.parse(d.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments || '{}');
}

const TASKS = {
  name: 'add_tasks',
  description: 'The separate tasks the person mentioned, each as its own item.',
  parameters: { type: 'object', additionalProperties: false, required: ['items'], properties: { items: { type: 'array', items: {
    type: 'object', additionalProperties: false, required: ['title'],
    properties: {
      title: { type: 'string', description: 'Short task title in the person\'s own words, without the date, time or square.' },
      when: { type: 'string', description: 'Local date and time as YYYY-MM-DDTHH:MM if they gave one (use 09:00 when only a day was said), else empty.' },
      repeat: { type: 'string', enum: ['', 'daily', 'weekly', 'monthly', 'yearly'], description: 'Only if they said it repeats.' },
      square: { type: 'string', description: 'The best matching square path from the list given, copied exactly, or empty if none fits.' },
      priority: { type: 'integer', enum: [0, 1, 2, 3], description: '1 high, 2 medium, 3 low, 0 if not said or implied as urgent.' },
      note: { type: 'string', description: 'Any extra detail that is not the title, else empty.' },
    } } } } },
};
const STEPS = {
  name: 'add_steps',
  description: 'A task broken into small, concrete, doable steps in order.',
  parameters: { type: 'object', additionalProperties: false, required: ['steps'], properties: { steps: { type: 'array', minItems: 2, maxItems: 10, items: { type: 'string' } } } },
};
const LIST = {
  name: 'make_list',
  description: 'A practical checklist for what the person described.',
  parameters: { type: 'object', additionalProperties: false, required: ['title', 'items'], properties: {
    title: { type: 'string', description: 'A short name for the list.' },
    items: { type: 'array', maxItems: 30, items: { type: 'object', additionalProperties: false, required: ['title'], properties: {
      title: { type: 'string' },
      section: { type: 'string', description: 'Optional group name, used to put related items under one heading.' },
    } } },
  } },
};

async function api(req, env, path) {
  if (req.method !== 'POST') return err(405, 'post only');
  if (!env.OPENAI_API_KEY) return err(501, 'AI is not set up yet');
  if (!(await who(req))) return err(401, 'sign in first');
  if (!(await approved(req))) return err(403, 'waiting for approval');

  if (path === '/api/voice') {
    const form = await req.formData();
    const file = form.get('file');
    if (!file) return err(400, 'no audio');
    const fd = new FormData();
    fd.append('file', file, file.name || 'audio.m4a');
    fd.append('model', 'whisper-1');
    fd.append('language', 'en');
    const r = await fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: `Bearer ${env.OPENAI_API_KEY}` }, body: fd });
    if (!r.ok) return err(502, `hearing failed (${r.status})`);
    return json({ text: ((await r.json()).text || '').trim() });
  }

  const b = await req.json().catch(() => ({}));
  if (path === '/api/ai/tasks') {
    const text = String(b.text || '').slice(0, 4000);
    if (!text.trim()) return err(400, 'nothing to read');
    const squares = (Array.isArray(b.squares) ? b.squares : []).slice(0, 300).map(String);
    const out = await tool(env,
      `You turn a person's spoken or typed brain dump into separate to-do items for their app. Right now it is ${b.now || new Date().toISOString()} (their local time). ` +
      'Split it into every distinct task they mentioned; never invent tasks. Keep titles short and in their words. ' +
      'Work out dates from words like tomorrow, Friday, next week, tonight (18:00), this afternoon (14:00). ' +
      'Pick a square only when one clearly fits.',
      `Their squares:\n${squares.join('\n') || '(none)'}\n\nWhat they said:\n${text}`, TASKS, 1400);
    return json({ items: (out.items || []).slice(0, 40) });
  }
  if (path === '/api/ai/steps') {
    const out = await tool(env, 'You break one task into 3 to 8 small, concrete steps someone can tick off. Short imperative phrases. No numbering.',
      `Task: ${String(b.task || '').slice(0, 300)}${b.note ? `\nNote: ${String(b.note).slice(0, 600)}` : ''}`, STEPS, 500);
    return json({ steps: (out.steps || []).map(String).slice(0, 10) });
  }
  if (path === '/api/ai/list') {
    const out = await tool(env, 'You write practical checklists. Short items, no explanations. Use sections only when the list is long enough to need them.',
      String(b.ask || '').slice(0, 600), LIST, 1200);
    return json({ title: String(out.title || 'New list'), items: (out.items || []).slice(0, 30) });
  }
  return err(404, 'no such door');
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    // a plain yes/no the View screen shows, so a missing key is visible without guessing
    // the app itself, opened on made-up lists (public/index.html sees the address and walls itself off)
    if (url.pathname === '/demo' || url.pathname === '/demo/') return env.ASSETS.fetch(new Request(`${url.origin}/`, { headers: req.headers }));
    if (url.pathname === '/api/status') return json({ ai: !!env.OPENAI_API_KEY });
    // the connector a person's own AI uses (mcp.js); its sign-in page is public/oauth/consent.html
    if (url.pathname === '/mcp' || url.pathname === '/mcp/') {
      try { return await mcp(req, url); }
      catch (e) { return err(502, String(e?.message || e)); }
    }
    // Supabase's sign-in server sends the person here to allow an AI app; the app itself shows the Allow screen
    if (url.pathname === '/oauth/consent') return Response.redirect(`${url.origin}/?oauth=${encodeURIComponent(url.searchParams.get('authorization_id') || '')}`, 302);
    if (url.pathname.startsWith('/.well-known/')) { const w = wellKnown(url); if (w) return w; }
    // new accounts wait for Eric: the app reports a sign-up, Eric gets an email with an Approve link
    if (url.pathname === '/api/signed-up') { try { return await signedUp(req, env, url); } catch (e) { return err(502, String(e?.message || e)); } }
    if (url.pathname === '/api/approve') { try { return await approve(req, url); } catch (e) { return page('Something went wrong', String(e?.message || e)); } }
    if (url.pathname.startsWith('/api/')) {
      try { return await api(req, env, url.pathname); }
      catch (e) { return err(502, String(e?.message || e)); }
    }
    return env.ASSETS.fetch(req);
  },
};
