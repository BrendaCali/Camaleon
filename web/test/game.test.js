import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { newSalt, sealOf, shareOf } from '../src/game.js';

test('seal matches the byte layout used by the contract', () => {
  const salt = new Uint8Array(32).fill(7);
  const bytes = Buffer.concat([Buffer.from('00000001' + '00000002' + '00000003' + '00000001', 'hex'), salt]);
  assert.equal(Buffer.from(sealOf(1, 2, 3, 1, salt)).toString('hex'), createHash('sha256').update(bytes).digest('hex'));
});

test('seal changes with the player, the round and the move', () => {
  const salt = newSalt();
  const seals = [[1, 1, 0, 0], [1, 1, 1, 0], [1, 2, 0, 0], [1, 1, 0, 1]].map((a) => Buffer.from(sealOf(...a, salt)).toString('hex'));
  assert.equal(new Set(seals).size, 4);
});

test('shares follow the contract rules', () => {
  const g = { share_value: 10n, winner_color: 2 };
  assert.equal(shareOf(g, { played: true, color: 2, points: 3 }), 40n);
  assert.equal(shareOf(g, { played: true, color: 2, points: 0 }), 10n);
  assert.equal(shareOf(g, { played: true, color: 0, points: 3 }), 0n);
  assert.equal(shareOf(g, { played: false, color: 2, points: 3 }), 0n);
});
