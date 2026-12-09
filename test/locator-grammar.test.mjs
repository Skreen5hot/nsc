// Pinned test for module `locator-grammar` (src/locator-grammar.mjs).
// Covers: §13.1 NSC JSONPath profile (the accepted and rejected vectors) and the ordered closed
// rows range used by FR-108. Skips until the module exists (the runner imports every test each step).
import { assert } from './_assert.mjs';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC = new URL('../src/locator-grammar.mjs', import.meta.url);

if (existsSync(fileURLToPath(SRC))) {
  const { isJsonPathProfile, isOrderedRowRange } = await import(SRC.href);

  // §13.1 accepted vectors, plus grammar-derived cases
  const accepted = ['$', '$.a', '$.fields.customfield_10042', '$.a[*]', '$.a[0].b', "$['a b']", '$["a"]', '$.*',
    "$['it\\'s']", '$.é', '$[0]', '$[10]', '$._x9', '$["q\\"t"]', "$['back\\\\slash']", '$.a.b.c[*].d', "$['']"];
  for (const s of accepted) assert(isJsonPathProfile(s) === true, `§13.1: ${JSON.stringify(s)} is in the NSC JSONPath profile`);

  // §13.1 rejected vectors, plus grammar-derived cases
  const rejected = ['$[', 'a.b', '$..a', '$.a[?(@.b)]', '$.a[1:2]', '$.a[-1]', '$.a[01]', '$.a-b', '$.', '$.a ',
    '$[0,1]', "$['a\nb']", '', ' $', '$.1a', '$[a]', "$['unterminated", '$.a[*', '$.length()', '$[*][', "$['a'b']"];
  for (const s of rejected) assert(isJsonPathProfile(s) === false, `§13.1: ${JSON.stringify(s)} is not in the NSC JSONPath profile`);

  // §13.1 / FR-108: in a closed rows range the start must not exceed the end (compared as numbers)
  for (const s of ['2:9', '5:5', '1:1', '9:10', '99:100']) {
    assert(isOrderedRowRange(s) === true, `§13.1 FR-108: closed range ${s} is ordered`);
  }
  for (const s of ['9:2', '10:9', '6:5', '100:99']) {
    assert(isOrderedRowRange(s) === false, `§13.1 FR-108: closed range ${s} is not ordered`);
  }
}
