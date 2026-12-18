// PAPER NEST CONNECTOR — lets a person's own AI (Claude, ChatGPT, …) read and add to the squares they switched on.
//
// It is an MCP server at /mcp. Sign-in is Supabase's own OAuth 2.1 server: the AI app finds it through
// /.well-known/oauth-protected-resource, registers itself, sends the person to /oauth/consent (public/oauth/consent.html)
// to allow it, and then calls /mcp with that person's token. Every read and write goes to Supabase AS that person,
// so the same row rules that guard the app guard the AI.
//
// What the AI can see: only squares with "Let AI see this square" switched on (node.ai), and everything inside them.

const SB = 'https://ovoaerswrzgedqnfnpju.supabase.co';
const KEY = 'sb_publishable_ql0g-e6lu90WS7L4FOLeBw_E_pONguk';
const ISSUER = `${SB}/auth/v1`;
const SEP = ' › ';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type, Mcp-Session-Id, Mcp-Protocol-Version', 'Access-Control-Expose-Headers': 'WWW-Authenticate, Mcp-Session-Id' };
const out = (o, status = 200, extra = {}) => new Response(o === null ? null : JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors, ...extra } });

// ---- discovery: where the AI app learns how to sign the person in ----
export function wellKnown(url) {
  const p = url.pathname;
  // lets the iPhone app open Paper Nest web links itself (Associated Domains in App.entitlements)
  if (p === '/.well-known/apple-app-site-association')
    return out({ applinks: { details: [{ appIDs: ['Z3X6P4YXUA.com.ginzgroup.papernest'], components: [{ '#': 'go=*', comment: 'links to a square' }] }] } });
  if (p.startsWith('/.well-known/oauth-protected-resource'))
    return out({ resource: `${url.origin}/mcp`, authorization_servers: [ISSUER], bearer_methods_supported: ['header'], scopes_supported: ['openid', 'email', 'profile'], resource_name: 'Paper Nest' });
  // some apps look for the sign-in server's details on our own address; pass Supabase's along unchanged
  if (p.startsWith('/.well-known/oauth-authorization-server') || p.startsWith('/.well-known/openid-configuration'))
    return fetch(`${SB}/.well-known/oauth-authorization-server/auth/v1`).then(r => r.text()).then(t => new Response(t, { headers: { 'Content-Type': 'application/json', ...cors } }));
  return null;
}

