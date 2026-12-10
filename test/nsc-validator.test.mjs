// Pinned acceptance test for module `nsc-validator` (src/nsc-validator.mjs): the whole validator.
// Covers: §3.1 §3.3 §6 §7.1 §9 §13 FR-99 and the conformance groups T-1 to T-20, written against NSCValidator only.
// Message wording is never asserted (§9.1). Skips until the module exists (the runner imports every test each step).
import { assert } from './_assert.mjs';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

const SRC = new URL('../src/nsc-validator.mjs', import.meta.url);

if (existsSync(fileURLToPath(SRC))) {
  const { NSCValidator: V } = await import(SRC.href);
  const raw = (n) => readFileSync(new URL('./fixtures/' + n, import.meta.url));
  const fixture = (n) => JSON.parse(raw(n).toString('utf8'));
  const expected = fixture('expected.json');
  const J = 'jira.clean.json', T = 'tabular.clean.json';
  const SCHEMA_SHA = '59ff1b52a884a9f35e9b2e0bd73981f8ee079c5fea2cb05c3a74daad3d25663b';
  const CLASS = { S: 'validity', R: 'validity', X: 'readiness', A: 'advisory' };
  const MEMBERS = 'assessment,build,computedSha256,contractId,diagnostics,levelReached,options,readiness,schemaSha256,schemaVersion,summary,validator,valid';
  // Independent reference canonicalizer (RFC 8785 for the JSON values used here)
  const canon = (v) => v === null || typeof v !== 'object' ? JSON.stringify(v)
    : Array.isArray(v) ? '[' + v.map(canon).join(',') + ']'
      : '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
  const sha = (s) => createHash('sha256').update(Buffer.from(s, 'utf8')).digest('hex');
  const pairs = (r) => r.diagnostics.map((d) => [d.code, d.path]);
  const show = (r) => JSON.stringify(r && r.diagnostics ? pairs(r) : r);
  // after an edit, re-record the digest so the edit does not also trip FR-116 (§9.3)
  const rehash = (c) => { c.provenance.contractSha256 = hashOf(c); return c; };

  // Every report the suite produces is collected for T-12 and the report-shape invariants
  const reports = [];
  const validate = (...args) => {
    let r, err = null;
    try { r = V.validate(...args); } catch (e) { err = e; }
    assert(err === null, `§2 P3: validate does not throw (${err && err.message})`);
    if (r && typeof r === 'object') { reports.push(r); return r; }
    // a missing report fails the assertions below instead of crashing the runner
    return { diagnostics: [], readiness: {}, options: {}, summary: {} };
  };
  const ser = (r) => { try { return V.serializeReport(r); } catch (e) { return 'THREW ' + e; } };
  const hashOf = (c) => { try { return V.hash(c); } catch (e) { return 'THREW ' + e; } };

  // §7.1 the public object
  assert(V && typeof V.validate === 'function' && typeof V.hash === 'function' && typeof V.serializeReport === 'function', '§7.1: NSCValidator exposes validate, hash, serializeReport');
  assert(typeof V.build === 'string' && V.build.length > 0, '§7.1: NSCValidator.build is a non-empty string');
  assert(V.build === 'nsc-validator/1.1.1', `§3.3: NSCValidator.build is nsc-validator/1.1.1; got ${JSON.stringify(V.build)}`);
  assert(V.schemaVersion === '1.0-draft.3' && V.schemaSha256 === SCHEMA_SHA, '§7.1 §3.2: schemaVersion and schemaSha256');

  // ---- T-1, T-2, T-3: the fixtures match expected.json -------------------------------------------
  for (const [f, group] of [[J, 'T-1'], [T, 'T-1'], ['jira.default.json', 'T-2'], ['jira.placeholder.json', 'T-3']]) {
    const e = expected[f];
    const r = validate(fixture(f));
    assert(r.valid === e.valid && r.levelReached === e.levelReached && r.readiness.status === e.readiness &&
      r.computedSha256 === e.computedSha256, `${group}: ${f} matches expected valid/levelReached/readiness/computedSha256`);
    assert(JSON.stringify(pairs(r)) === JSON.stringify(e.diagnostics), `${group}: ${f} diagnostics are ${JSON.stringify(e.diagnostics)}; got ${show(r)}`);
    assert(r.assessment === 'completed' && r.contractId === fixture(f).contractId, `${group}: ${f} completed, contractId echoed`);
    assert(r.validator === 'nsc-val/0.3' && r.schemaVersion === '1.0-draft.3' && r.schemaSha256 === SCHEMA_SHA && r.build === V.build,
      `${group} §3.3: ${f} version identifiers`);
    assert(r.options && r.options.maxLevel === 2, `${group}: ${f} options.maxLevel defaults to 2`);
  }

  // ---- T-4: isolated negatives (§9.3). [requirement, fixture, edit, code, path, total, valid, readiness, rehash]
  const loc = (expression) => ({ language: 'jsonpath', expression, confidence: 'observed' });
  const NEG = [
    // R: validity
    // a duplicated collection id: nothing resolves collections by id, so the edit has no other effect
    ['FR-101', J, (c) => { c.collections[1].id = 'col:issues'; }, 'NSC-R01', '/collections/1/id'],
    ['FR-102', J, (c) => { c.collections.push({ id: 'col:ghost', entity: 'ent:ghost', artifact: 'art:issues', discoveryStatus: 'observed', locator: loc('$.ghosts[*]') }); }, 'NSC-R02', '/collections/2/entity'],
    // FR-102 on an attribute's targetEntity: the constraint naming that attribute is removed too, or FR-111 also fires
    ['FR-102 attribute target', J, (c) => { delete c.entities[0].constraints; c.entities[0].attributes[5].value.targetEntity = 'ent:ghost'; }, 'NSC-R02', '/entities/0/attributes/5/value/targetEntity'],
    ['FR-103', J, (c) => { c.entities[0].display.attribute = 'att:user.displayName'; }, 'NSC-R03', '/entities/0/display/attribute'],
    ['FR-103 identity component', J, (c) => { c.entities[1].identity.components = ['att:issue.key']; }, 'NSC-R03', '/entities/1/identity/components/0'],
    ['FR-103 constraint attribute', J, (c) => { c.entities[0].constraints.push({ type: 'unique-tuple', attributes: ['att:user.accountId'] }); }, 'NSC-R03', '/entities/0/constraints/1/attributes/0'],
    ['FR-104 undefined artifact', J, (c) => { c.collections[1].artifact = 'art:ghost'; }, 'NSC-R04', '/collections/1/artifact'],
    ['FR-104 unnamed among two', J, (c) => { delete c.collections[0].artifact; }, 'NSC-R04', '/collections/0'],
    ['FR-104 media contradiction', T, (c) => { c.source.artifacts[0].mediaType = 'application/json'; }, 'NSC-R04', '/collections/0/artifact'],
    ['FR-105', J, (c) => { c.entities[0].attributes[1].value.cardinality = { min: 2, max: 1 }; }, 'NSC-R05', '/entities/0/attributes/1/value/cardinality'],
    ['FR-106', J, (c) => { c.collections[1].entity = 'ent:issue'; }, 'NSC-R06', '/entities/1'],
    ['FR-107', J, (c) => { c.entities[0].attributes[0].source.locator = { language: 'column', expression: 'key', confidence: 'authoritative' }; }, 'NSC-R07', '/entities/0/attributes/0/source/locator/language'],
    ['FR-108 jsonpath', J, (c) => { c.entities[0].attributes[3].source.locator.expression = '$.fields.labels[0:2]'; }, 'NSC-R08', '/entities/0/attributes/3/source/locator/expression'],
    ['FR-108 rows', T, (c) => { c.collections[0].locator.expression = '9:2'; }, 'NSC-R08', '/collections/0/locator/expression'],
    ['FR-109 cardinality', J, (c) => { c.entities[1].attributes[0].value.cardinality.max = '*'; }, 'NSC-R09', '/entities/1/identity/components/0'],
    ['FR-109 object', T, (c) => { c.entities[0].attributes[1].value.kind = 'object'; }, 'NSC-R09', '/entities/0/identity/components/1'],
    ['FR-111 repeated', J, (c) => { c.entities[0].constraints[0].attributes = ['att:issue.assignee', 'att:issue.assignee']; }, 'NSC-R11', '/entities/0/constraints/0/attributes'],
    ['FR-111 not a reference', J, (c) => { c.entities[0].constraints[0].attributes = ['att:issue.summary']; }, 'NSC-R11', '/entities/0/constraints/0/attributes/0'],
    ['FR-111 misplaced target', J, (c) => { c.entities[0].constraints.push({ type: 'unique-tuple', attributes: ['att:issue.key'], targetEntity: 'ent:user' }); }, 'NSC-R11', '/entities/0/constraints/1/targetEntity'],
    ['FR-111 incomplete', J, (c) => { c.entities[0].constraints.push({ type: 'unique-tuple' }); }, 'NSC-R11', '/entities/0/constraints/1'],
    ['FR-112 attribute', J, (c) => { c.entities[0].attributes[3].normalization = [{ operation: 'replace', pattern: '(', replacement: '' }]; }, 'NSC-R12', '/entities/0/attributes/3/normalization/0/pattern'],
    ['FR-112 defaults', J, (c) => { c.normalization = { defaultStringOperations: [{ operation: 'regex-extract', pattern: '[' }] }; }, 'NSC-R12', '/normalization/defaultStringOperations/0/pattern'],
    // FR-112 holds for a predicate pattern under every operator, not only `matches` (regression in build 1.1.0)
    ...['all-empty', 'any-empty', 'exists', 'equals', 'matches'].map((op) => [`FR-112 predicate, operator ${op}`, J, (c) => { c.validation.accounting.classifications.push('transport-artifact'); c.collections[0].recordClassification = { transportArtifactRules: [{ operator: op, locators: [loc('$.key')], ...(op === 'equals' ? { value: 'x' } : {}), pattern: '(' }] }; }, 'NSC-R12', '/collections/0/recordClassification/transportArtifactRules/0/pattern']),
    ['FR-114 kind', J, (c) => { c.entities[0].attributes[1].constraints = { minimum: 1 }; }, 'NSC-R14', '/entities/0/attributes/1/constraints/minimum'],
    ['FR-114 bound order', J, (c) => { c.entities[0].attributes[4].constraints = { minimum: 10, maximum: 1 }; }, 'NSC-R14', '/entities/0/attributes/4/constraints'],
    ['FR-114 pattern', J, (c) => { c.entities[0].attributes[1].constraints = { pattern: '(' }; }, 'NSC-R14', '/entities/0/attributes/1/constraints/pattern'],
    ['FR-114 enum', T, (c) => { c.entities[0].attributes[0].constraints = { enum: [1, 2.5] }; }, 'NSC-R14', '/entities/0/attributes/0/constraints/enum'],
    ['FR-116', J, (c) => { c.provenance.contractSha256 = 'f'.repeat(64); }, 'NSC-R16', '/provenance/contractSha256', false],
    ['FR-117', J, (c) => { c.provenance.decisions[0].target = '/entities/0/attributes/9/value/kind'; }, 'NSC-R17', '/provenance/decisions/0/target'],
    ['FR-120 occurrences', J, (c) => { c.entities[0].attributes[4].evidence.occurrences = 201; }, 'NSC-R20', '/entities/0/attributes/4/evidence'],
    ['FR-120 distribution', J, (c) => { c.entities[0].attributes[4].evidence.typeDistribution = { number: 130 }; }, 'NSC-R20', '/entities/0/attributes/4/evidence/typeDistribution'],
    ['FR-121', J, (c) => { c.collections[0].recordClassification = { transportArtifactRules: [{ operator: 'exists', locators: [loc('$.key')] }] }; }, 'NSC-R21', '/validation/accounting/classifications'],
    // X: readiness
    ['FR-201', J, (c) => { c.entities[0].attributes[3].source.locator.confidence = 'placeholder'; }, 'NSC-X01', '/entities/0/attributes/3/source/locator'],
    ['FR-202', J, (c) => { c.entities[1].identity = { strategy: 'observation', components: ['att:user.accountId'], algorithm: 'sha256', collisionPolicy: 'report' }; }, 'NSC-X02', '/entities/0/attributes/5/value/targetEntity'],
    ['FR-203', T, (c) => { c.entities[0].attributes[0].source.locator.language = 'sql-column'; }, 'NSC-X03', '/entities/0/attributes/0/source/locator/language'],
    // FR-204 needs two edits: the clean fixture's collection also names the artifact it removes
    ['FR-204', T, (c) => { delete c.source.artifacts; delete c.collections[0].artifact; }, 'NSC-X04', '/collections/0'],
    ['FR-205', T, (c) => { c.source.artifacts[0].dialect.headerRows = 2; }, 'NSC-X05', '/source/artifacts/0/dialect/headerRows'],
    ['FR-206', T, (c) => { c.entities[0].attributes[1].normalization = [{ operation: 'join', separator: ',' }]; }, 'NSC-X06', '/entities/0/attributes/1/normalization/0'],
    ['FR-207', J, (c) => { c.source.artifacts[1].mediaType = 'application/xml'; }, 'NSC-X07', '/source/artifacts/1/mediaType'],
    // A: advisory
    ['FR-301', J, (c) => { delete c.provenance.contractSha256; }, 'NSC-A01', '/provenance', false],
    ['FR-302', J, (c) => { c.entities[0].attributes[1].absence.missing = 'no-observation'; }, 'NSC-A02', '/entities/0/attributes/1/absence'],
    ['FR-303', J, (c) => { c.entities[0].attributes[0].absence.null = 'no-value'; }, 'NSC-A03', '/entities/0/attributes/0/absence'],
    ['FR-304', J, (c) => { c.entities[0].attributes[1].normalization = [{ operation: 'split', separator: ',' }]; }, 'NSC-A04', '/entities/0/attributes/1/normalization'],
    ['FR-305', T, (c) => { c.entities[0].identity.strategy = 'provisional'; }, 'NSC-A05', '/entities/0/identity'],
    ['FR-306', J, (c) => { delete c.source.artifacts[0].sha256; }, 'NSC-A06', '/source/artifacts/0'],
    ['FR-307', T, (c) => { delete c.entities[0].identity.collisionPolicy; }, 'NSC-A07', '/entities/0/identity'],
  ];
  const covered = new Set(NEG.map((n) => n[0].split(' ')[0]));
  assert(covered.size === 30, `T-4: every one of the 16 R, 7 X and 7 A requirements has a negative (${covered.size})`);
  for (const [req, f, edit, code, path, doRehash = true] of NEG) {
    const c = fixture(f);
    edit(c);
    if (doRehash) rehash(c);
    const r = validate(c);
    const fam = code[4];
    const wantValid = fam !== 'R';
    const wantStatus = fam === 'R' ? 'not-assessed' : fam === 'X' ? 'blocked' : 'ready';
    assert(JSON.stringify(pairs(r)) === JSON.stringify([[code, path]]), `T-4 ${req}: exactly one diagnostic, ${code} at ${path}; got ${show(r)}`);
    assert(r.diagnostics.length === 1 && r.diagnostics[0].class === CLASS[fam] && r.diagnostics[0].level === 2,
      `T-4 ${req}: class ${CLASS[fam]}, level 2`);
    assert(r.valid === wantValid && r.readiness.status === wantStatus && r.levelReached === 2,
      `T-4 ${req}: valid=${wantValid}, readiness=${wantStatus}, levelReached 2; got valid=${r.valid} readiness=${r.readiness.status}`);
  }

  // §3.1: every diagnostic of the failing level is reported, not only the first, and across rule modules.
  // [why, fixture, edit, expected [code, path] pairs in report order]
  const MULTI = [
    ['§3.1: three rule modules each report an R diagnostic', J, (c) => {
      c.collections[1].artifact = 'art:ghost';
      c.entities[0].attributes[3].source.locator.expression = '$.fields.labels[0:2]';
      c.provenance.decisions[0].target = '/entities/0/attributes/9/value/kind';
    }, [['NSC-R04', '/collections/1/artifact'], ['NSC-R08', '/entities/0/attributes/3/source/locator/expression'], ['NSC-R17', '/provenance/decisions/0/target']]],
    // FR-102 on a constraint's targetEntity: its attribute then targets a different entity, so FR-111 fires as well
    ['FR-102 FR-111: a constraint targetEntity that is not defined', J, (c) => { c.entities[0].constraints[0].targetEntity = 'ent:ghost'; },
      [['NSC-R11', '/entities/0/constraints/0/attributes/0'], ['NSC-R02', '/entities/0/constraints/0/targetEntity']]],
  ];
  for (const [why, f, edit, want] of MULTI) {
    const c = fixture(f);
    edit(c);
    rehash(c);
    const r = validate(c);
    assert(JSON.stringify(pairs(r)) === JSON.stringify(want), `${why}: expected ${JSON.stringify(want)}; got ${show(r)}`);
    assert(r.valid === false && r.readiness.status === 'not-assessed' && r.levelReached === 2, `${why}: invalid, not-assessed, levelReached 2`);
  }

  // ---- T-5: structural negatives are rejected at Level 1 with only NSC-S01 ------------------------
  const STRUCT = [
    ['a predicate without operands', (c) => { c.collections[0].recordClassification = { transportArtifactRules: [{ operator: 'equals', locators: [loc('$.key')] }] }; }],
    ['an operation without its arguments on an attribute', (c) => { c.entities[0].attributes[1].normalization = [{ operation: 'split' }]; }],
    ['an operation without its arguments in the contract defaults', (c) => { c.normalization = { defaultStringOperations: [{ operation: 'replace', pattern: 'a' }] }; }],
    ['accounting without rejected', (c) => { c.validation.accounting.classifications = ['observation', 'transport-artifact']; }],
    ['a collection located by column', (c) => { c.collections[0].locator = { language: 'column', expression: 'key', confidence: 'observed' }; }],
    ['an attribute located by rows', (c) => { c.entities[0].attributes[0].source.locator = { language: 'rows', expression: '*', confidence: 'observed' }; }],
    ['a JSON Pointer with a bad escape', (c) => { c.entities[0].attributes[0].source.locator = { language: 'json-pointer', expression: '/a~2', confidence: 'observed' }; }],
  ];
  for (const [why, edit] of STRUCT) {
    const c = fixture(J);
    edit(c);
    const r = validate(c);
    assert(r.diagnostics.length >= 1 && r.diagnostics.every((d) => d.code === 'NSC-S01' && d.class === 'validity' && d.level === 1),
      `T-5: ${why}: only NSC-S01 diagnostics; got ${show(r)}`);
    assert(r.levelReached === 1 && r.valid === false && r.readiness.status === 'not-assessed' && r.computedSha256 === null,
      `T-5: ${why}: levelReached 1, invalid, not-assessed, computedSha256 null`);
  }

  // ---- T-6: admission. Each rejected kind gives exactly one NSC-S00 at "" and no exception --------
  class K { constructor() { this.a = 1; } }
  class Sub extends Array {}
  const extra = [1]; extra.x = 1;
  const nonEnum = {}; Object.defineProperty(nonEnum, 'a', { value: 1, enumerable: false });
  const circ = {}; circ.self = circ;
  let deep = {}; const deepRoot = deep; for (let i = 0; i < 130; i++) { deep.a = {}; deep = deep.a; }
  let getterCalled = false;
  const getterArr = [0]; Object.defineProperty(getterArr, 0, { get() { getterCalled = true; return 0; }, enumerable: true });
  const getterObj = {}; Object.defineProperty(getterObj, 'a', { get() { getterCalled = true; return 0; }, enumerable: true });
  const S00 = [
    ['undefined', undefined], ['null', null], ['a number', 1], ['a boolean', false], ['an array', []], ['a function', () => 1],
    ['a symbol', Symbol('s')], ['a BigInt', 1n], ['a Date', new Date(0)], ['a Map', new Map()], ['a class instance', new K()],
    ['an undefined member', { a: undefined }], ['NaN', { a: NaN }], ['Infinity', { a: Infinity }], ['a BigInt member', { a: 1n }],
    ['a symbol member', { a: Symbol('s') }], ['a function member', { a() {} }], ['a Date member', { a: new Date(0) }], ['a Map member', { a: new Map() }],
    ['a Set member', { a: new Set() }], ['a typed array member', { a: new Uint8Array(1) }], ['a class instance member', { a: new K() }],
    ['an array subclass', { a: Sub.from([1]) }], ['an array with an extra member', { a: extra }], ['a sparse array', { a: [1, , 3] }],
    ['an accessor member', getterObj], ['an accessor inside an array', { a: getterArr }], ['a non-enumerable member', { a: nonEnum }],
    ['a symbol key', { [Symbol('k')]: 1 }], ['a circular reference', circ], ['nesting deeper than 128', deepRoot],
    ['an inexact integer', { a: 2 ** 53 }], ['an unpaired surrogate', { a: '\ud800' }], ['a foreign-realm object', vm.runInNewContext('({a:1})')],
    ['text with a duplicate member', '{"a":1,"a":2}'], ['text with trailing content', '{} x'], ['top-level array text', '[]'],
    ['an inexact integer in text', '{"a":9007199254740993}'], ['a number out of range in text', '{"a":1e999}'],
    ['an escaped unpaired surrogate in text', '{"a":"\\udc00"}'], ['text nested deeper than 128', '{"a":'.repeat(130) + '1' + '}'.repeat(130)],
    ['malformed UTF-8 bytes', new Uint8Array([0x7b, 0x22, 0x61, 0x22, 0x3a, 0x22, 0xc3, 0x28, 0x22, 0x7d])], ['empty text', ''],
  ];
  for (const [why, input] of S00) {
    const r = validate(input);
    assert(r && r.diagnostics.length === 1 && r.diagnostics[0].code === 'NSC-S00' && r.diagnostics[0].path === '' &&
      r.diagnostics[0].class === 'validity' && r.diagnostics[0].level === 0, `T-6: ${why}: exactly one NSC-S00 at ""; got ${show(r)}`);
    assert(r && r.levelReached === 0 && r.valid === false && r.assessment === 'completed' && r.readiness.status === 'not-assessed' &&
      r.computedSha256 === null && r.contractId === null, `T-6: ${why}: levelReached 0, invalid, completed, not-assessed`);
  }
  assert(getterCalled === false, 'T-6 §4.2: no accessor was executed');

  // ---- T-7: input forms give the same serialized report --------------------------------------------
  const bytes = new Uint8Array(raw(J));
  const bom = new Uint8Array([0xef, 0xbb, 0xbf, ...bytes]);
  const text = raw(J).toString('utf8');
  const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const forms = [['object', fixture(J)], ['text', text], ['bytes', bytes], ['bytes with BOM', bom], ['string with BOM', '\ufeff' + text], ['ArrayBuffer', ab]];
  const s0 = ser(validate(forms[0][1]));
  for (const [why, input] of forms) assert(ser(validate(input)) === s0, `T-7: ${why} gives the same serialized report`);

  // ---- T-8: repeatability -------------------------------------------------------------------------
  for (const f of [J, T, 'jira.default.json', 'jira.placeholder.json']) {
    assert(ser(validate(fixture(f))) === ser(validate(fixture(f))), `T-8: ${f} twice gives the same serialized report`);
  }

  // ---- T-9: level gating ---------------------------------------------------------------------------
  const g = fixture(J);
  delete g.kind;
  g.collections[1].entity = 'ent:ghost';
  const rg = validate(g);
  assert(rg.diagnostics.length >= 1 && rg.diagnostics.every((d) => d.code === 'NSC-S01'), `T-9: only NSC-S01; got ${show(rg)}`);
  assert(rg.levelReached === 1 && rg.computedSha256 === null && rg.readiness.status === 'not-assessed' && rg.valid === false,
    'T-9: levelReached 1, computedSha256 null, not-assessed, invalid');

  // ---- T-10: member order ---------------------------------------------------------------------------
  const reorder = (v) => v === null || typeof v !== 'object' ? v : Array.isArray(v) ? v.map(reorder)
    : Object.fromEntries(Object.keys(v).reverse().map((k) => [k, reorder(v[k])]));
  for (const f of [J, T, 'jira.default.json', 'jira.placeholder.json']) {
    const a = fixture(f), b = reorder(fixture(f));
    assert(hashOf(a) === hashOf(b), `T-10: ${f} reordered has the same digest`);
    assert(ser(validate(a)) === ser(validate(b)), `T-10: ${f} reordered gives the same report`);
  }

  // ---- T-11: read-only -----------------------------------------------------------------------------
  const deepFreeze = (v) => { if (v && typeof v === 'object') { Object.values(v).forEach(deepFreeze); Object.freeze(v); } return v; };
  const frozen = deepFreeze(fixture(J));
  const frozenBefore = JSON.stringify(frozen);
  const rf = validate(frozen);
  assert(rf.valid === true && rf.readiness.status === 'ready' && rf.diagnostics.length === 0, 'T-11: a deeply frozen contract validates');
  assert(JSON.stringify(frozen) === frozenBefore, 'T-11: the contract is unchanged');
  const mutable = fixture('jira.default.json');
  const mutableBefore = JSON.stringify(mutable);
  validate(mutable);
  hashOf(mutable);
  assert(JSON.stringify(mutable) === mutableBefore, '§2 P4: validate and hash do not modify a mutable contract');

  // ---- T-13: maxLevel -------------------------------------------------------------------------------
  for (const level of [0, 1, 2]) {
    const r = validate(fixture(J), { maxLevel: level });
    assert(r.options.maxLevel === level && r.levelReached === level && r.valid === true, `T-13: maxLevel ${level} stops at level ${level}, valid`);
    assert(level === 2 ? (r.readiness.status === 'ready' && r.computedSha256 === expected[J].computedSha256)
      : (r.readiness.status === 'not-assessed' && r.computedSha256 === null), `T-13: maxLevel ${level} readiness and computedSha256`);
  }
  const broken = fixture(J); delete broken.kind;
  const r0 = validate(broken, { maxLevel: 0 });
  assert(r0.levelReached === 0 && r0.valid === true && r0.diagnostics.length === 0, 'T-13: maxLevel 0 does not run the schema');
  const r1 = validate('{"a":1,"a":2}', { maxLevel: 1 });
  assert(r1.options.maxLevel === 1 && r1.levelReached === 0 && r1.valid === false && r1.diagnostics[0]?.code === 'NSC-S00', 'T-13: maxLevel 1 still reports admission');
  const inherited = Object.create({ maxLevel: 1 });
  for (const [why, opts] of [['3', { maxLevel: 3 }], ['-1', { maxLevel: -1 }], ['"1"', { maxLevel: '1' }], ['1.5', { maxLevel: 1.5 }],
    ['NaN', { maxLevel: NaN }], ['null', { maxLevel: null }], ['true', { maxLevel: true }], ['an inherited 1', inherited],
    ['options null', null], ['options a string', 'x'], ['options a number', 1], ['options an array', [1]], ['options undefined', undefined]]) {
    const r = validate(fixture(J), opts);
    assert(r.options.maxLevel === 2 && r.levelReached === 2, `T-13: maxLevel ${why} gives the default 2`);
  }

  // ---- T-14: locator grammars ------------------------------------------------------------------------
  const acceptedPaths = ['$', '$.a', '$.fields.customfield_10042', '$.a[*]', '$.a[0].b', "$['a b']", '$["a"]', '$.*', "$['it\\'s']", '$.é'];
  const rejectedPaths = ['$[', 'a.b', '$..a', '$.a[?(@.b)]', '$.a[1:2]', '$.a[-1]', '$.a[01]', '$.a-b', '$.', '$.a ', '$[0,1]', "$['a\nb']"];
  const P = '/entities/0/attributes/3/source/locator/expression';
  for (const e of acceptedPaths) {
    const c = fixture(J); c.entities[0].attributes[3].source.locator.expression = e; rehash(c);
    const r = validate(c);
    assert(r.valid === true && r.levelReached === 2 && r.diagnostics.length === 0, `T-14: jsonpath ${JSON.stringify(e)} is accepted; got ${show(r)}`);
  }
  for (const e of rejectedPaths) {
    const c = fixture(J); c.entities[0].attributes[3].source.locator.expression = e; rehash(c);
    const r = validate(c);
    assert(r.valid === false && JSON.stringify(pairs(r)) === JSON.stringify([['NSC-R08', P]]), `T-14: jsonpath ${JSON.stringify(e)} is rejected with NSC-R08; got ${show(r)}`);
  }
  for (const [e, ok] of [['*', true], ['3:', true], ['2:9', true], ['5:5', true], ['9:10', true], ['9:2', false], ['10:9', false]]) {
    const c = fixture(T); c.collections[0].locator.expression = e; rehash(c);
    const r = validate(c);
    assert(ok ? (r.valid === true && r.diagnostics.length === 0)
      : (r.valid === false && JSON.stringify(pairs(r)) === JSON.stringify([['NSC-R08', '/collections/0/locator/expression']])),
    `T-14: rows ${e} is ${ok ? 'accepted' : 'rejected'}; got ${show(r)}`);
  }

  // ---- T-15: pointer resolution (decision targets) --------------------------------------------------
  const D = '/provenance/decisions/0/target';
  for (const [t, ok] of [['', true], ['/entities/0/name', true], ['/constructor', false], ['/entities/length', false], ['/entities/0/toString', false],
    ['/__proto__', false], ['/entities/00', false], ['/entities/-', false], ['/entities/9999', false]]) {
    const c = fixture(J); c.provenance.decisions[0].target = t; rehash(c);
    const r = validate(c);
    assert(ok ? (r.valid === true && r.diagnostics.length === 0) : JSON.stringify(pairs(r)) === JSON.stringify([['NSC-R17', D]]),
      `T-15: decision target ${JSON.stringify(t)} ${ok ? 'resolves' : 'does not resolve'}; got ${show(r)}`);
  }

  // ---- T-16: normalization analysis (the §13.3 vectors, through the validator) ----------------------
  const ARGS = { split: { separator: ',' }, join: { separator: ',' } };
  const ops = (names) => names.map((operation) => ({ operation, ...(ARGS[operation] || {}) }));
  const VEC = [
    [['split', 'join'], 'string', 1, 'JSON', 'none'], [['split'], 'string', 1, 'JSON', 'FR-304'], [['split'], 'string', '*', 'JSON', 'none'],
    [['trim', 'parse-integer'], 'integer', 1, 'JSON', 'none'], [['parse-integer', 'trim'], 'integer', 1, 'JSON', 'FR-206@1'],
    [['parse-integer', 'join'], 'string', 1, 'JSON', 'FR-206@1'], [['parse-date'], 'datetime', 1, 'JSON', 'FR-304'],
    [['split', 'split', 'flatten'], 'string', '*', 'JSON', 'none'], [['split', 'split', 'split'], 'string', '*', 'JSON', 'FR-304'],
    [['split', 'flatten'], 'string', '*', 'JSON', 'none'], [['trim'], 'integer', 1, 'JSON', 'none'], [['trim'], 'object', 1, 'JSON', 'FR-304'],
    [['join', 'join'], 'string', 1, 'JSON', 'none'], [['split', 'flatten'], 'string', '*', 'column', 'FR-206@1'],
    [['join'], 'string', 1, 'column', 'FR-206@0'], [['sort'], 'string', '*', 'column', 'FR-206@0'],
    [['adf-to-text'], 'string', 1, 'column', 'FR-206@0'], [['split', 'unique', 'join'], 'string', 1, 'column', 'none'],
  ];
  for (const [names, kind, max, source, want] of VEC) {
    // JSON source: jira.clean labels (/entities/0/attributes/3); column source: tabular.clean zip (/entities/0/attributes/1)
    const c = fixture(source === 'column' ? T : J);
    const at = source === 'column' ? 1 : 3;
    const a = c.entities[0].attributes[at];
    a.value.kind = kind; a.value.cardinality.max = max; a.normalization = ops(names);
    rehash(c);
    const r = validate(c);
    const base = `/entities/0/attributes/${at}/normalization`;
    const exp = want === 'none' ? [] : want === 'FR-304' ? [['NSC-A04', base]] : [['NSC-X06', base + '/' + want.split('@')[1]]];
    assert(r.valid === true && JSON.stringify(pairs(r)) === JSON.stringify(exp),
      `T-16: [${names.join(', ')}] ${kind} max=${max} ${source}: expected ${JSON.stringify(exp)}; got ${show(r)}`);
    assert(r.readiness.status === (want.startsWith('FR-206') ? 'blocked' : 'ready'), `T-16: [${names.join(', ')}] ${source}: readiness`);
  }

  // ---- T-17: semantics ---------------------------------------------------------------------------------
  const ev = fixture(J);
  Object.assign(ev.entities[0].attributes[4].evidence, { observedValueCount: 300, typeDistribution: { number: 300 } });
  rehash(ev);
  const rev = validate(ev);
  assert(rev.valid === true && rev.diagnostics.length === 0, `T-17: evidence with more values than occurrences is clean; got ${show(rev)}`);
  const comp = fixture(J);
  comp.entities[1].identity = { strategy: 'composite', components: ['att:user.accountId', 'att:user.displayName'] };
  comp.entities[1].attributes[1].value.cardinality = { min: 1, max: 1 };
  comp.entities[1].attributes[1].absence = { missing: 'error', null: 'error', emptyString: 'error', emptyArray: 'not-applicable' };
  rehash(comp);
  const rcomp = validate(comp);
  assert(rcomp.valid === true && rcomp.readiness.status === 'blocked' &&
    JSON.stringify(pairs(rcomp)) === JSON.stringify([['NSC-X02', '/entities/0/attributes/5/value/targetEntity']]),
  `T-17: a composite reference target is valid and blocked; got ${show(rcomp)}`);
  const implicit = fixture(T); delete implicit.collections[0].artifact; rehash(implicit);
  const rimp = validate(implicit);
  assert(rimp.valid === true && rimp.readiness.status === 'ready' && rimp.diagnostics.length === 0, `T-17: an implicit single-artifact binding is ready; got ${show(rimp)}`);
  const nodialect = fixture(T); delete nodialect.source.artifacts[0].dialect; rehash(nodialect);
  const rnd = validate(nodialect);
  assert(rnd.valid === true && rnd.readiness.status === 'ready' && rnd.diagnostics.length === 0, `T-17: an absent dialect is ready; got ${show(rnd)}`);
  const upper = fixture(J); upper.provenance.contractSha256 = upper.provenance.contractSha256.toUpperCase();
  assert(validate(upper).diagnostics.length === 0, '§5.2 FR-116: the recorded digest is compared case-insensitively');

  // ---- T-18: canonicalization -------------------------------------------------------------------------
  for (const f of [J, T, 'jira.default.json', 'jira.placeholder.json']) {
    const c = fixture(f);
    if (c.provenance) delete c.provenance.contractSha256;
    assert(hashOf(fixture(f)) === sha(canon(c)) && hashOf(fixture(f)) === expected[f].computedSha256, `T-18 §6.5: hash(${f}) is the SHA-256 of its canonical form`);
  }
  const esc = fixture(J);
  esc.description = 'quote " backslash \\ tab \t nl \n ctl \u0001 ls \u2028 é 😀 </x>';
  // numbers stay inside the admissible domain of §4.4 (no integral value beyond 2^53 - 1)
  esc.extensions = { 'x:n': { b: [1, 1.5, -0, 1e-7, 1.5e-300, 123456789012, 0.1, -2.5e-8, 4503599627370495.5], a: { z: null, y: true, Y: false }, 2: 'two', 10: 'ten', n: { 9: 0, 10: 0 } }, 'x:\u20ac': 1, 'x:\ufb33': 2, 'x:\ud83d\ude00': 3 };
  const escNoSha = structuredClone(esc); delete escNoSha.provenance.contractSha256;
  assert(hashOf(esc) === sha(canon(escNoSha)), 'T-18: string escapes, nested members, number forms and code-unit name order hash canonically');
  rehash(esc);
  const resc = validate(esc);
  assert(resc.valid === true && resc.diagnostics.length === 0 && resc.computedSha256 === hashOf(esc), `T-18: that contract is clean and its computedSha256 is its digest; got ${show(resc)}`);

  // ---- T-19: totality -------------------------------------------------------------------------------
  const thrower = () => new Proxy({}, {
    get() { throw new Error('trap'); }, getOwnPropertyDescriptor() { throw new Error('trap'); }, ownKeys() { throw new Error('trap'); },
    getPrototypeOf() { throw new Error('trap'); }, has() { throw new Error('trap'); },
  });
  const rp = validate(thrower());
  assert(rp && rp.assessment === 'failed' && rp.diagnostics.length === 1 && rp.diagnostics[0].code === 'NSC-S99' &&
    rp.diagnostics[0].class === 'fault' && rp.diagnostics[0].path === '' && rp.diagnostics[0].level === rp.levelReached,
  `T-19 FR-99: a Proxy whose traps throw gives one NSC-S99; got ${show(rp)}`);
  assert(rp && rp.valid === false && rp.readiness.status === 'not-assessed' && rp.computedSha256 === null && rp.contractId === null &&
    rp.summary.errors === 0 && rp.summary.blockers === 0 && rp.summary.advisories === 0, 'T-19 §6.2: the NSC-S99 report shape');
  let optCalled = false;
  const accessorOpts = {}; Object.defineProperty(accessorOpts, 'maxLevel', { get() { optCalled = true; return 1; }, enumerable: true });
  const ra = validate(fixture(J), accessorOpts);
  assert(optCalled === false && ra.options.maxLevel === 2, 'T-19 §7.1: an accessor maxLevel is ignored without being invoked');
  const arbitrary = [undefined, null, 0, -0, NaN, '', ' ', '{', '}', '[]', 'null', '"x"', true, Symbol('s'), 1n, () => 1, new Date(), /x/, new Error('e'),
    new ArrayBuffer(0), new Uint8Array(0), new Float64Array([1]), new Uint8Array([0xff, 0xfe]), Object.create(null), [[[]]], { length: 1 },
    new Proxy({}, {}), Promise.resolve(1), new WeakMap(), '\u0000', '{"a":"\\u0000"}', 'ab'.repeat(1000), '['.repeat(100000)];
  const opts = [undefined, null, {}, { maxLevel: 0 }, thrower(), accessorOpts, 'x', 7];
  for (const input of arbitrary) {
    for (const o of opts) {
      const r = validate(input, o);
      assert(r && (r.assessment === 'completed' || r.assessment === 'failed'), 'T-19: arbitrary input and options give a report');
    }
  }

  // ---- T-20: temporal enum values (§13.8), through the whole validator ------------------------------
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
  for (const [kind, yes, no] of TEMPORAL) {
    for (const [v, inForm] of [...yes.map((v) => [v, true]), ...no.map((v) => [v, false])]) {
      const c = fixture(J);
      c.entities[0].attributes[1].value.kind = kind;
      c.entities[0].attributes[1].constraints = { enum: [v] };
      rehash(c);
      const r = validate(c);
      if (inForm) {
        assert(r.valid === true && r.readiness.status === 'ready' && r.diagnostics.length === 0,
          `T-20: ${kind} enum ${JSON.stringify(v)} is valid and ready with no diagnostics; got ${show(r)}`);
      } else {
        assert(JSON.stringify(pairs(r)) === JSON.stringify([['NSC-R14', '/entities/0/attributes/1/constraints/enum']]) && r.valid === false &&
          r.diagnostics[0].class === 'validity', `T-20: ${kind} enum ${JSON.stringify(v)} gives exactly NSC-R14 at /constraints/enum, invalid; got ${show(r)}`);
      }
    }
  }

  // ---- T-12 and report invariants (§6.1 to §6.4), over every report the suite produced --------------
  let dupes = 0, shapeBad = 0, orderBad = 0, summaryBad = 0, verdictBad = 0, canonBad = 0;
  for (const r of reports) {
    const seen = new Set();
    for (const d of r.diagnostics) {
      if ('RXA'.includes(d.code[4])) {
        const k = d.code + ' ' + d.path;
        if (seen.has(k)) dupes++;
        seen.add(k);
      }
      if (Object.keys(d).sort().join(',') !== 'class,code,level,message,path' || typeof d.message !== 'string') shapeBad++;
    }
    if (Object.keys(r).sort().join(',') !== MEMBERS.split(',').sort().join(',') || r.readiness.profile !== 'nsc-exec/1' ||
      r.validator !== 'nsc-val/0.3' || r.schemaSha256 !== SCHEMA_SHA) shapeBad++;
    for (let i = 1; i < r.diagnostics.length; i++) {
      const a = r.diagnostics[i - 1], b = r.diagnostics[i];
      if (b.path < a.path || (b.path === a.path && b.code < a.code)) orderBad++;
    }
    const count = (cl) => r.diagnostics.filter((d) => d.class === cl).length;
    if (r.summary.errors !== count('validity') || r.summary.blockers !== count('readiness') || r.summary.advisories !== count('advisory')) summaryBad++;
    if (r.assessment === 'completed') {
      const valid = count('validity') === 0 && r.levelReached === r.options.maxLevel;
      const status = !(valid && r.levelReached === 2) ? 'not-assessed' : count('readiness') > 0 ? 'blocked' : 'ready';
      if (r.valid !== valid || r.readiness.status !== status || (r.levelReached === 2) !== (r.computedSha256 !== null)) verdictBad++;
    }
    if (ser(r) !== canon(r)) canonBad++;
  }
  assert(reports.length > 300, `test setup: the suite produced ${reports.length} reports`);
  assert(dupes === 0, `T-12 §2 P6: no two R, X or A diagnostics share a code and a path (${dupes} duplicates)`);
  assert(shapeBad === 0, `§6.1: every report and diagnostic has exactly the specified members (${shapeBad} bad)`);
  assert(orderBad === 0, `§6.3: diagnostics are sorted by path, then code (${orderBad} out of order)`);
  assert(summaryBad === 0, `§6.2: summary counts match the diagnostics (${summaryBad} bad)`);
  assert(verdictBad === 0, `§6.2: valid, readiness and computedSha256 follow the verdict rules (${verdictBad} bad)`);
  assert(canonBad === 0, `§6.4: serializeReport is the RFC 8785 canonical form (${canonBad} bad)`);
}
