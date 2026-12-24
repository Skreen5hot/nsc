// Pinned test for module `rules-reference` (src/rules-reference.mjs).
// Covers: §8.1, §3.4 and §12 (profiles), and the rules this module owns: FR-101 FR-102 FR-103 FR-104 FR-105 FR-106 FR-109 FR-111
// FR-121 FR-122 FR-123 FR-124 FR-125 FR-126 FR-127 FR-128 FR-130 FR-131 FR-202 FR-204 FR-208 FR-209 FR-305 FR-307.
// Each negative is an edit to a clean fixture that, across the whole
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
    // FR-204 is only for a collection that names no artifact; one that names an artifact the source does not list is FR-104's
    ['FR-104 not FR-204: the collection names an artifact and the source lists none', T, (c) => { delete c.source.artifacts; }, 'NSC-R04', '/collections/0/artifact'],
    ['FR-104 not FR-204: the collection names an artifact and the source lists an empty array', T, (c) => { c.source.artifacts = []; }, 'NSC-R04', '/collections/0/artifact'],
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
  // FR-204: two collections that name artifacts while the source lists none give FR-104 each, and no NSC-X04
  const nl = fixture(J); delete nl.source.artifacts;
  const dnl = safeRun(nl);
  assert(Array.isArray(dnl) && JSON.stringify(pairs(dnl)) === JSON.stringify(['NSC-R04 /collections/0/artifact', 'NSC-R04 /collections/1/artifact']),
    `FR-104 FR-204: named artifacts the source does not list give NSC-R04 each and no NSC-X04; got ${JSON.stringify(Array.isArray(dnl) ? pairs(dnl) : String(dnl))}`);
  // FR-111: a repeat does not hide the per-attribute check; each listed attribute that names another target gives NSC-R11 (build 1.1.1 omitted these)
  const rp = fixture(J); rp.entities[0].constraints[0].attributes = ['att:issue.assignee', 'att:issue.assignee']; rp.entities[0].attributes[5].value.targetEntity = 'ent:ghost';
  const drp = safeRun(rp);
  assert(Array.isArray(drp) && JSON.stringify(pairs(drp)) === JSON.stringify(['NSC-R02 /entities/0/attributes/5/value/targetEntity', 'NSC-R11 /entities/0/constraints/0/attributes', 'NSC-R11 /entities/0/constraints/0/attributes/0', 'NSC-R11 /entities/0/constraints/0/attributes/1']),
    `FR-111: a repeated attribute that names another target gives NSC-R11 at /attributes and at each /attributes/m; got ${JSON.stringify(Array.isArray(drp) ? pairs(drp) : String(drp))}`);
  // FR-111: an incomplete constraint gives NSC-R11 once, at the constraint; its attributes are not checked for
  // repetition, kind or target (as build 1.1.1), but each is still looked up (FR-103)
  const INCOMPLETE = [
    ['a reference with a target', ['att:issue.assignee'], ['NSC-R11 /entities/0/constraints/0']],
    ['an attribute that is not a reference', ['att:issue.key'], ['NSC-R11 /entities/0/constraints/0']],
    ['a repeated attribute', ['att:issue.assignee', 'att:issue.assignee'], ['NSC-R11 /entities/0/constraints/0']],
    ['an undefined attribute', ['att:ghost'], ['NSC-R03 /entities/0/constraints/0/attributes/0', 'NSC-R11 /entities/0/constraints/0']],
  ];
  for (const [what, attrs, want] of INCOMPLETE) {
    const ic = fixture(J); delete ic.entities[0].constraints[0].targetEntity; ic.entities[0].constraints[0].attributes = attrs;
    const dic = safeRun(ic);
    assert(Array.isArray(dic) && JSON.stringify(pairs(dic)) === JSON.stringify(want),
      `FR-111: a reference-integrity constraint with no targetEntity listing ${what} gives ${JSON.stringify(want)}; got ${JSON.stringify(Array.isArray(dic) ? pairs(dic) : String(dic))}`);
  }

  // Repeated ids (architect's rulings, 2026-12-22). Only the code under test is compared: FR-101 and the
  // references to the renamed entity also fire, and those are pinned elsewhere.
  const only = (d, code) => (Array.isArray(d) ? pairs(d).filter((x) => x.startsWith(code + ' ')) : String(d));
  const strAttr = (id) => ({ id, name: 'extra', discoveryStatus: 'observed', source: { locator: loc('$.extra') },
    value: { kind: 'string', cardinality: { min: 0, max: 1 } }, absence: { missing: 'no-observation', null: 'no-value', emptyString: 'no-value', emptyArray: 'not-applicable' } });
  const DUP = [
    // FR-103: each entity occurrence is judged against its own attributes, whatever entity repeats its id
    ['FR-103: two entities share an id and each names its own attributes', 'NSC-R03', (c) => { c.entities[1].id = 'ent:issue'; }, []],
    ['FR-103: the first of two same-id entities names the second one\'s attributes in its identity, display and constraint', 'NSC-R03',
      (c) => { c.entities[1].id = 'ent:issue'; c.entities[0].identity.components = ['att:user.accountId']; c.entities[0].display.attribute = 'att:user.displayName'; c.entities[0].constraints = [{ type: 'unique-tuple', attributes: ['att:user.accountId'] }]; },
      ['NSC-R03 /entities/0/constraints/0/attributes/0', 'NSC-R03 /entities/0/display/attribute', 'NSC-R03 /entities/0/identity/components/0']],
    ['FR-103: the second of two same-id entities names the first one\'s attributes in its identity, display and constraint', 'NSC-R03',
      (c) => { c.entities[1].id = 'ent:issue'; c.entities[1].identity.components = ['att:issue.key']; c.entities[1].display = { attribute: 'att:issue.summary' }; c.entities[1].constraints = [{ type: 'unique-tuple', attributes: ['att:issue.key'] }]; },
      ['NSC-R03 /entities/1/constraints/0/attributes/0', 'NSC-R03 /entities/1/display/attribute', 'NSC-R03 /entities/1/identity/components/0']],
    // FR-109: within an entity, a repeated attribute id is judged by its last occurrence, at /identity/components/k
    ['FR-109: the identity component\'s id repeats; the later attribute is 0..1', 'NSC-R09', (c) => { c.entities[0].attributes[2].id = 'att:issue.key'; },
      ['NSC-R09 /entities/0/identity/components/0']],
    ['FR-109: the identity component\'s id repeats; the earlier attribute is 0..1 and the later 1..1', 'NSC-R09',
      (c) => { const a = c.entities[0].attributes; a[2].id = 'att:issue.key'; a[2].value.cardinality = { min: 1, max: 1 }; a[0].value.cardinality = { min: 0, max: 1 }; }, []],
    // FR-111: a constraint attribute is looked up the same way
    ['FR-111: the constraint attribute\'s id repeats; the first is the reference and the later a string', 'NSC-R11', (c) => { c.entities[0].attributes.push(strAttr('att:issue.assignee')); },
      ['NSC-R11 /entities/0/constraints/0/attributes/0']],
    ['FR-111: the constraint attribute\'s id repeats; the first is a string and the later the reference', 'NSC-R11', (c) => { c.entities[0].attributes.splice(2, 0, strAttr('att:issue.assignee')); }, []],
  ];
  for (const [why, code, edit, want] of DUP) {
    const c = fixture(J); edit(c);
    const d = safeRun(c);
    assert(JSON.stringify(only(d, code)) === JSON.stringify(want), `${why}: ${code} ${JSON.stringify(want)}; got ${JSON.stringify(only(d, code))}`);
    assert(Array.isArray(d) && d.some((x) => x.code === 'NSC-R01'), `${why}: FR-101 still reports the repeated id`);
  }

  // ---- v0.4: FR-122 to FR-128, FR-130, FR-131, FR-202 by profile, FR-208, FR-209 -------------------------
  const LIB = 'eg.library.json', ROS = 'eg.roster.json';
  const ROSTER_SHA = 'c327ffd4c88573815a8434b56cd67b85a0e2d82a560e1411a133563e405182da';
  const tgt = (sha = ROSTER_SHA, contract = fixture(ROS)) => [{ contractId: 'nsc:eg:roster', sha256: sha, contract }];
  const run4 = (c, targets = []) => checkReference(c, buildIndex(c, targets));
  const BASE = { [LIB]: [], [ROS]: ['NSC-A05 /entities/3/identity', 'NSC-A05 /entities/4/identity'] };
  const external = (c, entity = 'ent:group') => {
    c.entities[0].attributes[2].value.targetEntity = { contract: { contractId: 'nsc:eg:roster', sha256: ROSTER_SHA }, entity };
  };
  // the library with book.subjects matched by component instead of by its own value
  const matched = (c) => {
    const a = c.entities[0].attributes[2];
    delete a.source; delete a.normalization;
    a.value.cardinality = { min: 0, max: 1 };
    a.value.match = [{ targetComponent: 'att:subject/code', attribute: 'att:book/title' }];
  };

  for (const [f, want] of Object.entries(BASE)) {
    const d = safeRun(fixture(f));
    assert(Array.isArray(d) && JSON.stringify(pairs(d)) === JSON.stringify(want), `§9.1 v0.4: ${f} gives ${JSON.stringify(want)} from rules-reference; got ${JSON.stringify(Array.isArray(d) ? pairs(d) : String(d))}`);
  }
  {
    const m = fixture(LIB); matched(m);
    const d = safeRun(m);
    assert(Array.isArray(d) && d.length === 0, `FR-127: a reference matched by component, correctly, gives nothing; got ${JSON.stringify(Array.isArray(d) ? pairs(d) : String(d))}`);
  }

  // [why, fixture, edit, expected added pairs, targets]
  const NEG4 = [
    ['FR-122 profile in a 1.0 contract', J, (c) => { c.profile = 'nsc-exec/1'; }, ['NSC-R22 /profile']],
    ['FR-122 assurance in a 1.0 contract', J, (c) => { c.entities[0].identity.assurance = 'source-key'; }, ['NSC-R22 /entities/0/identity/assurance']],
    ['FR-122 contributes in a 1.0 contract', J, (c) => { c.collections[0].contributes = c.entities[0].attributes.map((a) => a.id); }, ['NSC-R22 /collections/0/contributes']],
    ['FR-122 locators in a 1.0 contract', J, (c) => { c.collections[0].locators = { 'att:issue.key': loc('$.key') }; }, ['NSC-R22 /collections/0/locators']],
    ['FR-122 resolution in a 1.0 contract', J, (c) => { c.entities[0].attributes[5].value.resolution = 'value'; }, ['NSC-R22 /entities/0/attributes/5/value/resolution']],
    ['FR-122 entity source in a 1.0 contract', J, (c) => { c.entities[0].source = { sourceId: '10001' }; }, ['NSC-R22 /entities/0/source']],
    ['FR-122 supertypes in a 1.0 contract', J, (c) => { c.entities[1].supertypes = ['ent:issue']; }, ['NSC-R22 /entities/1/supertypes']],
    ['FR-122 step id in a 1.0 contract', J, (c) => { c.entities[0].attributes[2].normalization[0].id = 'step:text'; }, ['NSC-R22 /entities/0/attributes/2/normalization/0/id']],
    // FR-130 and FR-131 are checked only in a 1.1 contract: in a 1.0 contract only FR-122 reports the member
    ['FR-122 restates in a 1.0 contract, naming no attribute', J, (c) => { c.entities[1].attributes[0].restates = 'att:ghost'; }, ['NSC-R22 /entities/1/attributes/0/restates']],
    ['FR-122 supertypes in a 1.0 contract, naming no entity', J, (c) => { c.entities[1].supertypes = ['ent:ghost']; }, ['NSC-R22 /entities/1/supertypes']],
    ['FR-123 parent names no collection', LIB, (c) => { c.collections[2].parent = 'col:ghost'; }, ['NSC-R23 /collections/2/parent']],
    ['FR-123 parent cycle', LIB, (c) => { c.collections[2].parent = 'col:author-credits'; }, ['NSC-R23 /collections/2/parent']],
    ['FR-124 contributes names no attribute', ROS, (c) => { c.collections[2].contributes.push('att:ghost'); }, ['NSC-R24 /collections/2/contributes/2']],
    ['FR-124 contributes leaves out the identity component', ROS, (c) => { c.collections[2].contributes = ['att:agent/note']; delete c.collections[2].locators; }, ['NSC-R24 /collections/2/contributes']],
    ['FR-124 locators names an attribute not contributed', ROS, (c) => { c.collections[2].locators['att:group/label'] = loc('$.label'); }, ['NSC-R24 /collections/2/locators/att:group~1label']],
    ['FR-125 designation under direct', LIB, (c) => { c.entities[0].identity.assurance = 'designation'; }, ['NSC-R25 /entities/0/identity/assurance']],
    ['FR-125 assurance under provisional', ROS, (c) => { c.entities[3].identity.assurance = 'source-key'; }, ['NSC-R25 /entities/3/identity/assurance']],
    ['FR-126 same-location to a non-provisional target', ROS, (c) => { c.entities[3].attributes[1].value.targetEntity = 'ent:group'; }, ['NSC-R26 /entities/3/attributes/1/value/resolution']],
    ['FR-127 match on a reference attribute', LIB, (c) => { matched(c); c.entities[0].attributes[2].value.match[0].attribute = 'att:book/authors'; }, ['NSC-R27 /entities/0/attributes/2/value/match/0/attribute']],
    ['FR-127 match components differ from the target identity', LIB, (c) => { matched(c); c.entities[0].attributes[2].value.match[0].targetComponent = 'att:subject/label'; }, ['NSC-R27 /entities/0/attributes/2/value/match']],
    ['FR-127 match on a multi-valued reference', LIB, (c) => { matched(c); c.entities[0].attributes[2].value.cardinality.max = '*'; }, ['NSC-R27 /entities/0/attributes/2/value/cardinality']],
    ['FR-128 another contract, contained', LIB, (c) => { external(c); c.entities[0].attributes[2].value.containment = 'contained'; }, ['NSC-R28 /entities/0/attributes/2/value/containment'], tgt()],
    ['FR-128 supplied target with another digest', LIB, (c) => { external(c); }, ['NSC-R28 /entities/0/attributes/2/value/targetEntity/contract/sha256'], tgt('0'.repeat(64))],
    ['FR-128 supplied target without the entity', LIB, (c) => { external(c, 'ent:ghost'); }, ['NSC-R28 /entities/0/attributes/2/value/targetEntity/entity'], tgt()],
    ['FR-130 supertype names no entity', LIB, (c) => { c.entities[2].supertypes = ['ent:ghost']; }, ['NSC-R30 /entities/2/supertypes/0']],
    ['FR-130 supertype is the entity itself', LIB, (c) => { c.entities[2].supertypes = ['ent:author']; }, ['NSC-R30 /entities/2/supertypes/0']],
    ['FR-131 restates, the entity has no supertypes', LIB, (c) => { c.entities[2].attributes[0].restates = 'att:subject/label'; }, ['NSC-R31 /entities/2/attributes/0/restates']],
    ['FR-131 restates an attribute of an entity that is not an ancestor', LIB, (c) => { c.entities[2].supertypes = ['ent:subject']; c.entities[2].attributes[0].restates = 'att:book/title'; }, ['NSC-R31 /entities/2/attributes/0/restates']],
    ['FR-131 restates no attribute', LIB, (c) => { c.entities[2].supertypes = ['ent:subject']; c.entities[2].attributes[0].restates = 'att:ghost'; }, ['NSC-R31 /entities/2/attributes/0/restates']],
    ['FR-131 restates an attribute of its own entity', LIB, (c) => { c.entities[2].supertypes = ['ent:subject']; c.entities[2].attributes[0].restates = 'att:author/credit'; }, ['NSC-R31 /entities/2/attributes/0/restates']],
    ['FR-131 the only supertype names no entity', LIB, (c) => { c.entities[2].supertypes = ['ent:ghost']; c.entities[2].attributes[0].restates = 'att:subject/label'; }, ['NSC-R30 /entities/2/supertypes/0', 'NSC-R31 /entities/2/attributes/0/restates']],
    ['FR-202 nsc-exec/2: by value to a provisional target', ROS, (c) => { c.entities[0].attributes[3].value.targetEntity = 'ent:act'; }, ['NSC-X02 /entities/0/attributes/3/value/targetEntity']],
    ['FR-202 nsc-exec/2: composite target without match', LIB, (c) => { c.entities[1].identity = { strategy: 'composite', components: ['att:subject/code', 'att:subject/label'], collisionPolicy: 'report' }; c.entities[1].attributes[1].value.cardinality = { min: 1, max: 1 }; }, ['NSC-X02 /entities/0/attributes/2/value/targetEntity']],
    ['FR-202 nsc-exec/2: two-component observation target without match', LIB, (c) => { c.entities[2].identity.components.push('att:author/extra'); c.entities[2].attributes.push({ ...c.entities[2].attributes[0], id: 'att:author/extra', name: 'extra' }); }, ['NSC-X02 /entities/0/attributes/3/value/targetEntity']],
    ['FR-208 another contract, not supplied', LIB, (c) => { external(c); }, ['NSC-X08 /entities/0/attributes/2/value/targetEntity']],
    ['FR-209 a 1.1 contract under nsc-exec/1 with a parts collection', LIB, (c) => { c.profile = 'nsc-exec/1'; c.entities[0].attributes.splice(3, 1); }, ['NSC-X09 /collections/2/parent']],
  ];
  for (const [why, f, edit, add, targets = []] of NEG4) {
    const c = fixture(f); edit(c);
    const snapshot = JSON.stringify(c);
    let d, err = null;
    try { d = run4(c, targets); } catch (e) { err = e; }
    assert(err === null && Array.isArray(d), `${why}: checkReference returns an array without throwing`);
    if (!Array.isArray(d)) continue;
    const want = [...(BASE[f] || []), ...add].sort();
    assert(JSON.stringify(pairs(d)) === JSON.stringify(want), `${why}: ${JSON.stringify(want)}; got ${JSON.stringify(pairs(d))}`);
    for (const p of add) {
      const x = d.find((y) => y.code + ' ' + y.path === p) || {};
      assert(x.class === CLASS[p[4]] && x.level === 2 && typeof x.message === 'string' && x.message.length > 0, `${why}: ${p} has class ${CLASS[p[4]]}, level 2, a message`);
    }
    assert(JSON.stringify(c) === snapshot, `§2 P4: ${why}: the contract is not modified`);
  }

  // FR-131: restates that name an attribute of an ancestor
  {
    const RESTATES = [
      ['of the direct supertype', (c) => { c.entities[2].supertypes = ['ent:subject']; c.entities[2].attributes[0].restates = 'att:subject/label'; }, []],
      ['of a supertype of a supertype', (c) => { c.entities[0].supertypes = ['ent:author']; c.entities[2].supertypes = ['ent:subject']; c.entities[0].attributes[1].restates = 'att:subject/label'; }, []],
      ['on a supertype cycle: the other entity is an ancestor, the entity itself is not', (c) => {
        c.entities[1].supertypes = ['ent:author']; c.entities[2].supertypes = ['ent:subject'];
        c.entities[2].attributes[0].restates = 'att:subject/label'; c.entities[1].attributes[1].restates = 'att:subject/code';
      }, ['NSC-R30 /entities/1/supertypes', 'NSC-R30 /entities/2/supertypes', 'NSC-R31 /entities/1/attributes/1/restates']],
    ];
    for (const [why, edit, want] of RESTATES) {
      const c = fixture(LIB); edit(c);
      const d = safeRun(c);
      assert(Array.isArray(d) && JSON.stringify(pairs(d)) === JSON.stringify([...want].sort()), `FR-131 restates ${why}: ${JSON.stringify(want)}; got ${JSON.stringify(Array.isArray(d) ? pairs(d) : String(d))}`);
    }
    // When entities repeat an id, every entity with a reached id contributes its attributes and its supertypes
    const twin = (c, extra = {}) => {
      const e = structuredClone(c.entities[1]);
      e.attributes = [{ ...structuredClone(e.attributes[0]), id: 'att:subject/extra' }];
      e.identity = { ...e.identity, components: ['att:subject/extra'] };
      c.entities.push(Object.assign(e, extra));
      c.entities[2].supertypes = ['ent:subject'];
    };
    const DUP4 = [
      ['an attribute of the second entity with the reached id', (c) => { twin(c); c.entities[2].attributes[0].restates = 'att:subject/extra'; }, []],
      ['an attribute of the first entity with the reached id', (c) => { twin(c); c.entities[2].attributes[0].restates = 'att:subject/label'; }, []],
      ['an attribute reached through the second entity\'s supertypes', (c) => { twin(c, { supertypes: ['ent:book'] }); c.entities[2].attributes[0].restates = 'att:book/title'; }, []],
      ['an attribute of an entity reached by neither', (c) => { twin(c); c.entities[2].attributes[0].restates = 'att:book/title'; }, ['NSC-R31 /entities/2/attributes/0/restates']],
    ];
    for (const [why, edit, want] of DUP4) {
      const c = fixture(LIB); edit(c);
      const d = safeRun(c);
      assert(JSON.stringify(only(d, 'NSC-R31')) === JSON.stringify(want), `FR-131 with a repeated entity id, restates ${why}: ${JSON.stringify(want)}; got ${JSON.stringify(only(d, 'NSC-R31'))}`);
      assert(Array.isArray(d) && d.some((x) => x.code === 'NSC-R01'), `FR-131 with a repeated entity id, ${why}: FR-101 still reports the repeated id`);
    }
  }

  // Cases with several diagnostics
  {
    const c = fixture(LIB); c.entities[1].supertypes = ['ent:author']; c.entities[2].supertypes = ['ent:subject'];
    const d = safeRun(c);
    assert(Array.isArray(d) && JSON.stringify(pairs(d)) === JSON.stringify(['NSC-R30 /entities/1/supertypes', 'NSC-R30 /entities/2/supertypes']),
      `FR-130: a two-entity supertype cycle gives NSC-R30 at each entity's /supertypes; got ${JSON.stringify(Array.isArray(d) ? pairs(d) : String(d))}`);
  }
  {
    const c = fixture(ROS); c.collections.push({ ...c.collections[5], id: 'col:duties-2' });
    const d = safeRun(c);
    assert(Array.isArray(d) && JSON.stringify(pairs(d)) === JSON.stringify([...BASE[ROS], 'NSC-R26 /entities/1/attributes/1/value/resolution', 'NSC-R26 /entities/3/attributes/1/value/resolution'].sort()),
      `FR-126: two aligned target collections are not exactly one, for each same-location reference; got ${JSON.stringify(Array.isArray(d) ? pairs(d) : String(d))}`);
  }
  {
    const c = fixture(LIB); external(c);
    const d = run4(c, tgt());
    assert(Array.isArray(d) && d.length === 0, `FR-128 FR-208: the pinned target supplied: no diagnostic; got ${JSON.stringify(pairs(d))}`);
    const d2 = run4(c, [...tgt('0'.repeat(64)), ...tgt()]);
    assert(Array.isArray(d2) && d2.length === 0, 'FR-128: the pin is met when any supplied contract with that contractId has the digest');
  }
  // FR-209 and FR-202 under nsc-exec/1: the 1.1 fixtures without profile (§9.5, this module's share)
  {
    const c = fixture(LIB); delete c.profile;
    const d = safeRun(c);
    assert(Array.isArray(d) && JSON.stringify(pairs(d)) === JSON.stringify(['NSC-X02 /entities/0/attributes/3/value/targetEntity', 'NSC-X09 /collections/2/parent']),
      `§9.5: eg.library without profile; got ${JSON.stringify(Array.isArray(d) ? pairs(d) : String(d))}`);
    const r = fixture(ROS); delete r.profile;
    const dr = safeRun(r);
    const want = [...BASE[ROS], 'NSC-X02 /entities/0/attributes/2/value/targetEntity', 'NSC-X02 /entities/0/attributes/3/value/targetEntity',
      'NSC-X09 /collections/1/parent', 'NSC-X09 /collections/2/contributes', 'NSC-X09 /collections/2/locators', 'NSC-X09 /collections/3/parent',
      'NSC-X09 /collections/3/contributes', 'NSC-X09 /entities/1/attributes/1/value/resolution', 'NSC-X09 /entities/3/attributes/1/value/resolution'].sort();
    assert(Array.isArray(dr) && JSON.stringify(pairs(dr)) === JSON.stringify(want), `§9.5: eg.roster without profile; got ${JSON.stringify(Array.isArray(dr) ? pairs(dr) : String(dr))}`);
  }
}