// ---- the person behind the token, asked of Supabase itself ----
async function user(tok) {
  const r = await fetch(`${SB}/auth/v1/user`, { headers: { apikey: KEY, Authorization: `Bearer ${tok}` } });
  if (!r.ok) return null;
  const u = await r.json().catch(() => null);
  return u?.id ? u : null;
}
const rest = (tok, path, init = {}) => fetch(`${SB}/rest/v1/${path}`, { ...init, headers: { apikey: KEY, Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json', ...(init.headers || {}) } });

async function load(tok, uid) {
  const r = await rest(tok, `paper_nest?select=data&user_id=eq.${uid}`);
  if (!r.ok) throw new Error(`could not read the lists (${r.status})`);
  const row = (await r.json())[0];
  if (!row?.data?.roots) throw new Error('No Paper Nest lists yet. Open the app once while signed in.');
  return row.data;
}
async function save(tok, uid, data) {
  const now = Date.now();
  data.mod = now;   // newer than the phone's copy, so the app takes it the next time it opens
  const r = await rest(tok, `paper_nest?user_id=eq.${uid}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ data, updated_at: new Date(now).toISOString() }) });
  if (!r.ok) throw new Error(`could not save (${r.status})`);
}

// ---- the squares the person switched on, and everything inside them ----
const kids = n => (n.order || n.k.map((_, i) => i)).map(i => n.k[i]).filter(Boolean);
function visible(roots) {
  const list = [];
  const go = (n, path, on) => {
    const here = [...path, n.t], open = on || !!n.ai;
    if (open) list.push({ node: n, path: here.join(SEP) });
    kids(n).forEach(x => { if (x.k && !x.mir) go(x, here, open) });
  };
  roots.forEach(r => go(r, [], false));
  return list;
}
function findSquare(roots, name) {
  const v = visible(roots), q = String(name || '').trim().toLowerCase();
  if (!q) throw new Error('Say which square.');
  const exact = v.filter(s => s.path.toLowerCase() === q);
  if (exact.length) return exact[0];
  const last = v.filter(s => s.node.t.toLowerCase() === q || s.path.toLowerCase().endsWith(SEP + q));
  if (last.length === 1) return last[0];
  if (last.length > 1) throw new Error(`More than one square is called that: ${last.map(s => s.path).join('; ')}. Use the full path.`);
  throw new Error(`No square called "${name}" that the AI is allowed to see. Squares it can see: ${v.map(s => s.path).join('; ') || 'none — switch one on in the app first'}.`);
}
const origin = (roots, m) => { let f = null; const w = n => n.k?.forEach(x => { if (!f && x.mid && x.mid === m.mir) f = x; if (x.k) w(x) }); roots.forEach(w); return f };
const open = n => { let a = 0; const w = x => kids(x).forEach(y => { if (y.k) w(y); else if (!y.done && !y.hd && !y.mir) a++ }); w(n); return a };

function describe(roots, s) {
  const lines = [`${s.path}`];
  kids(s.node).forEach(x => {
    if (x.k) { lines.push(`  [square] ${x.t} (${open(x)} open)`); return }
    if (x.hd) { lines.push(`  — ${x.t} —`); return }
    const o = x.mir ? origin(roots, x) : x;
    if (!o) return;
    const bits = [`${o.done ? '[x]' : '[ ]'} ${o.t}`];
    if (o.due) bits.push(`due ${o.due.replace('T', ' ')}`);
    if (o.repeat) bits.push(`repeats ${o.repeat}`);
    if (o.pri) bits.push(`priority ${o.pri === 1 ? 'high' : o.pri === 2 ? 'medium' : 'low'}`);
    if (o.flag) bits.push('flagged');
    if (x.mir) bits.push('(also lives in another square)');
    if (o.note) bits.push(`note: ${String(o.note).slice(0, 300).replace(/\s+/g, ' ')}`);
    lines.push('  ' + bits.join(' · '));
  });
  if (lines.length === 1) lines.push('  (empty)');
  return lines.join('\n');
}

const DUE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/;
const TOOLS = [
  { name: 'list_squares', title: 'List squares', description: 'The Paper Nest squares (lists) this person has allowed you to see, with how many open tasks each has. Squares nest inside each other; paths use " › ".',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false }, annotations: { readOnlyHint: true, openWorldHint: false } },
  { name: 'read_square', title: 'Read a square', description: 'Every task and inner square in one square, with done state, due date, repeat, priority and notes.',
    inputSchema: { type: 'object', required: ['square'], properties: { square: { type: 'string', description: 'Square name or full path from list_squares, e.g. "Home › Errands".' } }, additionalProperties: false }, annotations: { readOnlyHint: true, openWorldHint: false } },
  { name: 'add_tasks', title: 'Add tasks', description: 'Add one or more tasks to the end of a square.',
    inputSchema: { type: 'object', required: ['square', 'tasks'], additionalProperties: false, properties: {
      square: { type: 'string' },
      tasks: { type: 'array', minItems: 1, maxItems: 50, items: { type: 'object', required: ['title'], additionalProperties: false, properties: {
        title: { type: 'string', description: 'Short task title.' },
        due: { type: 'string', description: 'Optional. The person\'s local time as YYYY-MM-DDTHH:MM, or a day as YYYY-MM-DD.' },
        note: { type: 'string', description: 'Optional extra detail.' },
        priority: { type: 'integer', enum: [1, 2, 3], description: 'Optional. 1 high, 2 medium, 3 low.' },
      } } },
    } }, annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false } },
  { name: 'set_done', title: 'Tick or untick a task', description: 'Mark a task in a square as done, or not done.',
    inputSchema: { type: 'object', required: ['square', 'task', 'done'], additionalProperties: false, properties: {
      square: { type: 'string' }, task: { type: 'string', description: 'The task title as shown by read_square.' }, done: { type: 'boolean' } } },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false } },
];

async function call(tok, uid, name, a = {}) {
  const data = await load(tok, uid), roots = data.roots;
  if (name === 'list_squares') {
    const v = visible(roots);
    return v.length ? v.map(s => `${s.path} — ${open(s.node)} open`).join('\n') : 'This person has not switched on any squares for AI yet. In Paper Nest, they hold a square → "Let AI see this square".';
  }
  const s = findSquare(roots, a.square);
  if (name === 'read_square') return describe(roots, s);
  if (name === 'add_tasks') {
    const tasks = (Array.isArray(a.tasks) ? a.tasks : []).slice(0, 50), n = s.node, added = [];
    for (const t of tasks) {
      const title = String(t?.title || '').replace(/\s+/g, ' ').trim().slice(0, 300);
      if (!title) continue;
      const x = { t: title };
      if (t.due) { if (!DUE.test(t.due)) throw new Error(`"${t.due}" is not a date like 2026-12-18T09:00.`); x.due = t.due.length === 10 ? t.due + 'T09:00' : t.due; x.remind = true }
      if (t.note) x.note = String(t.note).slice(0, 4000);
      if ([1, 2, 3].includes(t.priority)) x.pri = t.priority;
      n.k.push(x); (n.order = n.order || n.k.slice(0, -1).map((_, q) => q)).push(n.k.length - 1);
      added.push(title);
    }
    if (!added.length) throw new Error('No task titles given.');
    await save(tok, uid, data);
    return `Added to ${s.path}: ${added.join('; ')}.`;
  }
  if (name === 'set_done') {
    const q = String(a.task || '').trim().toLowerCase();
    const hits = kids(s.node).filter(x => !x.k && !x.hd).map(x => [x, x.mir ? origin(roots, x) : x]).filter(([, o]) => o && o.t.toLowerCase() === q);
    const pick = hits.find(([, o]) => !!o.done !== !!a.done) || hits[0];
    if (!pick) throw new Error(`No task "${a.task}" in ${s.path}.`);
    const o = pick[1];
    if (a.done && o.repeat) throw new Error(`"${o.t}" repeats, so its next date is worked out on the phone. Ask the person to tick it in the app.`);
    if (a.done) { o.done = true; o.doneAt = Date.now() } else { o.done = false; delete o.doneAt }
    await save(tok, uid, data);
    return `${a.done ? 'Ticked off' : 'Unticked'} "${o.t}" in ${s.path}.`;
  }
  throw new Error(`Unknown tool ${name}.`);
}

// ---- the MCP door itself: plain JSON-RPC over POST (the streamable HTTP transport, answering with JSON) ----
export async function mcp(req, url) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'Access-Control-Allow-Methods': 'POST, GET, DELETE, OPTIONS' } });
  const tok = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const u = tok && await user(tok);
  if (!u) return out({ error: 'unauthorized' }, 401, { 'WWW-Authenticate': `Bearer resource_metadata="${url.origin}/.well-known/oauth-protected-resource/mcp"` });
  if (req.method === 'GET') return new Response(null, { status: 405, headers: { ...cors, Allow: 'POST' } });
  if (req.method === 'DELETE') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return out({ error: 'post only' }, 405);

  const body = await req.json().catch(() => null);
  if (!body) return out({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400);
  const one = async m => {
    const { id, method, params = {} } = m || {};
    if (id === undefined || id === null) return null;   // a notification: nothing to answer
    const ok = result => ({ jsonrpc: '2.0', id, result });
    try {
      if (method === 'initialize') return ok({
        protocolVersion: params.protocolVersion || '2025-06-18',
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'paper-nest', title: 'Paper Nest', version: '1.0.0' },
        instructions: 'Paper Nest is the person\'s nested to-do app. Squares are lists that nest inside each other. You can only see squares they switched on for AI. Call list_squares first. Dates are in the person\'s own local time.',
      });
      if (method === 'ping') return ok({});
      if (method === 'tools/list') return ok({ tools: TOOLS });
      if (method === 'tools/call') {
        try { return ok({ content: [{ type: 'text', text: await call(tok, u.id, params.name, params.arguments || {}) }] }) }
        catch (e) { return ok({ content: [{ type: 'text', text: String(e?.message || e) }], isError: true }) }
      }
      if (method === 'resources/list') return ok({ resources: [] });
      if (method === 'prompts/list') return ok({ prompts: [] });
      return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } };
    } catch (e) { return { jsonrpc: '2.0', id, error: { code: -32603, message: String(e?.message || e) } } }
  };
  if (Array.isArray(body)) { const r = (await Promise.all(body.map(one))).filter(Boolean); return r.length ? out(r) : new Response(null, { status: 202, headers: cors }) }
  const r = await one(body);
  return r ? out(r) : new Response(null, { status: 202, headers: cors });
}
