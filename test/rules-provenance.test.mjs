// Pinned test for module `rules-provenance` (src/rules-provenance.mjs).
// Covers: §6.5 the contract digest, and the rules this module owns: FR-116 FR-117 FR-301 FR-306.
// v0.3.2 adds §8: FR-117 is decided by resolvePointer from src/pointer.mjs, with no pointer walk in this module.
// Skips until the module exists (the rule checks also until src/contract-index.mjs exists).
import { assert } from './_assert.mjs';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC = new URL('../src/rules-provenance.mjs', import.meta.url);
const INDEX = new URL('../src/contract-index.mjs', import.meta.url);

// the rule checks also need contract-index, so they skip while either module is absent (a rebuild may remove it)
if (existsSync(fileURLToPath(SRC)) && existsSync(fileURLToPath(INDEX))) {
  const { contractDigest, checkProvenance } = await import(SRC.href);
  const { buildIndex } = await import(INDEX.href);
  const fixture = (n) => JSON.parse(readFileSync(new URL('./fixtures/' + n, import.meta.url), 'utf8'));
  const expected = fixture('expected.json');
  const run = (c) => checkProvenance(c, buildIndex(c), contractDigest(c));
  const pairs = (ds) => ds.map((d) => d.code + ' ' + d.path).sort();
  const CLASS = { R: 'validity', A: 'advisory' };
  const J = 'jira.clean.json';

  // §6.5 the digest of each fixture is its expected computedSha256
  for (const f of ['jira.clean.json', 'tabular.clean.json', 'jira.default.json', 'jira.placeholder.json']) {
    assert(contractDigest(fixture(f)) === expected[f].computedSha256, `§6.5: contractDigest(${f}) is ${expected[f].computedSha256}`);
  }
  // the digest ignores provenance.contractSha256 and member order, and is lowercase hex
  const a = fixture(J);
  const b = fixture(J); b.provenance.contractSha256 = '0'.repeat(64);
  const c0 = fixture(J); delete c0.provenance.contractSha256;
  const reorder = (v) => v === null || typeof v !== 'object' ? v : Array.isArray(v) ? v.map(reorder)
    : Object.fromEntries(Object.keys(v).reverse().map((k) => [k, reorder(v[k])]));
  const da = contractDigest(a);
  assert(/^[0-9a-f]{64}$/.test(da), '§6.5: the digest is 64 lowercase hex characters');
  assert(contractDigest(b) === da && contractDigest(c0) === da, '§6.5: the digest excludes provenance.contractSha256');
  assert(contractDigest(reorder(a)) === da, '§6.4 §6.5: reordering members does not change the digest');
  const before = JSON.stringify(a);
  contractDigest(a);
  assert(JSON.stringify(a) === before, '§2 P4: contractDigest does not modify the contract (it must not delete contractSha256 in place)');

  // Fixtures (§9.1): this module's share of expected.json
  const FIX = {
    'jira.clean.json': [], 'tabular.clean.json': [], 'jira.placeholder.json': [],
    'jira.default.json': ['NSC-A01 /provenance', 'NSC-A06 /source/artifacts/0', 'NSC-A06 /source/artifacts/1'],
  };
  for (const [f, want] of Object.entries(FIX)) {
    let d = null;
    try { d = run(fixture(f)); } catch (e) { d = e; }
    assert(Array.isArray(d) && JSON.stringify(pairs(d)) === JSON.stringify(want), `§9.1: ${f} gives ${JSON.stringify(want)}`);
  }

  // [requirement, edit, code, path, rehash]. After the edit the recorded digest is recomputed so the
  // negative does not also trip FR-116; FR-116 and FR-301 are the only exceptions (§9.3).
  const NEG = [
    ['FR-116 recorded digest differs', (c) => { c.provenance.contractSha256 = 'f'.repeat(64); }, 'NSC-R16', '/provenance/contractSha256', false],
    ['FR-117 decision target does not resolve', (c) => { c.provenance.decisions[0].target = '/entities/0/attributes/9/value/kind'; }, 'NSC-R17', '/provenance/decisions/0/target'],
    ['FR-117 decision target selects an inherited member', (c) => { c.provenance.decisions[0].target = '/entities/0/toString'; }, 'NSC-R17', '/provenance/decisions/0/target'],
    ['FR-301 no recorded digest', (c) => { delete c.provenance.contractSha256; }, 'NSC-A01', '/provenance', false],
    ['FR-306 artifact without sha256', (c) => { delete c.source.artifacts[0].sha256; }, 'NSC-A06', '/source/artifacts/0'],
  ];
  for (const [why, edit, code, path, rehash = true] of NEG) {
    const c = fixture(J);
    edit(c);
    if (rehash) c.provenance.contractSha256 = contractDigest(c);
    const snapshot = JSON.stringify(c);
    let d, err = null;
    try { d = run(c); } catch (e) { err = e; }
    assert(err === null && Array.isArray(d), `${why}: checkProvenance returns an array without throwing`);
    if (!Array.isArray(d)) continue;
    assert(JSON.stringify(pairs(d)) === JSON.stringify([code + ' ' + path]), `${why}: exactly ${code} at ${path}; got ${JSON.stringify(pairs(d))}`);
    const x = d.find((y) => y.code === code) || {};
    assert(x.class === CLASS[code[4]] && x.level === 2 && typeof x.message === 'string' && x.message.length > 0,
      `${why}: class ${CLASS[code[4]]}, level 2, a message`);
    assert(JSON.stringify(c) === snapshot, `§2 P4: ${why}: the contract is not modified`);
  }

  // FR-116 compares case-insensitively; FR-117 accepts the empty pointer (the whole contract)
  const up = fixture(J); up.provenance.contractSha256 = up.provenance.contractSha256.toUpperCase();
  assert(run(up).length === 0, '§5.2 FR-116: an uppercase recorded digest matches');
  const whole = fixture(J); whole.provenance.decisions[0].target = ''; whole.provenance.contractSha256 = contractDigest(whole);
  assert(run(whole).length === 0, '§13.1 FR-117: the target "" resolves to the whole contract');
}

// v0.3.2 §8: this module imports resolvePointer and has no pointer walk of its own (comments removed before checking)
if (existsSync(fileURLToPath(SRC))) {
  const code = readFileSync(SRC, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\])\/\/.*$/gm, '$1');
  assert(/import\s*\{[^}]*\bresolvePointer\b[^}]*\}\s*from\s*['"]\.\/pointer\.mjs['"]/.test(code), '§8: rules-provenance imports resolvePointer from ./pointer.mjs');
  assert(/\bresolvePointer\s*\(/.test(code), '§8 FR-117: rules-provenance calls resolvePointer');
  assert(!/~[01]/.test(code) && !/\.split\(\s*['"]\/['"]\s*\)/.test(code), '§8: rules-provenance contains no pointer walk of its own');
}
