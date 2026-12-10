import assert from 'node:assert/strict';
import test from 'node:test';
import { PROXY, classifyTransition, tileMotion } from './src/motion-diagnostic.mjs';

const { width: W, height: H } = PROXY;
// A smooth, textured test pattern with no large flat areas.
const pattern = (dx = 0) => Uint8Array.from({ length: W * H }, (_, i) => {
  const x = (i % W) + dx, y = Math.floor(i / W);
  return (x * 7 + y * 13 + ((x * y) % 17) * 5) & 255;
});

test('a translated region is classified as displaced', () => {
  const prev = pattern(0), cur = pattern(3);
  assert.equal(classifyTransition(tileMotion(prev, cur)), 'displaced');
});

test('a crossfade between two frames is not classified as displaced', () => {
  const a = pattern(0), b = pattern(3);
  const blend = Uint8Array.from(a, (v, i) => (v + b[i]) >> 1);
  assert.notEqual(classifyTransition(tileMotion(a, blend)), 'displaced');
});

test('a uniform exposure change is blend, and an identical frame is none', () => {
  const prev = pattern(0);
  assert.equal(classifyTransition(tileMotion(prev, prev.map(v => Math.min(255, v + 12)))), 'blend');
  assert.equal(classifyTransition(tileMotion(prev, prev)), 'none');
});
