// Local shim in front of the WorkBuddy bridge (loopback only).
//  1. Strips ` ×0.69`-style credit labels from model ids so ZCode's model picker
//     can show multipliers (ZCode has no per-model display-name field).
//  2. Decorates /v1/models ids with live multipliers.
//  3. Serves the account panel (/panel) and a whitelisted /panel-api/* proxy that
//     injects the bridge token SERVER-SIDE — the browser never sees it.
// Everything else is a verbatim proxy to the bridge. No credentials are stored.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BRIDGE_PORT, BRIDGE_URL, SHIM_PORT, PROVIDER_ID, readToken, providerConfigPath } from './paths.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const token = readToken();

/** Pure helpers re-exported from labels.mjs for tests and reuse. */
export { stripLabel, decorateLabel } from './labels.mjs';
import { stripLabel, decorateLabel as decorate, formatBalanceName } from './labels.mjs';

let catalog = null; // id -> credits
let catalogAt = 0;
async function refreshCatalog() {
  if (!token) return;
  try {
    const r = await fetch(`${BRIDGE_URL}/v1/models?all=1`, {
      headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20000),
    });
    if (r.ok) {
      const j = await r.json();
      catalog = Object.fromEntries((j.data || []).map((m) => [m.id, m.credits]));
      catalogAt = Date.now();
    }
  } catch { /* keep stale */ }
}
await refreshCatalog();
setInterval(refreshCatalog, 3_600_000).unref?.();

const realId = (model) => {
  const base = stripLabel(model);
  return catalog && catalog[base] !== undefined ? base : model;
};

function wiredModels() {
  try {
    const j = JSON.parse(fs.readFileSync(providerConfigPath(), 'utf8'));
    const r = j?.config?.providerConfigRules?.providerRules?.find((x) => x.providerId === PROVIDER_ID);
    return (r?.config?.personalModelIds || []).map(stripLabel);
  } catch { return []; }
}

const PANEL_MAP = {
  '/panel-api/accounts': [8792, '/api/accounts'],
  '/panel-api/pool': [8792, '/api/pool/config'],
  '/panel-api/checkin': [8792, '/api/checkin'],
  '/panel-api/autostart': [8792, '/api/system/autostart'],
  '/panel-api/quota': [BRIDGE_PORT, '/v1/quota'],
  '/panel-api/health': [BRIDGE_PORT, '/health'],
  '/panel-api/usage': [BRIDGE_PORT, '/v1/usage?days=1'],
};

const collect = (r) => new Promise((res) => { const a = []; r.on('data', (c) => a.push(c)); r.on('end', () => res(a)); });

// ── near-realtime balance label (minimal impact) ──
// After each proxied model call we read the bridge's LOCAL quota cache (no
// upstream request) and, if the total changed, atomically rewrite only
// providerName in the ZCode config. ZCode hot-reloads within ~60s. Throttled.
let lastBalanceWrite = 0;
let lastTotal = null;
let balanceTimer = null;
async function pushBalance(now = false) {
  if (!token) return;
  const wait = lastBalanceWrite + 10_000 - Date.now();
  if (wait > 0 && !now) {
    if (!balanceTimer) balanceTimer = setTimeout(() => { balanceTimer = null; pushBalance(); }, wait);
    return;
  }
  try {
    const r = await fetch(`${BRIDGE_URL}/v1/quota`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) return;
    const q = await r.json();
    if (typeof q.total !== 'number' || q.total === lastTotal) return;
    const file = providerConfigPath();
    const j = JSON.parse(fs.readFileSync(file, 'utf8'));
    const rule = j?.config?.providerConfigRules?.providerRules?.find((x) => x.providerId === PROVIDER_ID);
    if (!rule) return;
    const name = formatBalanceName(q.total, q.packages);
    if (rule.providerName !== name) {
      rule.providerName = name;
      const tmp = file + '.bal.tmp';
      fs.writeFileSync(tmp, JSON.stringify(j, null, 2), 'utf8');
      fs.renameSync(tmp, file);
    }
    lastTotal = q.total;
    lastBalanceWrite = Date.now();
  } catch { /* never break the proxied request path */ }
}
const proxyOnce = (port, p, method, headers, body) => new Promise((resolve, reject) => {
  const r = http.request({ host: '127.0.0.1', port, path: p, method, headers, timeout: 20000 }, async (res) => {
    resolve({ status: res.statusCode, body: Buffer.concat(await collect(res)) });
  });
  r.on('error', reject); r.end(body);
});

