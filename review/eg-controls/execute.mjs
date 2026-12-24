// A reference execution of the shared positive controls, written from NSC-VAL v0.4 §13 (D24 to D42), for the
// members these two controls use and no others. It is review tooling, not part of the validator, and it refuses
// any member it does not implement rather than guess.
//
// It reads a control and its source data and writes expected-<scenario>.json: records, rejected matches, empty
// parent values that give no parts (I-17), references, holes (D41), collision warnings and the I-11 counts.
//
// Usage: node review/eg-controls/execute.mjs A|B
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const S = process.argv[2];
if (S !== 'A' && S !== 'B') throw new Error('usage: execute.mjs A|B');
const here = (f) => new URL(f, import.meta.url);
const contractBytes = readFileSync(here(`${S}.contract.json`));
const C = JSON.parse(contractBytes);
const dataFile = new URL(`../eg-step1/scenarios/${S}.source.json`, import.meta.url);
const dataBytes = readFileSync(dataFile);
const DATA = JSON.parse(dataBytes);
const sha = (b) => createHash('sha256').update(b).digest('hex');
const ART = C.source.artifacts[0];
if (C.source.artifacts.length !== 1 || ART.sha256 !== sha(dataBytes)) throw new Error('the control must name exactly its source data, by digest');

const refuse = (what) => { throw new Error(`not implemented by this reference execution: ${what}`); };
if (C.normalization) refuse('contract defaults');
for (const col of C.collections) if (col.recordClassification) refuse('record classification');

