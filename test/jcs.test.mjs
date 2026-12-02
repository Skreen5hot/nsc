// Pinned test for module `jcs` (src/jcs.mjs).
// Covers: §6.5 RFC 8785 canonical form: member order by UTF-16 code unit, no white space,
// numbers and strings as JSON.stringify writes them (T-18 at the unit level).
// Skips until src/jcs.mjs exists, because the runner imports every test on every build step.
import { assert } from './_assert.mjs';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC = new URL('../src/jcs.mjs', import.meta.url);

if (existsSync(fileURLToPath(SRC))) {
  const { canonicalize } = await import(SRC.href);

  // member order, nesting, arrays, white space
  assert(canonicalize({ b: 1, a: 2 }) === '{"a":2,"b":1}', '§6.5: members sorted by name');
  assert(canonicalize({ z: { y: 1, x: 2 }, a: [] }) === '{"a":[],"z":{"x":2,"y":1}}', '§6.5: nested objects sorted');
  assert(canonicalize([3, 1, { b: 0, a: 0 }]) === '[3,1,{"a":0,"b":0}]', '§6.5: array order kept, elements canonical');
  assert(canonicalize({}) === '{}' && canonicalize([]) === '[]', '§6.5: empty containers');
  assert(canonicalize({ a: [1, { c: null, b: true }], B: false }) === '{"B":false,"a":[1,{"b":true,"c":null}]}',
    '§6.5: uppercase sorts before lowercase (code unit order), no white space');
  // integer-like names: JavaScript enumerates them numerically, but §6.5 orders by UTF-16 code unit,
  // so "10" sorts before "2". Rebuilding a sorted object and calling JSON.stringify gets this wrong.
  assert(canonicalize({ 2: 'two', 10: 'ten' }) === '{"10":"ten","2":"two"}', '§6.5: integer-like names sort by code unit ("10" before "2")');
  assert(canonicalize({ b: 1, 1: 1, a: { 9: 0, 10: 0, x: 0 } }) === '{"1":1,"a":{"10":0,"9":0,"x":0},"b":1}',
    '§6.5: integer-like names sort among other names, at every depth');
  assert(canonicalize(null) === 'null' && canonicalize(true) === 'true' && canonicalize(false) === 'false', '§6.5: literals');

  // UTF-16 code unit order (the RFC 8785 example: U+20AC < U+D83D surrogate < U+FB33)
  assert(canonicalize({ 'דּ': 1, '😀': 2, '€': 3, '\u0080': 4, 'a': 5 }) ===
    '{"a":5,"\u0080":4,"€":3,"😀":2,"דּ":1}', '§6.5: names sorted by UTF-16 code unit, not code point');

  // strings exactly as JSON.stringify writes them
  for (const s of ['plain', 'quote " and \\ backslash', 'tab\tnl\ncr\r', '\u0001\u001f', '  ', 'é😀', '</script>', '']) {
    assert(canonicalize(s) === JSON.stringify(s), `§6.5: string ${JSON.stringify(s)} written as JSON.stringify writes it`);
    assert(canonicalize({ [s]: s }) === '{' + JSON.stringify(s) + ':' + JSON.stringify(s) + '}', '§6.5: member names escaped the same way');
  }

  // numbers exactly as JSON.stringify writes them
  const nums = [[0, '0'], [-0, '0'], [1, '1'], [-1, '-1'], [1.5, '1.5'], [0.1, '0.1'], [1e21, '1e+21'], [1e-7, '1e-7'],
    [123456789012, '123456789012'], [9007199254740991, '9007199254740991'], [5e-324, '5e-324'], [1.7976931348623157e308, '1.7976931348623157e+308']];
  for (const [n, s] of nums) assert(canonicalize(n) === s, `§6.5: number ${s}`);

  // does not modify its input
  const input = { b: [2, 1], a: { d: 1, c: 2 } };
  const before = JSON.stringify(input);
  canonicalize(input);
  assert(JSON.stringify(input) === before, '§6.5: canonicalize does not modify its input');
}
