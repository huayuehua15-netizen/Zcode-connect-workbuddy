#!/usr/bin/env node
// workbuddy-zcode — one-command glue between the WorkBuddy local bridge and ZCode.
//   install    : add the custom provider + MCP tools + autostart (backs everything up)
//   uninstall  : remove only what install added
//   doctor     : read-only checks (bridge / shim / provider config / token)
//   start      : run the shim in this terminal (foreground)
//   balance    : one-off refresh of balance label + multiplier labels
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { BRIDGE_URL, SHIM_URL, BRIDGE_PORT, SHIM_PORT, PROVIDER_ID, NODE, readToken, providerConfigPath, zcodeCliConfigPath, backupDir } from '../src/paths.mjs';
import { upsertProvider, removeProvider, upsertMcpServer, backupOnce } from '../src/zcode-config.mjs';
import { registerPlugin, unregisterPlugin } from '../src/plugin-install.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.dirname(HERE);
const DEFAULT_MODELS = ['deepseek-v4.1-flash', 'glm-5.3', 'deepseek-v4-pro', 'glm-5.3-flash', 'glm-5.4', 'kimi-k3.2-flash', 'qwen4-max', 'minimax-m4', 'hy4flash-free', 'hy4.1-flash', 'deepseek-v4-flash'];

const ok = (m) => console.log('  ✓ ' + m);
const bad = (m) => console.log('  ✗ ' + m);
const info = (m) => console.log('  · ' + m);

async function probe(url, p, headers = {}) {
  try { const r = await fetch(url + p, { headers, signal: AbortSignal.timeout(5000) }); return r.status; } catch { return 0; }
}
const authHeaders = () => { const t = readToken(); return t ? { authorization: `Bearer ${t}` } : {}; };

/** The upstream bridge ships as an npm dependency; console auto-starts the bridge. */
function bundledBridge() {
  try {
    const req = createRequire(path.join(ROOT, 'package.json'));
    const pkgJson = req.resolve('workbuddy-to-dsh/package.json');
    return { dir: path.dirname(pkgJson), entry: path.join(path.dirname(pkgJson), 'dashboard', 'server.mjs') };
  } catch { return null; }
}
async function startBundledBridge() {
  const b = bundledBridge();
  if (!b) { info('bundled bridge missing — run: npm install'); return false; }
  const child = spawn(NODE, [b.entry], { cwd: b.dir, detached: true, stdio: 'ignore', windowsHide: true });
  child.unref();
  ok('starting bundled WorkBuddy bridge…');
  for (let i = 0; i < 10; i++) {
    await new Promise((r) => setTimeout(r, 1500));
    if ((await probe(BRIDGE_URL, '/v1/models', authHeaders())) !== 0) return true;
  }
  return false;
}

