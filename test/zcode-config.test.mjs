import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Isolated fake HOME so we never touch a real ZCode install in tests.
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-adapter-'));
process.env.ZCODE_DIR = path.join(home, '.zcode');
fs.mkdirSync(path.join(process.env.ZCODE_DIR, 'v2'), { recursive: true });
fs.mkdirSync(path.join(process.env.ZCODE_DIR, 'cli'), { recursive: true });
fs.mkdirSync(path.join(process.env.ZCODE_DIR, 'backup'), { recursive: true });

const cfgFile = path.join(process.env.ZCODE_DIR, 'v2', 'provider_config.json');
const seed = {
  schemaVersion: 1,
  config: {
    providerOrder: ['deepseek', 'new-provider'],
    providerConfigRules: {
      providerRules: [
        { providerId: 'deepseek', templateId: 'deepseek', providerName: 'DeepSeek', config: { group: 'standard-personal', access: { type: 'api-key', apiKey: 'sk-real-keep-me' }, personalModelIds: [], modelOrder: [] } },
        { providerId: 'new-provider', providerName: '自定义', config: { group: 'standard-personal', access: { type: 'api-key', apiKey: 'sk-other' }, api: { type: 'openai-chat-completions', baseUrl: 'https://x.example/v1' }, personalModelIds: ['m1'], modelOrder: ['m1'] } },
      ],
    },
    modelConfigRules: { providerModelRules: [{ modelId: 'm1', providerId: 'new-provider', config: { enabled: true } }], manualProviderModelRules: {} },
  },
};
fs.writeFileSync(cfgFile, JSON.stringify(seed, null, 2));

const { upsertProvider, setProviderName, removeProvider, loadConfig } = await import('../src/zcode-config.mjs');

test('upsertProvider: no templateId key, others untouched, backup created', () => {
  const { added } = upsertProvider({ name: 'WorkBuddy Bridge', baseUrl: 'http://127.0.0.1:8791/v1', models: ['a ×1', 'b ×2'], apiKey: 'tok' });
  assert.equal(added, true);
  const j = loadConfig(cfgFile);
  const r = j.config.providerConfigRules.providerRules.find((x) => x.providerId === 'workbuddy-bridge');
  assert.ok(r);
  assert.equal('templateId' in r, false, 'templateId MUST be absent (empty string breaks ZCode Zod)');
  assert.equal(r.config.api.type, 'openai-chat-completions');
  assert.equal(r.config.access.type, 'api-key');
  assert.equal(r.config.group, 'standard-personal');
  // other providers byte-identical semantics
  const d = j.config.providerConfigRules.providerRules.find((x) => x.providerId === 'deepseek');
  assert.equal(d.templateId, 'deepseek');
  assert.equal(d.config.access.apiKey, 'sk-real-keep-me');
  assert.ok(fs.existsSync(path.join(process.env.ZCODE_DIR, 'backup')));
  assert.deepEqual(j.config.providerOrder, ['deepseek', 'new-provider', 'workbuddy-bridge']);
  assert.equal(j.config.modelConfigRules.providerModelRules.filter((x) => x.providerId === 'workbuddy-bridge').length, 2);
});

test('upsertProvider is idempotent (update, not duplicate)', () => {
  upsertProvider({ name: 'WorkBuddy Bridge 2', baseUrl: 'http://127.0.0.1:8791/v1', models: ['a'], apiKey: 'tok' });
  const j = loadConfig(cfgFile);
  assert.equal(j.config.providerConfigRules.providerRules.filter((x) => x.providerId === 'workbuddy-bridge').length, 1);
  assert.equal(j.config.modelConfigRules.providerModelRules.filter((x) => x.providerId === 'workbuddy-bridge').length, 1);
});

test('setProviderName only changes the name', () => {
  setProviderName('WorkBuddy 999分', cfgFile);
  const j = loadConfig(cfgFile);
  const r = j.config.providerConfigRules.providerRules.find((x) => x.providerId === 'workbuddy-bridge');
  assert.equal(r.providerName, 'WorkBuddy 999分');
  assert.deepEqual(r.config.personalModelIds, ['a']);
});

test('removeProvider removes only ours', () => {
  assert.equal(removeProvider(cfgFile), true);
  const j = loadConfig(cfgFile);
  assert.equal(j.config.providerConfigRules.providerRules.find((x) => x.providerId === 'workbuddy-bridge'), undefined);
  assert.equal(j.config.providerConfigRules.providerRules.length, 2);
  assert.equal(j.config.modelConfigRules.providerModelRules.filter((x) => x.providerId === 'workbuddy-bridge').length, 0);
  assert.deepEqual(j.config.providerOrder, ['deepseek', 'new-provider']);
});

after(() => { try { fs.rmSync(home, { recursive: true, force: true }); } catch { /* windows lock */ } });
