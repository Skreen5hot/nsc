import { NSCValidator } from '../src/nsc-validator.mjs';
import { toViewModel } from './view-model.mjs';

const FIXTURES = [
  'test/fixtures/jira.clean.json',
  'test/fixtures/jira.default.json',
  'test/fixtures/jira.placeholder.json',
  'test/fixtures/tabular.clean.json',
];

function byId(id) { return document.getElementById(id); }

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => (
    c === '&' ? '&amp;' :
    c === '<' ? '&lt;' :
    c === '>' ? '&gt;' :
    c === '"' ? '&quot;' : '&#39;'
  ));
}

function renderTable(rows) {
  if (!rows || rows.length === 0) return '<p>No diagnostics</p>';
  const body = rows.map(([code, cls, path, msg]) =>
    '<tr><td>' + escapeHtml(code) + '</td><td>' + escapeHtml(cls) +
    '</td><td>' + escapeHtml(path) + '</td><td>' + escapeHtml(msg) + '</td></tr>'
  ).join('');
  return '<table><thead><tr><th>code</th><th>class</th><th>path</th><th>message</th></tr></thead><tbody>' + body + '</tbody></table>';
}

function render(vm) {
  const readinessText = vm.readiness && vm.readiness.status ? vm.readiness.status : '';
  const parts = [
    '<p><strong>' + escapeHtml(vm.verdict) + '</strong></p>',
    '<p>readiness: ' + escapeHtml(String(readinessText)) + '</p>',
    '<p>levelReached: ' + escapeHtml(String(vm.levelReached)) + '</p>',
    '<p>summary: errors=' + vm.summary.errors + ', blockers=' + vm.summary.blockers + ', advisories=' + vm.summary.advisories + '</p>',
    '<p>computedSha256: ' + escapeHtml(String(vm.computedSha256 == null ? '' : vm.computedSha256)) + '</p>',
    '<p>validator=' + escapeHtml(String(vm.versions.validator)) +
      ' build=' + escapeHtml(String(vm.versions.build)) +
      ' schemaVersion=' + escapeHtml(String(vm.versions.schemaVersion)) + '</p>',
  ];
  byId('result').innerHTML = parts.join('\n') + renderTable(vm.rows);
  byId('raw-report').textContent = vm.raw;
}

function runValidation() {
  const text = byId('contract-input').value;
  const maxLevel = Number(byId('max-level').value);
  const report = NSCValidator.validate(text, { maxLevel });
  render(toViewModel(report));
}

function wireFileInput() {
  byId('contract-file').addEventListener('change', (ev) => {
    const file = ev.target.files && ev.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { byId('contract-input').value = String(reader.result); };
    reader.readAsText(file);
  });
}

function wireCopyButton() {
  byId('copy-report').addEventListener('click', async () => {
    const text = byId('raw-report').textContent || '';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try { await navigator.clipboard.writeText(text); } catch (_e) { /* ignore */ }
    }
  });
}

function wireFixtureButtons() {
  const host = byId('fixture-buttons');
  if (!host) return;
  for (const path of FIXTURES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'Load ' + path.split('/').pop();
    btn.addEventListener('click', async () => {
      const res = await fetch(path);
      const body = await res.text();
      byId('contract-input').value = body;
    });
    host.appendChild(btn);
  }
}

function init() {
  byId('validate-button').addEventListener('click', runValidation);
  wireFileInput();
  wireCopyButton();
  wireFixtureButtons();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
