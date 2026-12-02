# NSC Validator Specification (NSC-VAL) v0.3.2

**Status:** Ratified for build by the architect on 2026-12-02. **Edition:** build edition of v0.3, prepared for an agent build loop. **Governs:** Normalized Source Contract (NSC) contract version 1.0, schema `1.0-draft.3`.

**What v0.3.2 changes from v0.3.1.** No verdict, report member or schema member changes. It was written after the first build was reviewed against a held-out suite and 100,000 mutated contracts.

| Change | Where | Effect on the first build |
| --- | --- | --- |
| Three sentences that v0.3.1 left open are now stated: a reference-integrity constraint with an undefined target, bound order for bounds that do not apply, and duplicate artifact ids | FR-111, FR-114, §8.1 | None. The build already behaves this way |
| The provenance rules MUST use `resolvePointer` from the pointer module | §8 | Rebuild `rules-provenance` |
| An invalid `--max-level` value is a usage error | FR-503 | None. The build already behaves this way |
| The playground is made usable on a phone and easier to read | §10, FR-409 to FR-414 | Rebuild `playground` |
| An independent acceptance test is pinned beside the per-module pinned tests | §9.4 | None. The build passes it |

**How to read identifiers.**

| Form | Means | Example |
| --- | --- | --- |
| `§N.M` | Section N.M of this document | `§13.3` |
| `FR-n` | One atomic requirement. Every rule code has exactly one | `FR-107` is rule `NSC-R07` |
| `T-n` | One conformance test group (§9) | `T-14` |
| `NSC-Xnn` | A diagnostic code that appears in reports at run time | `NSC-X05` |

Requirement numbers in the 100s are the R rules, in the 200s the X rules, and in the 300s the A rules, with the same last two digits as the code. `FR-10`, `FR-11` and `FR-99` are `NSC-S00`, `NSC-S01` and `NSC-S99`. The 400s are the playground and the 500s the command line.

**What is already in the workspace and MUST NOT be rebuilt.**

| Path | What it is |
| --- | --- |
| `vendor/nsc-schema-validate.mjs` | The NSC JSON Schema `1.0-draft.3` precompiled into one dependency-free ES module. Default export `validate(data) -> boolean`; after a `false` result, `validate.errors` is an array of `{ instancePath, keyword, message, params }` |
| `vendor/sha256.mjs` | `sha256Hex(bytes: Uint8Array) -> string`, synchronous, lowercase hex |
| `schema/nsc-v1.0-draft.3.schema.json` | The schema text, for reference and for the schema digest |
| `test/run.mjs`, `test/_assert.mjs` | The test runner. It runs every `test/*.test.mjs` |
| `test/fixtures/` | Four contracts and `expected.json` (§9.1) |
| `test/acceptance.test.mjs` | The pinned acceptance test (§9.4). Read-only |

---

## 1. Purpose and scope

The NSC Validator establishes the integrity of a contract. It does not establish the truth of the contract's contents, the completeness of its knowledge, or the success of its execution. It is not the authority on what a contract means.

It decides whether a document conforms to the structural and internal-consistency requirements of the Normalized Source Contract. It is a pure, deterministic, read-only library. It does not generate, modify, repair or complete a contract, and it reads no instance data.

### 1.1 Three guarantees

| Guarantee | Question | Established by | Reported as |
| --- | --- | --- | --- |
| Contract validity | Is the contract well formed and internally coherent? | Levels 0 to 2, families S and R | `valid` |
| Static execution readiness | Does it satisfy the capabilities of the execution profile? | Level 2, family X, against §12 | `readiness.status` |
| Empirical correctness | Do real source records satisfy what the contract asserts? | Level 3, not in this version | not reported |

A valid contract is not necessarily ready. A ready contract is not necessarily correct. Incomplete knowledge is not invalid knowledge.

### 1.2 Six conditions kept apart

| Condition | Meaning | Where it shows |
| --- | --- | --- |
| Invalid | The contract violates a requirement. | S and R diagnostics; `valid: false` |
| Incomplete | Necessary information is unresolved. | X diagnostics; readiness `blocked` |
| Unsupported | The execution profile lacks a needed capability. | X diagnostics; readiness `blocked` |
| Unverified | An assertion has not been tested against reality. | A diagnostics |
| Incorrect | Evidence shows an assertion is false. | Level 3 only |
| Indeterminate | The validator itself failed; nothing was established. | `NSC-S99`; `assessment: "failed"` |

## 2. Governing principles

- **P1. Edge-canonical.** Every file under `src/` runs unmodified in a browser and in Node.js. No network, no server, no platform API. Node-only APIs are confined to `cli/`.
- **P2. Pure and deterministic.** For one build, the report is a pure function of the input and the effective options. No timestamp, no randomness.
- **P3. Total.** For any JavaScript value passed as input or options, `validate` returns a report and does not throw. Options are read only as own data properties and an accessor is never invoked. The whole of `validate` runs inside one guard; any exception yields an `NSC-S99` report.
- **P4. Read-only.** Admission takes a private copy of the input. Every later step reads only the copy.
- **P5. Classification follows conformance.** The family of a rule is fixed by this document. No option changes it.
- **P6. Addressable.** Each diagnostic names one code and one RFC 6901 JSON Pointer into the contract. No two diagnostics of families R, X or A share both.
- **P7. Closed catalogue.** Implement exactly the rules of §5. Do not add, drop or merge rules.
- **P8. No assertions of its own.** The validator adds nothing to a contract and infers nothing about the source.

