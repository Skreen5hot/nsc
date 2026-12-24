// Pinned test for module `schema-check` (src/schema-check.mjs).
// Covers: §3.2 the build is bound to the vendored schema function, §5.1 FR-11 one NSC-S01 per schema
// error at its instancePath, §5.5 the schema's own checks. Skips until the module exists.
import { assert } from './_assert.mjs';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC = new URL('../src/schema-check.mjs', import.meta.url);
const TYPES = new URL('../src/types.mjs', import.meta.url);

// schema-check imports types, so the test also skips while types is absent (a rebuild may remove it)
if (existsSync(fileURLToPath(SRC)) && existsSync(fileURLToPath(TYPES))) {
  const { checkStructure } = await import(SRC.href);
  const validate = (await import(new URL('../vendor/nsc-schema-validate.mjs', import.meta.url).href)).default;
  const fixture = (n) => JSON.parse(readFileSync(new URL('./fixtures/' + n, import.meta.url), 'utf8'));
  const KEYS = 'class,code,level,message,path';

  for (const f of ['jira.clean.json', 'tabular.clean.json', 'jira.default.json', 'jira.placeholder.json', 'eg.library.json', 'eg.roster.json']) {
    const d = checkStructure(fixture(f));
    assert(Array.isArray(d) && d.length === 0, `§5.1 FR-11: ${f} passes Level 1 with no diagnostics`);
  }

  // Each case breaks the schema. The expected diagnostics are exactly the vendored function's errors, in order.
  const cases = [
    ['a missing required member', (c) => { delete c.kind; }],
    ['a wrong member type', (c) => { c.entities[0].attributes[0].value.cardinality.min = 'one'; }],
    ['an unknown member', (c) => { c.surprise = true; }],
    ['several errors at once', (c) => { delete c.contractVersion; c.collections[0].locator.language = 'column'; c.entities[1].identity.strategy = 'guess'; }],
    ['a predicate without operands (§5.5)', (c) => { c.collections[0].recordClassification = { transportArtifactRules: [{ operator: 'equals', locators: [{ language: 'jsonpath', expression: '$.k', confidence: 'observed' }] }] }; }],
    ['an operation without its arguments (§5.5)', (c) => { c.entities[0].attributes[1].normalization = [{ operation: 'split' }]; }],
    ['accounting without rejected (§5.5)', (c) => { c.validation.accounting.classifications = ['observation', 'transport-artifact']; }],
    // draft.4 (§5.5)
    ['draft.4: a collection with parent that binds an artifact', (c) => { c.collections[0].parent = 'col:assignees'; }],
    ['draft.4: normalization on a collection without parent', (c) => { c.collections[0].normalization = [{ operation: 'trim' }]; }],
    ['draft.4: a step version without its id', (c) => { c.entities[0].attributes[2].normalization[0].version = '1'; }],
    ['draft.4: same-location with match', (c) => { const v = c.entities[0].attributes[5].value; delete c.entities[0].attributes[5].source; v.resolution = 'same-location'; v.match = [{ targetComponent: 'att:user.accountId', attribute: 'att:issue.key' }]; }],
    ['draft.4: a reference by value without source', (c) => { delete c.entities[0].attributes[5].source; }],
    ['draft.4: an unknown profile', (c) => { c.contractVersion = '1.1'; c.profile = 'nsc-exec/3'; }],
    ['a json-pointer with a bad escape (§5.5)', (c) => { c.entities[0].attributes[0].source.locator = { language: 'json-pointer', expression: '/a~2', confidence: 'observed' }; }],
  ];
  for (const [why, edit] of cases) {
    const c = fixture('jira.clean.json');
    edit(c);
    const snapshot = JSON.stringify(c);
    const ok = validate(c);
    const errors = ok ? [] : (validate.errors || []).map((e) => e.instancePath);
    const d = checkStructure(c);
    assert(errors.length > 0, `test setup: ${why} is rejected by the vendored schema`);
    assert(Array.isArray(d) && d.length === errors.length, `§5.1 FR-11: ${why}: one NSC-S01 per schema error (${errors.length})`);
    // FR-11 fixes one diagnostic per error at its instancePath, not their order (the report sorts by path, §6.3)
    const byPath = (a) => [...a].sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
    assert(Array.isArray(d) && JSON.stringify(byPath(d.map((x) => x.path))) === JSON.stringify(byPath(errors)),
      `§5.1 FR-11: ${why}: one diagnostic at each error's instancePath`);
    for (const x of Array.isArray(d) ? d : []) {
      assert(Object.keys(x).sort().join(',') === KEYS, `§6.1: ${why}: a diagnostic has exactly code, class, level, path, message`);
      assert(x.code === 'NSC-S01' && x.class === 'validity' && x.level === 1, `§5.1: ${why}: code NSC-S01, class validity, level 1`);
      assert(typeof x.message === 'string' && x.message.length > 0, `§6.1: ${why}: the message is a non-empty string`);
    }
    assert(JSON.stringify(c) === snapshot, `§2 P4: ${why}: checkStructure does not modify the contract`);
  }
}
