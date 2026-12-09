import { NSCValidator } from '../src/nsc-validator.mjs';
import { toViewModel } from './view-model.mjs';

const FIXTURES = ['jira.clean.json', 'tabular.clean.json', 'jira.default.json', 'jira.placeholder.json'];
const FIXTURE_DIR = 'test/fixtures/';

const byId = (id) => document.getElementById(id);

function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function clearChildren(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}

function render(vm) {
  const result = byId('result');
  clearChildren(result);

  const verdict = document.createElement('div');
  verdict.id = 'verdict';
  verdict.setAttribute('data-verdict', vm.verdictKey);
  verdict.textContent = vm.verdict;
  result.appendChild(verdict);

  const info = document.createElement('div');
  info.className = 'info';
  info.innerHTML =
    '<div>Readiness: ' + escapeHtml(JSON.stringify(vm.readiness)) + '</div>' +
    '<div>Level reached: ' + escapeHtml(String(vm.levelReached)) + '</div>' +
    '<div>Errors: ' + escapeHtml(String(vm.summary.errors)) +
    ', Blockers: ' + escapeHtml(String(vm.summary.blockers)) +
    ', Advisories: ' + escapeHtml(String(vm.summary.advisories)) + '</div>' +
    '<div>computedSha256: ' + escapeHtml(String(vm.computedSha256)) + '</div>' +
    '<div>Validator: ' + escapeHtml(String(vm.versions.validator)) +
    ' / Build: ' + escapeHtml(String(vm.versions.build)) +
    ' / Schema: ' + escapeHtml(String(vm.versions.schemaVersion)) + '</div>';
  result.appendChild(info);

  const diag = document.createElement('div');
  diag.id = 'diagnostics';
  if (vm.rows.length === 0) {
    diag.textContent = 'No diagnostics';
  } else {
    const table = document.createElement('table');
    const thead = document.createElement('thead');
    const htr = document.createElement('tr');
    for (const h of ['code', 'class', 'path', 'message']) {
      const th = document.createElement('th');
      th.textContent = h;
      htr.appendChild(th);
    }
    thead.appendChild(htr);
    table.appendChild(thead);
    const tbody = document.createElement('tbody');
    for (const row of vm.rows) {
      const tr = document.createElement('tr');
      for (const cell of row) {
        const td = document.createElement('td');
        td.textContent = String(cell);
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    diag.appendChild(table);
  }
  result.appendChild(diag);

  byId('raw-report').textContent = vm.raw;
}

function validate() {
  const text = byId('contract-input').value;
  const maxLevel = Number(byId('max-level').value);
  const report = NSCValidator.validate(text, { maxLevel });
  render(toViewModel(report));
}

async function loadFixture(name) {
  const path = FIXTURE_DIR + name;
  try {
    const res = await fetch(path);
    if (!res.ok) throw new Error('bad status');
    const text = await res.text();
    const pretty = JSON.stringify(JSON.parse(text), null, 2);
    byId('contract-input').value = pretty;
    validate();
  } catch (e) {
    byId('result').textContent = 'Could not load ' + path;
  }
}

function readChosenFile(file) {
  const reader = new FileReader();
  reader.onload = () => {
    byId('contract-input').value = String(reader.result);
  };
  reader.readAsText(file);
}

async function copyReport() {
  const btn = byId('copy-report');
  const text = byId('raw-report').textContent || '';
  try {
    await navigator.clipboard.writeText(text);
    const prev = btn.textContent;
    btn.textContent = 'Copied';
    setTimeout(() => { btn.textContent = prev; }, 2000);
  } catch (e) {
    btn.textContent = 'Copy failed';
  }
}

function init() {
  byId('validate-button').addEventListener('click', validate);
  byId('contract-file').addEventListener('change', (ev) => {
    const f = ev.target.files && ev.target.files[0];
    if (f) readChosenFile(f);
  });
  byId('copy-report').addEventListener('click', copyReport);
  for (const name of FIXTURES) {
    const btn = document.querySelector('[data-fixture="' + name + '"]');
    if (btn) btn.addEventListener('click', () => loadFixture(name));
  }
}

init();
