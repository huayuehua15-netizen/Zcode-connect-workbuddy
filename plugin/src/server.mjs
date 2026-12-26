// WorkBuddy panel MCP server for ZCode (stdio). Bundled by esbuild into dist/server.mjs.
// Data comes from the local shim (127.0.0.1:8791/panel-api/*) which injects the bridge
// token server-side; this process never handles credentials either — it only proxies.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { registerAppTool, registerAppResource } from '@modelcontextprotocol/ext-apps/server';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const SHIM = 'http://127.0.0.1:8791';
const UI_URI = 'ui://workbuddy-panel/panel.html';
const here = path.dirname(fileURLToPath(import.meta.url));

const g = async (p) => { const r = await fetch(SHIM + p, { signal: AbortSignal.timeout(15000) }); return r.json(); };
const post = async (p, body) => { const r = await fetch(SHIM + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}), signal: AbortSignal.timeout(20000) }); return r.json(); };

async function snapshot() {
  const [quota, accounts, pool, checkin, health, usage] = await Promise.all([
    g('/panel-api/quota').catch(() => null),
    g('/panel-api/accounts').catch(() => null),
    g('/panel-api/pool').catch(() => null),
    g('/panel-api/checkin').catch(() => null),
    g('/panel-api/health').catch(() => null),
    g('/panel-api/usage').catch(() => null),
  ]);
  return { quota, accounts, pool, checkin, health, usage, at: new Date().toISOString() };
}

const server = new McpServer({ name: 'workbuddy-panel', version: '0.1.0' });

registerAppResource(server, 'WorkBuddy Panel', UI_URI, {}, async (uri) => ({
  contents: [{ uri: String(uri), mimeType: 'text/html;profile=mcp-app', text: fs.readFileSync(path.join(here, 'ui.html'), 'utf8') }],
}));

registerAppTool(server, 'workbuddy_panel', {
  description: '打开 WorkBuddy 多账号管理面板：积分余额、签到、凭据状态、协同池与账号列表。',
  _meta: { ui: { resourceUri: UI_URI } },
}, async () => {
  const s = await snapshot();
  return { content: [{ type: 'text', text: 'WorkBuddy 面板数据已加载' }], structuredContent: s };
});

server.registerTool('workbuddy_accounts_snapshot', {
  description: '返回 WorkBuddy 多账号/余额/签到/协同池的完整快照（JSON）。',
  inputSchema: {},
}, async () => ({ content: [{ type: 'text', text: JSON.stringify(await snapshot(), null, 1) }] }));

server.registerTool('workbuddy_pool_save', {
  description: '保存协同池设置。mode: off|failover|dispatch；strategy: smart|manual；after: 1-50（429 连续 N 次换号）。',
  inputSchema: { mode: z.enum(['off', 'failover', 'dispatch']).optional(), strategy: z.enum(['smart', 'manual']).optional(), after: z.number().int().min(1).max(50).optional() },
}, async (a) => ({ content: [{ type: 'text', text: JSON.stringify(await post('/panel-api/pool', a)) }] }));

server.registerTool('workbuddy_pool_toggle_account', {
  description: '把某账号移出/加入协同池。uid 为账号 userId，exclude=true 移出。',
  inputSchema: { uid: z.string().min(1), exclude: z.boolean() },
}, async (a) => ({ content: [{ type: 'text', text: JSON.stringify(await post('/panel-api/pool', { toggleExcludeUid: a.uid, exclude: a.exclude })) }] }));

server.registerTool('workbuddy_checkin_now', {
  description: '手动触发一次 WorkBuddy 签到（结果需以 WorkBuddy 客户端到账为准）。',
  inputSchema: {},
}, async () => ({ content: [{ type: 'text', text: JSON.stringify(await post('/panel-api/checkin', {})) }] }));

await server.connect(new StdioServerTransport());