// ---- locators ---------------------------------------------------------------------------------------------------
const esc = (k) => String(k).replace(/~/g, '~0').replace(/\//g, '~1');
// jsonpath: $ followed by .name and [*] segments only. Returns [{ value, pointer }] relative to root.
function jsonpath(root, expr) {
  if (!expr.startsWith('$')) refuse(`jsonpath ${expr}`);
  const segs = expr.slice(1).match(/\.[A-Za-z_][A-Za-z0-9_]*|\[\*\]/g) || [];
  if (segs.join('') !== expr.slice(1)) refuse(`jsonpath ${expr}`);
  let cur = [{ value: root, pointer: '' }];
  for (const s of segs) {
    const next = [];
    for (const { value, pointer } of cur) {
      if (s === '[*]') { if (Array.isArray(value)) value.forEach((v, i) => next.push({ value: v, pointer: `${pointer}/${i}` })); }
      else { const k = s.slice(1); if (value && typeof value === 'object' && !Array.isArray(value) && Object.hasOwn(value, k)) next.push({ value: value[k], pointer: `${pointer}/${esc(k)}` }); }
    }
    cur = next;
  }
  return cur;
}
function locate(root, loc) {
  if (loc.language === 'jsonpath') return jsonpath(root, loc.expression);
  if (loc.language === 'json-pointer' && loc.expression === '') return [{ value: root, pointer: '' }];
  return refuse(`locator ${loc.language} ${loc.expression}`);
}

// ---- normalization (D24, D26): values carry the positions of the steps that produce a list ----------------------
function runSteps(steps, value) {
  // value: a scalar. Returns { list: boolean, items: [{ v, chain: [{ step, version, position }] }] }
  let list = false;
  let items = [{ v: value, chain: [] }];
  for (const st of steps || []) {
    if (st.operation === 'split') {
      if (list) refuse('split of a list');
      const out = [];
      for (const it of items) it.v.split(st.separator).forEach((p, i) => out.push({ v: p, chain: [...it.chain, { step: st.id, version: st.version, position: i }] }));
      items = out; list = true;
    } else if (st.operation === 'regex-extract') {
      const re = new RegExp(st.pattern, 'u');
      items = items.map((it) => { const m = re.exec(it.v); return { v: m ? (m.length > 1 ? (m[1] ?? '') : m[0]) : '', chain: it.chain }; });
    } else refuse(`operation ${st.operation}`);
  }
  return { list, items };
}

// ---- absence (§13.4, D25, D38) ----------------------------------------------------------------------------------
const kindOfAbsence = (found) => (found.length === 0 ? 'missing' : found[0].value === null ? 'null'
  : found[0].value === '' ? 'emptyString' : Array.isArray(found[0].value) && found[0].value.length === 0 ? 'emptyArray' : null);

// The outcome of one attribute in one match. Returns one of:
//   { none: true }                      no observation of the attribute (I-5)
//   { reject: reason }                  the match is rejected (error, D38)
//   { noValue: true, absence }          a statement of no value
//   { values: [{ v, chain }], holes: [chain] }
function attributeOutcome(a, root, loc) {
  const found = locate(root, loc);
  if (found.length > 1) refuse(`several values for ${a.id}`);
  const k = kindOfAbsence(found);
  if (k) {
    const act = a.absence[k];
    if (act === 'no-observation') return { none: true };
    if (act === 'no-value') return { noValue: true, absence: k };
    if (act === 'error') return { reject: `${a.id}: ${k} under error` };
    if (act !== 'preserve') refuse(`absence action ${act}`);
  }
  const v = found[0].value;
  if (typeof v !== 'string') refuse(`non-string value of ${a.id}`);
  const { list, items } = runSteps(a.normalization, v);
  if (!list) return { values: items, holes: [] };
  const values = []; const holes = [];
  for (const it of items) {
    if (it.v !== '') { values.push(it); continue; }
    const act = a.absence.emptyString; // D25: the emptyString action applies to each empty element
    if (act === 'preserve') values.push(it);
    else if (act === 'error') return { reject: `${a.id}: empty element under error` };
    else holes.push(it.chain);
  }
  return { values, holes };
}

// ---- matches ----------------------------------------------------------------------------------------------------
const entities = new Map(C.entities.map((e) => [e.id, e]));
const matches = []; // { col, entity, root, location: { artifact, pointer, partChain? }, rootLoc }
const noParts = [];
const byId = new Map(C.collections.map((c) => [c.id, c]));
const ordered = [];
const visit = (c) => { if (ordered.includes(c)) return; if (c.parent) visit(byId.get(c.parent)); ordered.push(c); };
C.collections.forEach(visit);
const matchesOf = new Map();
for (const col of ordered) {
  const out = [];
  if (!col.parent) {
    if (col.artifact !== ART.id) refuse('a second artifact');
    for (const m of locate(DATA, col.locator)) out.push({ col, root: m.value, location: { artifact: ART.id, pointer: m.pointer }, rootPointer: m.pointer });
  } else {
    for (const p of matchesOf.get(col.parent)) {
      const found = locate(p.root, col.locator);
      if (found.length > 1) refuse('several parent values');
      if (kindOfAbsence(found)) { noParts.push({ collection: col.id, parent: p.location, absence: kindOfAbsence(found) }); continue; }
      const { items } = runSteps(col.normalization, found[0].value);
      for (const it of items) {
        if (it.v === '') continue; // I-17: an empty element is not a part
        out.push({ col, root: it.v, location: { ...p.location, partChain: [...(p.location.partChain || []), it.chain] }, rootPointer: p.rootPointer });
      }
    }
  }
  matchesOf.set(col.id, out);
  matches.push(...out);
}

// ---- observations and rejections (I-5, I-18, I-21, I-24) -------------------------------------------------------
const observations = []; const rejected = [];
for (const m of matches) {
  const ent = entities.get(m.col.entity);
  const contributes = m.col.contributes || ent.attributes.map((a) => a.id);
  const outcomes = {}; const reasons = []; const evidence = {};
  for (const a of ent.attributes) {
    if (!contributes.includes(a.id)) continue;
    if (a.value.resolution === 'same-location') { outcomes[a.id] = { sameLocation: true }; continue; }
    const loc = (m.col.locators && m.col.locators[a.id]) || (a.source && a.source.locator);
    if (!loc) refuse(`no locator for ${a.id}`);
    const found = locate(m.root, loc);
    evidence[a.id] = found.length ? found[0].value : { missing: true };
    const o = attributeOutcome(a, m.root, loc);
    if (o.reject) reasons.push(o.reject);
    outcomes[a.id] = o;
  }
  const id = ent.identity;
  let identifier;
  if (id.strategy === 'provisional') identifier = [m.col.id, m.location.artifact, m.location.pointer, ...(m.location.partChain ? [m.location.partChain] : [])];
  else {
    if (id.components.length !== 1) refuse('several components');
    const o = outcomes[id.components[0]];
    const n = o && o.values ? o.values.length : 0;
    if (n !== 1) reasons.push(`${id.components[0]}: the identity component yields ${n === 0 ? 'no value' : 'several values'} (I-21)`);
    else identifier = o.values[0].v;
  }
  if (reasons.length) { rejected.push({ collection: m.col.id, location: m.location, reasons, evidence }); continue; }
  observations.push({ m, entity: ent.id, identifier, outcomes });
}

// ---- records, collisions (I-1, I-6 to I-9, I-12) ----------------------------------------------------------------
const key = (e, i) => JSON.stringify([e, i]);
const records = new Map();
for (const o of observations) {
  const k = key(o.entity, o.identifier);
  if (!records.has(k)) records.set(k, { entity: o.entity, identifier: o.identifier, observations: [] });
  records.get(k).observations.push(o);
}
const stated = (o) => (o.noValue ? { noValue: true } : o.values ? o.values.map((x) => x.v) : null);
const warnings = [];
for (const r of records.values()) {
  const ent = entities.get(r.entity);
  const differ = [];
  for (const a of ent.attributes) {
    if (ent.identity.components.includes(a.id) && ent.identity.strategy !== 'provisional') continue; // I-8
    const seen = new Set();
    for (const o of r.observations) { const x = o.outcomes[a.id]; if (!x || x.none || x.sameLocation) continue; seen.add(JSON.stringify(stated(x))); }
    if (seen.size > 1) differ.push(a.id);
  }
  r.inCollision = differ.length > 0;
  r.differing = differ;
  if (differ.length) {
    if ((ent.identity.collisionPolicy || 'report') !== 'report') refuse('collision policy other than report');
    warnings.push({ code: 'NSC-E01', entity: r.entity, identifier: r.identifier, attributes: differ });
  }
}

// ---- references (I-14, I-16, I-20, D41) -------------------------------------------------------------------------
const references = []; const holes = [];
const obsAtLocation = (colId, pointer) => observations.find((o) => o.m.col.id === colId && o.m.location.pointer === pointer && !o.m.location.partChain);
for (const o of observations) {
  const ent = entities.get(o.entity);
  for (const a of ent.attributes) {
    if (a.value.kind !== 'reference') continue;
    const x = o.outcomes[a.id];
    if (!x || x.none) continue;
    const owner = { entity: o.entity, identifier: o.identifier, location: o.m.location };
    if (x.sameLocation) {
      const target = C.collections.find((c) => c.entity === a.value.targetEntity && !c.parent && c.artifact === o.m.col.artifact
        && c.locator.language === o.m.col.locator.language && c.locator.expression === o.m.col.locator.expression);
      if (!target) refuse('no aligned collection (FR-126)');
      const t = obsAtLocation(target.id, o.m.rootPointer);
      const k = t ? t.identifier : [target.id, ART.id, o.m.rootPointer];
      references.push({ owner, attribute: a.id, key: k, status: t ? 'resolved' : 'unresolved' });
      continue;
    }
    if (x.noValue) { references.push({ owner, attribute: a.id, status: 'absent', absence: x.absence }); continue; }
    for (const h of x.holes) holes.push({ owner, attribute: a.id, chain: h });
    for (const v of x.values) {
      const ok = records.has(key(a.value.targetEntity, v.v));
      references.push({ owner, attribute: a.id, chain: v.chain, key: v.v, status: ok ? 'resolved' : 'unresolved' });
    }
  }
}

// ---- accounting (I-11) ------------------------------------------------------------------------------------------
const perCollection = C.collections.map((c) => {
  const ms = matchesOf.get(c.id).length;
  const obs = observations.filter((o) => o.m.col.id === c.id).length;
  const rej = rejected.filter((r) => r.collection === c.id).length;
  if (ms !== obs + rej) throw new Error(`I-11 does not balance for ${c.id}`);
  return { collection: c.id, matches: ms, observations: obs, transportArtifacts: 0, rejected: rej };
});
const perEntity = C.entities.map((e) => {
  const rs = [...records.values()].filter((r) => r.entity === e.id);
  const obs = observations.filter((o) => o.entity === e.id).length;
  return { entity: e.id, records: rs.length, observations: obs, repeatedObservations: obs - rs.length, recordsInCollision: rs.filter((r) => r.inCollision).length };
});
const count = (s) => references.filter((r) => r.status === s).length;
// An observation's stated outcomes (I-5), attribute by attribute. An attribute with no observation is left out.
// A same-location reference takes no value from the source; its value is under `references`.
function statedOutcomes(o) {
  const out = {};
  for (const [id, x] of Object.entries(o.outcomes)) {
    if (x.none || x.sameLocation) continue;
    out[id] = x.noValue ? { noValue: true } : x.values.map((v) => (v.chain.length ? { value: v.v, chain: v.chain } : { value: v.v }));
  }
  return out;
}

const out = {
  scenario: S,
  contract: { file: `review/eg-controls/${S}.contract.json`, contractId: C.contractId, sha256: sha(contractBytes), computedSha256: C.provenance.contractSha256 },
  artifact: { id: ART.id, file: `review/eg-step1/scenarios/${S}.source.json`, sha256: ART.sha256 },
  executedBy: 'review/eg-controls/execute.mjs (reference execution from NSC-VAL v0.4 §13, D24 to D42)',
  records: [...records.values()].map((r) => ({ entity: r.entity, identifier: r.identifier, inCollision: r.inCollision, differing: r.differing,
    observations: r.observations.map((o) => ({ collection: o.m.col.id, location: o.m.location, outcomes: statedOutcomes(o) })) })),
  rejected,
  noParts,
  warnings,
  references,
  holes,
  totals: { resolved: count('resolved'), unresolved: count('unresolved'), absent: count('absent'), holes: holes.length, rejected: rejected.length, warnings: warnings.length },
  accounting: { perCollection, perEntity },
};
writeFileSync(here(`expected-${S}.json`), JSON.stringify(out, null, 1) + '\n');
console.log(`expected-${S}.json:`, JSON.stringify(out.totals));
for (const e of perEntity) console.log(`  ${e.entity}: records ${e.records}, observations ${e.observations}, repeated ${e.repeatedObservations}, in collision ${e.recordsInCollision}`);
