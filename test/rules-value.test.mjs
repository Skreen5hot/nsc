// Pinned test for module `rules-value` (src/rules-value.mjs).
// Covers: §8.1, §12, §13.2, §13.4, §13.5, §13.6, §13.8 (T-20) and the rules this module owns: FR-107 FR-108 FR-112 FR-114
// FR-120 FR-129 FR-201 FR-203 FR-205 FR-206 FR-207 FR-302 FR-303 FR-304 FR-308. Each negative is an edit to a clean
// fixture that, across the whole validator, produces exactly one diagnostic (§9.3); here it must come
// from this module, at its path. The v0.4 cases on the 1.1 fixtures assert this module's baseline for the fixture
// plus the added diagnostics. Skips until the module exists.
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
    // FR-112 holds for a pattern on every operator the schema allows it on, not only `matches`
    ...['all-empty', 'any-empty', 'exists', 'equals'].map((op) => [`FR-112 predicate pattern on operator ${op} does not compile`, J, (c) => { c.collections[0].recordClassification = { transportArtifactRules: [{ operator: op, locators: [{ language: 'jsonpath', expression: '$.key', confidence: 'observed' }], ...(op === 'equals' ? { value: 'x' } : {}), pattern: '(' }] }; }, 'NSC-R12', '/collections/0/recordClassification/transportArtifactRules/0/pattern']),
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
  // T-20 vectors (§13.8): [kind, values in the form, values not in the form]
  const TEMPORAL = [
    ['date', ['2024-01-15', '2024-02-29', '2000-02-29', '0001-01-01', '9999-12-31'],
      ['2023-02-29', '1900-02-29', '2024-04-31', '2024-13-01', '2024-00-10', '2024-01-00', '0000-01-01', '2024-1-15', '20240115',
        '2024-01-15Z', '2024-01-15+01:00', '2024-01-15T00:00:00Z', ' 2024-01-15', '\uFF12\uFF10\uFF12\uFF14-01-15']],
    ['time', ['10:30:00Z', '00:00:00-05:00', '23:59:59.999+01:00', '12:00:00+14:00', '12:00:00-13:59'],
      ['10:30:00', '10:30Z', '24:00:00Z', '10:60:00Z', '10:30:60Z', '10:30:00+0100', '10:30:00+14:30', '10:30:00+15:00', '10:30:00.Z', '10:30:00z']],
    ['datetime', ['2024-01-15T10:30:00Z', '2024-01-15T10:30:00.123+05:30', '2024-02-29T23:59:59-08:00'],
      ['2024-01-15T10:30:00', '2024-01-15t10:30:00Z', '2024-01-15 10:30:00Z', '2024-01-15T10:30Z', '2024-01-15T10:30:00+0000',
        '2024-02-30T00:00:00Z', '2024-01-15T24:00:00Z']],
  ];
  // §13.5 §13.8 FR-114: the summary of the clean JSON fixture, given a temporal kind and a one-value enum
  for (const [kind, yes, no] of TEMPORAL) {
    for (const [v, inForm] of [...yes.map((v) => [v, true]), ...no.map((v) => [v, false])]) {
      const c = fixture(J);
      c.entities[0].attributes[1].value.kind = kind;
      c.entities[0].attributes[1].constraints = { enum: [v] };
      let d = null;
      try { d = run(c); } catch (e) { d = e; }
      const want = inForm ? [] : ['NSC-R14 /entities/0/attributes/1/constraints/enum'];
      assert(Array.isArray(d) && JSON.stringify(pairs(d)) === JSON.stringify(want),
        `§13.8 T-20: ${kind} enum ${JSON.stringify(v)} is ${inForm ? 'admissible' : 'not admissible (NSC-R14)'}; got ${JSON.stringify(Array.isArray(d) ? pairs(d) : String(d))}`);
    }
  }
  // the form is checked only for the temporal kinds: a string enum holding the same values is clean
  {
    const c = fixture(J);
    c.entities[0].attributes[1].constraints = { enum: ['2024-1-15', '10:30', 'not a date'] };
    let d = null;
    try { d = run(c); } catch (e) { d = e; }
    assert(Array.isArray(d) && d.length === 0, `§13.5: a string enum is not held to a temporal form; got ${JSON.stringify(Array.isArray(d) ? pairs(d) : String(d))}`);
  }
  // a non-string value is still refused for a temporal kind, and several bad values give one diagnostic
  for (const vals of [[20240115], ['2024-02-30', 'x']]) {
    const c = fixture(J);
    c.entities[0].attributes[1].value.kind = 'date';
    c.entities[0].attributes[1].constraints = { enum: vals };
    let d = null;
    try { d = run(c); } catch (e) { d = e; }
    assert(Array.isArray(d) && JSON.stringify(pairs(d)) === JSON.stringify(['NSC-R14 /entities/0/attributes/1/constraints/enum']),
      `§13.5 FR-114: date enum ${JSON.stringify(vals)} gives exactly one NSC-R14 at /constraints/enum; got ${JSON.stringify(Array.isArray(d) ? pairs(d) : String(d))}`);
  }

  for (const [why, f, edit] of clean) {
    const c = fixture(f);
    edit(c);
    let d = null;
    try { d = run(c); } catch (e) { d = e; }
    assert(Array.isArray(d) && d.length === 0, `${why}: no diagnostic; got ${JSON.stringify(Array.isArray(d) ? pairs(d) : d)}`);
  }

  // ---- v0.4: FR-107, FR-108, FR-112 and FR-206 extended to collections; FR-129, FR-308 -----------------
  const LIB = 'eg.library.json', ROS = 'eg.roster.json';
  const L = (expression, language = 'jsonpath') => ({ language, expression, confidence: 'authoritative' });
  const BASE = {
    [LIB]: ['NSC-A03 /entities/0/attributes/0/absence', 'NSC-A03 /entities/1/attributes/0/absence'],
    [ROS]: ['NSC-A03 /entities/0/attributes/0/absence', 'NSC-A02 /entities/2/attributes/0/absence'],
  };
  for (const [f, want] of Object.entries(BASE)) {
    let d = null;
    try { d = run(fixture(f)); } catch (e) { d = e; }
    assert(Array.isArray(d) && JSON.stringify(pairs(d)) === JSON.stringify([...want].sort()),
      `§9.1 v0.4: ${f} gives ${JSON.stringify(want)} from rules-value; got ${JSON.stringify(Array.isArray(d) ? pairs(d) : String(d))}`);
  }
  // an attribute of another entity reading the same member of the same records
  const shared = (c) => { c.entities[4].attributes.push({ ...c.entities[0].attributes[1], id: 'att:duty/label', name: 'label' }); };

  // [requirement, fixture, edit, added pairs]
  const NEG4 = [
    ['FR-107 per-collection locator in a language not allowed inside the collection', ROS, (c) => { c.collections[2].locators['att:agent/name'] = L('member', 'column'); }, ['NSC-R07 /collections/2/locators/att:agent~1name/language']],
    ['FR-107 jsonpath attribute locator inside a collection with parent', LIB, (c) => { c.entities[2].attributes[0].source.locator = L('$'); }, ['NSC-R07 /entities/2/attributes/0/source/locator/language']],
    ['FR-107 effective locator fails in one of two contributing collections', ROS, (c) => { c.entities[2].attributes[0].source.locator = L('$.member'); }, ['NSC-R07 /entities/2/attributes/0/source/locator/language']],
    ['FR-107 collection-with-parent locator in a language not allowed inside the parent', LIB, (c) => { c.collections[2].locator = L('authors', 'column'); }, ['NSC-R07 /collections/2/locator/language']],
    ['FR-108 collection-with-parent locator outside the profile', LIB, (c) => { c.collections[2].locator = L('$..authors'); }, ['NSC-R08 /collections/2/locator/expression']],
    ['FR-112 collection normalization pattern does not compile', LIB, (c) => { c.collections[2].normalization[1].pattern = '('; }, ['NSC-R12 /collections/2/normalization/1/pattern']],
    ['FR-206 collection normalization splits an integer', LIB, (c) => { c.collections[2].normalization = [{ operation: 'parse-integer' }, { operation: 'split', separator: ';' }]; }, ['NSC-X06 /collections/2/normalization/1']],
    ['FR-129 repeated step id in an attribute sequence', LIB, (c) => { c.entities[0].attributes[2].normalization[1].id = 'step:subject-entries'; }, ['NSC-R29 /entities/0/attributes/2/normalization/1/id']],
    ['FR-129 repeated step id in a collection sequence', LIB, (c) => { c.collections[2].normalization[1].id = 'step:credit-parts'; }, ['NSC-R29 /collections/2/normalization/1/id']],
    ['FR-129 repeated step id in the default string operations', LIB, (c) => { c.normalization = { defaultStringOperations: [{ operation: 'trim', id: 'step:t' }, { operation: 'trim', id: 'step:t' }] }; }, ['NSC-R29 /normalization/defaultStringOperations/1/id']],
    ['FR-201 placeholder per-collection locator', ROS, (c) => { c.collections[2].locators['att:agent/name'].confidence = 'placeholder'; }, ['NSC-X01 /collections/2/locators/att:agent~1name']],
    ['FR-308 two owners read the same member of the same records', ROS, shared, ['NSC-A08 /entities/4/attributes/1']],
  ];
  for (const [why, f, edit, add] of NEG4) {
    const c = fixture(f);
    edit(c);
    const snapshot = JSON.stringify(c);
    let d, err = null;
    try { d = run(c); } catch (e) { err = e; }
    assert(err === null && Array.isArray(d), `${why}: checkValue returns an array without throwing`);
    if (!Array.isArray(d)) continue;
    const want = [...BASE[f], ...add].sort();
    assert(JSON.stringify(pairs(d)) === JSON.stringify(want), `${why}: ${JSON.stringify(want)}; got ${JSON.stringify(pairs(d))}`);
    for (const p of add) {
      const x = d.find((y) => y.code + ' ' + y.path === p) || {};
      assert(x.class === CLASS[p[4]] && x.level === 2 && typeof x.message === 'string' && x.message.length > 0,
        `${why}: ${p} has class ${CLASS[p[4]]}, level 2, a message`);
    }
    assert(JSON.stringify(c) === snapshot, `§2 P4: ${why}: the contract is not modified`);
  }

  // Edits that add nothing (the baseline only)
  const CLEAN4 = [
    // FR-129 is per sequence: book.authors and col:author-credits already share step ids in the fixture
    ['FR-129 the same id in two sequences', LIB, (c) => { c.entities[0].attributes[2].normalization[0].id = 'step:credit-parts'; }],
    ['FR-107 a json-pointer per-collection locator', ROS, (c) => { c.collections[2].locators['att:agent/name'] = L('/member', 'json-pointer'); }],
    ['FR-206 a collection normalization of string operations only', LIB, (c) => { c.collections[2].normalization.push({ operation: 'trim' }); }],
    ['FR-308 two attributes of one entity read the same member', ROS, (c) => { c.entities[0].attributes.push({ ...c.entities[0].attributes[1], id: 'att:group/label2', name: 'label2' }); }],
  ];
  for (const [why, f, edit] of CLEAN4) {
    const c = fixture(f);
    edit(c);
    let d = null;
    try { d = run(c); } catch (e) { d = e; }
    assert(Array.isArray(d) && JSON.stringify(pairs(d)) === JSON.stringify([...BASE[f]].sort()),
      `${why}: nothing beyond the baseline; got ${JSON.stringify(Array.isArray(d) ? pairs(d) : String(d))}`);
  }
}