/** Pure: true when a browser request clearly comes from another site.
 *  Loopback services are reachable from any webpage the user visits, so the
 *  panel and its mutating proxy routes must reject cross-origin traffic
 *  (mirrors the bridge console's own Sec-Fetch-Site hardening). */
export function isCrossSite(headers = {}) {
  if (String(headers['sec-fetch-site'] || '') === 'cross-site') return true;
  const origin = headers.origin || headers.referer || '';
  if (!origin) return false; // CLI / server-side calls carry no Origin
  try {
    const o = new URL(origin);
    return o.hostname !== '127.0.0.1' && o.hostname !== 'localhost' && o.hostname !== '[::1]' && o.hostname !== '::1';
  } catch { return true; }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${SHIM_PORT}`);

  if (url.pathname === '/healthz') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ ok: true, catalog: catalog ? Object.keys(catalog).length : 0, tokenLoaded: !!token })); }

  if (isCrossSite(req.headers) && (url.pathname.startsWith('/panel') || url.pathname === '/')) {
    res.writeHead(403, { 'content-type': 'application/json' });
    return res.end('{"error":"cross-site requests blocked"}');
  }

  if (req.method === 'GET' && (url.pathname === '/panel' || (url.pathname === '/' && /text\/html/.test(req.headers.accept || '')))) {
    try {
      const html = fs.readFileSync(path.join(HERE, 'panel.html'));
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(html);
    } catch (e) { res.writeHead(500); return res.end('panel.html missing: ' + e.message); }
  }
  if (url.pathname.startsWith('/panel-api/')) {
    const m = PANEL_MAP[url.pathname];
    if (!m) { res.writeHead(404, { 'content-type': 'application/json' }); return res.end('{"error":"no route"}'); }
    const cs = []; for await (const c of req) cs.push(c);
    const body = Buffer.concat(cs);
    const r = await proxyOnce(m[0], m[1], req.method, {
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      'x-workbuddy-panel': '1', 'content-type': req.headers['content-type'] || 'application/json',
    }, body).catch((e) => null);
    if (!r) { res.writeHead(502, { 'content-type': 'application/json' }); return res.end('{"error":"bridge/console unreachable — is the WorkBuddy bridge running?"}'); }
    res.writeHead(r.status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    return res.end(r.body);
  }

  const chunks = []; for await (const c of req) chunks.push(c);
  let body = Buffer.concat(chunks);
  const fwdHeaders = { ...req.headers, host: `127.0.0.1:${BRIDGE_PORT}` };
  if (['/v1/chat/completions', '/v1/messages', '/v1/responses'].includes(url.pathname) && body.length) {
    try {
      const j = JSON.parse(body.toString('utf8'));
      if (j.model) {
        const real = realId(j.model);
        if (real !== j.model) {
          j.model = real;
          body = Buffer.from(JSON.stringify(j), 'utf8');
          fwdHeaders['content-length'] = String(body.length);
        }
      }
    } catch { /* pass through */ }
  }

  const up = await new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port: BRIDGE_PORT, path: req.url, method: req.method, headers: fwdHeaders, timeout: 300_000 }, resolve);
    r.on('error', reject); r.end(body);
  }).catch((e) => { res.writeHead(502, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { message: `bridge unreachable: ${e.message}` } })); return null; });
  if (!up) return;

  const h = { ...up.headers }; delete h['transfer-encoding']; delete h.connection;
  if (url.pathname.startsWith('/v1/models')) {
    const buf = Buffer.concat(await collect(up));
    try {
      const j = JSON.parse(buf.toString('utf8'));
      if (Array.isArray(j.data)) {
        const want = wiredModels();
        const list = want.length ? j.data.filter((m) => want.includes(m.id)) : j.data;
        j.data = list.map((m) => ({ ...m, id: decorate(m.id, catalog?.[m.id]), name: m.name || m.id }));
        res.writeHead(up.statusCode, { ...h, 'content-type': 'application/json' });
        return res.end(JSON.stringify(j));
      }
    } catch { /* fallthrough */ }
    res.writeHead(up.statusCode, h); return res.end(buf);
  }
  res.writeHead(up.statusCode, h);
  if (url.pathname === '/v1/chat/completions' || url.pathname === '/v1/messages' || url.pathname === '/v1/responses') {
    up.on('end', () => pushBalance());
  }
  up.pipe(res);
});

export function listen() {
  return new Promise((resolve) => server.listen(SHIM_PORT, '127.0.0.1', () => { console.log(`workbuddy shim: 127.0.0.1:${SHIM_PORT} -> ${BRIDGE_PORT} (panel: /panel)`); resolve(server); }));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await listen();
