// Writes the shared positive controls for Evidence Graph's scenarios A and B (restored Appendices A and B):
// A.contract.json and B.contract.json beside this script.
//
// Each control starts from NSC's conformance fixture for its scenario (test/fixtures/eg.library.json and
// eg.roster.json, spec §9.1) and makes the changes listed in CHANGES below, so that it states Evidence Graph's
// decisions (SDD-NSC-2026-12-23-evidence-graph-decisions) on the restored appendices:
//   - emptyString is no-value on identity components and references, and preserve on descriptive attributes;
//   - validation.failOnUnresolvedReference is false;
//   - no trimming: no contract defaults and no trim step;
//   - each identity strategy is Evidence Graph's, as the independent review read it (designation-only is
//     observation identity with assurance designation, observation-scoped is provisional).
// The fixtures themselves are never changed. The script then validates each control with this repository's
// validator and fails unless it is valid, reaches Level 2 and is ready under its profile.
//
// Usage: node review/eg-controls/build-controls.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { NSCValidator } from '../../src/nsc-validator.mjs';

const here = (f) => new URL(f, import.meta.url);
const fixture = (n) => JSON.parse(readFileSync(new URL(`../../test/fixtures/${n}`, import.meta.url), 'utf8'));
const DECISIONS = 'SDD-NSC-2026-12-23-evidence-graph-decisions';

const entity = (c, id) => { const e = c.entities.find((x) => x.id === id); if (!e) throw new Error(`no ${id}`); return e; };
const attribute = (c, id) => {
  for (const e of c.entities) for (const a of e.attributes) if (a.id === id) return a;
  throw new Error(`no ${id}`);
};
const setEmpty = (c, id, action) => { attribute(c, id).absence.emptyString = action; };
const componentAbsence = (c, id) => Object.assign(attribute(c, id).absence, { missing: 'no-value', null: 'no-value', emptyString: 'no-value' });

function finish(c, scenario, from, mapping, changes) {
  c.contractId = `nsc:eg-control:${scenario}`;
  c.description = `Shared positive control for Evidence Graph's scenario ${scenario} (restored Appendix ${scenario}), `
    + `stating Evidence Graph's decisions of 2026-12-23. Expected results: expected-${scenario}.json.`;
  delete c.normalization; // no contract defaults: Evidence Graph's controls declare no trimming
  c.provenance = { generator: 'review/eg-controls/build-controls.mjs', generatorVersion: 'eg-controls/1', generatedAt: '2026-12-24T00:00:00Z' };
  c.extensions = { 'nsc-eg:control': { scenario, startsFrom: `test/fixtures/${from}`, decisions: DECISIONS, changes, evidenceGraphNames: mapping } };
  return c;
}

// ---- A: library catalogue ---------------------------------------------------------------------------------------
const A = fixture('eg.library.json');
const A_CHANGES = [
  'subject: observation identity with assurance designation (Evidence Graph: designation-only); the fixture has direct',
  'title and label: emptyString preserve (descriptive)',
  'author credit: missing, null and emptyString no-value (identity component); the fixture has error',
];
Object.assign(entity(A, 'ent:subject').identity, { strategy: 'observation', algorithm: 'concatenate', assurance: 'designation' });
setEmpty(A, 'att:book/title', 'preserve');
setEmpty(A, 'att:subject/label', 'preserve');
componentAbsence(A, 'att:author/credit');
finish(A, 'A', 'eg.library.json', {
  'art:catalogue': 'data', 'col:books': 'book-rows', 'col:author-credits': 'author-credits (author.identity.sources book-credits)',
  'col:subjects': 'subject-index', 'ent:book': 'book', 'ent:author': 'author', 'ent:subject': 'subject',
  'att:book/isbn': 'isbn', 'att:book/title': 'title', 'att:book/subjects': 'ref-subjects', 'att:book/authors': 'ref-authors',
  'att:author/credit': 'credit', 'att:subject/code': 'code', 'att:subject/label': 'label',
  'step:subject-entries': 'subject-entries', 'step:subject-code': 'subject-code (prefix-before " - ")',
  'step:credit-parts': 'credit-parts', 'step:author-name': 'author-name (prefix-before " (")',
}, A_CHANGES);

// ---- B: roster --------------------------------------------------------------------------------------------------
const B = fixture('eg.roster.json');
const B_CHANGES = [
  'item: att:item/duty removed (the restored Appendix B has no item duty reference; spec §9.1)',
  'item code: missing, null and emptyString no-value (identity component); the fixture has error',
  'group label, agent note and duty name: emptyString preserve (descriptive)',
];
const item = entity(B, 'ent:item');
item.attributes = item.attributes.filter((a) => a.id !== 'att:item/duty');
componentAbsence(B, 'att:item/code');
setEmpty(B, 'att:group/label', 'preserve');
setEmpty(B, 'att:agent/note', 'preserve');
setEmpty(B, 'att:duty/duty', 'preserve');
finish(B, 'B', 'eg.roster.json', {
  'art:roster': 'data', 'col:groups': 'group-rows', 'col:item-lines': 'item-rows (item.identity.sources item-lines)',
  'col:agent-members': 'agent-rows, source members', 'col:agent-stewards': 'agent-rows, source stewards',
  'col:acts': 'act-rows', 'col:duties': 'duty-rows', 'ent:group': 'group', 'ent:item': 'item', 'ent:agent': 'agent',
  'ent:act': 'act', 'ent:duty': 'duty', 'att:group/g': 'gid', 'att:group/label': 'label', 'att:group/items': 'ref-items',
  'att:group/stewards': 'ref-stewards', 'att:item/code': 'item-code', 'att:agent/name': 'member-name and steward-cell (one component, located per collection)',
  'att:agent/note': 'member-note', 'att:act/g': 'ref-group', 'att:act/duty': 'ref-duty', 'att:duty/duty': 'duty-name',
  'step:lines': 'lines', 'step:code': 'code (prefix-before " - ")', 'step:slash': 'slash',
}, B_CHANGES);

// ---- write and check --------------------------------------------------------------------------------------------
for (const [name, c] of Object.entries({ A, B })) {
  const bytes = () => new TextEncoder().encode(JSON.stringify(c, null, 2) + '\n');
  const first = NSCValidator.validate(bytes());
  c.provenance.contractSha256 = first.computedSha256;
  const r = NSCValidator.validate(bytes());
  const bad = r.diagnostics.filter((d) => d.class !== 'advisory');
  if (!r.valid || r.levelReached !== 2 || r.readiness.status !== 'ready' || bad.length) {
    throw new Error(`${name}: valid=${r.valid} level=${r.levelReached} readiness=${r.readiness.status} ${JSON.stringify(bad)}`);
  }
  writeFileSync(here(`${name}.contract.json`), bytes());
  console.log(`${name}.contract.json: valid, Level 2, ${r.readiness.status} under ${r.readiness.profile}; computedSha256 ${r.computedSha256};`
    + ` advisories: ${r.diagnostics.map((d) => d.code + ' ' + d.path).join(', ') || 'none'}`);
}
