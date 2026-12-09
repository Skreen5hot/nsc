// Pinned test for module `rules-reference` (src/rules-reference.mjs).
// Covers: §8.1 and the rules this module owns: FR-101 FR-102 FR-103 FR-104 FR-105 FR-106 FR-109 FR-111
// FR-121 FR-202 FR-204 FR-305 FR-307. Each negative is an edit to a clean fixture that, across the whole
// validator, produces exactly one diagnostic (§9.3); here it must come from this module, at its path.
// Skips until the module exists.
import { assert } from './_assert.mjs';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC = new URL('../src/rules-reference.mjs', import.meta.url);

if (existsSync(fileURLToPath(SRC))) {
  const { checkReference } = await import(SRC.href);
  const { buildIndex } = await import(new URL('../src/contract-index.mjs', import.meta.url).href);
  const fixture = (n) => JSON.parse(readFileSync(new URL('./fixtures/' + n, import.meta.url), 'utf8'));
  const run = (c) => checkReference(c, buildIndex(c));
  const pairs = (ds) => ds.map((d) => d.code + ' ' + d.path).sort();
  const CLASS = { R: 'validity', X: 'readiness', A: 'advisory' };
  const J = 'jira.clean.json', T = 'tabular.clean.json';
  const loc = (expression) => ({ language: 'jsonpath', expression, confidence: 'observed' });

  // Fixtures: none of their expected diagnostics belongs to this module (§9.1)
  for (const f of [J, T, 'jira.default.json', 'jira.placeholder.json']) {
    let d = null;
    try { d = run(fixture(f)); } catch (e) { d = e; }
    assert(Array.isArray(d) && d.length === 0, `§9.1: ${f} gives no rules-reference diagnostics`);
  }

  // [requirement, fixture, edit, code, path]
  const NEG = [
    // a duplicated collection id: nothing resolves collections by id, so the edit has no other effect
    ['FR-101 duplicate id', J, (c) => { c.collections[1].id = 'col:issues'; }, 'NSC-R01', '/collections/1/id'],
    ['FR-102 collection names an undefined entity', J, (c) => { c.collections.push({ id: 'col:ghost', entity: 'ent:ghost', artifact: 'art:issues', discoveryStatus: 'observed', locator: loc('$.ghosts[*]') }); }, 'NSC-R02', '/collections/2/entity'],
    // the constraint naming the assignee is removed too, or FR-111 also fires
    ['FR-102 attribute targets an undefined entity', J, (c) => { delete c.entities[0].constraints; c.entities[0].attributes[5].value.targetEntity = 'ent:ghost'; }, 'NSC-R02', '/entities/0/attributes/5/value/targetEntity'],
    ['FR-103 display names another entity\'s attribute', J, (c) => { c.entities[0].display.attribute = 'att:user.displayName'; }, 'NSC-R03', '/entities/0/display/attribute'],
    ['FR-103 identity component of another entity', J, (c) => { c.entities[1].identity.components = ['att:issue.key']; }, 'NSC-R03', '/entities/1/identity/components/0'],
    ['FR-103 constraint attribute of another entity', J, (c) => { c.entities[0].constraints.push({ type: 'unique-tuple', attributes: ['att:user.accountId'] }); }, 'NSC-R03', '/entities/0/constraints/1/attributes/0'],
    ['FR-104 collection names an undefined artifact', J, (c) => { c.collections[1].artifact = 'art:ghost'; }, 'NSC-R04', '/collections/1/artifact'],
    ['FR-104 collection names no artifact while the source lists two', J, (c) => { delete c.collections[0].artifact; }, 'NSC-R04', '/collections/0'],
    ['FR-104 JSON media type bound to a rows collection', T, (c) => { c.source.artifacts[0].mediaType = 'application/json'; }, 'NSC-R04', '/collections/0/artifact'],
    ['FR-105 cardinality min exceeds max', J, (c) => { c.entities[0].attributes[1].value.cardinality = { min: 2, max: 1 }; }, 'NSC-R05', '/entities/0/attributes/1/value/cardinality'],
    ['FR-106 entity targeted by no collection', J, (c) => { c.collections[1].entity = 'ent:issue'; }, 'NSC-R06', '/entities/1'],
    ['FR-109 direct identity component not 1..1', J, (c) => { c.entities[1].attributes[0].value.cardinality.max = '*'; }, 'NSC-R09', '/entities/1/identity/components/0'],
    ['FR-109 identity component of kind object', T, (c) => { c.entities[0].attributes[1].value.kind = 'object'; }, 'NSC-R09', '/entities/0/identity/components/1'],
    ['FR-111 constraint repeats an attribute', J, (c) => { c.entities[0].constraints[0].attributes = ['att:issue.assignee', 'att:issue.assignee']; }, 'NSC-R11', '/entities/0/constraints/0/attributes'],
    ['FR-111 reference-integrity attribute not a reference', J, (c) => { c.entities[0].constraints[0].attributes = ['att:issue.summary']; }, 'NSC-R11', '/entities/0/constraints/0/attributes/0'],
    ['FR-111 unique-tuple names a targetEntity', J, (c) => { c.entities[0].constraints.push({ type: 'unique-tuple', attributes: ['att:issue.key'], targetEntity: 'ent:user' }); }, 'NSC-R11', '/entities/0/constraints/1/targetEntity'],
    ['FR-111 incomplete constraint', J, (c) => { c.entities[0].constraints.push({ type: 'unique-tuple' }); }, 'NSC-R11', '/entities/0/constraints/1'],
    ['FR-121 transport rule without transport-artifact accounting', J, (c) => { c.collections[0].recordClassification = { transportArtifactRules: [{ operator: 'exists', locators: [loc('$.key')] }] }; }, 'NSC-R21', '/validation/accounting/classifications'],
    ['FR-202 reference target identity not direct', J, (c) => { c.entities[1].identity = { strategy: 'observation', components: ['att:user.accountId'], algorithm: 'sha256', collisionPolicy: 'report' }; }, 'NSC-X02', '/entities/0/attributes/5/value/targetEntity'],
    ['FR-204 source lists no artifact', T, (c) => { delete c.source.artifacts; delete c.collections[0].artifact; }, 'NSC-X04', '/collections/0'],
    ['FR-305 provisional identity', T, (c) => { c.entities[0].identity.strategy = 'provisional'; }, 'NSC-A05', '/entities/0/identity'],
    ['FR-307 observation identity without collisionPolicy', T, (c) => { delete c.entities[0].identity.collisionPolicy; }, 'NSC-A07', '/entities/0/identity'],
  ];

  for (const [why, f, edit, code, path] of NEG) {
    const c = fixture(f);
    edit(c);
    const snapshot = JSON.stringify(c);
    let d, err = null;
    try { d = run(c); } catch (e) { err = e; }
    assert(err === null && Array.isArray(d), `${why}: checkReference returns an array without throwing`);
    if (!Array.isArray(d)) continue;
    assert(JSON.stringify(pairs(d)) === JSON.stringify([code + ' ' + path]), `${why}: exactly ${code} at ${path}; got ${JSON.stringify(pairs(d))}`);
    const x = d.find((y) => y.code === code) || {};
    assert(x.class === CLASS[code[4]] && x.level === 2 && typeof x.message === 'string' && x.message.length > 0,
      `${why}: class ${CLASS[code[4]]}, level 2, a message`);
    assert(JSON.stringify(c) === snapshot, `§2 P4: ${why}: the contract is not modified`);
  }

  // Cases with more than one diagnostic from this module, or with a path the spec leaves open
  const safeRun = (c) => { try { return run(c); } catch (e) { return e; } };
  // FR-101: one namespace across kinds. Which occurrence is "later" across an entity and an attribute depends on
  // traversal order, which the spec does not fix, so either occurrence's /id is accepted.
  const ns = fixture(J); ns.entities[1].attributes[1].id = 'ent:issue';
  const dns = safeRun(ns);
  assert(Array.isArray(dns) && dns.length === 1 && dns[0].code === 'NSC-R01' &&
    ['/entities/1/attributes/1/id', '/entities/0/id'].includes(dns[0].path),
  `FR-101: an attribute id equal to an entity id is one NSC-R01 (one namespace); got ${JSON.stringify(Array.isArray(dns) ? pairs(dns) : String(dns))}`);
  // FR-104: delimited text bound to two jsonpath collections contradicts both
  const csv = fixture(J); csv.source.artifacts[1].mediaType = 'text/csv';
  const dcsv = safeRun(csv);
  assert(Array.isArray(dcsv) && JSON.stringify(pairs(dcsv)) === JSON.stringify(['NSC-R04 /collections/0/artifact', 'NSC-R04 /collections/1/artifact']),
    `FR-104: text/csv bound to two jsonpath collections gives NSC-R04 at each; got ${JSON.stringify(Array.isArray(dcsv) ? pairs(dcsv) : String(dcsv))}`);
  // FR-102 on a constraint's targetEntity: its attribute then targets a different entity, so FR-111 fires as well
  const ct = fixture(J); ct.entities[0].constraints[0].targetEntity = 'ent:ghost';
  const dct = safeRun(ct);
  assert(Array.isArray(dct) && JSON.stringify(pairs(dct)) === JSON.stringify(['NSC-R02 /entities/0/constraints/0/targetEntity', 'NSC-R11 /entities/0/constraints/0/attributes/0']),
    `FR-102 FR-111: an undefined constraint targetEntity gives NSC-R02, and its attribute's other target gives NSC-R11; got ${JSON.stringify(Array.isArray(dct) ? pairs(dct) : String(dct))}`);
  // FR-109 under composite identity (and FR-202, since the reference target is no longer direct)
  const cmp = fixture(J); cmp.entities[1].identity = { strategy: 'composite', components: ['att:user.accountId', 'att:user.displayName'] };
  const dcmp = safeRun(cmp);
  assert(Array.isArray(dcmp) && JSON.stringify(pairs(dcmp)) === JSON.stringify(['NSC-R09 /entities/1/identity/components/1', 'NSC-X02 /entities/0/attributes/5/value/targetEntity']),
    `FR-109 FR-202: a 0..1 composite component gives NSC-R09, and the non-direct target gives NSC-X02; got ${JSON.stringify(Array.isArray(dcmp) ? pairs(dcmp) : String(dcmp))}`);

  // FR-202 does not fire for a direct target; FR-204 does not fire when a single artifact binds implicitly (T-17)
  const t = fixture(T);
  delete t.collections[0].artifact;
  const dt = safeRun(t);
  assert(Array.isArray(dt) && dt.length === 0, '§8.1 T-17: an implicit single-artifact binding gives no diagnostic');
}
