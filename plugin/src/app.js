// WorkBuddy panel UI (MCP App). Bundled inline into ui.html by build.mjs.
import { App } from '@modelcontextprotocol/ext-apps';

const app = new App({ name: 'workbuddy-panel-ui', version: '0.1.0' }, {});
let S = null;
let busy = false;

app.ontoolresult = (r) => {
  const sc = r && r.structuredContent;
  if (sc && (sc.quota || sc.accounts || sc.pool)) { S = sc; render(); }
};
app.onhostcontextchanged = () => render();

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtD = (ms) => (ms ? new Date(+ms).toLocaleDateString('zh-CN') : '—');

async function refresh() {
  try {
    const r = await app.callServerTool({ name: 'workbuddy_accounts_snapshot', arguments: {} });
    const txt = r?.content?.[0]?.text || '';
    S = JSON.parse(txt);
    render();
  } catch (e) { toast('刷新失败：' + (e?.message || e)); }
}
async function act(name, args, okMsg) {
  if (busy) return; busy = true;
  try {
    const r = await app.callServerTool({ name, arguments: args || {} });
    const j = JSON.parse(r?.content?.[0]?.text || '{}');
    toast(j.ok === false ? ('失败：' + (j.error || '?')) : (okMsg || '已保存'));
    await refresh();
  } catch (e) { toast('操作失败：' + (e?.message || e)); }
  busy = false;
}
let tid = 0;
function toast(m) { const t = $('toast'); t.textContent = m; t.style.display = 'block'; clearTimeout(tid); tid = setTimeout(() => (t.style.display = 'none'), 3200); }
window.__wbAct = act; window.__wbRefresh = refresh;

function render() {
  const theme = app.getHostContext()?.theme || 'dark';
  document.documentElement.dataset.theme = theme;
  if (!S) { $('root').innerHTML = '<div class="sub">加载中…（需 shim 在 127.0.0.1:8791 运行）</div>'; return; }
  const q = S.quota || {}, a = S.accounts || {}, p = S.pool || {}, c = S.checkin || {}, h = S.health || {}, u = S.usage?.total || {};
  const soon = (q.packages || []).filter((x) => x.remain > 0 && x.expiresAt && new Date(String(x.expiresAt).replace(' ', 'T')) - Date.now() < 7 * 864e5);
  const ck = c.checkin || {};
  const done = ['already', 'ok', 'claimed'].includes(ck.lastResult);
  const excl = new Set(p.excludedUids || []);
  const rows = (a.accounts || []).map((x) => {
    const uid = x.userId || '';
    const intl = x.domain === 'www.workbuddy.ai';
    const dual = x.hasDesktop && x.hasPlugin;
    const inPool = x.inPool !== false && !excl.has(uid);
    return `<tr>
      <td class="mono">${esc(x.nickname || '匿名')} <span class="dim">${uid.slice(0, 8)}</span>${x.active ? ' <span class="tag ok">活动</span>' : ''}${dual ? ' <span class="tag">双凭据</span>' : ''}</td>
      <td>${intl ? '🌐 国际' : '🇨🇳 CN'}</td>
      <td>${x.effectiveSource === 'plugin' ? '插件' : x.effectiveSource === 'desktop' ? '桌面' : '—'}</td>
      <td>${x.balance ?? '—'}</td>
      <td>${dual ? '桌面 ' + fmtD(x.desktopExpiresAt) + '<br>插件 ' + fmtD(x.pluginExpiresAt) : fmtD(x.expiresAt)}</td>
      <td>${intl ? '<span class="tag">跨区隔离</span>' : `<label class="sw"><input type="checkbox" ${inPool ? 'checked' : ''} onchange="__wbAct('workbuddy_pool_toggle_account',{uid:'${uid}',exclude:${!inPool}},'${inPool ? '已移出池' : '已加入池'}')"><span class="sl"></span></label>`}</td>
    </tr>`;
  }).join('');
  $('root').innerHTML = `
  <div class="grid">
    <div class="card"><h2>积分总额</h2><div class="kpi">${(Math.round((q.total || 0) * 100) / 100)} <small>分</small></div><div class="dim">${soon.length ? '⚠ ' + soon.map((x) => Math.round(x.remain) + '分至' + String(x.expiresAt).slice(5, 10)).join('，') : '无临期包'}</div></div>
    <div class="card"><h2>今日签到</h2><div class="kpi">${done ? '已领取 ✅' : esc(ck.lastResult || '未签')}</div><div class="dim">${ck.auto ? '自动开' : '自动关'} · 最近 ${ck.lastAt ? new Date(ck.lastAt).toLocaleString('zh-CN') : '—'}</div></div>
    <div class="card"><h2>凭据状态</h2><div class="kpi">${h.auth?.source === 'plugin' ? '插件' : '桌面'}</div><div class="dim">令牌至 ${fmtD(h.auth?.expiresAt)}${h.auth?.expired ? '（已过期）' : ''} · 设备令牌 ${h.deviceToken?.available ? '✅' : '—'}</div></div>
    <div class="card"><h2>今日用量</h2><div class="kpi">${u.calls ?? 0} <small>次</small></div><div class="dim">消耗 ${u.credit ?? 0} 分 · 失败 ${u.failed ?? 0}</div></div>
  </div>
  <div class="sec"><h2>协同池（自动换号）</h2>
    <div class="row">模式
      <select id="pm"><option value="off" ${p.mode === 'off' ? 'selected' : ''}>关闭</option><option value="failover" ${p.mode === 'failover' ? 'selected' : ''}>异常换号</option><option value="dispatch" ${p.mode === 'dispatch' ? 'selected' : ''}>多号协同</option></select>
      策略 <select id="ps"><option value="smart" ${p.strategy === 'smart' ? 'selected' : ''}>智能</option><option value="manual" ${p.strategy === 'manual' ? 'selected' : ''}>手动</option></select>
      429 连续 <input id="pa" type="number" min="1" max="50" value="${p.after ?? 10}" style="width:60px"> 次
      <button class="primary" onclick="__wbAct('workbuddy_pool_save',{mode:$('pm').value,strategy:$('ps').value,after:+$('pa').value})">保存</button>
      <span class="dim">401/额度耗尽一次即切</span>
    </div>
  </div>
  <div class="sec"><h2>账号列表</h2>
    <table><thead><tr><th>账号</th><th>区</th><th>来源</th><th>余额</th><th>有效期</th><th>在池</th></tr></thead><tbody>${rows || '<tr><td colspan="6" class="dim">无账号</td></tr>'}</tbody></table>
    <div class="row" style="margin-top:10px">
      <button onclick="__wbRefresh()">↻ 刷新</button>
      <button onclick="__wbAct('workbuddy_checkin_now',{},'签到请求完成，请到 WorkBuddy 客户端核对到账')">手动签到</button>
      <span class="dim">密文存档 ${a.archive?.count ?? 0} 份 · 快照目录 ${esc(a.dir || '')} · 加号请去控制台（桥自带设备码登录）</span>
    </div>
  </div>
  <div class="dim" style="margin-top:8px;font-size:11px">快照时间 ${S.at ? new Date(S.at).toLocaleString('zh-CN') : ''} · 数据链路：面板→插件→shim(8791)→桥(8790)，仅本机回环</div>`;
}

render();
(async () => {
  try { await app.connect(); } catch (e) { toast('与宿主握手失败：' + (e?.message || e)); return; }
  refresh();
  setInterval(refresh, 60000);
})();
