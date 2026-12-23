// Writes the step-1 draft.3 PARTIAL CONTROLS for the Evidence Graph scenarios A and B.
// The supplied scenarios in ../scenarios are never modified. Each control says only what schema 1.0-draft.3 can
// express today; it is not, and must not be counted as, acceptance of the complete scenario.
// Usage: node review/eg-step1/controls/build-controls.mjs   (rewrites the *.contract.json files beside it)
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { NSCValidator } from '../../../src/nsc-validator.mjs';

const here = (f) => new URL(f, import.meta.url);
const sha = (f) => createHash('sha256').update(readFileSync(here(f))).digest('hex');
const AT = '2026-12-22T00:00:00Z';

const ABSENT_OPTIONAL = { missing: 'no-observation', null: 'no-value', emptyString: 'no-value', emptyArray: 'not-applicable' };
// An identity component: an empty or missing key gives no value, the 1..1 cardinality fails at execution, and the
// match is classified `rejected` (Annex B.4). This is how draft.3 quarantines a record with no key. It raises the
// advisory NSC-A03, which the control expects.
const ABSENT_KEY = { missing: 'no-value', null: 'no-value', emptyString: 'no-value', emptyArray: 'not-applicable' };

function attr(id, name, expr, { kind = 'string', min = 0, max = 1, absence = ABSENT_OPTIONAL, normalization, targetEntity } = {}) {
  const a = {
    id, name, discoveryStatus: 'declared',
    source: { locator: { language: 'jsonpath', expression: expr, confidence: 'authoritative' } },
    value: { kind, cardinality: { min, max } },
    absence,
  };
  if (kind === 'reference') Object.assign(a.value, { targetEntity, containment: 'referenced' });
  if (normalization) a.normalization = normalization;
  return a;
}
const key = (id, name, expr) => attr(id, name, expr, { min: 1, max: 1, absence: ABSENT_KEY });
const entity = (id, name, identity, attributes) => ({ id, name, discoveryStatus: 'declared', identity, attributes });
const collection = (id, entityId, expr) => ({
  id, entity: entityId, artifact: 'art:source', discoveryStatus: 'declared',
  locator: { language: 'jsonpath', expression: expr, confidence: 'authoritative' },
});
// "prefix before SEP": everything before the first SEP, or the whole value when SEP is absent. The pattern has no
// capture group, so it reads the same whichever capture rule regex-extract is given (an open point, gap R1-a).
const prefixBefore = (sep) => ({ operation: 'regex-extract', pattern: `^.*?(?=${sep.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}|$)` });

function contract(id, scenario, sourceFile, collections, entities, control) {
  return {
    contractVersion: '1.0',
    kind: 'normalized-source-contract',
    contractId: id,
    description: `PARTIAL CONTROL for Evidence Graph scenario ${scenario}. Draft.3 only. Not acceptance of the scenario.`,
    source: {
      system: 'synthetic', extractKind: 'json',
      artifacts: [{ id: 'art:source', role: 'instance-snapshot', name: sourceFile, mediaType: 'application/json', sha256: sha(`../scenarios/${sourceFile}`) }],
    },
    collections, entities,
    validation: {
      failOnUnknownEntity: true, failOnUnknownAttribute: false, failOnUnresolvedReference: false,
      failOnIdentityCollision: false,
      accounting: { inputUnit: 'record', requireCompleteAccounting: true, silentDropAllowed: false, classifications: ['observation', 'rejected'] },
    },
    provenance: { generator: 'hand-written step-1 control', generatorVersion: 'eg-step1/0', generatedAt: AT },
    extensions: { 'nsc-eg:control': { partial: true, scenario, ...control } },
  };
}

// Expectations that depend on Evidence Graph's answers of 2026-12-22 (SDD-NSC-2026-12-22-evidence-graph-fixture-correction
// §4). They are not agreed until an independent review checks them, so the controls are marked, not changed.
const EG_PENDING = 'Evidence Graph answer of 2026-12-22, not agreed until independently reviewed: ';
const PENDING_COMMON = [
  EG_PENDING + 'the controls declare no trimming. This control declares none',
  EG_PENDING + 'emptyString no-value on identity components and references, preserve on descriptive attributes. This control declares no-value on every attribute',
];
const A1 = contract('nsc:eg-step1:A1', 'A', 'A.source.json',
  [collection('col:book-rows', 'ent:book', '$.catalogue.books[*]'),
   collection('col:subject-index', 'ent:subject', '$.catalogue.subjectIndex[*]')],
  [entity('ent:book', 'book', { strategy: 'direct', components: ['att:book/isbn'], collisionPolicy: 'report' }, [
     key('att:book/isbn', 'isbn', '$.isbn'),
     attr('att:book/title', 'title', '$.title'),
     attr('att:book/subjects', 'subjects', '$.subjects', { kind: 'reference', max: '*', targetEntity: 'ent:subject',
       normalization: [{ operation: 'split', separator: '|' }, prefixBefore(' - ')] }),
     attr('att:book/author-names', 'authors', '$.authors', { max: '*',
       normalization: [{ operation: 'split', separator: ';' }, prefixBefore(' (')] }),
   ]),
   entity('ent:subject', 'subject', { strategy: 'direct', components: ['att:subject/code'], collisionPolicy: 'report' }, [
     key('att:subject/code', 'code', '$.code'),
     attr('att:subject/label', 'label', '$.label'),
   ])],
  { covers: ['book identity and collision', 'subject index', 'ref-subjects as a split reference', 'author names derived as strings (whitespace kept)', 'absence of an empty cell'],
    excludes: ['author entity from parts (R2)', 'ref-authors as a reference (needs R2)', 'empty part giving no reference (R3/R5)', 'named intermediates and two-level part chains (R1)'],
    dependsOnEvidenceGraph: [...PENDING_COMMON,
      EG_PENDING + 'one collision warning per colliding identity, listing every attribute whose original values differ, references included: book 978-0001 (title, ref-subjects, ref-authors)'] });

