// Pinned test for module `admission` (src/admission.mjs).
// Covers: §4.1 input forms, §4.2 parsed values, §4.3 hostile values, §4.5 top-level object, FR-10.
// Skips until the module exists (the runner imports every test each step).
import { assert } from './_assert.mjs';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const SRC = new URL('../src/admission.mjs', import.meta.url);

if (existsSync(fileURLToPath(SRC))) {
  const { admit, Inadmissible } = await import(SRC.href);
  const SJ = await import(new URL('../src/strict-json.mjs', import.meta.url).href);
  const text = readFileSync(new URL('./fixtures/jira.clean.json', import.meta.url), 'utf8');
  const contract = JSON.parse(text);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  assert(Inadmissible === SJ.Inadmissible, '§8: admission re-exports Inadmissible from strict-json');

  const admits = (input, why) => {
    let v, err = null;
    try { v = admit(input); } catch (e) { err = e; }
    assert(err === null && v !== null && typeof v === 'object' && !Array.isArray(v), `§4: admits ${why}`);
    return v;
  };
  const rejects = (input, why) => {
    let err = null;
    try { admit(input); } catch (e) { err = e; }
    assert(err instanceof Inadmissible, `§4 FR-10: rejects ${why} with Inadmissible`);
  };

  // §4.1 bytes and text
  const enc = new TextEncoder();
  const bytes = enc.encode(text);
  const bom = new Uint8Array([0xef, 0xbb, 0xbf, ...bytes]);
  assert(same(admits(text, 'JSON text'), contract), '§4.1: text admits to the parsed contract');
  assert(same(admits('﻿' + text, 'text with one leading U+FEFF'), contract), '§4.1: one leading U+FEFF is ignored');
  assert(same(admits(bytes, 'a Uint8Array'), contract), '§4.1: UTF-8 bytes admit');
  assert(same(admits(bom, 'bytes with a byte-order mark'), contract), '§4.1: one leading BOM is ignored');
  assert(same(admits(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), 'an ArrayBuffer'), contract), '§4.1: an ArrayBuffer admits');
  const padded = new Uint8Array(bytes.length + 8);
  padded.set(enc.encode('xxxx'), 0); padded.set(bytes, 4); padded.set(enc.encode('yyyy'), 4 + bytes.length);
  assert(same(admits(new Uint8Array(padded.buffer, 4, bytes.length), 'a view into a larger buffer'), contract),
    '§4.1: only the bytes of the view are decoded');
  assert(same(admits(new DataView(padded.buffer, 4, bytes.length), 'a DataView'), contract), '§4.1: a DataView admits');
  rejects(new Uint8Array([0x7b, 0x22, 0x61, 0x22, 0x3a, 0x22, 0xff, 0x22, 0x7d]), 'malformed UTF-8');
  rejects(new Uint8Array([0x7b, 0x22, 0x61, 0x22, 0x3a, 0x22, 0xed, 0xa0, 0x80, 0x22, 0x7d]), 'UTF-8 encoding a surrogate');
  rejects('﻿﻿' + text, 'two leading byte-order marks');
  rejects('{"a":1,"a":2}', 'text with a duplicate member name');

  // §4.5 the top-level value must be an object
  for (const [v, why] of [['[]', 'top-level array text'], ['1', 'top-level number text'], ['"s"', 'top-level string text'],
    ['null', 'top-level null text'], [[], 'an array value'], [null, 'null'], [1, 'a number'], [true, 'a boolean'], [undefined, 'undefined']]) {
    rejects(v, why);
  }

  // §4.2 a parsed value is admitted as a fresh deep copy
  const input = { a: [1, { b: null, c: 'x' }], d: true, e: -0, f: 9007199254740991, g: 1.5 };
  const copy = admits(input, 'a plain parsed object');
  assert(same(copy, input), '§4.2: the copy has the same content');
  assert(copy !== input && copy.a !== input.a && copy.a[1] !== input.a[1], '§4.2: the copy shares no object with the input');
  copy.a[1].c = 'changed';
  assert(input.a[1].c === 'x', '§4.2: changing the copy does not change the input');
  const nullProto = Object.create(null); nullProto.k = 1;
  admits({ n: nullProto }, 'a member object with a null prototype');
  admits(Object.assign(Object.create(null), { k: 1 }), 'a top-level object with a null prototype');
  admits(Object.freeze({ a: Object.freeze([1]) }), 'a frozen object');
  const pr = admits({ ['__proto__']: 1, x: 1 }, 'a computed __proto__ own member');
  assert(Object.getOwnPropertyDescriptor(pr, '__proto__')?.value === 1 && ({}).x === undefined, '§4.1: __proto__ copied as an own member');

  // §4.2 rejected parsed values
  class K { constructor() { this.a = 1; } }
  class Sub extends Array {}
  const extra = [1, 2]; extra.foo = 1;
  const nonEnum = {}; Object.defineProperty(nonEnum, 'a', { value: 1, enumerable: false });
  const circ = { a: {} }; circ.a.self = circ;
  let deep = {}; const root = deep; for (let i = 0; i < 130; i++) { deep.a = {}; deep = deep.a; }
  let ok127 = {}; const root127 = ok127; for (let i = 0; i < 126; i++) { ok127.a = {}; ok127 = ok127.a; }
  for (const [v, why] of [
    [{ a: undefined }, 'an undefined member'], [{ a: NaN }, 'NaN'], [{ a: Infinity }, 'Infinity'], [{ a: -Infinity }, '-Infinity'],
    [{ a: 1n }, 'a BigInt'], [{ a: Symbol('s') }, 'a symbol value'], [{ a() {} }, 'a function'], [{ a: new Date(0) }, 'a Date'],
    [{ a: new Map() }, 'a Map'], [{ a: new Set() }, 'a Set'], [{ a: new Uint8Array(1) }, 'a typed array as a member'],
    [{ a: new K() }, 'a class instance'], [new K(), 'a top-level class instance'], [{ a: Sub.from([1]) }, 'an array subclass'],
    [{ a: extra }, 'an array with an extra member'], [{ a: [1, , 3] }, 'a sparse array'], [{ a: nonEnum }, 'a non-enumerable member'],
    [{ [Symbol('k')]: 1 }, 'a symbol key'], [circ, 'a circular reference'], [root, 'nesting of 131 objects'],
    [{ a: 9007199254740992 }, 'the integer 2^53'], [{ a: -9007199254740992 }, 'the integer -2^53'], [{ a: 1e300 }, 'a huge integral number'],
    [{ a: '\ud800' }, 'a string with an unpaired surrogate'], [{ '\udc00': 1 }, 'a name with an unpaired surrogate'],
    [vm.runInNewContext('({ a: 1 })'), 'an object from another realm'], [{ a: vm.runInNewContext('[1]') }, 'an array from another realm'],
  ]) rejects(v, why);
  admits(root127, 'nesting of 127 objects');

  // §4.2 an accessor is rejected without being called, including inside an array (T-6)
  let called = false;
  const getterObj = {}; Object.defineProperty(getterObj, 'a', { get() { called = true; return 1; }, enumerable: true });
  rejects(getterObj, 'an accessor member');
  const getterArr = [0];
  Object.defineProperty(getterArr, 0, { get() { called = true; return 1; }, enumerable: true });
  rejects({ list: getterArr }, 'an accessor element inside an array');
  assert(called === false, '§4.2: no accessor was invoked');

  // §4.3 if inspecting a value throws, the exception is not turned into Inadmissible (the outer guard reports NSC-S99)
  const hostile = new Proxy({}, {
    get() { throw new Error('trap'); }, getOwnPropertyDescriptor() { throw new Error('trap'); },
    ownKeys() { throw new Error('trap'); }, getPrototypeOf() { throw new Error('trap'); }, has() { throw new Error('trap'); },
  });
  let perr = null;
  try { admit(hostile); } catch (e) { perr = e; }
  assert(perr !== null && !(perr instanceof Inadmissible), '§4.3: a throwing Proxy propagates its exception, not Inadmissible');
}
