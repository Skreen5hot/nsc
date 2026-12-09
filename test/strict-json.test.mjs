// Pinned test for module `strict-json` (src/strict-json.mjs).
// Covers: §4.1 strict RFC 8259 parsing (grammar, duplicate names, unpaired surrogates, nesting, __proto__)
// and §4.4 numbers. Skips until the module exists (the runner imports every test each step).
import { assert } from './_assert.mjs';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC = new URL('../src/strict-json.mjs', import.meta.url);

if (existsSync(fileURLToPath(SRC))) {
  const { parseStrict, Inadmissible } = await import(SRC.href);

  const rejects = (text, why) => {
    let err = null;
    try { parseStrict(text); } catch (e) { err = e; }
    assert(err instanceof Inadmissible, `§4.1: rejects ${why} with Inadmissible`);
    if (err instanceof Inadmissible) {
      assert(err instanceof Error && typeof err.message === 'string' && err.message.length > 0,
        `§4.1: Inadmissible for ${why} is an Error with a message`);
    }
  };
  const parses = (text, expected, why) => {
    let v, err = null;
    try { v = parseStrict(text); } catch (e) { err = e; }
    assert(err === null && JSON.stringify(v) === JSON.stringify(expected), `§4.1: parses ${why}`);
    return v;
  };

  // accepted RFC 8259 text
  parses('{"a":[1,2,{"b":null}],"c":"x","d":true,"e":false}', { a: [1, 2, { b: null }], c: 'x', d: true, e: false }, 'an object');
  parses(' \t\n\r{"a" : 1 }\r\n\t ', { a: 1 }, 'insignificant white space');
  parses('[1]', [1], 'a top-level array');
  parses('"x"', 'x', 'a top-level string');
  parses('0', 0, 'a top-level number');
  parses('"\\u00e9\\n\\t\\"\\\\\\/\\b\\f\\r"', 'é\n\t"\\/\b\f\r', 'every escape');
  parses('"\\ud83d\\ude00"', '😀', 'an escaped surrogate pair');
  parses('"😀"', '😀', 'a literal surrogate pair');
  parses('{"n":[1.5,-2,1E+2,1e-5,-0.0,0.25e1]}', { n: [1.5, -2, 100, 1e-5, -0, 2.5] }, 'number forms');
  parses('{"m":9007199254740991,"k":-9007199254740991}', { m: 9007199254740991, k: -9007199254740991 }, 'the extreme safe integers');
  parses('{"a":{},"b":[]}', { a: {}, b: [] }, 'empty containers');

  // grammar violations and trailing content
  for (const [t, why] of [['', 'empty text'], ['{"a":1} x', 'content after the value'], ['{"a":1}{}', 'a second value'],
    ['{a:1}', 'an unquoted name'], ["{'a':1}", 'a single-quoted name'], ['[1,]', 'a trailing comma'], ['{"a":1,}', 'a trailing comma in an object'],
    ['{"a":01}', 'a leading zero'], ['{"a":+1}', 'a plus sign'], ['{"a":.5}', 'a missing integer part'], ['{"a":1.}', 'a missing fraction'],
    ['{"a":1e}', 'a missing exponent'], ['{"a":-}', 'a lone minus'], ['{"a":NaN}', 'NaN'], ['{"a":Infinity}', 'Infinity'],
    ['{"a":True}', 'a capitalised literal'], ['{"a":nul}', 'a truncated literal'], ['{"a":"x}', 'an unterminated string'],
    ['{"a":"\\x"}', 'an invalid escape'], ['{"a":"\\u12"}', 'a short \\u escape'], ['{"a":"\u0001"}', 'a raw control character'],
    ['{"a":"tab\there"}', 'a raw tab in a string'], ['{"a" 1}', 'a missing colon'], ['[1 2]', 'a missing comma'], ['{"a":1', 'an unclosed object'],
    ['﻿﻿{}', 'two byte-order marks (at most one is ignored)']]) {
    rejects(t, why);
  }

  // duplicate member names (§4.1): JSON.parse would silently keep the last one
  rejects('{"a":1,"a":2}', 'a duplicate member name');
  rejects('{"x":{"a":1,"b":2,"a":3}}', 'a nested duplicate member name');
  rejects('{"a":1,"\\u0061":2}', 'a duplicate written with an escape');

  // unpaired surrogates (§4.1), literal or escaped, in values and names
  rejects('{"a":"\\ud800"}', 'an escaped unpaired high surrogate');
  rejects('{"a":"\\udc00x"}', 'an escaped unpaired low surrogate');
  rejects('{"a":"\ud800"}', 'a literal unpaired surrogate');
  rejects('{"\\udc00":1}', 'a member name with an unpaired surrogate');
  rejects('{"a":"\\ude00\\ud83d"}', 'a reversed surrogate pair');

  // §4.4 numbers: outside double range, or integral and outside ±(2^53 - 1)
  rejects('{"a":1e400}', 'a number outside the double range');
  rejects('{"a":-1e400}', 'a negative number outside the double range');
  rejects('{"a":9007199254740992}', 'the integer 2^53');
  rejects('{"a":9007199254740993}', 'an inexact integer');
  rejects('{"a":-9007199254740992}', 'the integer -2^53');
  rejects('{"a":1e300}', 'an integral value written with an exponent beyond 2^53');

  // nesting (§4.1): deeper than 128 levels is rejected. 127 and 130 are clear of any off-by-one reading.
  parses('['.repeat(127) + ']'.repeat(127), JSON.parse('['.repeat(127) + ']'.repeat(127)), '127 nested arrays');
  rejects('['.repeat(130) + ']'.repeat(130), '130 nested arrays');
  rejects('{"a":'.repeat(130) + '1' + '}'.repeat(130), '130 nested objects');
  rejects('['.repeat(100000), 'pathological nesting without overflowing the stack');

  // __proto__ is an ordinary own member (§4.1)
  const p = parseStrict('{"__proto__":{"polluted":1},"a":2}');
  const d = Object.getOwnPropertyDescriptor(p, '__proto__');
  assert(d !== undefined && d.value && d.value.polluted === 1, '§4.1: "__proto__" is stored as an own data property');
  assert(p.polluted === undefined, '§4.1: "__proto__" is not assigned as the prototype');
  assert(({}).polluted === undefined, '§4.1: Object.prototype is not polluted');
}