## 3. Validation levels and schema binding

### 3.1 Levels

A level runs only when every earlier level produced no validity diagnostic.

| Level | Name | Question | Mechanism |
| --- | --- | --- | --- |
| 0 | Admission | Is the input an admissible JSON object? | §4 |
| 1 | Structural | Does it match the bound schema? | `vendor/nsc-schema-validate.mjs` |
| 2 | Referential | Is it coherent, and does it meet the execution profile? | Families R, X, A (§5) |

All diagnostics of the level that failed are reported, not only the first.

### 3.2 The schema is bound to the build

The build validates against exactly one schema, the vendored precompiled function. The caller cannot supply a schema.

- `schemaVersion` is the string `1.0-draft.3`.
- `schemaSha256` is the SHA-256 of the RFC 8785 canonical form (§6.5) of the schema document. For `1.0-draft.3` it is `59ff1b52a884a9f35e9b2e0bd73981f8ee079c5fea2cb05c3a74daad3d25663b`. The build MAY embed this constant.

### 3.3 Version identifiers in a report

| Member | Value in this build |
| --- | --- |
| `validator` | `nsc-val/0.3` |
| `build` | A string naming this implementation and release, for example `nsc-validator/1.0.0` |
| `schemaVersion` | `1.0-draft.3` |

## 4. Input admission (Level 0)

Admission fixes the value domain every later step relies on and produces the private copy those steps read. An input that fails admission yields exactly one `NSC-S00` diagnostic (FR-10) at path `""`, with `levelReached: 0` and `valid: false`.

### 4.1 Bytes and text

| Input | Handling |
| --- | --- |
| `ArrayBuffer` or typed-array view | Decoded once as UTF-8 with malformed sequences rejected. One leading byte-order mark is ignored. |
| String | Taken as JSON text. One leading U+FEFF is ignored. |

The text is parsed by a strict RFC 8259 parser written for this validator. Do not use `JSON.parse`: it keeps the last of two identically named members without reporting it. The parser rejects:

- any deviation from the RFC 8259 grammar, including content after the top-level value;
- duplicate member names within one object;
- a string or member name holding an unpaired UTF-16 surrogate, literal or `\u`-escaped;
- a number outside the IEEE 754 double range, or an inexact integer (§4.4);
- nesting deeper than 128 levels.

A member named `__proto__` MUST be stored as an ordinary own property, not assigned as a prototype.

### 4.2 Parsed values

A caller may pass an already-parsed value. It is admitted only if it is exactly what the strict parser could have produced. Admission returns a fresh deep copy.

| Value | Admitted when |
| --- | --- |
| `null`, boolean | Always |
| Number | Finite, and exact if integral (§4.4) |
| String | Well formed: no unpaired surrogate |
| Array | Its prototype is `Array.prototype`; its own keys are exactly the indices `0` to `length - 1` and `length`; every element is an own, enumerable data property |
| Object | Its prototype is `Object.prototype` or `null`; every own key is a string; every member is an own, enumerable data property |

Rejected: `undefined`, `NaN`, infinities, `BigInt`, symbols, functions, dates, maps, sets, typed arrays as members, class instances, array subclasses, arrays with extra members, sparse arrays, accessor or non-enumerable members, symbol keys, circular references, nesting deeper than 128 levels.

Members are inspected through `Object.getOwnPropertyDescriptor`. An accessor is rejected without being called.

### 4.3 Hostile and unusual values

A `Proxy` cannot be detected. Each member is read once and copied. If inspecting a value throws, the outer guard reports `NSC-S99`. A value from another realm has a different `Array.prototype` or `Object.prototype` and is rejected as not plain.

### 4.4 Numbers

A number whose value is integral and outside -(2^53 - 1) to 2^53 - 1 is rejected, in text and in parsed values alike.

### 4.5 Top-level value

The admitted value MUST be a JSON object. An array, scalar or `null` is rejected with `NSC-S00`.

## 5. Rule catalogue

The catalogue has 33 codes in four families. The family fixes the class.

| Family | Class | Count | Effect on the report |
| --- | --- | --- | --- |
| S | `validity`; `fault` for S99 | 3 | `valid: false` |
| R | `validity` | 16 | `valid: false` |
| X | `readiness` | 7 | readiness `blocked`; `valid` unaffected |
| A | `advisory` | 7 | none on either verdict |

Every rule states what it is **emitted once per**, and the path it is emitted at. Paths are written relative to the thing named: "collection" is `/collections/i`, "attribute" is `/entities/i/attributes/j`, "entity" is `/entities/i`, "artifact" is `/source/artifacts/k`.

### 5.1 Structural (S)

| Req | Code | Level | Rule | Emitted |
| --- | --- | --- | --- | --- |
| FR-10 | NSC-S00 | 0 | The input MUST be admissible under §4. | Once, at `""` |
| FR-11 | NSC-S01 | 1 | The contract MUST validate against the vendored schema function. | Once per entry of `validate.errors`, at that entry's `instancePath` |
| FR-99 | NSC-S99 | any | The validator failed. Nothing was established about the contract. | Once, alone, at `""` |

### 5.2 Validity (R)