const groupEntity = (extra = []) => entity('ent:group', 'group', { strategy: 'direct', components: ['att:group/g'], collisionPolicy: 'report' }, [
  key('att:group/g', 'g', '$.g'),
  attr('att:group/label', 'label', '$.label'),
  attr('att:group/item-codes', 'items', '$.items', { max: '*', normalization: [{ operation: 'split', separator: '\n' }, prefixBefore(' - ')] }),
  attr('att:group/stewards', 'stewards', '$.stewards', { kind: 'reference', max: '*', targetEntity: 'ent:agent',
    normalization: [{ operation: 'split', separator: '/' }] }),
  ...extra,
]);
const B1parts = (actExtra = []) => [
  [collection('col:group-rows', 'ent:group', '$.rows[*]'),
   collection('col:agent-members', 'ent:agent', '$.rows[*]'),
   collection('col:act-rows', 'ent:act', '$.rows[*]'),
   collection('col:duty-rows', 'ent:duty', '$.rows[*]')],
  [groupEntity(),
   entity('ent:agent', 'agent', { strategy: 'direct', components: ['att:agent/member'], collisionPolicy: 'report' }, [
     key('att:agent/member', 'member', '$.member'),
     attr('att:agent/note', 'note', '$.note'),
   ]),
   // `provisional`: the identifier is the collection match (D21, C4). The schema still requires one component.
   entity('ent:act', 'act', { strategy: 'provisional', components: ['att:act/group'] }, [
     attr('att:act/group', 'g', '$.g', { kind: 'reference', targetEntity: 'ent:group' }),
     ...actExtra,
   ]),
   entity('ent:duty', 'duty', { strategy: 'provisional', components: ['att:duty/duty'] }, [
     attr('att:duty/duty', 'duty', '$.duty'),
   ])],
];
const B1pending = [...PENDING_COMMON,
  EG_PENDING + 'one collision warning per colliding identity, listing every attribute whose original values differ, references included: group 01 (label, ref-items, ref-stewards) and agent Kai (member-note)',
  EG_PENDING + 'an empty identity component never establishes an identity, so row 2 is quarantined once per identity source: group, item, agent from members, agent from stewards',
  EG_PENDING + "absent references of a quarantined owner are recorded inside its quarantine record, not as reference rows; act row 2's ref-group is an absent reference row",
  EG_PENDING + "act row 2's ref-duty resolves to duty row 2, and duty-name, with no absence policy, keeps its empty string as the value \"\"",
];
const B1 = contract('nsc:eg-step1:B1', 'B', 'B.source.json', ...B1parts(),
  { covers: ['group identity, quarantine and collision', 'agents from the member column only, with their notes', 'ref-stewards as a split reference (whitespace kept)', 'act and duty as provisional per-row records', "act's reference to group, with absence", 'item codes derived as strings'],
    excludes: ['item entity from parts (R2)', 'agents from steward parts and source-specific contributions (R2, R4)', 'ref-duty same-observation references (R6)', 'empty part giving no reference (R3/R5)'],
    dependsOnEvidenceGraph: B1pending });

// R11 probe: a second, non-reference attribute on another entity reads the column `g` that group owns. If this is
// valid, draft.3 cannot state an exclusive owner for a column.
const B2 = contract('nsc:eg-step1:B2', 'B', 'B.source.json',
  ...B1parts([attr('att:act/g-copy', 'g (second owner)', '$.g')]),
  { probe: 'R11 exclusive ownership', expect: 'valid: draft.3 has no rule that one attribute exclusively owns a column', dependsOnEvidenceGraph: B1pending });

const out = { A1, B1, B2 };
for (const [name, c] of Object.entries(out)) {
  const bytes = () => new TextEncoder().encode(JSON.stringify(c, null, 2) + '\n');
  const first = NSCValidator.validate(bytes(), { maxLevel: 2 });
  if (first.computedSha256) c.provenance.contractSha256 = first.computedSha256;
  writeFileSync(here(`${name}.contract.json`), bytes());
}
console.log('wrote', Object.keys(out).map((n) => `${n}.contract.json`).join(', '));
