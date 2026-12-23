// Pinned test for module `cli` (cli/nsc-validate.mjs).
// Covers: §7.2 FR-501 output, FR-502 exit codes, FR-503 --max-level and --pretty, FR-504 --target. Runs the script with the
// same Node binary that runs the tests. Exit code 3 (assessment failed) cannot be produced from a file and
// is not exercised. Skips until the script and src/nsc-validator.mjs both exist (a rebuild may remove the
// validator while the script remains). Temporary files go to the OS temp directory, never fixtures.
import { assert } from './_assert.mjs';
import { existsSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CLI = fileURLToPath(new URL('../cli/nsc-validate.mjs', import.meta.url));
const SRC = new URL('../src/nsc-validator.mjs', import.meta.url);

// §9.4: wait until nsc-validator and every module it imports, directly or not, exists, so that this test never
// blocks the build of a module that comes earlier in the plan.
const NEEDS = ['types', 'strict-json', 'admission', 'schema-check', 'contract-index', 'rules-reference', 'rules-value',
  'locator-grammar', 'normalization', 'rules-provenance', 'jcs', 'pointer', 'report'].map((m) => new URL(`../src/${m}.mjs`, import.meta.url));
const READY = [SRC, ...NEEDS].every((u) => existsSync(fileURLToPath(u)));

if (existsSync(CLI) && READY) {
  const { NSCValidator: V } = await import(SRC.href);
  const fx = (n) => fileURLToPath(new URL('./fixtures/' + n, import.meta.url));
  const parse = (t) => { try { return JSON.parse(t); } catch { return {}; } };
  const bytesOf = (f) => new Uint8Array(readFileSync(f));
  const run = (...args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', timeout: 30000 });
  const tmp = mkdtempSync(join(tmpdir(), 'nsc-cli-'));
  try {
    // FR-501: prints serializeReport(report) and a newline; FR-502: 0 when valid and ready
    const clean = run(fx('jira.clean.json'));
    const expectClean = V.serializeReport(V.validate(bytesOf(fx('jira.clean.json'))));
    assert(clean.status === 0, `§7.2 FR-502: a valid, ready contract exits 0 (got ${clean.status}; stderr ${clean.stderr})`);
    assert(clean.stdout === expectClean + '\n', '§7.2 FR-501: stdout is serializeReport(report) followed by one newline');

    // FR-502: 2 when valid but blocked
    const blocked = run(fx('jira.placeholder.json'));
    assert(blocked.status === 2, `§7.2 FR-502: a valid but blocked contract exits 2 (got ${blocked.status})`);
    assert(parse(blocked.stdout).readiness?.status === 'blocked', '§7.2 FR-501: the blocked report is printed');

    // FR-502: 0 for a valid, ready contract with advisories
    assert(run(fx('jira.default.json')).status === 0, '§7.2 FR-502: advisories do not change the exit code');

    // FR-502: 1 when invalid (schema violation, and inadmissible bytes)
    const bad = JSON.parse(readFileSync(fx('jira.clean.json'), 'utf8')); delete bad.kind;
    const badFile = join(tmp, 'bad.json'); writeFileSync(badFile, JSON.stringify(bad));
    const invalid = run(badFile);
    assert(invalid.status === 1, `§7.2 FR-502: an invalid contract exits 1 (got ${invalid.status})`);
    assert(parse(invalid.stdout).valid === false, '§7.2 FR-501: the invalid report is printed');
    const junkFile = join(tmp, 'junk.json'); writeFileSync(junkFile, Buffer.from([0x7b, 0xff, 0x7d]));
    const junk = run(junkFile);
    assert(junk.status === 1 && parse(junk.stdout).diagnostics?.[0]?.code === 'NSC-S00', '§7.2 FR-501 FR-502: inadmissible bytes exit 1 with NSC-S00');

    // FR-503: --max-level; a valid contract that was not fully assessed exits 2
    const lvl1 = run(fx('jira.clean.json'), '--max-level', '1');
    const r1 = parse(lvl1.stdout);
    assert(r1.options?.maxLevel === 1 && r1.levelReached === 1 && r1.readiness?.status === 'not-assessed', '§7.2 FR-503: --max-level 1 sets maxLevel');
    assert(lvl1.status === 2, `§7.2 FR-502: valid but not assessed exits 2 (got ${lvl1.status})`);
    const lvl0 = run(fx('jira.clean.json'), '--max-level', '0');
    assert(parse(lvl0.stdout).options?.maxLevel === 0 && lvl0.status === 2, '§7.2 FR-503: --max-level 0');
    assert(lvl1.stdout === V.serializeReport(V.validate(bytesOf(fx('jira.clean.json')), { maxLevel: 1 })) + '\n',
      '§7.2 FR-501 FR-503: the --max-level report matches the library');

    // FR-503: --pretty prints indented JSON of the same report
    const pretty = run(fx('jira.clean.json'), '--pretty');
    assert(pretty.status === 0, '§7.2 FR-503: --pretty keeps the exit code');
    assert(/\r?\n[ \t]+\S/.test(pretty.stdout) && pretty.stdout !== expectClean + '\n', '§7.2 FR-503: --pretty output is indented (spaces or tabs), not canonical');
    // member order is not fixed for --pretty, so compare through the canonical form
    assert(V.serializeReport(parse(pretty.stdout)) === expectClean, '§7.2 FR-503: --pretty prints the same report');

    // FR-504: --target <file>, any number of times, read as bytes and passed in targets in the order given
    const lib = JSON.parse(readFileSync(fx('eg.library.json'), 'utf8'));
    lib.entities[0].attributes[2].value.targetEntity = { contract: { contractId: 'nsc:eg:roster', sha256: 'c327ffd4c88573815a8434b56cd67b85a0e2d82a560e1411a133563e405182da' }, entity: 'ent:group' };
    lib.provenance.contractSha256 = V.hash(lib);
    const libFile = join(tmp, 'library-external.json'); writeFileSync(libFile, JSON.stringify(lib));
    const noTarget = run(libFile);
    assert(noTarget.status === 2 && parse(noTarget.stdout).diagnostics?.some((d) => d.code === 'NSC-X08'), `§7.2 FR-504: without --target the reference is blocked by NSC-X08 (exit ${noTarget.status})`);
    const other = JSON.parse(readFileSync(fx('eg.roster.json'), 'utf8')); other.label = 'changed';
    const otherFile = join(tmp, 'roster-other.json'); writeFileSync(otherFile, JSON.stringify(other));
    const withTarget = run(libFile, '--target', fx('eg.roster.json'));
    assert(withTarget.status === 0, `§7.2 FR-504: with the pinned target the contract is ready, exit 0 (got ${withTarget.status}; stderr ${withTarget.stderr})`);
    assert(withTarget.stdout === V.serializeReport(V.validate(bytesOf(libFile), { targets: [bytesOf(fx('eg.roster.json'))] })) + '\n',
      '§7.2 FR-504: the --target report matches the library given the target bytes');
    const two = run(libFile, '--target', otherFile, '--target', fx('eg.roster.json'), '--max-level', '2');
    assert(two.status === 0 && parse(two.stdout).options?.targets?.length === 2, '§7.2 FR-504: --target may be given more than once');
    assert(two.stdout === V.serializeReport(V.validate(bytesOf(libFile), { maxLevel: 2, targets: [bytesOf(otherFile), bytesOf(fx('eg.roster.json'))] })) + '\n',
      '§7.2 FR-504: several targets are passed in the order given');
    const lost = run(libFile, '--target', join(tmp, 'no-such-target.json'));
    assert(lost.status === 64 && lost.stdout === '' && lost.stderr.trim().length > 0 && lost.stderr.trim().split('\n').length === 1,
      `§7.2 FR-504: an unreadable --target file exits 64 with a one-line message and no report (got ${lost.status})`);

    // FR-502: 64 when no file is given or it cannot be read, with a one-line message on stderr
    for (const [why, args] of [['no file argument', []], ['a missing file', [join(tmp, 'does-not-exist.json')]]]) {
      const r = run(...args);
      assert(r.status === 64, `§7.2 FR-502: ${why} exits 64 (got ${r.status})`);
      const lines = r.stderr.trim().split('\n');
      assert(r.stderr.trim().length > 0 && lines.length === 1, `§7.2 FR-502: ${why} writes a one-line message to stderr`);
      assert(r.stdout === '', `§7.2 FR-502: ${why} prints no report`);
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}
