'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { stripPngPrefix } = require('../src/hls-proxy');

function fakePng() {
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.from('0000000d49484452', 'hex'), Buffer.alloc(17),
    Buffer.from('0000000049454e44ae426082', 'hex')
  ]);
}
function ts(n) {
  const b = Buffer.alloc(188 * n);
  for (let i = 0; i < n; i++) b[i * 188] = 0x47;
  return b;
}

test('stripPngPrefix bóc PNG giả, giữ TS', () => {
  const out = stripPngPrefix(Buffer.concat([fakePng(), ts(5)]));
  assert.strictEqual(out.length, 188 * 5);
  assert.strictEqual(out[0], 0x47);
});
test('stripPngPrefix giữ nguyên dữ liệu không phải PNG', () => {
  const t = ts(3);
  assert.strictEqual(stripPngPrefix(t), t);
});