| Req | Code | Rule | Emitted once per, at |
| --- | --- | --- | --- |
| FR-101 | NSC-R01 | Every `id` MUST be unique across the contract. One namespace covers artifact, collection, entity and attribute ids. | Repeated id, at the later occurrence's `/id` |
| FR-102 | NSC-R02 | `collections[].entity`, every attribute `value.targetEntity` and every entity `constraints[].targetEntity` MUST name a defined entity. | Referring member |
| FR-103 | NSC-R03 | `identity.components[]`, `display.attribute` and `constraints[].attributes[]` MUST each name an attribute of the same entity. | Referring member |
| FR-104 | NSC-R04 | A named `collection.artifact` MUST be defined. A collection MUST name its artifact when the source lists more than one. The bound artifact (§8.1) MUST NOT state a media type that contradicts the collection locator: a JSON media type for `rows`, or delimited text for `jsonpath` and `json-pointer`. | Collection; at `/artifact` when the collection names one, else at the collection |
| FR-105 | NSC-R05 | `cardinality.min` MUST NOT exceed a numeric `cardinality.max`. | Attribute, at `/value/cardinality` |
| FR-106 | NSC-R06 | Every entity MUST be the target of at least one collection. | Entity |
| FR-107 | NSC-R07 | An attribute locator or predicate locator MUST use a language allowed inside every collection that evaluates it (§13.2). | Locator, at `/language` |
| FR-108 | NSC-R08 | A `jsonpath` expression MUST match the NSC JSONPath profile (§13.1). In a closed `rows` range the start MUST NOT exceed the end. | Locator, at `/expression` |
| FR-109 | NSC-R09 | No identity component may be of kind `object`. Under `direct` or `composite` identity every component MUST have cardinality exactly 1..1. | Identity component, at `/identity/components/k` |
| FR-111 | NSC-R11 | A constraint MUST be complete: `attributes`, and for `reference-integrity` a `targetEntity`. It MUST NOT repeat an attribute. Each attribute of a `reference-integrity` constraint MUST be of kind `reference` with a `targetEntity` equal to the constraint's. This comparison is by string and is made whether or not that entity is defined, so an undefined target yields FR-102 at `/targetEntity` and also FR-111 for each listed attribute that names a different target. `unique-tuple` MUST NOT name a `targetEntity`. | The constraint when incomplete; `/attributes` when repeated; `/attributes/m` when not such a reference; `/targetEntity` when misplaced |
| FR-112 | NSC-R12 | Every `pattern` in a normalization operation (on an attribute or in `normalization.defaultStringOperations`) and in a classification predicate MUST compile as `new RegExp(pattern, "u")`. | Pattern, at `/pattern` |
| FR-114 | NSC-R14 | `minimum` and `maximum` apply only to kinds `integer` and `decimal`. `minLength`, `maxLength` and `pattern` apply only to `string` and `uri`, and `pattern` MUST compile as for FR-112. A lower bound MUST NOT exceed its upper bound; this is checked only for bounds that apply to the kind, so `minimum` above `maximum` is reported for `integer` and `decimal`, and `minLength` above `maxLength` for `string` and `uri`. Each `enum` value MUST be admissible for the kind (§13.5). | Offending member, at `/constraints/<member>`; `/constraints` for bound order |
| FR-116 | NSC-R16 | `provenance.contractSha256`, when present, MUST equal the contract digest (§6.5), compared case-insensitively. | Contract, at `/provenance/contractSha256` |
| FR-117 | NSC-R17 | Every `provenance.decisions[].target` MUST resolve inside the contract under strict RFC 6901 (§13.1). | Decision, at `/provenance/decisions/n/target` |
| FR-120 | NSC-R20 | In `evidence`, `occurrences` MUST NOT exceed `sampleSize`. When `observedValueCount` and `typeDistribution` are both present, the distribution's values MUST sum to `observedValueCount`. | `/evidence`; `/evidence/typeDistribution` |
| FR-121 | NSC-R21 | When any collection declares at least one transport-artifact rule, `validation.accounting.classifications` MUST include `transport-artifact`. | Contract, at `/validation/accounting/classifications` |

### 5.3 Readiness blockers (X), profile `nsc-exec/1`

A blocker marks a valid contract that does not satisfy a capability of §12.

| Req | Code | Condition | Emitted once per, at |
| --- | --- | --- | --- |
| FR-201 | NSC-X01 | A locator (collection, attribute or predicate) has `confidence` of `placeholder`. | Locator |
| FR-202 | NSC-X02 | An attribute of kind `reference` targets a defined entity whose identity strategy is not `direct`. | Attribute, at `/value/targetEntity` |
| FR-203 | NSC-X03 | A locator uses language `sql-column`. | Locator, at `/language` |
| FR-204 | NSC-X04 | A collection has no bound artifact because the source lists none. | Collection |
| FR-205 | NSC-X05 | An artifact that a `rows` collection is bound to states `dialect.headerRows` other than 1. | Artifact, at `/dialect/headerRows` |
| FR-206 | NSC-X06 | A normalization operation receives a value whose statically known type or shape it does not accept (§13.3). | Attribute, at `/normalization/n` for the first such operation |
| FR-207 | NSC-X07 | A bound artifact states a media type that is neither JSON nor delimited text, and FR-104 did not fire for that binding. | Artifact, at `/mediaType` |

### 5.4 Advisories (A)

