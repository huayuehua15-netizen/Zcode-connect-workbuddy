import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatBalanceName, stripLabel, decorateLabel } from '../src/labels.mjs';

test('formatBalanceName: plain', () => {
  assert.equal(formatBalanceName(2198.266, []), 'WorkBuddy 2198.27分');
});
test('formatBalanceName: expiring package within 7d flagged', () => {
  const soon = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 19).replace('T', ' ');
  assert.match(formatBalanceName(100, [{ remain: 50, expiresAt: soon }]), /⚠️临期/);
});
test('formatBalanceName: expired or empty packages ignored', () => {
  const past = '2020-01-01 00:00:00';
  assert.equal(formatBalanceName(100, [{ remain: 0, expiresAt: new Date(Date.now() + 864e5).toISOString().slice(0, 19).replace('T', ' ') }]).includes('临期'), false);
  assert.equal(formatBalanceName(100, [{ remain: 10, expiresAt: past }]).includes('临期'), false);
});
test('strip/decorate round-trip', () => {
  assert.equal(stripLabel(decorateLabel('glm-5.3', 0.69)), 'glm-5.3');
  assert.equal(stripLabel(decorateLabel('hy4flash-free', 0)), 'hy4flash-free');
  assert.equal(stripLabel('plain-id'), 'plain-id');
});
