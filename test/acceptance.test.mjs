// Pinned acceptance test for the whole validator, written and ratified by a person (spec §9.4).
// It was developed against a separate reference implementation and never shown to a build, so it is an
// independent check on any build. It exercises NSCValidator only and never asserts on message text.
// Covers the conformance groups T-1 T-2 T-3 T-4 T-5 T-6 T-7 T-8 T-9 T-10 T-11 T-12 T-13 T-14 T-15 T-16 T-17 T-18 T-19.
// Records nothing until src/nsc-validator.mjs exists, because the runner imports every test at every step.
import { assert } from './_assert.mjs';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC = new URL('../src/nsc-validator.mjs', import.meta.url);

// §9.4: wait until nsc-validator and every module it imports, directly or not, exists, so that this test never
// blocks the build of a module that comes earlier in the plan.
const NEEDS = ['types', 'strict-json', 'admission', 'schema-check', 'contract-index', 'rules-reference', 'rules-value',
  'locator-grammar', 'normalization', 'rules-provenance', 'jcs', 'pointer', 'report'].map((m) => new URL(`../src/${m}.mjs`, import.meta.url));
const READY = [SRC, ...NEEDS].every((u) => existsSync(fileURLToPath(u)));

if (READY) {
const { NSCValidator: V } = await import(SRC.href);
const rawValidate = (...a) => V.validate(...a), hash = (x) => V.hash(x), serializeReport = (r) => V.serializeReport(r);
const ok = (name, cond, extra = "") => assert(!!cond, 'acceptance ' + name + (extra ? ' :: ' + String(extra).slice(0, 300) : ''));
// Every report produced anywhere in this file is checked for the one-diagnostic-per-(code, path) rule (T-12).
let dupReports = 0, reports = 0;
const validate = (...a) => { const r = rawValidate(...a); reports++; const k = r.diagnostics.filter((d) => d.code !== "NSC-S01").map((d) => d.code + " " + d.path); if (new Set(k).size !== k.length) dupReports++; return r; };
const rehash = (x) => { x.provenance.contractSha256 = hash(x); return x; };
const load = (n) => JSON.parse(readFileSync(new URL('./fixtures/' + n, import.meta.url), 'utf8'));
const codes = (r) => JSON.stringify(r.diagnostics.map((d) => [d.code, d.path]));
const expected = load("expected.json");
const jira = load("jira.clean.json"), tab = load("tabular.clean.json"), jiraDefault = load("jira.default.json"), blocked = load("jira.placeholder.json");

// ----- T-1 T-2 T-3 fixtures against expected.json -----
for (const n of ["jira.clean.json", "tabular.clean.json", "jira.default.json", "jira.placeholder.json"]) {
  const e = expected[n], r = validate(load(n));
  ok(`T-1..3 ${n} verdict`, r.assessment === "completed" && r.valid === e.valid && r.levelReached === e.levelReached && r.readiness.status === e.readiness && r.computedSha256 === e.computedSha256);
  ok(`T-1..3 ${n} diagnostics`, codes(r) === JSON.stringify(e.diagnostics), codes(r));
}
{ const r = validate(jira), t = validate(tab), d = validate(jiraDefault), b = validate(blocked);
  ok("T-1 clean", [r, t].every((x) => x.valid && x.assessment === "completed" && x.readiness.status === "ready" && x.diagnostics.length === 0));
  ok("T-2 default", d.valid && d.readiness.status === "ready" && d.summary.advisories === 6 && d.summary.errors === 0);
  ok("T-3 placeholder", b.valid && b.readiness.status === "blocked" && b.summary.blockers === 1 && b.diagnostics[0].code === "NSC-X01"); }

// ----- T-4 isolated negatives -----
const I = (x) => x.entities[0], A = (x, n) => I(x).attributes[n], T = (x, n) => x.entities[0].attributes[n];
const one = (name, base, mut, code, path, opt = {}) => {
  const x = structuredClone(base); mut(x); if (!opt.keepHash) rehash(x); const r = validate(x), fam = code[4];
  const cls = { R: "validity", X: "readiness", A: "advisory" }[fam], rd = { R: "not-assessed", X: "blocked", A: "ready" }[fam];
  const hit = r.diagnostics.find((d) => d.code === code && d.path === path);
  ok(`T-4 ${code} ${name}`, hit && hit.class === cls && r.diagnostics.length === (opt.count ?? 1) && r.valid === (fam !== "R") && r.readiness.status === rd && r.levelReached === 2, codes(r));
};
one("duplicate id", jira, (x) => { A(x, 1).id = "att:issue.key"; I(x).display.attribute = "att:issue.key"; }, "NSC-R01", "/entities/0/attributes/1/id");
one("undefined entity", jira, (x) => { x.collections[1].entity = "ent:issue2"; }, "NSC-R02", "/collections/1/entity", { count: 2 });
one("undefined attribute", jira, (x) => { I(x).display.attribute = "att:issue.nope"; }, "NSC-R03", "/entities/0/display/attribute");
one("artifact not named", jira, (x) => { delete x.collections[0].artifact; }, "NSC-R04", "/collections/0");
one("media contradiction", jira, (x) => { x.source.artifacts[1].mediaType = "text/csv"; }, "NSC-R04", "/collections/0/artifact", { count: 2 });
one("implicit binding contradiction", tab, (x) => { delete x.collections[0].artifact; x.source.artifacts[0].mediaType = "application/json"; }, "NSC-R04", "/collections/0");
one("cardinality", jira, (x) => { A(x, 1).value.cardinality = { min: 2, max: 1 }; }, "NSC-R05", "/entities/0/attributes/1/value/cardinality");
one("locator language", jira, (x) => { A(x, 1).source.locator.language = "column"; }, "NSC-R07", "/entities/0/attributes/1/source/locator/language");
one("jsonpath grammar", jira, (x) => { A(x, 1).source.locator.expression = "$["; }, "NSC-R08", "/entities/0/attributes/1/source/locator/expression");
one("reversed row range", tab, (x) => { x.collections[0].locator.expression = "9:2"; }, "NSC-R08", "/collections/0/locator/expression");
one("optional identity component", jira, (x) => { A(x, 0).value.cardinality.min = 0; }, "NSC-R09", "/entities/0/identity/components/0");
one("constraint attribute not a reference", jira, (x) => { I(x).constraints[0].attributes = ["att:issue.summary"]; }, "NSC-R11", "/entities/0/constraints/0/attributes/0");
one("incomplete constraint", jira, (x) => { I(x).constraints[0] = { type: "reference-integrity" }; }, "NSC-R11", "/entities/0/constraints/0");
one("operation pattern", jira, (x) => { A(x, 1).normalization = [{ operation: "regex-extract", pattern: "(" }]; }, "NSC-R12", "/entities/0/attributes/1/normalization/0/pattern");
one("default operation pattern", jira, (x) => { x.normalization = { defaultStringOperations: [{ operation: "replace", pattern: "(", replacement: "" }] }; }, "NSC-R12", "/normalization/defaultStringOperations/0/pattern");
one("predicate pattern", tab, (x) => { x.validation.accounting.classifications.push("transport-artifact"); x.collections[0].recordClassification = { transportArtifactRules: [{ operator: "matches", locators: [{ language: "column", expression: "id", confidence: "observed" }], pattern: "(" }] }; }, "NSC-R12", "/collections/0/recordClassification/transportArtifactRules/0/pattern");
one("bound on a string", jira, (x) => { A(x, 1).constraints = { minimum: 3 }; }, "NSC-R14", "/entities/0/attributes/1/constraints/minimum");
one("enum type", jira, (x) => { A(x, 4).constraints = { enum: ["1", 2] }; }, "NSC-R14", "/entities/0/attributes/4/constraints/enum");
one("recorded digest", jira, (x) => { x.provenance.contractSha256 = "0".repeat(64); }, "NSC-R16", "/provenance/contractSha256", { keepHash: true });
one("decision target", jira, (x) => { x.provenance.decisions[0].target = "/entities/length"; }, "NSC-R17", "/provenance/decisions/0/target");
one("evidence occurrences", jira, (x) => { A(x, 4).evidence.occurrences = 500; }, "NSC-R20", "/entities/0/attributes/4/evidence");
one("evidence distribution", jira, (x) => { A(x, 4).evidence.typeDistribution = { number: 5 }; }, "NSC-R20", "/entities/0/attributes/4/evidence/typeDistribution");
one("transport rules without classification", tab, (x) => { x.collections[0].recordClassification = { transportArtifactRules: [{ operator: "all-empty", locators: [{ language: "column", expression: "id", confidence: "observed" }] }] }; }, "NSC-R21", "/validation/accounting/classifications");
one("placeholder locator", jira, (x) => { A(x, 1).source.locator.confidence = "placeholder"; }, "NSC-X01", "/entities/0/attributes/1/source/locator");
one("observation target", jira, (x) => { x.entities[1].identity = { strategy: "observation", components: ["att:user.accountId"], algorithm: "sha256", collisionPolicy: "report" }; }, "NSC-X02", "/entities/0/attributes/5/value/targetEntity");
one("sql-column", tab, (x) => { T(x, 0).source.locator.language = "sql-column"; }, "NSC-X03", "/entities/0/attributes/0/source/locator/language");
one("no artifacts", tab, (x) => { delete x.source.artifacts; delete x.collections[0].artifact; }, "NSC-X04", "/collections/0");
one("headerless", tab, (x) => { x.source.artifacts[0].dialect.headerRows = 0; }, "NSC-X05", "/source/artifacts/0/dialect/headerRows");
one("operation on wrong type", jira, (x) => { A(x, 4).normalization = [{ operation: "parse-integer" }, { operation: "trim" }]; A(x, 4).value.kind = "integer"; }, "NSC-X06", "/entities/0/attributes/4/normalization/1");
one("unsupported media type", tab, (x) => { x.source.artifacts[0].mediaType = "application/vnd.ms-excel"; }, "NSC-X07", "/source/artifacts/0/mediaType");
one("no recorded digest", jira, (x) => { delete x.provenance.contractSha256; }, "NSC-A01", "/provenance", { keepHash: true });
one("lenient absence, mandatory", jira, (x) => { A(x, 1).absence.emptyString = "no-value"; }, "NSC-A02", "/entities/0/attributes/1/absence");
one("lenient absence, identity", jira, (x) => { A(x, 0).absence.emptyString = "no-value"; }, "NSC-A03", "/entities/0/attributes/0/absence");
one("sequence result", jira, (x) => { A(x, 1).normalization = [{ operation: "parse-integer" }]; }, "NSC-A04", "/entities/0/attributes/1/normalization");
one("provisional identity", tab, (x) => { x.entities[0].identity.strategy = "provisional"; }, "NSC-A05", "/entities/0/identity");
one("artifact digest", jira, (x) => { delete x.source.artifacts[0].sha256; }, "NSC-A06", "/source/artifacts/0");
one("no collision policy", tab, (x) => { delete x.entities[0].identity.collisionPolicy; }, "NSC-A07", "/entities/0/identity");
{ const x = structuredClone(jira); x.collections.pop(); x.entities[0].attributes[5] = { ...A(x, 4), id: "att:issue.x", name: "x" }; x.entities[0].constraints = []; x.entities.pop();
  x.entities.push({ id: "ent:orphan", name: "Orphan", discoveryStatus: "provisional", identity: { strategy: "direct", components: ["att:o.k"] }, attributes: [{ ...A(jira, 0), id: "att:o.k" }] });
  const r = validate(rehash(x)); ok("T-4 NSC-R06 orphan entity", r.diagnostics.length === 1 && r.diagnostics[0].code === "NSC-R06" && r.diagnostics[0].path === "/entities/1", codes(r)); }

// ----- T-5 structural negatives: rejected at Level 1 by schema draft 3, never reaching Level 2 -----
const s01 = (name, base, mut) => { const x = structuredClone(base); mut(x); const r = validate(rehash(x)); ok(`T-5 ${name}`, !r.valid && r.levelReached === 1 && r.diagnostics.length >= 1 && r.diagnostics.every((d) => d.code === "NSC-S01") && r.computedSha256 === null && r.readiness.status === "not-assessed", codes(r)); };
const pred = (p) => (x) => { x.validation.accounting.classifications.push("transport-artifact"); x.collections[0].recordClassification = { transportArtifactRules: [p] }; };
s01("matches without operands", tab, pred({ operator: "matches" }));
s01("matches without pattern", tab, pred({ operator: "matches", locators: [{ language: "column", expression: "id", confidence: "observed" }] }));
s01("equals without value", tab, pred({ operator: "equals", locators: [{ language: "column", expression: "id", confidence: "observed" }] }));
s01("exists without locators", tab, pred({ operator: "exists" }));
s01("default replace without arguments", jira, (x) => { x.normalization = { defaultStringOperations: [{ operation: "replace" }] }; });
s01("attribute split without separator", jira, (x) => { A(x, 3).normalization = [{ operation: "split" }]; });
s01("lookup with empty map", jira, (x) => { A(x, 1).normalization = [{ operation: "lookup", values: {} }]; });
s01("no rejected classification", tab, (x) => { x.validation.accounting.classifications = ["observation", "transport-artifact"]; });
s01("no classifications", tab, (x) => { delete x.validation.accounting.classifications; });
s01("collection located by column", jira, (x) => { x.collections[0].locator.language = "column"; });
s01("attribute located by rows", tab, (x) => { T(x, 0).source.locator = { language: "rows", expression: "*", confidence: "observed" }; });
s01("empty jsonpath expression", jira, (x) => { A(x, 1).source.locator.expression = ""; });
s01("bad pointer escape", jira, (x) => { Object.assign(A(x, 1).source.locator, { language: "json-pointer", expression: "/~2" }); });
s01("duplicate identity components", jira, (x) => { x.entities[1].identity.components = ["att:user.accountId", "att:user.accountId"]; });
s01("missing kind", jira, (x) => { delete x.kind; });

// ----- T-6 admission -----
const s00 = (name, input) => { let r; try { r = validate(input); } catch (e) { return ok(`T-6 ${name}`, false, "threw " + e); } ok(`T-6 ${name}`, !r.valid && r.assessment === "completed" && r.levelReached === 0 && r.diagnostics.length === 1 && r.diagnostics[0].code === "NSC-S00" && r.readiness.status === "not-assessed", JSON.stringify(r.diagnostics)); };
s00("malformed", "{"); s00("array", "[]"); s00("scalar", "3"); s00("null text", "null");
s00("null value", null); s00("undefined", undefined);
s00("duplicate member", '{"kind":1,"kind":2}'); s00("lone surrogate escape", '{"a":"\\ud800"}');
s00("bad utf8", new Uint8Array([0x7b, 0x22, 0xff, 0x22, 0x7d])); s00("trailing", "{} x");
{ const o = {}; o.self = o; s00("cyclic", o); } s00("bigint", { a: 1n }); s00("NaN", { a: NaN }); s00("Date", { a: new Date(0) });
s00("function", { a() {} }); s00("accessor", { get a() { return 1; } }); s00("class instance", new (class K {})()); s00("lone surrogate value", { a: "\ud800" });
s00("deep", "[".repeat(200) + "]".repeat(200)); s00("sparse array", { a: [, 1] });
s00("unsafe integer text", '{"a":9007199254740993}'); s00("unsafe integer value", { a: 2 ** 53 }); s00("exponent integer", '{"a":1e30}');
{ let ran = false; const arr = []; Object.defineProperty(arr, 0, { get() { ran = true; return 1; }, enumerable: true, configurable: true }); s00("array accessor element", { a: arr }); ok("T-6 array accessor not executed", ran === false); }
s00("array with extra member", { a: Object.assign([1], { f: 1 }) }); s00("array subclass", { a: new (class A2 extends Array {})() });
{ const arr = [1]; Object.defineProperty(arr, 0, { value: 1, enumerable: false }); s00("array non-enumerable element", { a: arr }); }
s00("typed array member", { a: new Uint8Array(2) }); s00("symbol key", { [Symbol("s")]: 1 });
// admission takes a private copy: mutating the caller's object afterwards cannot change anything, and getters never run later
{ const text = JSON.stringify(jira), bytes = new TextEncoder().encode(text), bom = new Uint8Array([0xef, 0xbb, 0xbf, ...bytes]), a = serializeReport(validate(jira));
  ok("T-7 text input", serializeReport(validate(text)) === a); ok("T-7 bytes input", serializeReport(validate(bytes)) === a);
  ok("T-7 BOM bytes", serializeReport(validate(bom)) === a); ok("T-7 BOM string", serializeReport(validate("\ufeff" + text)) === a); ok("T-7 ArrayBuffer", serializeReport(validate(bytes.buffer)) === a); }

// ----- T-8 repeatability, T-9 gating, T-10 member order, T-11 read-only, T-13 maxLevel -----
ok("T-8 repeatability", serializeReport(validate(jiraDefault)) === serializeReport(validate(JSON.parse(JSON.stringify(jiraDefault)))));
{ const g = structuredClone(jira); delete g.kind; g.collections[1].entity = "ent:nobody"; const r = validate(g); ok("T-9 gating", r.levelReached === 1 && !r.valid && r.diagnostics.every((d) => d.code === "NSC-S01") && r.computedSha256 === null && r.readiness.status === "not-assessed"); }
const rev = (o) => Array.isArray(o) ? o.map(rev) : o && typeof o === "object" ? Object.fromEntries(Object.keys(o).reverse().map((k) => [k, rev(o[k])])) : o;
ok("T-10 member order digest", hash(rev(jira)) === hash(jira)); ok("T-10 member order report", serializeReport(validate(rev(jira))) === serializeReport(validate(jira)));
{ const freeze = (o) => { if (o && typeof o === "object") { Object.values(o).forEach(freeze); Object.freeze(o); } return o; }; const f = freeze(structuredClone(jira)), before = JSON.stringify(f);
  let r; try { r = validate(f); validate(f); } catch { r = null; } ok("T-11 frozen input", r && r.valid && JSON.stringify(f) === before); }
{ const bad = rehash((() => { const b = structuredClone(jira); b.collections[1].entity = "ent:nobody"; return b; })());
  const r0 = validate(bad, { maxLevel: 0 }), r1 = validate(bad, { maxLevel: 1 }), r2 = validate(bad), r7 = validate(bad, { maxLevel: 7 });
  ok("T-13 maxLevel", r0.levelReached === 0 && r0.valid && r1.levelReached === 1 && r1.valid && r1.readiness.status === "not-assessed" && r1.computedSha256 === null && r2.levelReached === 2 && !r2.valid && r1.options.maxLevel === 1 && r7.options.maxLevel === 2); }

// ----- T-14 locator grammars: a positive vector must give a VALID contract with no diagnostics; a negative must be invalid -----
const locCase = (lang, expr, good, coll) => { const x = structuredClone(coll ? tab : jira);
  if (coll) x.collections[0].locator.expression = expr; else Object.assign(A(x, 1).source.locator, { language: lang, expression: expr });
  const r = validate(rehash(x)); ok(`T-14 ${lang} ${JSON.stringify(expr)} ${good ? "accept" : "reject"}`, good ? (r.valid && r.levelReached === 2 && r.diagnostics.length === 0) : (!r.valid && r.diagnostics.every((d) => d.code === "NSC-R08" || d.code === "NSC-S01")), codes(r)); };
for (const [e, g] of [["$", 1], ["$.a", 1], ["$.fields.customfield_10042", 1], ["$.a[*]", 1], ["$.a[0].b", 1], ["$['a b']", 1], ['$["a"]', 1], ["$.*", 1], ["$['it\\'s']", 1], ["$.é", 1], ["$['a\\\\b']", 1],
  ["$[", 0], ["a.b", 0], ["$..a", 0], ["$.a[?(@.b)]", 0], ["$.a[1:2]", 0], ["$.a[-1]", 0], ["$.a[01]", 0], ["$.a-b", 0], ["$.", 0], ["$.a ", 0], ["$[0,1]", 0], ["$['a\nb']", 0], ["", 0]]) locCase("jsonpath", e, g);
for (const [e, g] of [["", 1], ["/a", 1], ["/a~1b/c~0d", 1], ["/", 1], ["/a/0", 1], ["/~2", 0], ["a", 0], ["/a~", 0]]) locCase("json-pointer", e, g);
for (const [e, g] of [["*", 1], ["1:", 1], ["2:9", 1], ["5:5", 1], ["9:2", 0], ["0:3", 0], [":3", 0], ["1:2:3", 0], ["01:2", 0], ["all", 0], ["", 0]]) locCase("rows", e, g, true);
// ----- T-15 pointer resolution -----
for (const [t, g] of [["", 1], ["/entities/0/attributes/4/value/kind", 1], ["/constructor", 0], ["/entities/length", 0], ["/entities/0/toString", 0], ["/entities/00", 0], ["/entities/-", 0], ["/entities/9", 0], ["entities", 0], ["/__proto__", 0]]) {
  const x = structuredClone(jira); x.provenance.decisions[0].target = t; const r = validate(rehash(x)); ok(`T-15 pointer ${JSON.stringify(t)}`, r.valid === !!g && (g ? r.diagnostics.length === 0 : r.diagnostics.every((d) => d.code === "NSC-R17" || d.code === "NSC-S01"))); }
// ----- T-16 normalization analysis: [operations, kind, max, tabular?, expected code or null] -----
const sp = { operation: "split", separator: "," }, jn = { operation: "join", separator: "-" }, O = (o) => ({ operation: o });
const seq = (ops, kind, max, tabular, expect) => { const x = structuredClone(tabular ? tab : jira), a = tabular ? T(x, 1) : A(x, 3); a.normalization = ops; a.value.kind = kind; a.value.cardinality = { min: 0, max };
  if (!tabular) delete a.evidence; const r = validate(rehash(x)), got = r.diagnostics.map((d) => d.code).join(",");
  ok(`T-16 ${tabular ? "column" : "json"} ${ops.map((o) => o.operation).join(">")} as ${kind} max ${max}`, got === (expect ?? "") && r.valid, got); };
seq([sp, jn], "string", 1, false, null); seq([sp], "string", 1, false, "NSC-A04"); seq([sp], "string", "*", false, null); seq([O("trim"), O("parse-integer")], "integer", 1, false, null);
seq([O("parse-integer"), O("trim")], "integer", 1, false, "NSC-X06"); seq([O("parse-date")], "datetime", 1, false, "NSC-A04"); seq([sp, sp, O("flatten")], "string", "*", false, null);
seq([O("adf-to-text"), O("trim")], "string", 1, false, null); seq([O("parse-integer"), jn], "string", 1, false, "NSC-X06"); seq([sp, sp, sp], "string", "*", false, "NSC-A04");
seq([O("trim")], "integer", 1, false, null); seq([sp, O("flatten")], "string", "*", false, null); seq([jn, jn], "string", 1, false, null);
seq([sp, O("flatten")], "string", "*", true, "NSC-X06"); seq([jn], "string", 1, true, "NSC-X06"); seq([O("sort")], "string", "*", true, "NSC-X06"); seq([sp, O("unique"), jn], "string", 1, true, null);
seq([O("adf-to-text")], "string", 1, true, "NSC-X06"); seq([O("trim")], "object", 1, false, "NSC-A04");
// ----- T-17 semantics -----
{ const x = structuredClone(jira); A(x, 3).evidence = { sampleSize: 200, occurrences: 200, observedValueCount: 517, typeDistribution: { string: 517 } }; ok("T-17 multi-valued evidence", validate(rehash(x)).diagnostics.length === 0);
  const y = structuredClone(jira); A(y, 1).normalization = [jn]; A(y, 1).evidence = { sampleSize: 10, occurrences: 1, observedValueCount: 3, typeDistribution: { string: 3 } }; ok("T-17 joined list evidence 1 occurrence, 3 values", validate(rehash(y)).diagnostics.length === 0, codes(validate(rehash(y))));
  const z = structuredClone(jira); A(z, 4).evidence = { sampleSize: 200, occurrences: 131, typeDistribution: { number: 9 } }; ok("T-17 distribution unchecked without observedValueCount", validate(rehash(z)).diagnostics.length === 0); }
{ const x = structuredClone(jira); const u = x.entities[1]; u.attributes[1].value.cardinality.min = 1; u.attributes[1].absence = { missing: "error", null: "error", emptyString: "error", emptyArray: "not-applicable" }; u.identity = { strategy: "composite", components: ["att:user.accountId", "att:user.displayName"] };
  const r = validate(rehash(x)); ok("T-17 composite reference target blocks", r.valid && r.readiness.status === "blocked" && r.diagnostics.length === 1 && r.diagnostics[0].code === "NSC-X02"); }
{ const x = structuredClone(jira); x.source.artifacts.push({ id: "art:sheet1", role: "instance-snapshot", name: "Sheet1.csv", mediaType: "text/csv", sha256: "c".repeat(64), dialect: { delimiter: ",", headerRows: 1 } });
  x.collections.push(structuredClone(tab.collections[0])); x.entities.push(structuredClone(tab.entities[0])); const r = validate(rehash(x)); ok("T-17 mixed-format artifacts", r.valid && r.readiness.status === "ready" && r.diagnostics.length === 0, codes(r));
  const y = structuredClone(x); y.collections[2].entity = "ent:user"; y.entities.pop(); const ry = validate(rehash(y)); ok("T-17 one entity, two collection languages", !ry.valid && ry.diagnostics.length === 2 && ry.diagnostics.every((d) => d.code === "NSC-R07"), codes(ry)); }
{ const x = structuredClone(tab); delete x.collections[0].artifact; const r = validate(rehash(x)); ok("T-17 implicit single-artifact binding", r.valid && r.readiness.status === "ready" && r.diagnostics.length === 0);
  const y = structuredClone(tab); delete y.source.artifacts[0].dialect; ok("T-17 absent dialect means one header row", validate(rehash(y)).readiness.status === "ready"); }
{ const x = structuredClone(tab); x.validation.accounting.classifications.push("transport-artifact"); x.collections[0].recordClassification = { transportArtifactRules: [{ operator: "all-empty", locators: [{ language: "jsonpath", expression: "$.id", confidence: "observed" }] }] };
  const r = validate(rehash(x)); ok("T-17 predicate locator language", !r.valid && r.diagnostics.length === 1 && r.diagnostics[0].code === "NSC-R07"); }
// ----- T-18 canonicalization, observed through the contract digest -----
ok("T-18 member order and nesting", hash({ b: 1, a: { d: [3, { z: 1, y: 2 }], c: null } }) === hash({ a: { c: null, d: [3, { y: 2, z: 1 }] }, b: 1 }));
ok("T-18 digest of a fixed value", hash({ "\u20ac": "\u000f\n\"\\", "\r": 1, "1": 2, "\ud83d\ude00": 3, a: { c: 1, b: 2 }, n: [1e-7, 0.000001, 100, -0, 4.5, 2.5e-10] }) === "07fdc1a938da868f2b90ea8e20157460d5cf2ab80c6d37268aa93f401f808703");
ok("T-18 recorded digest is not part of the digest", hash({ provenance: { contractSha256: "x", generator: "g" } }) === hash({ provenance: { generator: "g" } }));
// ----- T-19 totality -----
{ let threw = 0, n = 0; const hostile = new Proxy({}, { ownKeys() { throw new Error("x"); }, getPrototypeOf() { throw new Error("y"); } });
  const badOpts = [undefined, null, {}, { maxLevel: 7 }, { get maxLevel() { throw new Error("bad"); } }, new Proxy({}, { getOwnPropertyDescriptor() { throw new Error("z"); } }), 5, "x"];
  const junk = [0, 1, "", "x", [], {}, true, Symbol("s"), () => 1, new Map(), { contractVersion: "1.0" }, { ...jira, entities: "x" }, { ...jira, collections: [{}] }, new Uint8Array(0), "\ufeff", hostile, jira];
  for (const j of junk) for (const o of badOpts) { n++; try { const r = rawValidate(j, o); if (typeof r.valid !== "boolean" || !["completed", "failed"].includes(r.assessment)) threw++; } catch { threw++; } }
  ok(`T-19 never throws (${n} calls)`, threw === 0);
  const g = rawValidate(jira, { get maxLevel() { throw new Error("bad"); } }); ok("T-19 accessor option ignored, not invoked", g.valid && g.options.maxLevel === 2);
  const f = rawValidate(hostile); ok("T-19 internal fault is reported as failed, not invalid", f.assessment === "failed" && f.valid === false && f.diagnostics.length === 1 && f.diagnostics[0].code === "NSC-S99" && f.diagnostics[0].class === "fault" && f.summary.errors === 0 && f.readiness.status === "not-assessed"); }
ok("API", typeof V.validate === "function" && typeof V.hash === "function" && typeof V.serializeReport === "function" && V.schemaVersion === "1.0-draft.4" && V.schemaSha256 === "26b2f52d2748312e4ff7b7d2199ba46125bec3346373721f2b1cf4cd8dac0f04" && typeof V.build === "string" && V.build.length > 0);
// ----- v0.3.2 clarifications (FR-111, FR-114, §8.1), part of T-17 -----
{ const x = structuredClone(jira); x.entities[0].constraints[0].targetEntity = "ent:nope"; const r = validate(rehash(x));
  ok("T-17 undefined constraint target gives FR-102 and FR-111", codes(r) === JSON.stringify([["NSC-R11", "/entities/0/constraints/0/attributes/0"], ["NSC-R02", "/entities/0/constraints/0/targetEntity"]]), codes(r)); }
{ const x = structuredClone(jira); x.entities[0].attributes[1].constraints = { minimum: 9, maximum: 1 }; const r = validate(rehash(x));
  ok("T-17 reversed bounds that do not apply give no bound-order diagnostic", codes(r) === JSON.stringify([["NSC-R14", "/entities/0/attributes/1/constraints/maximum"], ["NSC-R14", "/entities/0/attributes/1/constraints/minimum"]]), codes(r));
  const y = structuredClone(jira); y.entities[0].attributes[4].constraints = { minimum: 9, maximum: 1 }; const ry = validate(rehash(y));
  ok("T-17 reversed bounds that apply give one diagnostic", codes(ry) === JSON.stringify([["NSC-R14", "/entities/0/attributes/4/constraints"]]), codes(ry)); }
{ const x = structuredClone(jira); x.source.artifacts.push({ id: "art:issues", role: "extra", mediaType: "text/csv", sha256: "d".repeat(64) }); const r = validate(rehash(x));
  ok("T-17 duplicate artifact id: collections bind to the first", codes(r) === JSON.stringify([["NSC-R01", "/source/artifacts/2/id"]]), codes(r)); }
ok(`T-12 one diagnostic per code and path (${reports} reports)`, dupReports === 0, String(dupReports));
}