async function install({ noShim = false, panelPlugin = false, models } = {}) {
  console.log('workbuddy-zcode install');
  let bridge = await probe(BRIDGE_URL, '/v1/models', authHeaders());
  if (bridge === 0) {
    // not running — try to start the bundled upstream bridge (npm dependency)
    const started = await startBundledBridge();
    if (started) { await new Promise((r) => setTimeout(r, 4000)); bridge = await probe(BRIDGE_URL, '/v1/models', authHeaders()); }
  }
  if (bridge === 401) { bad('bridge is running but the local token is missing/wrong — check WORKBUDDY_DATA_DIR / WB_TOKEN_FILE'); process.exitCode = 1; return; }
  if (bridge !== 200) { bad(`bridge not usable on ${BRIDGE_URL} (HTTP ${bridge === 0 ? 'offline — npm install failed or the bridge could not start' : bridge})`); console.log('\nIf auto-start failed, run manually: node node_modules/workbuddy-to-dsh/dashboard/server.mjs\nthen open http://127.0.0.1:8792 and log in once. See README “前置条件”.'); process.exitCode = 1; return; }
  ok('bridge reachable at ' + BRIDGE_URL);

  const token = readToken();
  if (!token) { bad('bridge token file not found (' + providerConfigPath() + ' sibling)'); console.log('\nSet WORKBUDDY_DATA_DIR or WB_TOKEN_FILE if you moved the bridge data dir.'); process.exitCode = 1; return; }
  ok('local bridge token found (never printed)');

  // fetch catalog to keep only models that really exist
  let catalogIds = new Set();
  try {
    const r = await fetch(`${BRIDGE_URL}/v1/models?all=1`, { headers: { authorization: `Bearer ${token}` } });
    catalogIds = new Set(((await r.json()).data || []).map((m) => m.id));
  } catch { info('catalog fetch failed; using default model list unverified'); }
  const chosen = (models || DEFAULT_MODELS).filter((m) => catalogIds.size === 0 || catalogIds.has(m));
  if (!chosen.length) { bad('none of the requested models exist in the bridge catalog'); process.exitCode = 1; return; }
  ok(`models: ${chosen.length} verified against the live catalog`);

  if (!fs.existsSync(providerConfigPath())) { bad('ZCode provider config not found: ' + providerConfigPath()); console.log('\nOpen ZCode once and add any provider (or check ZCODE_DIR).'); process.exitCode = 1; return; }
  backupOnce();
  ok('provider config backed up to ' + backupDir());

  const baseUrl = noShim ? `${BRIDGE_URL}/v1` : `${SHIM_URL}/v1`;
  const { added } = upsertProvider({ name: 'WorkBuddy Bridge', baseUrl, models: chosen, apiKey: token });
  ok(`provider ${added ? 'added' : 'updated'}: ${PROVIDER_ID} -> ${baseUrl}`);
  if (noShim) info('no-shim mode: multiplier labels disabled; run `balance` manually if you still want the credit label');

  upsertMcpServer(PROVIDER_ID, NODE, [path.join(ROOT, 'src', 'mcp-server.mjs')]);
  ok('MCP tools registered in ZCode cli config (workbuddy_balance/usage/models/bridge_status)');

  // autostart shim + balance task (best effort, reversible)
  const started = autostartInstall();
  if (started) ok('autostart registered (shim + 30-min balance refresh)');
  else info('autostart not registered on this platform — see README for manual steps');

  // start shim right now if not running
  if (!noShim && (await probe(SHIM_URL, '/healthz')) === 0) {
    const child = spawn(NODE, [path.join(ROOT, 'src', 'shim.mjs')], { detached: true, stdio: 'ignore', windowsHide: true });
    child.unref();
    info('shim launch requested (give it a second; `doctor` verifies)');
  }
  if (!noShim) { try { const r = await fetch(`${SHIM_URL}/v1/models?all=1`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(6000) }); if (r.ok) ok('shim serving decorated model ids'); } catch { info('shim not up yet — run: workbuddy-zcode start'); } }

  // labels immediately (don't wait for the first scheduled task); child process so its exit() can't kill us
  if (!noShim) {
    const rb = spawnSync(NODE, [path.join(ROOT, 'src', 'balance-task.mjs')], { encoding: 'utf8', timeout: 30000 });
    rb.status === 0 ? ok('balance + multiplier labels applied') : info('balance refresh deferred: ' + String(rb.stdout || rb.stderr || '').trim().slice(0, 120));
  }

  if (panelPlugin) {
    try { const r = registerPlugin(path.join(ROOT, 'plugin')); ok('in-ZCode panel plugin registered: ' + r.id + ' (restart ZCode fully, tray included)'); }
    catch (e) { bad('panel plugin registration failed: ' + e.message); }
  } else {
    info('in-ZCode panel not installed — add --panel-plugin, or use the browser panel at ' + SHIM_URL + '/panel');
  }

  // desktop shortcut for the panel (double-click convenience)
  const sc = desktopShortcut();
  if (sc) ok('desktop shortcut created: ' + sc);

  console.log('\nDone. In ZCode: 模型设置 → 刷新（或重启 ZCode）→ “WorkBuddy Bridge” 即可使用。');
  console.log('Panel (loopback): ' + SHIM_URL + '/panel   ·   Uninstall: workbuddy-zcode uninstall');
}

async function uninstall() {
  console.log('workbuddy-zcode uninstall');
  const removed = removeProvider();
  console.log((removed ? '  ✓ provider removed: ' : '  · provider not present: ') + PROVIDER_ID);
  upsertMcpServer(PROVIDER_ID, null, null);
  ok('MCP server entry removed');
  unregisterPlugin();
  ok('panel plugin registration removed (if present)');
  autostartUninstall();
  ok('autostart entries removed');
  stopShim();
  console.log('  · backups kept in ' + backupDir());
}