| Req | Code | Condition | Emitted once per, at |
| --- | --- | --- | --- |
| FR-301 | NSC-A01 | The contract records no `provenance.contractSha256`. | Contract, at `/provenance` |
| FR-302 | NSC-A02 | An attribute with `cardinality.min` of 1 or more has any absence action of `no-observation`, `no-value` or `normalize-to-null`, and FR-303 does not apply. | Attribute, at `/absence` |
| FR-303 | NSC-A03 | A component of a `direct` or `composite` identity has any such absence action. | Attribute, at `/absence` |
| FR-304 | NSC-A04 | An attribute's normalization sequence can execute but ends in a shape or type inconsistent with the declared kind or cardinality (§13.3). Not emitted when FR-206 is. | Attribute, at `/normalization` |
| FR-305 | NSC-A05 | An entity has `provisional` identity. | Entity, at `/identity` |
| FR-306 | NSC-A06 | A source artifact records no `sha256`. | Artifact |
| FR-307 | NSC-A07 | An entity has `observation` identity and states no `collisionPolicy`. | Entity, at `/identity` |

### 5.5 What the schema already enforces

Do not re-implement these at Level 2. The vendored schema function rejects them at Level 1: required members and member types; the locator language sets for collections and for values; JSON Pointer and `rows` expression syntax; required arguments of each normalization operation; required operands of each classification predicate; the `observation` and `rejected` accounting classifications; identity component counts per strategy.

## 6. Validation report

### 6.1 Shape

```typescript
interface ValidationReport {
  validator: string             // "nsc-val/0.3"
  build: string                 // §3.3
  schemaVersion: string         // "1.0-draft.3"
  schemaSha256: string          // §3.2
  options: { maxLevel: 0 | 1 | 2 }  // the options in effect, after defaulting
  contractId: string | null     // the contract's contractId when it is a string, else null
  computedSha256: string | null // §6.5; null unless Level 2 ran
  assessment: "completed" | "failed"
  valid: boolean
  levelReached: 0 | 1 | 2
  readiness: { profile: "nsc-exec/1", status: "ready" | "blocked" | "not-assessed" }
  summary: { errors: number, blockers: number, advisories: number }
  diagnostics: Diagnostic[]
}

interface Diagnostic {
  code: string                  // "NSC-R07"
  class: "validity" | "readiness" | "advisory" | "fault"
  level: 0 | 1 | 2              // 0 for S00, 1 for S01, 2 for R, X, A; levelReached for S99
  path: string                  // RFC 6901 pointer into the contract; "" is the whole document
  message: string               // one English sentence
}
```

### 6.2 Verdicts

- `assessment` is `failed` only in an `NSC-S99` report. That report has `valid: false`, readiness `not-assessed`, `computedSha256: null`, `contractId: null`, all three `summary` counts 0, and exactly one diagnostic.
- `valid` is true when the assessment completed, no diagnostic of class `validity` was produced, and `levelReached` equals `options.maxLevel`.
- `readiness.status` is `not-assessed` unless `valid` is true and `levelReached` is 2. It is then `blocked` when any X diagnostic exists, and `ready` otherwise.
- `summary.errors`, `blockers` and `advisories` count diagnostics of class `validity`, `readiness` and `advisory`.

### 6.3 Ordering

Diagnostics are sorted by `path`, then by `code`, each compared as JavaScript strings with `<`. Diagnostics that share a path and a code (possible only for `NSC-S01`) keep the order in which they were produced.

### 6.4 Determinism

- The same input and options MUST give the same report, member for member, on every run.
- Reordering the members of a contract MUST change neither `computedSha256` nor the report.
- `serializeReport(report)` is the RFC 8785 canonical JSON of the report (§6.5).

### 6.5 Canonical form and contract digest

The **canonical form** of a JSON value is RFC 8785 (JCS): object members sorted by UTF-16 code unit of their names, no white space, numbers and strings as `JSON.stringify` writes them.

The **contract digest** is the lowercase hex SHA-256 of the UTF-8 bytes of the canonical form of the admitted contract with the member `provenance.contractSha256` removed. It is computed whenever Level 2 runs and returned as `computedSha256`.

## 7. Public API and command line

### 7.1 Library

`src/nsc-validator.mjs` exports one object. Every function is synchronous.

```typescript
export const NSCValidator: {
  validate(input: ArrayBuffer | ArrayBufferView | string | unknown, options?: { maxLevel?: 0 | 1 | 2 }): ValidationReport
  hash(contract: object): string                      // §6.5 digest of an admitted contract
  serializeReport(report: ValidationReport): string   // §6.4
  readonly build: string
  readonly schemaVersion: string
  readonly schemaSha256: string
}
```

- `validate` takes no schema argument.
- `options` is honored only when it is an object whose own data property `maxLevel` is exactly 0, 1 or 2. Anything else leaves the default of 2. The report's `options` states what was in effect.
- With `maxLevel` 0 the validator stops after admission; with 1, after the schema check. In both, `computedSha256` is `null` and readiness is `not-assessed`.
- There is no option to disable a rule.

### 7.2 Command line

`cli/nsc-validate.mjs` is a thin Node.js wrapper. It is the only place Node-only APIs appear.

| Req | Requirement |
| --- | --- |
| FR-501 | `node cli/nsc-validate.mjs <file>` reads the file as bytes, validates it, and prints `serializeReport(report)` followed by a newline to standard output. |
| FR-502 | Exit code: 0 valid and ready; 1 invalid; 2 valid but blocked or not assessed; 3 assessment failed; 64 when no file argument is given or the file cannot be read, with a one-line message on standard error. |
| FR-503 | `--max-level <0\|1\|2>` sets `maxLevel`; any other value is a usage error with exit code 64 and a one-line message on standard error. `--pretty` prints the report as indented JSON instead of the canonical form. |

