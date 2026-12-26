// ZCode MCP server (stdio): account/credit tools for the agent + optional panel data.
// Talks to the shim if present, otherwise straight to the bridge. Never logs tokens.
import http from 'node:http';
import readline from 'node:readline';
import { BRIDGE_PORT, BRIDGE_URL, SHIM_PORT, readToken } from './paths.mjs';

const token = readToken();
const get = (p) => new Promise((resolve, reject) => {
  const tryOne = (port, path_, cb) => {
    const r = http.request({ host: '127.0.0.1', port, path: path_, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), 'x-workbuddy-panel': '1' }, timeout: 15000 }, async (res) => {
      const a = []; res.on('data', (c) => a.push(c)); res.on('end', () => { try { cb(null, JSON.parse(Buffer.concat(a).toString('utf8'))); } catch (e) { cb(e); } });
    });
    r.on('error', cb); r.end();
  };
  tryOne(SHIM_PORT, '/panel-api' + p, (e1, v1) => {
    if (!e1 && v1 && !v1.error) return resolve(v1);
    tryOne(BRIDGE_PORT, p, (e2, v2) => resolve(e2 ? { error: String(e2.message) } : v2));
  });
});

const TOOLS = [
  { name: 'workbuddy_balance', description: 'WorkBuddy 积分余额详情：总额、各积分包余量/到期、临期预警。', inputSchema: { type: 'object', properties: {} },
    run: async () => { const q = await get('/quota'); if (q.error) return q;
      return { total_credits: q.total, packages: (q.packages || []).map((p) => ({ name: p.name, remain: p.remain, size: p.size, expires_at: p.expiresAt, expiring_within_7d: p.expiresAt ? new Date(String(p.expiresAt).replace(' ', 'T')) - Date.now() < 7 * 864e5 : false })) }; } },
  { name: 'workbuddy_usage', description: '经桥的用量统计（次数/tokens/积分/失败）。days: 1|7|30。', inputSchema: { type: 'object', properties: { days: { type: 'integer', enum: [1, 7, 30] } } },
    run: async ({ days = 1 } = {}) => { const u = await get(`/usage?days=${days}`); if (u.error) return u;
      const t = u.total || {}; return { window_days: u.windowDays, calls: t.calls, failed: t.failed, credits_used: t.credit, by_model: (u.models || []).map((m) => ({ model: m.model, calls: m.calls, credits: m.credit })) }; } },
  { name: 'workbuddy_models', description: '桥的全部可用模型（真实目录）：id、倍率、上下文、输出上限、视觉。', inputSchema: { type: 'object', properties: {} },
    run: async () => { const m = await get('/models?all=1'); if (m.error) return m;
      return (m.data || []).map((x) => ({ id: x.id, credits: x.credits ?? null, context_window: x.context_window ?? null, max_output_tokens: x.max_output_tokens ?? null, supports_images: x.supports_images ?? null })); } },
  { name: 'workbuddy_bridge_status', description: '桥健康：运行状态、凭据来源与到期、设备令牌可用性。排障第一步。', inputSchema: { type: 'object', properties: {} },
    run: async () => { const h = await get('/health'); if (h.error) return { ok: false, error: h.error + ' — 桥未运行？' };
      return { ok: h.ok, auth_source: h.auth?.source, auth_expires_at: h.auth?.expiresAt, auth_expired: h.auth?.expired, device_token_available: h.deviceToken?.available ?? null, models_default: h.models || [], catalog_size: h.catalogSize ?? null }; } },
];

const send = (m) => process.stdout.write(JSON.stringify(m) + '\n');
const reply = (id, result) => send({ jsonrpc: '2.0', id, result });
const fail = (id, code, message) => send({ jsonrpc: '2.0', id, error: { code, message } });

const rl = readline.createInterface({ input: process.stdin, terminal: false });
rl.on('line', async (line) => {
  let m; try { m = JSON.parse(line); } catch { return; }
  const { id, method, params } = m;
  if (method === 'initialize') return reply(id, { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'workbuddy-bridge', version: '0.1.0' } });
  if (method?.startsWith('notifications/')) return;
  if (method === 'ping') return reply(id, {});
  if (method === 'tools/list') return reply(id, { tools: TOOLS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })) });
  if (method === 'tools/call') {
    const t = TOOLS.find((x) => x.name === params?.name);
    if (!t) return fail(id, -32602, 'unknown tool');
    try {
      const out = await t.run(params?.arguments || {});
      return reply(id, { content: [{ type: 'text', text: JSON.stringify(out, null, 1) }], isError: !!out.error });
    } catch (e) { return reply(id, { content: [{ type: 'text', text: 'error: ' + e.message }], isError: true }); }
  }
  if (id !== undefined) fail(id, -32601, 'method not found: ' + method);
});
