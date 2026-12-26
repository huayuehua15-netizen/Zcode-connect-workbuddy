// Path & environment resolution — no hardcoded user paths anywhere.
// Override points (see .env.example):
//   WB_BRIDGE_PORT / WB_SHIM_PORT / WORKBUDDY_DATA_DIR / WB_TOKEN_FILE
//   ZCODE_DIR / WB_PROVIDER_ID / WB_SHIM_DISABLED
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const BRIDGE_PORT = clampPort(process.env.WB_BRIDGE_PORT, 8790);
export const SHIM_PORT = clampPort(process.env.WB_SHIM_PORT, 8791);
export const BRIDGE_URL = `http://127.0.0.1:${BRIDGE_PORT}`;
export const SHIM_URL = `http://127.0.0.1:${SHIM_PORT}`;
export const PROVIDER_ID = (process.env.WB_PROVIDER_ID || 'workbuddy-bridge').replace(/[^a-zA-Z0-9_-]/g, '');
export const NODE = process.execPath;

export function bridgeDataDir() {
  return process.env.WORKBUDDY_DATA_DIR || path.join(os.homedir(), '.workbuddy-bridge');
}
export function tokenFile() {
  return process.env.WB_TOKEN_FILE || path.join(bridgeDataDir(), 'bridge-token');
}
export function readToken() {
  try { return fs.readFileSync(tokenFile(), 'utf8').trim(); } catch { return ''; }
}
export function zcodeDir() {
  return process.env.ZCODE_DIR || path.join(os.homedir(), '.zcode');
}
export function providerConfigPath() {
  return path.join(zcodeDir(), 'v2', 'provider_config.json');
}
export function zcodeCliConfigPath() {
  return path.join(zcodeDir(), 'cli', 'config.json');
}
export function backupDir() {
  const d = path.join(zcodeDir(), 'backup');
  fs.mkdirSync(d, { recursive: true });
  return d;
}
function clampPort(v, d) {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 && n < 65536 ? n : d;
}
