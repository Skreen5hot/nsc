// Pinned test for module `pointer` (src/pointer.mjs).
// Covers: §13.1 RFC 6901 grammar, segment escaping, and strict resolution (the vectors of T-15).
// Skips until src/pointer.mjs exists, because the runner imports every test on every build step.
import { assert } from './_assert.mjs';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC = new URL('../src/pointer.mjs', import.meta.url);

if (existsSync(fileURLToPath(SRC))) {
  const { isPointer, resolvePointer, escapeSegment } = await import(SRC.href);
  const contract = JSON.parse(readFileSync(new URL('./fixtures/jira.clean.json', import.meta.url), 'utf8'));

  // §13.1 grammar
  for (const p of ['', '/', '/a~1b/c~0d', '/entities/0/name', '/~0~1', '/a/', '//']) {
    assert(isPointer(p) === true, `§13.1: ${JSON.stringify(p)} is an RFC 6901 pointer`);
  }
  for (const p of ['/~2', 'a', '/a~', 'entities/0', '~1', '/a~b']) {
    assert(isPointer(p) === false, `§13.1: ${JSON.stringify(p)} is not an RFC 6901 pointer`);
  }
  for (const v of [undefined, null, 0, {}, []]) {
    assert(isPointer(v) === false, `§13.1: non-string ${String(v)} is not a pointer`);
  }

  // escaping: "~" becomes "~0" and "/" becomes "~1"
  assert(escapeSegment('a/b') === 'a~1b', '§13.1: escapeSegment("a/b") is "a~1b"');
  assert(escapeSegment('c~d') === 'c~0d', '§13.1: escapeSegment("c~d") is "c~0d"');
  assert(escapeSegment('~1') === '~01', '§13.1: "~" is escaped before "/": escapeSegment("~1") is "~01"');
  assert(escapeSegment('/~') === '~1~0', '§13.1: escapeSegment("/~") is "~1~0"');
  assert(escapeSegment('plain') === 'plain', '§13.1: a segment without ~ or / is unchanged');

  // §13.1 resolution vectors against a contract (T-15)
  for (const p of ['', '/entities/0/name', '/provenance/decisions/0/target', '/entities/1/attributes/1/id']) {
    assert(resolvePointer(contract, p) === true, `§13.1 FR-117: ${JSON.stringify(p)} resolves`);
  }
  for (const p of ['/constructor', '/entities/length', '/entities/0/toString', '/__proto__',
    '/entities/00', '/entities/-', '/entities/9999', '/nope', '/entities/0/name/x', 'entities', '/entities/ 0']) {
    assert(resolvePointer(contract, p) === false, `§13.1 FR-117: ${JSON.stringify(p)} does not resolve`);
  }

  // own properties only; escaped tokens; null members exist; array index rules
  const doc = { 'a/b': 1, 'm~n': 2, z: null, arr: [10, 20], '': 3 };
  assert(resolvePointer(doc, '/a~1b') === true, '§13.1: "/a~1b" selects member "a/b"');
  assert(resolvePointer(doc, '/m~0n') === true, '§13.1: "/m~0n" selects member "m~n"');
  assert(resolvePointer(doc, '/z') === true, '§13.1: a member whose value is null exists');
  assert(resolvePointer(doc, '/') === true, '§13.1: "/" selects the member named ""');
  assert(resolvePointer(doc, '/arr/0') === true && resolvePointer(doc, '/arr/1') === true, '§13.1: in-range indices resolve');
  assert(resolvePointer(doc, '/arr/2') === false, '§13.1: an index equal to the length does not resolve');
  assert(resolvePointer(doc, '/arr/01') === false, '§13.1: an index with a leading zero does not resolve');
  assert(resolvePointer(doc, '/arr/-') === false, '§13.1: "-" never resolves');
  assert(resolvePointer(doc, '/arr/1e0') === false, '§13.1: a non-digit index does not resolve');
  assert(resolvePointer(doc, '/hasOwnProperty') === false, '§13.1: an inherited member does not resolve');
  assert(resolvePointer({ a: 1 }, '/a/b') === false, '§13.1: a token cannot select inside a number');
  assert(resolvePointer({ s: 'abc' }, '/s/0') === false, '§13.1: a token cannot select inside a string');
}
