// Pinned test for module `playground` (index.html, playground/view-model.mjs, playground/main.mjs).
// Covers: §10 FR-401 to FR-408. The pure view model is exercised directly; index.html is checked for each
// element id §10 names; main.mjs is checked by reading its text, since tests have no DOM.
// Skips until playground/view-model.mjs exists.
import { assert } from './_assert.mjs';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const VM = new URL('../playground/view-model.mjs', import.meta.url);

if (existsSync(fileURLToPath(VM))) {
  const { toViewModel } = await import(VM.href);
  const { NSCValidator: V } = await import(new URL('../src/nsc-validator.mjs', import.meta.url).href);
  const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
  const fixtureText = (n) => readFileSync(new URL('./fixtures/' + n, import.meta.url), 'utf8');
  const thrower = new Proxy({}, { get() { throw new Error('trap'); }, getOwnPropertyDescriptor() { throw new Error('trap'); },
    ownKeys() { throw new Error('trap'); }, getPrototypeOf() { throw new Error('trap'); }, has() { throw new Error('trap'); } });

  // FR-406 verdict line, one report per case
  const cases = [
    ['VALID, READY', V.validate(fixtureText('jira.clean.json'))],
    ['VALID, READY', V.validate(fixtureText('jira.default.json'))],
    ['VALID, BLOCKED', V.validate(fixtureText('jira.placeholder.json'))],
    ['INVALID', V.validate('{"not":"a contract"}')],
    ['INVALID', V.validate('[]')],
    ['VALID (not fully assessed)', V.validate(fixtureText('jira.clean.json'), { maxLevel: 1 })],
    ['ASSESSMENT FAILED', V.validate(thrower)],
  ];
  for (const [verdict, report] of cases) {
    const before = JSON.stringify(report);
    const label = `§10 FR-406: ${verdict}`;
    let vm = null;
    try { vm = toViewModel(report); } catch (e) { vm = null; }
    assert(vm !== null && typeof vm === 'object', `${label}: toViewModel returns an object without throwing`);
    if (!vm) continue;
    assert(vm.verdict === verdict, `${label}: verdict line (got ${JSON.stringify(vm.verdict)})`);
    // §10: the view-model members
    for (const k of ['verdict', 'readiness', 'levelReached', 'summary', 'computedSha256', 'versions', 'rows', 'raw']) {
      assert(k in vm, `§10: ${verdict}: the view model has member ${k}`);
    }
    // FR-405: readiness, levelReached, summary counts, computedSha256, versions
    assert(JSON.stringify(vm.readiness).includes(report.readiness.status), `§10 FR-405: ${verdict}: readiness shows ${report.readiness.status}`);
    assert(vm.levelReached === report.levelReached, `§10 FR-405: ${verdict}: levelReached`);
    assert(vm.summary && vm.summary.errors === report.summary.errors && vm.summary.blockers === report.summary.blockers &&
      vm.summary.advisories === report.summary.advisories, `§10 FR-405: ${verdict}: summary carries errors, blockers and advisories`);
    assert(vm.computedSha256 === report.computedSha256, `§10 FR-405: ${verdict}: computedSha256`);
    const versions = JSON.stringify(vm.versions);
    assert(versions.includes(report.validator) && versions.includes(report.build) && versions.includes(report.schemaVersion),
      `§10 FR-405: ${verdict}: versions show validator, build and schemaVersion`);
    // FR-407: rows of [code, class, path, message] in report order
    assert(JSON.stringify(vm.rows) === JSON.stringify(report.diagnostics.map((d) => [d.code, d.class, d.path, d.message])),
      `§10 FR-407: ${verdict}: rows are [code, class, path, message] in report order`);
    // FR-408: raw is the serialized report
    assert(vm.raw === V.serializeReport(report), `§10 FR-408: ${verdict}: raw is serializeReport(report)`);
    assert(JSON.stringify(report) === before, `§10: ${verdict}: toViewModel does not modify the report`);
  }

  // Scope (§10, §9.2): the spec has the tests exercise the pure view model and check index.html for each id.
  // How the page behaves in a browser is inspected by a person; Node has no DOM. The checks below read
  // source text with comments removed, so a comment can neither satisfy nor fail them.
  const stripJs = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\])\/\/.*$/gm, '$1');
  const stripHtml = (s) => s.replace(/<!--[\s\S]*?-->/g, '');

  // §10: view-model.mjs has no DOM, network or storage access
  const vmText = read('playground/view-model.mjs');
  const vmCode = stripJs(vmText);
  assert(!/\b(document|window|navigator|localStorage|sessionStorage|indexedDB|fetch|XMLHttpRequest)\b/.test(vmCode),
    '§10: view-model.mjs does not touch the DOM, the network or storage');

  // FR-401, FR-402, FR-404, FR-407, FR-408: index.html loads main.mjs as a module and has every named id
  const html = stripHtml(existsSync(fileURLToPath(new URL('../index.html', import.meta.url))) ? read('index.html') : '');
  assert(html.length > 0, '§10 FR-401: index.html exists at the repository root');
  const scripts = html.match(/<script\b[^>]*>/gi) || [];
  assert(scripts.some((s) => /type\s*=\s*["']module["']/i.test(s) && /src\s*=\s*["'](\.\/)?playground\/main\.mjs["']/i.test(s)),
    '§10 FR-401: index.html loads playground/main.mjs as a module script');
  for (const id of ['contract-input', 'contract-file', 'max-level', 'validate-button', 'result', 'raw-report', 'copy-report']) {
    assert(new RegExp(`id\\s*=\\s*["']${id}["']`).test(html), `§10: index.html contains id "${id}"`);
  }
  assert(/<textarea\b[^>]*id\s*=\s*["']contract-input["']/i.test(html), '§10 FR-402: contract-input is a text area');
  assert(/<input\b[^>]*type\s*=\s*["']file["'][^>]*id\s*=\s*["']contract-file["']|<input\b[^>]*id\s*=\s*["']contract-file["'][^>]*type\s*=\s*["']file["']/i.test(html),
    '§10 FR-402: contract-file is a file input');
  assert(/<select\b[^>]*id\s*=\s*["']max-level["']/i.test(html), '§10 FR-402: max-level is a select');
  // FR-402: options written in the HTML must be exactly 0, 1 and 2. Options built by script, and the default
  // of 2 however it is set, are checked by hand in the browser (README, "Manual browser check").
  const sel = (html.match(/<select\b[^>]*id\s*=\s*["']max-level["'][^>]*>([\s\S]*?)<\/select>/i) || [])[1] || '';
  const options = [...sel.matchAll(/<option\b([^>]*)>([^<]*)/gi)].map(([, attrs, label]) =>
    ((attrs.match(/value\s*=\s*["']?([^"'\s>]*)/i) || [])[1] ?? label).trim());
  if (options.length > 0) {
    assert(JSON.stringify([...options].sort()) === JSON.stringify(['0', '1', '2']), '§10 FR-402: max-level options in the HTML are exactly 0, 1 and 2');
  }
  assert(/<pre\b[^>]*id\s*=\s*["']raw-report["']/i.test(html), '§10 FR-408: raw-report is a <pre>');
  assert(!/<script\b[^>]*src\s*=\s*["']https?:/i.test(html) && !/<link\b[^>]*href\s*=\s*["']https?:/i.test(html), '§10: no network resources');

  // FR-402 to FR-408: main.mjs wires the page (its code, comments removed; tests have no DOM)
  const MAIN = new URL('../playground/main.mjs', import.meta.url);
  const code = stripJs(existsSync(fileURLToPath(MAIN)) ? read('playground/main.mjs') : '');
  assert(code.trim().length > 0, '§10: playground/main.mjs exists and has code');
  assert(/(import|from)\s*\(?\s*["'][^"']*src\/nsc-validator\.mjs["']/.test(code), '§10 FR-404: main.mjs imports src/nsc-validator.mjs');
  assert(/(import|from)\s*\(?\s*["'][^"']*view-model\.mjs["']/.test(code) && /\btoViewModel\b/.test(code),
    '§10: main.mjs renders through toViewModel from view-model.mjs');
  for (const id of ['contract-input', 'contract-file', 'max-level', 'validate-button', 'result', 'raw-report', 'copy-report']) {
    assert(code.includes(id), `§10 FR-402 to FR-408: main.mjs uses the element "${id}"`);
  }
  assert(/\bfetch\s*\(/.test(code), '§10 FR-403: main.mjs loads fixtures with fetch');
  for (const f of ['jira.clean.json', 'tabular.clean.json', 'jira.default.json', 'jira.placeholder.json']) {
    assert(code.includes(f) || html.includes(f), `§10 FR-403: the page can load fixture ${f}`);
  }
  assert(/\bclipboard\b/.test(code), '§10 FR-408: copy-report copies to the clipboard');
  assert(!/(fetch\s*\(|import\s*\(?|from)\s*["'`]https?:/.test(code), '§10 FR-403: main.mjs fetches and imports nothing by absolute URL');
  assert(!/\b(localStorage|sessionStorage|indexedDB|document\.cookie)\b/.test(code), '§10: the page uses no storage');
  assert(code.includes('No diagnostics') || html.includes('No diagnostics') || vmCode.includes('No diagnostics'),
    '§10 FR-407: an empty list shows "No diagnostics"');
}
