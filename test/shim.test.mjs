import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
process.env.WB_TOKEN_FILE = path.join(here, 'fixtures', 'nonexistent');
const { stripLabel, decorateLabel: decorate, isCrossSite } = await import('../src/shim.mjs');

test('isCrossSite blocks other-site browser traffic, allows local/server', () => {
  assert.equal(isCrossSite({ origin: 'https://evil.example' }), true);
  assert.equal(isCrossSite({ referer: 'https://evil.example/x' }), true);
  assert.equal(isCrossSite({ 'sec-fetch-site': 'cross-site' }), true);
  assert.equal(isCrossSite({ origin: 'http://127.0.0.1:8791' }), false);
  assert.equal(isCrossSite({}), false); // CLI / plugin server
});

test('stripLabel removes multiplier with/without space', () => {
  assert.equal(stripLabel('glm-5.3 ×0.69'), 'glm-5.3');
  assert.equal(stripLabel('glm-5.3×0.69'), 'glm-5.3');
  assert.equal(stripLabel('deepseek-v4.1-flash ×0.11'), 'deepseek-v4.1-flash');
  assert.equal(stripLabel('hy4flash-free ×0'), 'hy4flash-free');
});

test('stripLabel keeps plain ids untouched', () => {
  assert.equal(stripLabel('glm-5.3'), 'glm-5.3');
  assert.equal(stripLabel(''), '');
  assert.equal(stripLabel('a×'), 'a×'); // no digits -> not a label
});

test('stripLabel keeps the longest base when id itself contains ×-like text', () => {
  // base ids never contain ×; label is always the trailing token
  assert.equal(stripLabel('x ×1 ×2'), 'x ×1');
});

test('decorate formats credits', () => {
  assert.equal(decorate('glm-5.3', 0.69), 'glm-5.3 ×0.69');
  assert.equal(decorate('free', 0), 'free ×0');
  assert.equal(decorate('unknown', undefined), 'unknown');
});
