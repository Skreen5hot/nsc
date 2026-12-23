// Pinned test for module `types` (src/types.mjs).
// Covers: §3.3 version identifiers, §3.4 the two execution profiles, §5 rule catalogue (class and level of every code),
// §6.1 report constants, §13.2 locator compatibility table, §13.4 lenient absence actions.
// Skips until src/types.mjs exists, because the runner imports every test on every build step.
import { assert } from './_assert.mjs';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC = new URL('../src/types.mjs', import.meta.url);

if (existsSync(fileURLToPath(SRC))) {
  const M = await import(SRC.href);
  const list = (v) => Array.from(v ?? []).map(String).sort();
  const lookup = (table, key) => (table instanceof Map ? table.get(key) : table?.[key]);

  // §3.3, §6.1: identifiers in a report
  assert(M.VALIDATOR === 'nsc-val/0.4', '§3.3: VALIDATOR is "nsc-val/0.4"');
  assert(M.PROFILE === 'nsc-exec/1', '§6.1: PROFILE is "nsc-exec/1"');
  assert(M.SCHEMA_VERSION === '1.0-draft.4', '§3.2: SCHEMA_VERSION is "1.0-draft.4"');
  assert(M.SCHEMA_SHA256 === '26b2f52d2748312e4ff7b7d2199ba46125bec3346373721f2b1cf4cd8dac0f04',
    '§3.2: SCHEMA_SHA256 is the canonical-form digest of schema 1.0-draft.4');

  // §5: the closed catalogue of 46 codes; the family fixes the class
  const R = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '11', '12', '14', '16', '17', '20', '21', '22', '23', '24', '25', '26', '27', '28', '29', '30', '31'];
  const X = ['01', '02', '03', '04', '05', '06', '07', '08', '09'];
  const A = ['01', '02', '03', '04', '05', '06', '07', '08'];
  assert(R.length + X.length + A.length + 3 === 46, '§5: catalogue has 46 codes');

  assert(M.CLASS_OF('NSC-S00') === 'validity', '§5.1 FR-10: NSC-S00 is class validity');
  assert(M.CLASS_OF('NSC-S01') === 'validity', '§5.1 FR-11: NSC-S01 is class validity');
  assert(M.CLASS_OF('NSC-S99') === 'fault', '§5.1 FR-99: NSC-S99 is class fault');
  assert(M.LEVEL_OF('NSC-S00') === 0, '§6.1: NSC-S00 is level 0');
  assert(M.LEVEL_OF('NSC-S01') === 1, '§6.1: NSC-S01 is level 1');
  for (const n of R) {
    assert(M.CLASS_OF('NSC-R' + n) === 'validity', `§5.2: NSC-R${n} is class validity`);
    assert(M.LEVEL_OF('NSC-R' + n) === 2, `§6.1: NSC-R${n} is level 2`);
  }
  for (const n of X) {
    assert(M.CLASS_OF('NSC-X' + n) === 'readiness', `§5.3: NSC-X${n} is class readiness`);
    assert(M.LEVEL_OF('NSC-X' + n) === 2, `§6.1: NSC-X${n} is level 2`);
  }
  for (const n of A) {
    assert(M.CLASS_OF('NSC-A' + n) === 'advisory', `§5.4: NSC-A${n} is class advisory`);
    assert(M.LEVEL_OF('NSC-A' + n) === 2, `§6.1: NSC-A${n} is level 2`);
  }

  // §13.2: value-locator languages allowed inside each collection-locator language
  const jsonLangs = ['json-pointer', 'jsonpath', 'property'];
  const rowLangs = ['column', 'sql-column'];
  assert(JSON.stringify(list(lookup(M.COLLECTION_LANGS, 'jsonpath'))) === JSON.stringify(jsonLangs),
    '§13.2: inside a jsonpath collection: jsonpath, json-pointer, property');
  assert(JSON.stringify(list(lookup(M.COLLECTION_LANGS, 'json-pointer'))) === JSON.stringify(jsonLangs),
    '§13.2: inside a json-pointer collection: jsonpath, json-pointer, property');
  assert(JSON.stringify(list(lookup(M.COLLECTION_LANGS, 'rows'))) === JSON.stringify(rowLangs),
    '§13.2: inside a rows collection: column, sql-column');

  // §13.4: the lenient absence actions
  assert(JSON.stringify(list(M.LENIENT_ABSENCE)) === JSON.stringify(['no-observation', 'no-value', 'normalize-to-null']),
    '§13.4: LENIENT_ABSENCE is exactly no-observation, no-value, normalize-to-null');
}
