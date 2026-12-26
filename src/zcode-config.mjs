// ZCode personal provider config writer.
// Hard-won invariants (violating any of them breaks the WHOLE file for the user):
//  1. Custom providers MUST NOT include a `templateId` key (empty string fails
//     ZCode's Zod schema: providerRules[i].templateId requires >=1 char).
//  2. The schema is strict — never invent extra keys.
//  3. Always back up before first write; write via tmp file + rename.
//  4. Only touch entries whose providerId === ours; leave everything else verbatim.
import fs from 'node:fs';
import path from 'node:path';
import { providerConfigPath, backupDir, PROVIDER_ID, zcodeCliConfigPath } from './paths.mjs';

export const MODEL_RULE_SHAPE = (providerId, modelId) => ({ modelId, providerId, config: { enabled: true } });

export function loadConfig(file = providerConfigPath()) {
  const raw = fs.readFileSync(file, 'utf8');
  const j = JSON.parse(raw);
  if (!j || typeof j !== 'object' || !j.config) throw new Error('unexpected provider_config.json shape');
  j.config.providerConfigRules ??= { providerRules: [] };
  j.config.providerConfigRules.providerRules ??= [];
  j.config.modelConfigRules ??= { providerModelRules: [], manualProviderModelRules: {} };
  j.config.modelConfigRules.providerModelRules ??= [];
  j.config.providerOrder ??= [];
  return j;
}

export function backupOnce(file = providerConfigPath()) {
  const stamp = new Date().toISOString().slice(0, 10);
  const dst = path.join(backupDir(), `provider_config.pre-wbadapter-${stamp}.json`);
  if (fs.existsSync(file) && !fs.existsSync(dst)) fs.copyFileSync(file, dst);
  return dst;
}

export function atomicWrite(j, file = providerConfigPath()) {
  const tmp = file + '.wbadapter.tmp';
  fs.writeFileSync(tmp, JSON.stringify(j, null, 2), 'utf8');
  fs.renameSync(tmp, file);
}

function findRule(j, providerId = PROVIDER_ID) {
  return j.config.providerConfigRules.providerRules.find((r) => r.providerId === providerId);
}

/** Add or update our provider. `opts = { name, baseUrl, models, apiKey }`. Never sets templateId. */
export function upsertProvider(opts, file = providerConfigPath()) {
  const j = loadConfig(file);
  const rule = findRule(j);
  const config = {
    group: 'standard-personal',
    access: { type: 'api-key', apiKey: opts.apiKey },
    api: { type: 'openai-chat-completions', baseUrl: opts.baseUrl },
    personalModelIds: opts.models,
    modelOrder: opts.models,
  };
  if (rule) {
    rule.providerName = opts.name;
    rule.config = config; // note: keeps providerId/templateId(absent) untouched otherwise
    delete rule.templateId;
  } else {
    j.config.providerConfigRules.providerRules.push({
      providerId: PROVIDER_ID, providerName: opts.name, config,
    });
    if (!j.config.providerOrder.includes(PROVIDER_ID)) j.config.providerOrder.push(PROVIDER_ID);
  }
  const pmr = j.config.modelConfigRules.providerModelRules;
  for (let i = pmr.length - 1; i >= 0; i--) if (pmr[i].providerId === PROVIDER_ID) pmr.splice(i, 1);
  for (const m of opts.models) pmr.push(MODEL_RULE_SHAPE(PROVIDER_ID, m));
  atomicWrite(j, file);
  return { added: !rule };
}

export function setProviderName(name, file = providerConfigPath()) {
  const j = loadConfig(file);
  const rule = findRule(j);
  if (!rule) throw new Error('provider not found: ' + PROVIDER_ID);
  rule.providerName = name;
  atomicWrite(j, file);
}

export function setProviderBaseUrl(baseUrl, file = providerConfigPath()) {
  const j = loadConfig(file);
  const rule = findRule(j);
  if (!rule) throw new Error('provider not found: ' + PROVIDER_ID);
  rule.config.api.baseUrl = baseUrl;
  atomicWrite(j, file);
}

export function removeProvider(file = providerConfigPath()) {
  const j = loadConfig(file);
  const before = j.config.providerConfigRules.providerRules.length;
  j.config.providerConfigRules.providerRules = j.config.providerConfigRules.providerRules.filter((r) => r.providerId !== PROVIDER_ID);
  const pmr = j.config.modelConfigRules.providerModelRules;
  for (let i = pmr.length - 1; i >= 0; i--) if (pmr[i].providerId === PROVIDER_ID) pmr.splice(i, 1);
  j.config.providerOrder = (j.config.providerOrder || []).filter((x) => x !== PROVIDER_ID);
  atomicWrite(j, file);
  return before !== j.config.providerConfigRules.providerRules.length;
}

/** Register / unregister an stdio MCP server in ZCode's native cli config (mcp.servers). */
export function upsertMcpServer(name, command, args, enabled = true, file = zcodeCliConfigPath()) {
  let j = {};
  try { j = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { j = {}; }
  j.mcp ??= {}; j.mcp.servers ??= {};
  if (command === null) {
    delete j.mcp.servers[name];
  } else {
    j.mcp.servers[name] = { command, args };
  }
  void enabled;
  backupCliOnce(file);
  atomicWrite(j, file);
}
function backupCliOnce(file) {
  const stamp = new Date().toISOString().slice(0, 10);
  const dst = path.join(backupDir(), `cli-config.pre-wbadapter-${stamp}.json`);
  if (fs.existsSync(file) && !fs.existsSync(dst)) fs.copyFileSync(file, dst);
}
