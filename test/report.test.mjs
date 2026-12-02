// Pinned test for module `report` (src/report.mjs).
// Covers: §6.2 the fault report, §6.4 serializeReport is RFC 8785 canonical JSON. buildReport(parts) is
// exercised through the nsc-validator acceptance tests, since its parts shape is internal.
// Skips until the module exists.
import { assert } from './_assert.mjs';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC = new URL('../src/report.mjs', import.meta.url);

if (existsSync(fileURLToPath(SRC))) {
  const { faultReport, serializeReport, buildReport } = await import(SRC.href);
  const canon = (v) => v === null || typeof v !== 'object' ? JSON.stringify(v)
    : Array.isArray(v) ? '[' + v.map(canon).join(',') + ']'
      : '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
  const MEMBERS = 'assessment,build,computedSha256,contractId,diagnostics,levelReached,options,readiness,schemaSha256,schemaVersion,summary,validator,valid';

  assert(typeof buildReport === 'function', '§8: report exports buildReport');

  // §6.2 the NSC-S99 report
  for (const [maxLevel, level] of [[2, 0], [2, 1], [2, 2], [0, 0], [1, 1]]) {
    const r = faultReport(maxLevel, level);
    const label = `§6.2 FR-99: faultReport(${maxLevel}, ${level})`;
    assert(Object.keys(r).sort().join(',') === MEMBERS.split(',').sort().join(','), `${label} has exactly the §6.1 members`);
    assert(r.validator === 'nsc-val/0.3' && r.schemaVersion === '1.0-draft.3' &&
      r.schemaSha256 === '59ff1b52a884a9f35e9b2e0bd73981f8ee079c5fea2cb05c3a74daad3d25663b', `${label}: version identifiers (§3.3)`);
    assert(typeof r.build === 'string' && r.build.length > 0, `${label}: build is a non-empty string`);
    assert(r.options && r.options.maxLevel === maxLevel && Object.keys(r.options).join(',') === 'maxLevel', `${label}: options echo maxLevel`);
    assert(r.assessment === 'failed' && r.valid === false, `${label}: assessment failed, not valid`);
    assert(r.readiness && r.readiness.profile === 'nsc-exec/1' && r.readiness.status === 'not-assessed', `${label}: readiness not-assessed`);
    assert(r.computedSha256 === null && r.contractId === null, `${label}: computedSha256 and contractId are null`);
    assert(r.summary && r.summary.errors === 0 && r.summary.blockers === 0 && r.summary.advisories === 0, `${label}: all summary counts 0`);
    assert(r.levelReached === level, `${label}: levelReached is the level reached`);
    assert(Array.isArray(r.diagnostics) && r.diagnostics.length === 1, `${label}: exactly one diagnostic`);
    const d = r.diagnostics[0] || {};
    assert(d.code === 'NSC-S99' && d.class === 'fault' && d.path === '' && d.level === r.levelReached,
      `${label}: the diagnostic is NSC-S99, class fault, at "", level = levelReached`);
    assert(typeof d.message === 'string' && d.message.length > 0, `${label}: the diagnostic has a message`);
  }

  // §6.4 serializeReport is the canonical JSON of the report
  const r = faultReport(2, 0);
  const s = serializeReport(r);
  assert(typeof s === 'string' && s === canon(r), '§6.4: serializeReport(report) is the RFC 8785 canonical form');
  const reordered = Object.fromEntries(Object.entries(r).reverse());
  assert(serializeReport(reordered) === s, '§6.4: member order of the report object does not change the serialization');
  assert(serializeReport(faultReport(2, 0)) === s, '§6.4: the same inputs give the same serialization');
}