## 8. Module plan

One file per module under `src/`. Import dependencies by name; do not re-implement an export another module provides. In particular `rules-provenance` MUST decide FR-117 by calling `resolvePointer` from `src/pointer.mjs`; it MUST NOT contain its own pointer walk.

| Module | File | Exports | Depends on |
| --- | --- | --- | --- |
| types | `src/types.mjs` | `VALIDATOR`, `PROFILE`, `SCHEMA_VERSION`, `SCHEMA_SHA256`, `CLASS_OF(code)`, `LEVEL_OF(code)`, `COLLECTION_LANGS`, `LENIENT_ABSENCE` | none |
| pointer | `src/pointer.mjs` | `isPointer(s)`, `resolvePointer(doc, pointer) -> boolean`, `escapeSegment(s)` | none |
| jcs | `src/jcs.mjs` | `canonicalize(value) -> string` | none |
| strict-json | `src/strict-json.mjs` | `parseStrict(text) -> value`; throws `Inadmissible` | none |
| admission | `src/admission.mjs` | `admit(input) -> object`; throws `Inadmissible`; re-exports `Inadmissible` | strict-json |
| locator-grammar | `src/locator-grammar.mjs` | `isJsonPathProfile(s)`, `isOrderedRowRange(s)` | none |
| normalization | `src/normalization.mjs` | `analyzeSequence(ops, kind, max, start) -> { blocker, advisory }` | types |
| schema-check | `src/schema-check.mjs` | `checkStructure(contract) -> Diagnostic[]` | types, `vendor/nsc-schema-validate.mjs` |
| contract-index | `src/contract-index.mjs` | `buildIndex(contract)` (§8.1) | types |
| rules-reference | `src/rules-reference.mjs` | `checkReference(contract, index) -> Diagnostic[]` | types, contract-index |
| rules-value | `src/rules-value.mjs` | `checkValue(contract, index) -> Diagnostic[]` | types, contract-index, locator-grammar, normalization |
| rules-provenance | `src/rules-provenance.mjs` | `contractDigest(contract) -> string`, `checkProvenance(contract, index, digest) -> Diagnostic[]` | types, contract-index, pointer (`resolvePointer`), jcs, `vendor/sha256.mjs` |
| report | `src/report.mjs` | `buildReport(parts) -> ValidationReport`, `faultReport(maxLevel, level) -> ValidationReport`, `serializeReport(report)` | types, jcs |
| nsc-validator | `src/nsc-validator.mjs` | `NSCValidator` (§7.1) | all of the above |
| cli | `cli/nsc-validate.mjs` | none; a script (§7.2) | nsc-validator |
| playground | `index.html`, `playground/view-model.mjs`, `playground/main.mjs` | `toViewModel(report)` (§10) | nsc-validator |

Which module owns which rule:

| Module | Requirements |
| --- | --- |
| admission | FR-10 |
| schema-check | FR-11 |
| rules-reference | FR-101, FR-102, FR-103, FR-104, FR-105, FR-106, FR-109, FR-111, FR-121, FR-202, FR-204, FR-305, FR-307 |
| rules-value | FR-107, FR-108, FR-112, FR-114, FR-120, FR-201, FR-203, FR-205, FR-206, FR-207, FR-302, FR-303, FR-304 |
| rules-provenance | FR-116, FR-117, FR-301, FR-306 |
| nsc-validator | FR-99 |

### 8.1 Contract index

`buildIndex(contract)` is computed once per validation and passed to the rule modules. It never throws on a schema-valid contract. It returns:

- `entities`: a map from entity id to the first entity with that id;
- `artifacts`: the `source.artifacts` array, or an empty array when absent;
- `artifactById`: a map from artifact id to the first artifact with that id;
- `collectionsByEntity`: a map from entity id to the collections that target it;
- `boundArtifact(collection)`: the collection's **bound artifact**. It is the artifact the collection names; or, when it names none and the source lists exactly one artifact, that artifact; otherwise `undefined`.

## 9. Conformance tests

Each module has a pinned test, `test/<module id>.test.mjs`, that cites the identifiers the module covers (§9.4). `T-1` to `T-19` are the acceptance tests of the whole validator and are written against `NSCValidator` only.

### 9.1 Fixtures

`test/fixtures/` holds four contracts. `test/fixtures/expected.json` maps each file name to the normative part of its report: `valid`, `levelReached`, `readiness`, `computedSha256`, and `diagnostics` as an ordered list of `[code, path]` pairs.

| Fixture | Purpose | Expected |
| --- | --- | --- |
| `jira.clean.json` | JSON source, references, evidence, a recorded decision | valid, ready, no diagnostics |
| `tabular.clean.json` | Delimited-text source, `rows` collection, observation identity | valid, ready, no diagnostics |
| `jira.default.json` | A contract as a producer might first emit it | valid, ready, 6 advisories |
| `jira.placeholder.json` | A valid contract holding one placeholder locator | valid, blocked, `NSC-X01` |

Tests MUST NOT write to `test/fixtures/`. Message wording is not part of the expected results; tests MUST NOT assert on `message` text.

### 9.2 Groups

