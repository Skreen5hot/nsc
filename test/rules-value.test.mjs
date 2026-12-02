// Pinned test for module `rules-value` (src/rules-value.mjs).
// Covers: §8.1, §12, §13.2, §13.4, §13.5, §13.6 and the rules this module owns: FR-107 FR-108 FR-112 FR-114
// FR-120 FR-201 FR-203 FR-205 FR-206 FR-207 FR-302 FR-303 FR-304. Each negative is an edit to a clean
// fixture that, across the whole validator, produces exactly one diagnostic (§9.3); here it must come
// from this module, at its path. Skips until the module exists.
import { assert } from './_assert.mjs';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC = new URL('../src/rules-value.mjs', import.meta.url);

if (existsSync(fileURLToPath(SRC))) {
  const { checkValue } = await import(SRC.href);
  const { buildIndex } = await import(new URL('../src/contract-index.mjs', import.meta.url).href);
  const fixture = (n) => JSON.parse(readFileSync(new URL('./fixtures/' + n, import.meta.url), 'utf8'));
  const run = (c) => checkValue(c, buildIndex(c));
  const pairs = (ds) => ds.map((d) => d.code + ' ' + d.path).sort();
  const CLASS = { R: 'validity', X: 'readiness', A: 'advisory' };
  const J = 'jira.clean.json', T = 'tabular.clean.json';

  // Fixtures (§9.1): this module's share of expected.json
  const FIX = {
    [J]: [], [T]: [],
    'jira.default.json': ['NSC-A02 /entities/0/attributes/1/absence', 'NSC-A03 /entities/0/attributes/0/absence', 'NSC-A03 /entities/1/attributes/0/absence'],
    'jira.placeholder.json': ['NSC-X01 /entities/0/attributes/4/source/locator'],
  };
  for (const [f, want] of Object.entries(FIX)) {
    let d = null;
    try { d = run(fixture(f)); } catch (e) { d = e; }
    assert(Array.isArray(d) && JSON.stringify(pairs(d)) === JSON.stringify([...want].sort()), `§9.1: ${f} gives ${JSON.stringify(want)}`);
  }

  // [requirement, fixture, edit, code, path]
  const NEG = [
    ['FR-107 column locator inside a jsonpath collection', J, (c) => { c.entities[0].attributes[0].source.locator = { language: 'column', expression: 'key', confidence: 'authoritative' }; }, 'NSC-R07', '/entities/0/attributes/0/source/locator/language'],
    ['FR-108 jsonpath slice outside the profile', J, (c) => { c.entities[0].attributes[3].source.locator.expression = '$.fields.labels[0:2]'; }, 'NSC-R08', '/entities/0/attributes/3/source/locator/expression'],
    ['FR-108 closed rows range with start after end', T, (c) => { c.collections[0].locator.expression = '9:2'; }, 'NSC-R08', '/collections/0/locator/expression'],
    ['FR-112 attribute normalization pattern does not compile', J, (c) => { c.entities[0].attributes[3].normalization = [{ operation: 'replace', pattern: '(', replacement: '' }]; }, 'NSC-R12', '/entities/0/attributes/3/normalization/0/pattern'],
    ['FR-112 default string operation pattern does not compile', J, (c) => { c.normalization = { defaultStringOperations: [{ operation: 'regex-extract', pattern: '[' }] }; }, 'NSC-R12', '/normalization/defaultStringOperations/0/pattern'],
    ['FR-114 minimum on a string', J, (c) => { c.entities[0].attributes[1].constraints = { minimum: 1 }; }, 'NSC-R14', '/entities/0/attributes/1/constraints/minimum'],
    ['FR-114 lower bound above upper bound', J, (c) => { c.entities[0].attributes[4].constraints = { minimum: 10, maximum: 1 }; }, 'NSC-R14', '/entities/0/attributes/4/constraints'],
    ['FR-114 constraint pattern does not compile', J, (c) => { c.entities[0].attributes[1].constraints = { pattern: '(' }; }, 'NSC-R14', '/entities/0/attributes/1/constraints/pattern'],
    ['FR-114 fractional enum value for an integer', T, (c) => { c.entities[0].attributes[0].constraints = { enum: [1, 2.5] }; }, 'NSC-R14', '/entities/0/attributes/0/constraints/enum'],
    ['FR-114 minLength on an integer', T, (c) => { c.entities[0].attributes[0].constraints = { minLength: 1 }; }, 'NSC-R14', '/entities/0/attributes/0/constraints/minLength'],
    ['FR-120 occurrences exceed sampleSize', J, (c) => { c.entities[0].attributes[4].evidence.occurrences = 201; }, 'NSC-R20', '/entities/0/attributes/4/evidence'],
    ['FR-120 typeDistribution does not sum to observedValueCount', J, (c) => { c.entities[0].attributes[4].evidence.typeDistribution = { number: 130 }; }, 'NSC-R20', '/entities/0/attributes/4/evidence/typeDistribution'],
    ['FR-201 placeholder locator', J, (c) => { c.entities[0].attributes[3].source.locator.confidence = 'placeholder'; }, 'NSC-X01', '/entities/0/attributes/3/source/locator'],
    ['FR-203 sql-column locator', T, (c) => { c.entities[0].attributes[0].source.locator.language = 'sql-column'; }, 'NSC-X03', '/entities/0/attributes/0/source/locator/language'],
    ['FR-205 headerRows other than 1', T, (c) => { c.source.artifacts[0].dialect.headerRows = 2; }, 'NSC-X05', '/source/artifacts/0/dialect/headerRows'],
    ['FR-206 join on a known single column value', T, (c) => { c.entities[0].attributes[1].normalization = [{ operation: 'join', separator: ',' }]; }, 'NSC-X06', '/entities/0/attributes/1/normalization/0'],
    ['FR-207 bound artifact neither JSON nor delimited text', J, (c) => { c.source.artifacts[1].mediaType = 'application/xml'; }, 'NSC-X07', '/source/artifacts/1/mediaType'],
    // predicate locations (NSC-R21 for the missing transport-artifact classification belongs to rules-reference)
    ['FR-112 classification predicate pattern does not compile', J, (c) => { c.collections[0].recordClassification = { transportArtifactRules: [{ operator: 'matches', locators: [{ language: 'jsonpath', expression: '$.key', confidence: 'observed' }], pattern: '(' }] }; }, 'NSC-R12', '/collections/0/recordClassification/transportArtifactRules/0/pattern'],
    ['FR-107 jsonpath predicate locator inside a rows collection', T, (c) => { c.collections[0].recordClassification = { transportArtifactRules: [{ operator: 'exists', locators: [{ language: 'jsonpath', expression: '$.id', confidence: 'observed' }] }] }; }, 'NSC-R07', '/collections/0/recordClassification/transportArtifactRules/0/locators/0/language'],
    ['FR-201 placeholder collection locator', J, (c) => { c.collections[0].locator.confidence = 'placeholder'; }, 'NSC-X01', '/collections/0/locator'],
    ['FR-201 placeholder predicate locator', J, (c) => { c.collections[0].recordClassification = { transportArtifactRules: [{ operator: 'exists', locators: [{ language: 'jsonpath', expression: '$.key', confidence: 'placeholder' }] }] }; }, 'NSC-X01', '/collections/0/recordClassification/transportArtifactRules/0/locators/0'],
    ['FR-114 minLength above maxLength', J, (c) => { c.entities[0].attributes[1].constraints = { minLength: 5, maxLength: 1 }; }, 'NSC-R14', '/entities/0/attributes/1/constraints'],
    ['FR-114 any enum on a reference', J, (c) => { c.entities[0].attributes[5].constraints = { enum: ['x'] }; }, 'NSC-R14', '/entities/0/attributes/5/constraints/enum'],
    ['FR-114 pattern on an integer', T, (c) => { c.entities[0].attributes[0].constraints = { pattern: '^[0-9]+$' }; }, 'NSC-R14', '/entities/0/attributes/0/constraints/pattern'],
    ['FR-302 lenient absence on a mandatory attribute', J, (c) => { c.entities[0].attributes[1].absence.missing = 'no-observation'; }, 'NSC-A02', '/entities/0/attributes/1/absence'],
    ['FR-303 lenient absence on a direct identity component', J, (c) => { c.entities[0].attributes[0].absence.null = 'no-value'; }, 'NSC-A03', '/entities/0/attributes/0/absence'],
    ['FR-304 split leaves a list where max is 1', J, (c) => { c.entities[0].attributes[1].normalization = [{ operation: 'split', separator: ',' }]; }, 'NSC-A04', '/entities/0/attributes/1/normalization'],
  ];

  for (const [why, f, edit, code, path] of NEG) {
    const c = fixture(f);
    edit(c);
    const snapshot = JSON.stringify(c);
    let d, err = null;
    try { d = run(c); } catch (e) { err = e; }
    assert(err === null && Array.isArray(d), `${why}: checkValue returns an array without throwing`);
    if (!Array.isArray(d)) continue;
    assert(JSON.stringify(pairs(d)) === JSON.stringify([code + ' ' + path]), `${why}: exactly ${code} at ${path}; got ${JSON.stringify(pairs(d))}`);
    const x = d.find((y) => y.code === code) || {};
    assert(x.class === CLASS[code[4]] && x.level === 2 && typeof x.message === 'string' && x.message.length > 0,
      `${why}: class ${CLASS[code[4]]}, level 2, a message`);
    assert(JSON.stringify(c) === snapshot, `§2 P4: ${why}: the contract is not modified`);
  }

  // Things that must NOT produce a diagnostic (§12, §13.6, T-17)
  const clean = [
    ['§13.6 T-17: evidence with more values than occurrences', J, (c) => { Object.assign(c.entities[0].attributes[4].evidence, { observedValueCount: 300, typeDistribution: { number: 300 } }); }],
    ['§12 T-17: an absent dialect means one header row', T, (c) => { delete c.source.artifacts[0].dialect; }],
    ['§12: an absent headerRows means one header row', T, (c) => { delete c.source.artifacts[0].dialect.headerRows; }],
    ['§12: an unbound artifact with another media type is not checked', J, (c) => { c.source.artifacts[0].mediaType = 'application/xml'; }],
    ['§12: application/<x>+json is JSON, case-insensitively', J, (c) => { c.source.artifacts[1].mediaType = 'Application/Vnd.Example+JSON'; }],
    ['§12: text/csv is delimited text, case-insensitively', T, (c) => { c.source.artifacts[0].mediaType = 'TEXT/CSV'; }],
    ['§12: text/tab-separated-values is delimited text', T, (c) => { c.source.artifacts[0].mediaType = 'text/tab-separated-values'; }],
    ['§13.1 FR-108: an open rows range', T, (c) => { c.collections[0].locator.expression = '3:'; }],
    ['§13.1 FR-108: an ordered closed rows range', T, (c) => { c.collections[0].locator.expression = '5:5'; }],
    ['§13.3: an attribute with an empty normalization list is not analysed', T, (c) => { c.entities[0].attributes[1].normalization = []; }],
    ['§13.5: integer enum of whole numbers', T, (c) => { c.entities[0].attributes[0].constraints = { enum: [1, 2], minimum: 0, maximum: 9 }; }],
    ['§13.4: lenient absence on an optional attribute', J, (c) => { c.entities[0].attributes[2].absence.missing = 'normalize-to-null'; }],
  ];
  for (const [why, f, edit] of clean) {
    const c = fixture(f);
    edit(c);
    let d = null;
    try { d = run(c); } catch (e) { d = e; }
    assert(Array.isArray(d) && d.length === 0, `${why}: no diagnostic; got ${JSON.stringify(Array.isArray(d) ? pairs(d) : d)}`);
  }
}
