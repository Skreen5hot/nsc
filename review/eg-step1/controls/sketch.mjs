// A REFERENCE SKETCH, not an executor. It runs the step-1 controls over the supplied source data by NSC-VAL v0.3
// Annex B as written (B.2 locators, B.3 normalization, B.4 absence, B.7 identity I-1 to I-9, references, I-16),
// so that the controls' outcomes can be set beside Evidence Graph's expected tables.
//
// Where Annex B is silent the sketch makes an ASSUMPTION, printed with the output. These are open points, not
// rulings:
//   S1  `split` keeps empty elements (ECMAScript String.prototype.split with a literal separator).
//   S2  `regex-extract` yields the whole first match (the controls' patterns have no capture group); no match is
//       reported as NO-MATCH, an outcome Annex B does not define.
//   S3  A provisional identifier is shown as "<collection>@<JSON Pointer of the match>" (its serialization is N1).
// It handles only the locator forms the controls use: `$.name`, `$.a.b[*]`.
// Usage: node review/eg-step1/controls/sketch.mjs > review/eg-step1/controls/sketch.out.md
import { readFileSync } from 'node:fs';

const here = (f) => new URL(f, import.meta.url);
const NO_OBS = Symbol('no-observation');

function select(root, expr) { // -> [{ node, pointer }]
  const steps = expr.replace(/^\$\.?/, '').split('.').filter(Boolean);
  let cur = [{ node: root, pointer: '' }];
  for (const s of steps) {
    const m = /^(.+?)(\[\*\])?$/.exec(s);
    cur = cur.flatMap(({ node, pointer }) => {
      if (node === null || typeof node !== 'object' || Array.isArray(node) || !Object.hasOwn(node, m[1])) return [];
      const v = node[m[1]], p = `${pointer}/${m[1]}`;
      if (!m[2]) return [{ node: v, pointer: p }];
      return Array.isArray(v) ? v.map((x, i) => ({ node: x, pointer: `${p}/${i}` })) : [];
    });
  }
  return cur;
}

function applyOp(op, v) {
  if (Array.isArray(v)) return v.map((x) => applyOp(op, x)); // a scalar operation over a list applies to each element
  switch (op.operation) {
    case 'split': return v.split(op.separator);                                  // S1
    case 'regex-extract': { const m = new RegExp(op.pattern, 'u').exec(v); return m ? m[0] : 'NO-MATCH'; } // S2
    default: throw new Error(`sketch does not implement ${op.operation}`);
  }
}

function outcome(attr, record) { // -> NO_OBS | { none: true } | { values: [...] }
  const hit = select(record, attr.source.locator.expression);
  const raw = hit.length ? hit[0].node : undefined;
  const kind = raw === undefined ? 'missing' : raw === null ? 'null' : raw === '' ? 'emptyString' : Array.isArray(raw) && !raw.length ? 'emptyArray' : null;
  if (kind) {
    const action = attr.absence[kind];
    if (action === 'no-observation') return NO_OBS;
    if (action === 'no-value') return { none: true };
    throw new Error(`sketch does not implement absence action ${action}`);
  }
  let v = raw;
  for (const op of attr.normalization ?? []) v = applyOp(op, v);
  return { values: Array.isArray(v) ? v : [v] };
}

const show = (o) => o === NO_OBS ? '(no observation)' : o.none ? '(no value)' : o.values.map((x) => JSON.stringify(x)).join(', ');
const same = (a, b) => a === NO_OBS || b === NO_OBS || JSON.stringify(a) === JSON.stringify(b); // I-6, I-7 (strings only)

function run(name, sourceFile) {
  const c = JSON.parse(readFileSync(here(`${name}.contract.json`), 'utf8'));
  const data = JSON.parse(readFileSync(here(`../scenarios/${sourceFile}`), 'utf8'));
  const ent = Object.fromEntries(c.entities.map((e) => [e.id, e]));
  const obs = {}, rejected = [];
  for (const col of c.collections) {
    const e = ent[col.entity];
    for (const { node, pointer } of select(data, col.locator.expression)) {
      const outs = Object.fromEntries(e.attributes.map((a) => [a.id, outcome(a, node)]));
      const bad = e.attributes.find((a) => a.value.cardinality.min >= 1 && (outs[a.id] === NO_OBS || outs[a.id].none));
      if (bad) { rejected.push(`${col.id}@${pointer} (${bad.name}: ${show(outs[bad.id])})`); continue; }
      const id = e.identity.strategy === 'provisional' ? `${col.id}@${pointer}` : outs[e.identity.components[0]].values[0];
      (obs[e.id] ??= []).push({ id, where: `${col.id}@${pointer}`, outs });
    }
  }
  console.log(`\n## ${name} over ${sourceFile}\n`);
  console.log(`Rejected matches (quarantine): ${rejected.length ? rejected.join('; ') : 'none'}\n`);
  console.log('| Entity | Identifier | Observations | Collision (attributes in disagreement) |\n|---|---|---|---|');
  const records = {};
  for (const e of c.entities) {
    const groups = new Map();
    for (const o of obs[e.id] ?? []) groups.set(o.id, [...(groups.get(o.id) ?? []), o]);
    records[e.id] = groups;
    for (const [id, os] of groups) {
      const dis = e.attributes.filter((a) => os.some((x) => os.some((y) => !same(x.outs[a.id], y.outs[a.id])))).map((a) => a.name);
      console.log(`| ${e.name} | \`${JSON.stringify(id)}\` | ${os.map((o) => o.where).join(', ')} | ${dis.length ? dis.join(', ') : '-'} |`);
    }
  }
  console.log('\n| Owner observation | Attribute | Position | Value | Status |\n|---|---|---|---|---|');
  for (const e of c.entities) for (const a of e.attributes) {
    if (a.value.kind !== 'reference' && !(a.value.cardinality.max === '*')) continue;
    for (const o of obs[e.id] ?? []) {
      const out = o.outs[a.id];
      if (out === NO_OBS || out.none) { console.log(`| ${o.where} | ${a.name} | - | - | ${a.value.kind === 'reference' ? 'absent' : 'no value'} ${show(out)} |`); continue; }
      out.values.forEach((v, i) => {
        const status = a.value.kind !== 'reference' ? 'string (not a reference)' : records[a.value.targetEntity].has(v) ? 'resolved' : 'UNRESOLVED';
        console.log(`| ${o.where} | ${a.name} | ${i} | \`${JSON.stringify(v)}\` | ${status} |`);
      });
    }
  }
}

console.log('# Step-1 reference sketch output\n\nAssumptions where Annex B is silent: S1 split keeps empty elements; S2 regex-extract yields the whole first match; S3 provisional identifiers shown as collection@pointer. See the header of sketch.mjs.');
run('A1', 'A.source.json');
run('B1', 'B.source.json');