| ID | Group | What is asserted |
| --- | --- | --- |
| T-1 | Clean fixtures | Both clean fixtures match `expected.json` |
| T-2 | Default fixture | Matches `expected.json`; valid and ready despite advisories |
| T-3 | Placeholder fixture | Matches `expected.json`; valid and blocked |
| T-4 | Isolated negatives | For each of the 16 R, 7 X and 7 A requirements, one edit to a clean fixture produces that code at the stated path (§9.3) |
| T-5 | Structural negatives | Contracts that break §5.5 are rejected at Level 1 with only `NSC-S01`: a predicate without operands; a normalization operation without its arguments, on an attribute and in the contract defaults; accounting without `rejected`; a collection located by `column`; an attribute located by `rows`; a JSON Pointer with a bad escape |
| T-6 | Admission | Every rejected kind of input in §4 gives exactly one `NSC-S00` and no exception; an accessor inside an array is rejected without being executed |
| T-7 | Input forms | The same contract as object, text, bytes, bytes with BOM, string with BOM and `ArrayBuffer` gives the same serialized report |
| T-8 | Repeatability | Two runs give the same serialized report |
| T-9 | Level gating | A contract with a schema violation and a dangling reference yields only `NSC-S01`, `levelReached: 1`, `computedSha256: null`, readiness `not-assessed` |
| T-10 | Member order | Reordering a contract's members changes neither the digest nor the report |
| T-11 | Read-only | A deeply frozen contract validates and is unchanged |
| T-12 | Multiplicity | In every report the suite produces, no two R, X or A diagnostics share a code and a path |
| T-13 | `maxLevel` | 0, 1 and 2 stop at their level and are echoed in `options`; any other value gives 2 |
| T-14 | Locator grammars | An accepted expression gives a valid contract at Level 2 with no diagnostics; a rejected one gives an invalid contract. Vectors in §13.1 |
| T-15 | Pointer resolution | The vectors of §13.1 |
| T-16 | Normalization analysis | The vectors of §13.3 |
| T-17 | Semantics | Evidence with more values than occurrences is clean; a `composite` reference target is valid and blocked; an implicit single-artifact binding is ready; an absent `dialect` is ready; a reference-integrity constraint with an undefined target yields FR-102 and FR-111; reversed bounds that do not apply to the kind yield no bound-order diagnostic; with two artifacts sharing an id a collection binds to the first |
| T-18 | Canonicalization | Member order, nested objects, string escapes and number forms |
| T-19 | Totality | Arbitrary inputs and options never throw; an accessor `maxLevel` is ignored without being invoked; a `Proxy` whose traps throw yields `assessment: "failed"` with exactly one `NSC-S99` |

Two further groups are outside an agent build and are run by a person: byte-identical reports across browsers and Node.js, and contracts emitted by real producers.

### 9.3 Isolation rule for negatives

Each negative is one edit to a clean fixture. After the edit the test recomputes `provenance.contractSha256` with `NSCValidator.hash`, so the negative does not also trip FR-116. The FR-116 and FR-301 cases are the only exceptions. Each negative asserts the code, its exact path, its class, the total number of diagnostics, and the effect on `valid` and `readiness.status`.

### 9.4 Pinned acceptance test

Every file `test/*.test.mjs` in the workspace is a pinned test, written and ratified by a person. A build writes source only: it MUST pass the pinned tests and MUST NOT create, edit or delete any file under `test/`. Each pinned test records no assertions until the file it tests exists, so a module is never blocked by the test of a module built after it.

`test/acceptance.test.mjs` belongs to no module. It exercises `NSCValidator` only, covers T-1 to T-19, never asserts on message text, and was developed against a separate reference implementation so that it checks any build independently.

## 10. Playground

A single static page for inspecting the validator by eye. It is not a product UI. Keep it plain: no framework, no build step, no network request, no storage.

| Req | Requirement |
| --- | --- |
| FR-401 | `index.html` at the repository root loads `playground/main.mjs` as a module script. Opening it from a static file server works with no other setup. |
| FR-402 | The page has a text area with id `contract-input`, a file input with id `contract-file` that loads a chosen file into the text area, a select with id `max-level` offering 0, 1 and 2 (default 2), and a button with id `validate-button`. |
| FR-403 | Four buttons load the four fixtures of `test/fixtures/` into the text area by `fetch` of a relative path. This is the only `fetch` in the page. |
| FR-404 | Pressing the button calls `NSCValidator.validate(text, { maxLevel })` and renders the result in an element with id `result`. |
| FR-405 | The result shows, as text and not by color alone: a verdict line; readiness; `levelReached`; the three summary counts; `computedSha256`; and `validator`, `build` and `schemaVersion`. |
| FR-406 | The verdict line reads `ASSESSMENT FAILED` when the assessment failed, else `INVALID` when not valid, else `VALID, BLOCKED` when blocked, else `VALID, READY` when ready, else `VALID (not fully assessed)`. |
| FR-407 | Diagnostics are shown as a table with columns code, class, path and message, in report order. An empty list shows the text `No diagnostics`. |
| FR-408 | The serialized report is shown in a `<pre>` with id `raw-report`, with a button with id `copy-report` that copies it to the clipboard. |

