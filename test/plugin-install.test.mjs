import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-plugin-'));
process.env.ZCODE_DIR = path.join(home, '.zcode');
fs.mkdirSync(path.join(process.env.ZCODE_DIR, 'cli', 'plugins'), { recursive: true });
fs.mkdirSync(path.join(process.env.ZCODE_DIR, 'backup'), { recursive: true });

const { registerPlugin, unregisterPlugin } = await import('../src/plugin-install.mjs');
import { fileURLToPath } from 'node:url';
const src = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');

test('registerPlugin creates marketplace + cache + registrations, node path substituted', () => {
  const r = registerPlugin(src);
  assert.equal(r.id, 'workbuddy-panel@local-workbuddy');
  const manifest = fs.readFileSync(path.join(r.cacheDir, '.zcode-plugin', 'plugin.json'), 'utf8');
  assert.equal(manifest.includes('__NODE__'), false, 'placeholder must be replaced');
  assert.ok(JSON.parse(manifest).mcpServers.app.command.length > 3);
  const ip = JSON.parse(fs.readFileSync(path.join(process.env.ZCODE_DIR, 'cli', 'plugins', 'installed_plugins.json'), 'utf8'));
  assert.equal(ip.plugins.length, 1);
  const cc = JSON.parse(fs.readFileSync(path.join(process.env.ZCODE_DIR, 'cli', 'config.json'), 'utf8'));
  assert.equal(cc.plugins.enabledPlugins[r.id], true);
});

test('registerPlugin is idempotent', () => {
  registerPlugin(src);
  const ip = JSON.parse(fs.readFileSync(path.join(process.env.ZCODE_DIR, 'cli', 'plugins', 'installed_plugins.json'), 'utf8'));
  assert.equal(ip.plugins.length, 1);
});

test('unregisterPlugin removes only ours and leaves backups', () => {
  unregisterPlugin();
  const ip = JSON.parse(fs.readFileSync(path.join(process.env.ZCODE_DIR, 'cli', 'plugins', 'installed_plugins.json'), 'utf8'));
  assert.equal(ip.plugins.length, 0);
  assert.ok(fs.existsSync(path.join(process.env.ZCODE_DIR, 'backup')));
});
