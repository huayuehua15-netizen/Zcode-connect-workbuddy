// Install/uninstall the workbuddy-panel MCP App plugin into ZCode's local
// plugin marketplace. Mirrors the exact shapes of ZCode 4.2.x registry files
// (known_marketplaces.json / installed_plugins.json / cli config enabledPlugins).
// Every touched JSON is backed up first; removal is precise (only our ids).
import fs from 'node:fs';
import path from 'node:path';
import { zcodeDir, NODE } from './paths.mjs';

const MKT_ID = 'local-workbuddy';
const PLUGIN_ID = 'workbuddy-panel';
const VERSION = '0.1.0';

const readJson = (f, dflt) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return dflt; } };
const writeJson = (f, j) => { const t = f + '.wbz.tmp'; fs.writeFileSync(t, JSON.stringify(j, null, 2), 'utf8'); fs.renameSync(t, f); };
const backup = (f, tag) => {
  if (!fs.existsSync(f)) return;
  const d = path.join(zcodeDir(), 'backup');
  fs.mkdirSync(d, { recursive: true });
  const dst = path.join(d, path.basename(f) + '.' + tag);
  if (!fs.existsSync(dst)) fs.copyFileSync(f, dst);
};

export function registerPlugin(pluginSrcDir) {
  const base = path.join(zcodeDir(), 'cli', 'plugins');
  const mktDir = path.join(base, 'marketplaces', MKT_ID);
  const cacheDir = path.join(base, 'cache', MKT_ID, PLUGIN_ID, VERSION);

  // stage plugin payload (manifest with real node path + prebuilt dist)
  fs.mkdirSync(cacheDir, { recursive: true });
  fs.cpSync(pluginSrcDir, cacheDir, { recursive: true });
  const manifestPath = path.join(cacheDir, '.zcode-plugin', 'plugin.json');
  const manifest = fs.readFileSync(manifestPath, 'utf8').replace('__NODE__', NODE.replace(/\\/g, '\\\\'));
  fs.writeFileSync(manifestPath, manifest, 'utf8');
  // marketplace layout copy (source of truth for "directory" marketplaces)
  fs.mkdirSync(path.join(mktDir, 'plugins'), { recursive: true });
  fs.cpSync(cacheDir, path.join(mktDir, 'plugins', PLUGIN_ID), { recursive: true });
  const mktJson = path.join(mktDir, 'marketplace.json');
  if (!fs.existsSync(mktJson)) {
    fs.writeFileSync(mktJson, JSON.stringify({
      name: MKT_ID, description: 'Local WorkBuddy bridge plugins (workbuddy-zcode-adapter)',
      pluginRoot: 'plugins',
      plugins: [{ name: PLUGIN_ID, source: './' + PLUGIN_ID, description: 'WorkBuddy account panel inside ZCode', version: VERSION, category: 'productivity', tags: ['workbuddy', 'credits', 'panel'], strict: true }],
    }, null, 2));
  }

  const kmF = path.join(base, 'known_marketplaces.json');
  backup(kmF, 'pre-wbadapter');
  const km = readJson(kmF, { version: 1, marketplaces: [] });
  km.marketplaces ??= [];
  if (!km.marketplaces.some((x) => x.id === MKT_ID)) {
    km.marketplaces.push({ id: MKT_ID, source: { source: 'directory', path: mktDir }, name: MKT_ID, description: 'Local WorkBuddy bridge plugins', addedAt: new Date().toISOString(), pluginCount: 1, lastUpdated: new Date().toISOString() });
  }
  writeJson(kmF, km);

  const ipF = path.join(base, 'installed_plugins.json');
  backup(ipF, 'pre-wbadapter');
  const ip = readJson(ipF, { version: 1, plugins: [] });
  ip.plugins ??= [];
  const id = `${PLUGIN_ID}@${MKT_ID}`;
  if (!ip.plugins.some((x) => x.id === id)) {
    ip.plugins.push({ id, name: PLUGIN_ID, marketplace: MKT_ID, version: VERSION, installPath: cacheDir, installedAt: new Date().toISOString(), updatedAt: new Date().toISOString(), scope: 'user', source: './plugins/' + PLUGIN_ID });
  }
  writeJson(ipF, ip);

  const ccF = path.join(zcodeDir(), 'cli', 'config.json');
  backup(ccF, 'pre-wbadapter');
  const cc = readJson(ccF, {});
  cc.plugins ??= {}; cc.plugins.enabledPlugins ??= {}; cc.plugins.enabledPlugins[id] = true;
  writeJson(ccF, cc);
  return { id, cacheDir };
}

export function unregisterPlugin() {
  const base = path.join(zcodeDir(), 'cli', 'plugins');
  const id = `${PLUGIN_ID}@${MKT_ID}`;
  const kmF = path.join(base, 'known_marketplaces.json');
  const ipF = path.join(base, 'installed_plugins.json');
  const ccF = path.join(zcodeDir(), 'cli', 'config.json');
  if (fs.existsSync(kmF)) { const km = readJson(kmF, { marketplaces: [] }); km.marketplaces = (km.marketplaces || []).filter((x) => x.id !== MKT_ID); writeJson(kmF, km); }
  if (fs.existsSync(ipF)) { const ip = readJson(ipF, { plugins: [] }); ip.plugins = (ip.plugins || []).filter((x) => x.id !== id); writeJson(ipF, ip); }
  if (fs.existsSync(ccF)) { const cc = readJson(ccF, {}); if (cc?.plugins?.enabledPlugins) delete cc.plugins.enabledPlugins[id]; writeJson(ccF, cc); }
  for (const d of [path.join(base, 'cache', MKT_ID), path.join(base, 'marketplaces', MKT_ID)]) {
    try { fs.rmSync(d, { recursive: true, force: true }); } catch { /* best effort */ }
  }
  return id;
}