| FR-409 | `index.html` has `<meta name="viewport" content="width=device-width, initial-scale=1">`. At a width of 360 CSS pixels the page does not scroll sideways: the text area and the result are full width, and the diagnostics table sits inside an element with id `diagnostics` that has `overflow-x: auto`. |
| FR-410 | Styling is one `<style>` element in `index.html`, at most 60 lines, using the system font. No external stylesheet, font, image or script. |
| FR-411 | The verdict line is an element with id `verdict` and an attribute `data-verdict` whose value is `ready`, `blocked`, `invalid`, `failed` or `partial`. It is shown as a bordered banner above the other result lines. Each state is distinguishable by its text alone; color is an addition. |
| FR-412 | A fixture button puts the fixture into the text area pretty-printed with two-space indentation and then validates at once. A file the user chooses is put into the text area exactly as read and is never reformatted, because reformatting would hide duplicate member names. |
| FR-413 | If a fixture cannot be fetched, `result` shows `Could not load <path>` and nothing throws. |
| FR-414 | A diagnostic whose path is `""` shows `(whole document)` in the path column. After a successful copy the copy button reads `Copied` for about two seconds. |

`playground/view-model.mjs` exports the pure function `toViewModel(report)`, which returns `{ verdict, verdictKey, readiness, levelReached, summary, computedSha256, versions, rows, raw }`. `verdict` is the text of FR-406 and `verdictKey` the matching value of FR-411, in the same order: `failed`, `invalid`, `blocked`, `ready`, `partial`. `rows` is the array of `[code, class, path, message]` with a path of `""` replaced by `(whole document)`. The function has no DOM access and is what the module's tests exercise. `playground/main.mjs` is the only file that touches the DOM. The tests also check that `index.html` contains each id named above, the viewport element and exactly one `<style>` element.

## 11. Non-goals

- No semantic judgment about whether a kind or identity choice is right for the source.
- No repair or completion of a contract.
- No instance data: no locator is evaluated and no artifact digest is verified against bytes.
- No comparison between two contracts.
- No rule that is not in §5.

## 12. Execution profile `nsc-exec/1`

Readiness is `ready` when a valid contract satisfies every row. The X rules of §5.3 are the complete test of this table.

| Capability | `nsc-exec/1` supports | A valid contract fails it when | Requirement |
| --- | --- | --- | --- |
| Artifact binding | Each collection has a bound artifact (§8.1) | The source lists no artifact | FR-204 |
| Artifact format | JSON documents and delimited text | A bound artifact states another media type | FR-207 |
| Delimited layout | Exactly one header row; an absent `dialect` or `headerRows` means one | `headerRows` is stated and is not 1 | FR-205 |
| Locators | `jsonpath` in the NSC profile, `json-pointer`, `rows`, `property`, `column` | A locator is a placeholder, or uses `sql-column` | FR-201, FR-203 |
| References | The target has `direct` identity | The target's identity is not `direct` | FR-202 |
| Normalization | All 17 operations, in order, element-wise over lists | An operation receives a value it is statically known not to accept | FR-206 |

**Media types.** A media type is JSON when it matches `application/json` or `application/<anything>+json`, case-insensitively. It is delimited text when it is `text/csv` or `text/tab-separated-values`, case-insensitively.

## 13. NSC semantics

These definitions belong to the NSC specification and are held here until it exists. The rules of §5 are checked against them.

### 13.1 Locator grammars and pointer resolution

**`jsonpath`** is the NSC JSONPath profile, a strict subset of RFC 9535 that selects by name, index and wildcard.

```
path       = "$" *segment
segment    = "." name / ".*" / "[" selector "]"
selector   = "*" / index / quoted
index      = "0" / ( %x31-39 *DIGIT )
name       = name-first *( name-first / DIGIT )
name-first = ALPHA / "_" / any character at or above U+0080
quoted     = "'" *( sq-char / "\'" / "\\" ) "'"
           / DQUOTE *( dq-char / "\" DQUOTE / "\\" ) DQUOTE
sq-char    = any character except "'", "\" and U+0000 to U+001F
dq-char    = any character except DQUOTE, "\" and U+0000 to U+001F
```

Not in the profile: descendant segments (`..`), filters, slices, unions, negative indices, functions.

| Accepted | Rejected |
| --- | --- |
| `$`, `$.a`, `$.fields.customfield_10042`, `$.a[*]`, `$.a[0].b`, `$['a b']`, `$["a"]`, `$.*`, `$['it\'s']`, `$.é` | `$[`, `a.b`, `$..a`, `$.a[?(@.b)]`, `$.a[1:2]`, `$.a[-1]`, `$.a[01]`, `$.a-b`, `$.`, `$.a ` (trailing space), `$[0,1]`, a quoted name containing a line feed |

**`json-pointer`** is RFC 6901. The empty string is valid and selects the record itself. The schema enforces the grammar: `/a~1b/c~0d` and `/` are accepted; `/~2`, `a` and `/a~` are rejected at Level 1.

**`rows`** selects data rows of a delimited-text artifact: `*`, or `start:` , or `start:end`, with 1-based numbers that count data rows after the header row and an inclusive end. The schema enforces the syntax. FR-108 enforces `end >= start`: `2:9` and `5:5` are accepted, `9:2` is rejected.

**`column`** is a header name. **`property`** is one member name of the record. Neither has further grammar.

**Resolving a JSON Pointer (FR-117).** `resolvePointer(doc, pointer)` returns true only when the pointer matches the RFC 6901 grammar and every reference token selects an existing member. In an object a token selects an **own** property only. In an array a token must be `0` or digits without a leading zero and less than the length; `-` never resolves. Against a contract: `""` and `/entities/0/name` resolve; `/constructor`, `/entities/length`, `/entities/0/toString`, `/__proto__`, `/entities/00`, `/entities/-` and `/entities/9999` do not.

### 13.2 Locator evaluation and compatibility

A value locator is evaluated with one record of its collection as the root.