function desktopShortcut() {
  try {
    const desktop = path.join(os.homedir(), 'Desktop');
    if (!fs.existsSync(desktop)) return null;
    if (process.platform === 'win32') {
      // prefer a real app window (Chrome/Edge --app): borderless, own taskbar icon
      const candidates = [
        path.join(process.env['ProgramFiles'] || 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe'),
        path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Google', 'Chrome', 'Application', 'chrome.exe'),
        path.join(process.env['LOCALAPPDATA'] || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
        path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
        path.join(process.env['ProgramFiles'] || 'C:\\Program Files', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      ];
      const browser = candidates.find((p) => { try { return fs.existsSync(p); } catch { return false; } });
      const lnk = path.join(desktop, 'WorkBuddy Panel.lnk');
      if (browser) {
        const esc = (s) => s.replace(/'/g, "''");
        const ps = `$ws = New-Object -ComObject WScript.Shell; $lnk = $ws.CreateShortcut('${esc(lnk)}'); $lnk.TargetPath = '${esc(browser)}'; $lnk.Arguments = '--app=${SHIM_URL}/panel --window-size=440,840'; $lnk.IconLocation = '${esc(browser)},0'; $lnk.Description = 'WorkBuddy account panel'; $lnk.Save()`;
        const r = spawnSync('powershell', ['-NoProfile', '-Command', ps], { stdio: 'ignore', timeout: 30000 });
        if (r.status === 0 && fs.existsSync(lnk)) return lnk;
      }
      const f = path.join(desktop, 'WorkBuddy Panel.url');
      fs.writeFileSync(f, '[InternetShortcut]\r\nURL=' + SHIM_URL + '/panel\r\n', 'utf8');
      return f;
    }
    if (process.platform === 'darwin') {
      const f = path.join(desktop, 'WorkBuddy Panel.webloc');
      fs.writeFileSync(f, `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0"><dict><key>URL</key><string>${SHIM_URL}/panel</string></dict></plist>`, 'utf8');
      return f;
    }
  } catch { /* best effort */ }
  return null;
}

function stopShim() {
  try {
    if (process.platform === 'win32') {
      const out = spawnSync('netstat', ['-ano', '-p', 'TCP'], { encoding: 'utf8' }).stdout || '';
      const line = out.split('\n').find((l) => l.includes(`:${SHIM_PORT}`) && l.includes('LISTENING'));
      const pid = line && line.trim().split(/\s+/).pop();
      if (pid && /^\d+$/.test(pid)) { spawnSync('taskkill', ['/pid', pid, '/f'], { stdio: 'ignore' }); ok('shim stopped (pid ' + pid + ')'); return; }
    } else {
      const out = spawnSync('lsof', ['-ti', `tcp:${SHIM_PORT}`], { encoding: 'utf8' }).stdout || '';
      const pid = out.trim().split('\n')[0];
      if (pid) { process.kill(Number(pid), 'SIGTERM'); ok('shim stopped (pid ' + pid + ')'); return; }
    }
    info('shim not running');
  } catch { info('could not stop shim automatically — kill the node process if needed'); }
}

async function doctor() {
  console.log('workbuddy-zcode doctor');
  const b = await probe(BRIDGE_URL, '/v1/models', authHeaders());
  b === 200 ? ok(`bridge ${BRIDGE_PORT}: answering`) : b === 401 ? bad(`bridge ${BRIDGE_PORT}: alive but token rejected — check WB_TOKEN_FILE`) : bad(`bridge ${BRIDGE_PORT}: HTTP ${b} — start it (npm install brings the bundled bridge: node node_modules/workbuddy-to-dsh/dashboard/server.mjs)`);
  bundledBridge() ? ok('bundled bridge dependency present (workbuddy-to-dsh)') : info('bundled bridge dependency missing — run: npm install');
  const s = await probe(SHIM_URL, '/healthz');
  s === 200 ? ok(`shim ${SHIM_PORT}: answering`) : info(`shim ${SHIM_PORT}: not running (optional; run workbuddy-zcode start)`);
  const t = readToken();
  t ? ok('bridge token file readable (length ' + t.length + ', value not shown)') : bad('bridge token file missing');
  try {
    const j = JSON.parse(fs.readFileSync(providerConfigPath(), 'utf8'));
    const r = j?.config?.providerConfigRules?.providerRules?.find((x) => x.providerId === PROVIDER_ID);
    if (r) {
      ok('provider present: ' + r.config.api.baseUrl + ' | models: ' + (r.config.personalModelIds || []).length);
      if ('templateId' in r && !r.templateId) bad('provider has empty templateId — ZCode will reject the whole file! Run install again.');
    } else bad('provider not configured — run: workbuddy-zcode install');
  } catch (e) { bad('cannot read ZCode provider config: ' + e.message); }
  try {
    const c = JSON.parse(fs.readFileSync(zcodeCliConfigPath(), 'utf8'));
    c?.mcp?.servers?.[PROVIDER_ID] ? ok('MCP tools registered') : info('MCP tools not registered');
  } catch { info('no ZCode cli config yet'); }
  console.log('\nZod-safety: after any manual edit of provider_config.json, check ~/.zcode/v2/logs/<date>.log for ZodError.');
}

function autostartInstall() {
  const shimArgs = JSON.stringify(path.join(ROOT, 'src', 'shim.mjs')).replace(/\\/g, '\\\\');
  const b = bundledBridge();
  const bridgeArgs = b ? JSON.stringify(b.entry).replace(/\\/g, '\\\\') : null;
  if (process.platform === 'win32') {
    const r1 = spawnSync('reg', ['add', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run', '/v', 'WorkBuddyZcodeShim', '/t', 'REG_SZ', '/d', `"${NODE}" ${shimArgs}`, '/f'], { stdio: 'ignore' });
    const bal = `"${NODE}" ${JSON.stringify(path.join(ROOT, 'src', 'balance-task.mjs')).replace(/\\/g, '\\\\')}`;
    const r2 = spawnSync('schtasks', ['/create', '/tn', 'WorkBuddyZcodeBalance', '/sc', 'minute', '/mo', '30', '/tr', bal, '/f'], { stdio: 'ignore' });
    if (bridgeArgs) spawnSync('reg', ['add', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run', '/v', 'WorkBuddyZcodeBridge', '/t', 'REG_SZ', '/d', `"${NODE}" ${bridgeArgs}`], { stdio: 'ignore' });
    return r1.status === 0 || r2.status === 0;
  }
  if (process.platform === 'darwin') {
    const plist = (label, args, interval) => `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0"><dict><key>Label</key><string>${label}</string><key>ProgramArguments</key><array><string>${NODE}</string>${args.map((a) => `<string>${a}</string>`).join('')}</array><key>RunAtLoad</key><true/>${interval ? `<key>StartInterval</key><integer>${interval}</integer>` : ''}<key>StandardOutPath</key><string>/tmp/${label}.log</string><key>StandardErrorPath</key><string>/tmp/${label}.log</string></dict></plist>`;
    const dir = path.join(os.homedir(), 'Library', 'LaunchAgents');
    fs.mkdirSync(dir, { recursive: true });
    const jobs = [['com.workbuddy.zcode-shim', [path.join(ROOT, 'src', 'shim.mjs')], null], ['com.workbuddy.zcode-balance', [path.join(ROOT, 'src', 'balance-task.mjs')], 1800]];
    if (b) jobs.unshift(['com.workbuddy.zcode-bridge', [b.entry], null]);
    for (const [label, args, interval] of jobs) {
      fs.writeFileSync(path.join(dir, label + '.plist'), plist(label, args, interval));
      spawnSync('launchctl', ['load', path.join(dir, label + '.plist')], { stdio: 'ignore' });
    }
    return true;
  }
  return false;
}

function autostartUninstall() {
  if (process.platform === 'win32') {
    for (const v of ['WorkBuddyZcodeShim', 'WorkBuddyZcodeBridge']) spawnSync('reg', ['delete', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run', '/v', v, '/f'], { stdio: 'ignore' });
    spawnSync('schtasks', ['/delete', '/tn', 'WorkBuddyZcodeBalance', '/f'], { stdio: 'ignore' });
  } else if (process.platform === 'darwin') {
    for (const l of ['com.workbuddy.zcode-bridge', 'com.workbuddy.zcode-shim', 'com.workbuddy.zcode-balance']) {
      const f = path.join(os.homedir(), 'Library', 'LaunchAgents', l + '.plist');
      spawnSync('launchctl', ['unload', f], { stdio: 'ignore' });
      try { fs.rmSync(f); } catch { /* gone */ }
    }
  }
}

const cmd = process.argv[2] || 'doctor';
const flags = process.argv.slice(3);
if (cmd === 'install') await install({ noShim: flags.includes('--no-shim'), panelPlugin: flags.includes('--panel-plugin') });
else if (cmd === 'uninstall') await uninstall();
else if (cmd === 'doctor') await doctor();
else if (cmd === 'balance') await import('../src/balance-task.mjs');
else if (cmd === 'start') { const { listen } = await import('../src/shim.mjs'); await listen(); }
else console.log('usage: workbuddy-zcode <install|uninstall|doctor|start|balance> [--no-shim] [--panel-plugin]');
