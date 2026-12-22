// Isolated probes: each takes a valid control and makes ONE change that a request needs, then reports what build
// 1.1.1 says. NSC-A01 (no recorded digest), A03 and A05 are the controls' own advisories and are not shown.
// This separates each capability gap from the conformance omissions in the supplied contracts.
import { readFileSync } from 'node:fs';
import { NSCValidator } from '../../../src/nsc-validator.mjs';

const load = (n) => JSON.parse(readFileSync(new URL(`${n}.contract.json`, import.meta.url), 'utf8'));
const run = (c) => (delete c.provenance.contractSha256, NSCValidator).validate(new TextEncoder().encode(JSON.stringify(c)), { maxLevel: 2 });
const subj = (c) => c.entities[0].attributes[2]; // A1 book.subjects, a reference to ent:subject

const probes = [
  ['R1', 'named derivations on an attribute', 'A1', (c) => { subj(c).derivations = [{ id: 'subject-entries', version: '1', kind: 'split', separator: '|' }]; }],
  ['R1', 'operation id/version on a normalization step', 'A1', (c) => { subj(c).normalization[0].id = 'subject-entries'; subj(c).normalization[0].version = '1'; }],
  ['R2', 'a collection whose matches are parts of a value (no locator form exists; nearest: a locator into the string)', 'A1', (c) => { c.collections.push({ id: 'col:author-parts', entity: 'ent:subject', artifact: 'art:source', discoveryStatus: 'declared', locator: { language: 'jsonpath', expression: '$.catalogue.books[*].authors[*]', confidence: 'authoritative' } }); }],
  ['R2', "strategy 'designation-only'", 'A1', (c) => { c.entities[1].identity.strategy = 'designation-only'; }],
  ['R2', 'per-entity missingPolicy on identity', 'A1', (c) => { c.entities[1].identity.missingPolicy = 'quarantine'; }],
  ['R3', 'value.derivation on a reference', 'A1', (c) => { subj(c).value.derivation = 'subject-code'; }],
  ['R4', 'identity.sources', 'B1', (c) => { c.entities[1].identity.sources = [{ id: 'members', components: ['att:agent/member'], attributes: ['att:agent/member', 'att:agent/note'] }]; }],
  ['R4', 'a collection-specific locator for an attribute', 'B1', (c) => { c.collections[1].locators = { 'att:agent/member': '$.stewards' }; }],
  ['R6', "value.resolution 'same-observation'", 'B1', (c) => { c.entities[2].attributes[0].value.resolution = 'same-observation'; }],
  ['R6', 'a reference with no source locator', 'B1', (c) => { delete c.entities[2].attributes[0].source; }],
  ['R6', "strategy 'observation-scoped' with no components", 'B1', (c) => { c.entities[3].identity = { strategy: 'observation-scoped', components: [] }; }],
  ['R7', 'targetEntity naming another contract', 'A1', (c) => { subj(c).value.targetEntity = { contract: { contractId: 'nsc:other', sha256: '0'.repeat(64) }, entity: 'ent:subject' }; }],
  ['R8', 'a reference to a composite-identity target', 'A1', (c) => { const s = c.entities[1]; s.identity = { strategy: 'composite', components: ['att:subject/code', 'att:subject/label'], collisionPolicy: 'report' }; s.attributes[1] = { ...s.attributes[1], value: { kind: 'string', cardinality: { min: 1, max: 1 } } }; }],
  ['R8', 'value.match naming target components', 'A1', (c) => { subj(c).value.match = [{ attribute: 'att:book/subjects', targetComponent: 'att:subject/code' }]; }],
  ['R10', 'observation identity (its recipe, N1, is open)', 'A1', (c) => { c.entities[1].identity = { strategy: 'observation', components: ['att:subject/code'], algorithm: 'sha256', collisionPolicy: 'report' }; }],
];

for (const [req, what, base, mutate] of probes) {
  const c = load(base); mutate(c);
  const r = run(c);
  const codes = r.diagnostics.filter((d) => !['NSC-A01', 'NSC-A03', 'NSC-A05'].includes(d.code)).map((d) => `${d.code} ${d.path}`);
  console.log(`${req.padEnd(4)} ${what}\n     ${base}: valid=${r.valid} level=${r.levelReached} readiness=${r.readiness?.status}; ${codes.length ? codes.join('; ') : 'no new diagnostic'}`);
}