| Collection locator language | Value locator languages allowed inside it |
| --- | --- |
| `jsonpath`, `json-pointer` | `jsonpath`, `json-pointer`, `property` |
| `rows` | `column`, `sql-column` |

An attribute's locator must be allowed inside **every** collection that targets its entity. A predicate's locators are value locators of the collection that holds the predicate.

### 13.3 Normalization operations and static analysis

| Operation | Accepts | Yields |
| --- | --- | --- |
| `trim`, `uppercase`, `lowercase`, `replace`, `regex-extract` | string | string |
| `split` | string | list of strings: depth + 1 |
| `join` | list of strings | string: depth - 1, never below 0 |
| `flatten` | list of lists | list: depth - 1, never below 1 |
| `unique`, `sort` | list | list: depth at least 1 |
| `parse-integer`, `parse-decimal`, `parse-date`, `parse-datetime` | string | `integer`, `decimal`, `date`, `datetime` |
| `adf-to-text` | object | string |
| `lookup` | any | type becomes unknown |
| `coalesce` | any | unchanged |

A scalar operation applied to a list applies to each element.

`analyzeSequence(ops, kind, max, start)` walks the operations in order over an abstract value `{ type, min, exact }`: `type` is a type name or `null` for unknown; `min` is a lower bound on list depth (0 single value, 1 list, 2 list of lists); `exact` is true when the depth is known to equal `min`. It never infers more than an operation establishes.

| Attribute locator language | Starting value |
| --- | --- |
| `column` | `{ type: "string", min: 0, exact: true }` |
| any other | `{ type: null, min: 0, exact: false }` |

**Blocker (FR-206).** Stop at the first operation for which any of these holds, and return `{ blocker: { index, reason }, advisory: null }`:

- it accepts a string (the five string operations, the four parse operations, `split`) or strings (`join`) and `type` is known and is not `string`;
- it is `adf-to-text` and `type` is known and is not `object`;
- it is `join`, `unique` or `sort` and `exact` is true and `min` is 0;
- it is `flatten` and `exact` is true and `min` is below 2.

An unknown type or an inexact depth never raises a blocker.

**Advisory (FR-304).** When no blocker was found, return `{ blocker: null, advisory }` where `advisory` is a reason string in the first of these cases that holds, else `null`:

1. the final `min` is 2 or more;
2. the final `min` is 1 or more and `max` is 1;
3. the final `type` is `integer`, `decimal`, `date` or `datetime` and differs from `kind`;
4. the final `type` is `string` and `kind` is `object`.

A string result is admissible for every kind except `object`: the declared kind says how the string is read. The analysis runs only for attributes that have at least one normalization operation.

Vectors for T-16, as operations, kind, max, source, result:

| Operations | Kind | Max | Source | Result |
| --- | --- | --- | --- | --- |
| `split`, `join` | string | 1 | JSON | none |
| `split` | string | 1 | JSON | FR-304 |
| `split` | string | `*` | JSON | none |
| `trim`, `parse-integer` | integer | 1 | JSON | none |
| `parse-integer`, `trim` | integer | 1 | JSON | FR-206 at index 1 |
| `parse-integer`, `join` | string | 1 | JSON | FR-206 at index 1 |
| `parse-date` | datetime | 1 | JSON | FR-304 |
| `split`, `split`, `flatten` | string | `*` | JSON | none |
| `split`, `split`, `split` | string | `*` | JSON | FR-304 |
| `split`, `flatten` | string | `*` | JSON | none |
| `trim` | integer | 1 | JSON | none |
| `trim` | object | 1 | JSON | FR-304 |
| `join`, `join` | string | 1 | JSON | none |
| `split`, `flatten` | string | `*` | column | FR-206 at index 1 |
| `join` | string | 1 | column | FR-206 at index 0 |
| `sort` | string | `*` | column | FR-206 at index 0 |
| `adf-to-text` | string | 1 | column | FR-206 at index 0 |
| `split`, `unique`, `join` | string | 1 | column | none |

### 13.4 Cardinality and absence

Cardinality constrains the final normalized values of an accepted observation. The absence policy says how each kind of absent input (`missing`, `null`, `emptyString`, `emptyArray`) is classified before that. A lenient action on a mandatory attribute is coherent, which is why FR-302 and FR-303 are advisories. The lenient actions are `no-observation`, `no-value` and `normalize-to-null`.

### 13.5 Enumerated values by kind

| Kind | Admissible `enum` values |
| --- | --- |
| `string`, `uri`, `date`, `time`, `datetime`, `binary` | JSON strings |
| `integer` | JSON numbers with no fractional part |
| `decimal` | JSON numbers |
| `boolean` | `true`, `false` |
| `object`, `reference` | none; any `enum` is a violation |

### 13.6 Evidence

Every evidence statistic describes source values before normalization. `sampleSize` counts records examined. `occurrences` counts those in which the attribute's member was present. `observedValueCount` counts source values seen: an array of three strings in one record is 1 occurrence and 3 values. `typeDistribution` counts the observed values by primitive type and sums to `observedValueCount`.

### 13.7 Identity

An NSC identifier names a **record**, not the thing the record is about. Whether two records concern the same real-world entity is decided downstream, never in a contract.

| Strategy | The identifier is |
| --- | --- |
| `direct` | A key the source assigned, held in one attribute |
| `composite` | A key the source assigned across several attributes |
| `observation` | Derived from the values of the chosen components |
| `provisional` | The record's position in its artifact; not stable across extracts |
