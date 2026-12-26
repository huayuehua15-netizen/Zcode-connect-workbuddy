// Scheduled task body: refresh the ZCode provider name (live credit balance)
// and per-model multiplier labels from the bridge catalog. Safe to run often;
// aborts without writing if the bridge is unreachable or the file shape changed.
import fs from 'node:fs';
import { BRIDGE_URL, PROVIDER_ID, readToken, providerConfigPath } from './paths.mjs';
import { loadConfig, atomicWrite, backupOnce } from './zcode-config.mjs';

const token = readToken();
if (!token) { console.error('no bridge token file; is the WorkBuddy bridge installed/started?'); process.exit(0); }
const file = providerConfigPath();

const fetchJson = async (p) => {
  const r = await fetch(BRIDGE_URL + p, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
};

let q, catalog;
try { [q, catalog] = await Promise.all([fetchJson('/v1/quota'), fetchJson('/v1/models?all=1')]); }
catch (e) { console.error('bridge unreachable (' + e.message + '); keeping previous labels'); process.exit(0); }

if (typeof q.total !== 'number') { console.error('quota shape changed; abort'); process.exit(0); }
const soon = (q.packages || []).some((p) => p.expiresAt && new Date(String(p.expiresAt).replace(' ', 'T')) - Date.now() < 7 * 864e5 && p.remain > 0);
const name = `WorkBuddy ${Math.round(q.total * 100) / 100}分${soon ? ' ⚠️临期' : ''}`;

const credits = Object.fromEntries((catalog.data || []).map((m) => [m.id, m.credits]));
const fmt = (c) => String(Math.round(c * 100) / 100);

const j = loadConfig(file);
const rule = j.config.providerConfigRules.providerRules.find((x) => x.providerId === PROVIDER_ID);
if (!rule?.config?.personalModelIds?.length) { console.error('provider missing or has no models; run `workbuddy-zcode install` first'); process.exit(1); }

// Keep whatever base ids the user configured (strip any stale labels), then re-decorate.
const bases = rule.config.personalModelIds.map((x) => x.replace(/\s*×\s*[0-9.?]+$/, ''));
const decorated = bases.map((id) => (typeof credits[id] === 'number' ? `${id} ×${fmt(credits[id])}` : id));

backupOnce(file);
rule.providerName = name;
rule.config.personalModelIds = decorated;
rule.config.modelOrder = decorated;
const pmr = j.config.modelConfigRules.providerModelRules;
for (let i = pmr.length - 1; i >= 0; i--) if (pmr[i].providerId === PROVIDER_ID) pmr.splice(i, 1);
for (const d of decorated) pmr.push({ modelId: d, providerId: PROVIDER_ID, config: { enabled: true } });
atomicWrite(j, file);
console.log('updated:', name, '| models:', decorated.length);
