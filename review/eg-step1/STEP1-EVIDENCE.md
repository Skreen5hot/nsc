# Evidence Graph step 1: draft.3 controls, gap list and proposed decisions

**Status:** Step 1 complete, 2026-12-22. **The architect accepted every recommendation of §5 (D24 to D35) on
2026-12-22.** They are decisions for schema draft.4, NSC-VAL v0.4 and profile `nsc-exec/2`. Nothing here yet changes
the schema, the validator or a rule of NSC-VAL v0.3.

**Correction, 2026-12-22, approved by the architect.** Evidence Graph has told SDD that the archived copies of its
request were altered in transit (`SDD-NSC-2026-12-22-evidence-graph-fixture-correction`, recorded in
`communications/sdd/incoming/`). Our scenarios were extracted from those copies. Two edits affect the contracts:
Appendix A's `subject` identity lost `"components": ["code"]`, and Appendix B's `item` gained a `ref-duty` attribute
that Evidence Graph did not write. The archived files stay as extracted. `scenarios/make-restored.mjs` writes the
restored contracts from them and checks each against the digest Evidence Graph sent. What changes here: §2.1 adds the
restored results (B gives 172 diagnostics, not 182); §2.5's `item` rows and finding F5 are withdrawn, because they came
from the added attribute; D29's rule stands, and its F5 example no longer arises; §2.6 marks what depends on Evidence
Graph's answers of the same day. The controls never used the altered parts: A1 already gives `subject` its `code`
component, and B1 excludes `ref-duty`.

**Scope approved by the architect.** Keep the supplied scenarios unchanged. Write clearly labelled draft.3 controls
for the parts NSC can express today, and a gap list taken requirement by requirement. Partial controls are not
acceptance of the complete scenarios. Cover whitespace, empty against unresolved outcomes, source-specific
contributions and owner-specific same-observation expectations.

**Inputs.**

- **Request:** `EG-NSC-REQ-2026-12-22-v0.3` at SDD `2068d7c` (sha256 `4ad79513…`), recorded in
  `communications/sdd/incoming/2026-12-22-evidence-graph-joint-work.md`.
- **Validator:** this repository at `7dc6d64`, build `nsc-validator/1.1.1`, schema `1.0-draft.3`.

## 1. What is here

| Path | What it is |
|---|---|
| `scenarios/A.source.json`, `A.supplied-contract.json`, `B.source.json`, `B.supplied-contract.json` | Appendices A and B, extracted byte for byte from the request. Never edited. The two contracts are the copies altered in transit |
| `scenarios/make-restored.mjs`, `A.restored-contract.json`, `B.restored-contract.json` | The restored contracts: the two edits of the correction, each applied once, then checked against Evidence Graph's canonical-JSON digests (`a3215da6…` for A, `e3ddface…` for B). The data files already match theirs (`0467cc46…`, `d718cd28…`) |
| `scenarios/reproduce.mjs` | Runs the supplied and the restored contracts through build 1.1.1 |
| `controls/build-controls.mjs` | Writes the three controls (A1, B1, B2) |
| `controls/validate-controls.mjs` | Validates the controls |
| `controls/probes.mjs`, `probes.out.txt` | Fifteen probes. Each makes one requested change to a valid control |
| `controls/sketch.mjs`, `sketch.out.md` | A reference sketch of Annex B's run-time rules over the controls. It is not an executor, and it prints its assumptions |

Run them from the repository root with `node review/eg-step1/<path>`. All are deterministic.

## 2. Results

### 2.1 The supplied contracts, as archived and restored

| Contract | Build 1.1.1 | SDD's reproduction on build 1.0.0 |
|---|---|---|
| A, as archived | `valid=false level=1`, 113 diagnostics | 113 |
| B, as archived | `valid=false level=1`, 182 diagnostics | 182 |
| A, restored | `valid=false level=1`, 113 diagnostics | 113 |
| B, restored | `valid=false level=1`, **172** diagnostics | 172 |

The temporal changes in 1.1.1 do not touch these contracts. The 10 extra diagnostics of archived B come from the added
attribute. These counts are for schema `1.0-draft.3`: a build that binds draft.4 reports a different number of
`NSC-S01` entries for the same contracts, with the same verdict.

### 2.2 Controls: partial, draft.3 only

Every control carries `extensions["nsc-eg:control"].partial: true` and lists what it covers and what it excludes.

| Control | Verdict (1.1.1) | Diagnostics | Covers | Excludes |
|---|---|---|---|---|
| A1 | valid, level 2, **ready** | `NSC-A03` ×2 (intended; see D33) | book identity and collision; the subject index; `ref-subjects` as a split reference; author names derived as strings; absence of an empty cell | the author entity from parts (R2); `ref-authors` as a reference; the empty-part rule (R3, R5); named intermediates (R1) |
| B1 | valid, level 2, **ready** | `NSC-A03` ×2, `NSC-A05` ×2 (intended) | group identity, quarantine and collision; agents from `member` with their notes; `ref-stewards` as a split reference; act and duty as `provisional` per-row records; act's reference to group, with absence; item codes as strings | the item entity from parts (R2); agents from steward parts and per-source contributions (R2, R4); `ref-duty` (R6); the empty-part rule |
| B2 | valid, level 2, **ready** | as B1 | R11 probe: a second, non-reference attribute on `act` reads the column `g` that `group` owns | none |

**Label on B1.** B1 gives `agent` `direct` identity on a person's name, so that references to it can be ready
under `nsc-exec/1`. D21 reserves `direct` for a key the source assigned, and a name is a designation (architect's
correction 3). B1's choice is a stand-in that lets the control run, not a modelling decision. See finding F4 and
D28.

### 2.3 Probes: one change each

| Request | Change | Build 1.1.1 says |
|---|---|---|
| R1 | `derivations` on an attribute | `NSC-S01` at the attribute |
| R1 | `id` and `version` on a normalization step | `NSC-S01` at the step |
| R2 | a collection over the parts of a string (nearest form: `$.catalogue.books[*].authors[*]`) | **valid and ready, with no diagnostic.** A wildcard over a string selects nothing, silently (F2). No locator form selects parts |
| R2 | strategy `designation-only` | `NSC-S01` at `identity/strategy` |
| R2 | `identity.missingPolicy` | `NSC-S01` at `identity` |
| R3 | `value.derivation` | `NSC-S01` at `value` |
| R4 | `identity.sources` | `NSC-S01` at `identity` |
| R4 | a collection-specific locator | `NSC-S01` at the collection |
| R6 | `value.resolution: same-observation` | `NSC-S01` at `value` |
| R6 | a reference with no `source` | `NSC-S01` at the attribute |
| R6 | strategy `observation-scoped` with no components | `NSC-S01` at `strategy` and at `components` |
| R7 | `targetEntity` naming another contract | `NSC-S01` at `targetEntity` |
| R8 | a reference to a `composite` target | valid; readiness **blocked**, `NSC-X02` |
| R8 | `value.match` | `NSC-S01` at `value` |
| R10 | a reference to an `observation` target | valid; readiness **blocked**, `NSC-X02` |

Every requested construct is refused on its own, at one path, apart from the conformance omissions in the supplied
contracts. The two that pass the schema are blocked for readiness by one code, `NSC-X02`.

### 2.4 Outcomes beside Evidence Graph's expected tables

`controls/sketch.out.md` is the full output. Where Annex B is silent, the sketch assumes:

- **S1:** `split` keeps empty elements.
- **S2:** `regex-extract` yields the whole first match.
- **S3:** a provisional identifier is shown as collection plus pointer.

None of these is a ruling. Each one is a gap below.

**Scenario A**

| Expected (Appendix A) | Control A1 under Annex B | Agree? |
|---|---|---|
| book `978-0001` from books 0 and 4, in collision under `report`, one warning | one record, two observations, in collision. One `NSC-E01` lists `title`, `subjects` and `authors` (I-12) | Yes. The expected table names only the titles; D21 lists every attribute in disagreement |
| books `978-0002`, `978-0003`, `978-0004` | the same | Yes |
| subjects `QA166`, `QA76.9` from the index | the same | Yes |
| `ref-subjects` book 0 → `QA166` [0,0], `QA76.9` [1,0] | positions 0 and 1, resolved | Yes, one level of position |
| book 1 → `QA76.9` [0,0]; `TJ211` [2,0] **unresolved**; empty part 1 gives nothing, and positions are not renumbered | position 0 resolved; **position 1 gives `""`, unresolved**; position 2 `TJ211` unresolved | **No, for the empty part.** Positions agree |
| book 2: **absent**, no target | a statement of no value, no target | Yes |
| books 3 and 4 → `QA166` | the same | Yes |
| author names `Ada Byron`, ` Alan Turing`, `Alan Turing`, ` Ada Byron`, `Ada Byron`, with the leading spaces kept | the same strings, with the leading spaces kept. No implicit trim | Yes, as strings. As identities and references: not expressible (R2) |
| author: book 2 (empty) quarantined | `authors` has no value; there is no author entity | Not expressible |

**Scenario B**

| Expected (Appendix B) | Control B1 under Annex B | Agree? |
|---|---|---|
| group `01` from rows 0 and 1, in collision; `02`; row 2 quarantined | the same. The collision covers `label`, `items` and `stewards`; row 2 is `rejected` | Yes |
| item `AB` (rows 0 and 1), `CD`, `EF`, `ZZ`; the empty line makes none | strings `AB`, `CD`, `""` (position 2), `EF` (position 3); `AB`; `ZZ`. There is no item entity | **No.** No item records exist (R2), and the empty line gives `""` |
| agent `Kai` from `members` rows 0 and 3, notes n1 and n3, one collision warning on `member-note` only; `Lee` n2; row 2 quarantined | the same, from the member column only | Yes, for the `members` source |
| agent ` Lee` and `Ghost` from `stewards` | no steward source, so `ref-stewards` ` Lee` and `Ghost` are **unresolved**. `Kai` resolves to the member record | **No** (R2, R4). The whitespace is kept: ` Lee` ≠ `Lee` |
| `Kai` from both sources, `member-note` attaching only to `members` identities | not expressible: every collection of an entity evaluates every attribute's one locator | **No** (R4) |
| act and duty: one per row, 4 each | 4 `provisional` records each | Yes |
| `ref-group` rows 0, 1 → `01`, row 3 → `02`, row 2 **absent** | the same | Yes |
| `ref-duty`: each `act` row to the same row's `duty`, four references, all resolved (restored Appendix B) | not expressible | **No** (R6) |

### 2.5 Owner-specific same-observation expectations (proposed, for Evidence Graph to confirm)

Only `act` declares `ref-duty` in the restored Appendix B. The `item` rows that were here came from the attribute added
in transit and are withdrawn. Taken per owner under D21, with `act` and `duty` per row:

| Owner observation | Its `ref-duty` target |
|---|---|
| act, row 0 | duty, row 0 (`lead`) |
| act, row 1 | duty, row 1 (`x`) |
| act, row 2 | duty, row 2. That record exists, with no value for `duty`. The reference resolves |
| act, row 3 | duty, row 3 (`y`) |

Evidence Graph's answer agrees with these four rows (§2.6). For row 2 it adds that `duty-name` declares no absence
policy, so its empty string is kept as the value `""`. B1's `att:duty/duty` declares `emptyString: no-value`, so in
B1 row 2's duty has no value.

**F5, withdrawn.** F5 said that the folded record `AB` would state two different duty targets. It came from the
attribute added in transit, so no expected result depends on it. The question behind it stays open as design only:
when a record established from parts folds two observations, what does "same observation" mean? It belongs to the
same-observation definition (R6, D29).

### 2.6 What depends on Evidence Graph's answers (marked, not settled)

Evidence Graph answered the expected-table questions on 2026-12-22 (the correction, §4). The answers are its own and
are not agreed until the independent review checks them. Each control lists them in
`extensions["nsc-eg:control"].dependsOnEvidenceGraph`; the controls themselves are unchanged.

| Evidence Graph's answer | Controls and sketch today | Marked on |
|---|---|---|
| The controls declare no trimming (NSC-GEN v0.4.1's default CSV `trim` would merge `" Lee"` into `"Lee"`) | No trimming is declared. Agrees | A1, B1, B2 |
| `emptyString: no-value` on identity components and references, `preserve` on descriptive attributes | `no-value` on every attribute. **Differs** on descriptive attributes, for example `duty-name` in row 2 | A1, B1, B2 |
| One collision warning per colliding identity, listing every attribute whose original values differ, references included; derived parts are not compared | book `978-0001` (title, subjects, authors), group `01` (label, items, stewards), agent `Kai` (member-note). Agrees, and confirms F6 | A1, B1, B2 |
| An empty identity component never establishes an identity: row 2 is quarantined once per identity source (`group`, `item`, `agent` from members, `agent` from stewards) | `group` and `agent` from members only; B1 has no item entity and no steward source (R2, R4) | B1, B2 |
| Absent references of a quarantined owner are recorded inside its quarantine record, not as reference rows; `act` row 2's `ref-group` is an absent reference row | `act` row 2's `ref-group` is absent. Agrees; the quarantine record's contents are run-time, outside NSC | B1, B2 |
| Identity values are compared by component until the recipe (R10) is settled; strategy names are illustrative | As D32 and D28 | none |

Evidence Graph also asks for a shared positive control in the joint fixture set. The fixture table gives conformance
fixtures to NSC; it is planned after the review of these answers.

## 3. Findings

| # | Finding | Who it concerns |
|---|---|---|
| F1 | `provisional` identity must still name a component (schema `minItems: 1`), although its identifier is the collection match and ignores components | NSC: a candidate clean-up for draft.4 |
| F2 | A wildcard over a string value is valid and ready but selects nothing, with no diagnostic. This is the nearest a draft.3 contract can come to "records from parts" | NSC: a possible advisory; it can't be a rule without the data |
| F3 | NSC-GEN's CSV contracts carry `defaultStringOperations: [trim]` (NSC-GEN FR-29, because BIBSS trims CSV values). Evidence Graph requires leading spaces kept (` Lee`, ` Ada Byron`). On CSV, a produced contract would trim them | NSC-GEN and Evidence Graph |
| F4 | References to an `observation` or `provisional` target are `NSC-X02` under `nsc-exec/1`. If designations need `observation` identity (correction 3), every reference to a designation-identified record is blocked until `nsc-exec/2` supports it, and that needs N1 | NSC: D28, D32 |
| F5 | **Withdrawn, 2026-12-22.** It came from the `item.ref-duty` attribute added in transit (§2.5). The question of "same observation" under folding stays as design only | NSC: D29 |
| F6 | Collision expectations should list every attribute in disagreement (I-12), not only the obvious one. Evidence Graph's answer agrees (§2.6) | Evidence Graph's expected tables |
| F7 | Quarantine of a record with no key is already expressible: a lenient absence action on a 1..1 component, then `rejected` (Annex B.4). It raises `NSC-A03`, whose wording calls that lenient | NSC: D33 |

## 4. Gap list, by requirement

"Fits" means a control shows it in draft.3. "Gap" names what is missing; the decision that would close it is in §5.

| Req | Fits today | Gap | Decision |
|---|---|---|---|
| R1 | An ordered chain, element-wise over lists, with static typing (A1, B1). Derived strings agree with Appendix A, whitespace included | (a) How `regex-extract` runs: the capture rule and what no match gives. (b) Whether `split` keeps empty elements. (c) Lineage: step id, version and part position at every step, kept even when no member refers to a step (architect's correction). (d) Part chains deeper than one level | D24, D26 |
| R2 | Nothing for records from parts. Quarantine via absence and accounting (F7) | Collections over the parts of a value; the identity strategy and assurance for a designation (F4) | D27, D28, D33 |
| R3 | Split references, value by value, with positions kept and not renumbered (D23); unresolved distinct from absent | An empty part gives an unresolved `""` today; Appendix A expects nothing | D25 |
| R4 | Several collections per entity, folding by identifier, collisions on non-components (B1 `Kai`) | Per-collection locators and a per-collection set of contributed attributes; per-source traceability; designation assurance not strengthened by folding | D28 |
| R5 | A whole empty cell gives one statement of no value and no target (A1 book 2, B1 act row 2) | The empty-part rule, as R3 | D25 |
| R6 | `provisional` per-row records (B1 act and duty) | Resolution by match location; what "same observation" means for a folded record (design only, since F5 is withdrawn) | D29 |
| R7 | None | Members, the validator's inputs, readiness, and the agreed pin (`contractId`, `computedSha256`, entity id) | D30 |
| R8 | `composite` identity is valid (probe), and I-2 compares by component | References to composite targets (`NSC-X02`); `match`, component order, normalization and missing components | D31 |
| R9 | NSC-GEN's: asked separately | Needs D30 and D31 | none |
| R10 | Equality is code point by code point with no implicit trim or case change (A1, B1) | The N1 recipe | D32 |
| R11 | Shared reads (B1: `group.g` and `act`'s reference both read `g`) | **Exclusive ownership cannot be stated:** B2, with two non-reference owners of `g`, is valid and ready | D34 |
| Version | none | Identification of the schema and capabilities, profile selection, old-reader rejection, and the type hierarchy and entity source id already accepted | D35 |

## 5. Decisions D24 to D35

Proposed with the step 1 evidence and accepted by the architect on 2026-12-22: the **Recommendation** column is
the decision. The alternatives are kept for the record. D29's reading of F5 no longer needs confirming: F5 is
withdrawn (§2.5), and D29's rule is unchanged.

| # | Question | Recommendation (accepted) | Alternatives |
|---|---|---|---|
| D24 | How do `split` and `regex-extract` run? | `split` is ECMAScript `split` with a literal separator and keeps empty elements. `regex-extract` yields capture group 1 when the pattern has a group, otherwise the whole first match. No match yields an empty string, so D25 decides what happens next | No match is a normalization failure under `normalization.failurePolicy`; or no match yields no value directly |
| D25 | What does an empty element give after normalization? | Apply the attribute's `emptyString` absence action to each element of a final list. `no-value` makes that position a hole: no value and no reference, counted as absent, not unresolved. Positions are not renumbered (Appendix A's `TJ211` stays at 2) | Drop the element and renumber; or require a new `filter` operation |
| D26 | Where does lineage live? | Optional `id` and `version` on each normalization step in the contract. The executor records, for each final value, the positions from every list-producing step and the step ids (an extension of I-4), whether or not anything refers to the step | Named `derivations` beside `normalization`, as requested. That gives two mechanisms for one thing |
| D27 | How are records established from parts? | A collection may select parts: its locator finds a value in each match of a parent collection, and its own normalization splits it. Each final element is a match, located by artifact, record and part chain. Accounting counts parts (I-11), and D21 applies unchanged | Parts as a new identity strategy; or a new entity-level `sources` member as requested |
| D28 | What identity, and what assurance, for a designation (a name in a credit or a cell)? | `observation` with one component and an explicit assurance member stating that the identifier is a designation, not a source key. Folding never raises it. Requires N1 (D32) and `nsc-exec/2` references to `observation` targets (F4) | `direct` with an assurance member; or a new strategy. Correction 3 asks for existing strategies where they fit |
| D29 | Same-observation references: how are they resolved, and are they stated outcomes under D21? | Resolve by match location (same artifact, same record pointer or row, and the owner's part chain extended from it); the target entity must have `provisional` identity, else a contract error. Treat the link as a stated outcome, so F5's collision is reported, and ask Evidence Graph to confirm | Make them observation-level links, excluded from folding comparisons |
| D30 | Cross-contract references | `targetEntity` may be `{ contract: { contractId, sha256 }, entity }`, where `sha256` is the target's `computedSha256`. Level 1 checks the shape. When the caller supplies the target contract, level 2 checks the entity and the digest (a mismatch is an error). An unsupplied target is a readiness blocker under `nsc-exec/2`. Unresolved values follow I-14 | An unsupplied target as an advisory only |
| D31 | Composite matching | `value.match` lists, in the target's component order, each target component with the owner attribute that supplies it. Every component must be covered once. Each owner value is normalized by its own attribute and compared by I-7. A missing component makes the reference absent, never a partial match. `nsc-exec/2` retires `NSC-X02` for a covered composite target | Allow partial matches as unresolved |
| D32 | The N1 recipe | Components in declared order. Strings code point for code point, with no trim or case change. Numbers in their RFC 8785 form. `null` never appears (components are 1..1). The hash input is the RFC 8785 array of component strings in UTF-8. A `provisional` identifier is artifact id, pointer or row, and part chain | Concatenation with a declared separator (the current `algorithm: concatenate`) kept only for a single component |
| D33 | `NSC-A03` on a deliberate quarantine | Keep the advisory, and reword it to say that the match will be rejected when the key is absent | Suppress it for a 1..1 component; or add an entity-level missing-identity policy (the request's Q2) |
| D34 | Exclusive ownership of a column (R11) | Do not make it a validity rule. Add an advisory when two non-reference attributes on different entities read the same locator over the same collection locator. Semantic ownership stays with SDD (SDD-R4) | An explicit `source.role: owner or reader`; or nothing |
| D35 | Versions | A contract that uses any draft.4 member states `contractVersion: "1.1"`. An older reader rejects it cleanly at Level 1, because draft.3 fixes `contractVersion` to `"1.0"`, which `$schema` alone does not do. `"1.0"` contracts keep their verdicts and `nsc-exec/1` behaviour. A report names the profile; the default stays `nsc-exec/1` unless the contract declares the capabilities it needs. The type hierarchy and the entity source id (SDD, 2026-12-07) are assessed with the rest before the scope is frozen | Keep `"1.0"` and rely on `$schema`. That is rejected by the architect's correction 4 |

## 6. Effect on the estimate

Step 1 took one working day of the three-day timebox. The gap list confirms the shape we gave SDD:

- Three items need run-time semantics only: D24, D25 and D32.
- Six need new members: D26, D27, D28, D29, D30 and D31.
- Two are advisories or wording: D33 and D34.
- One is versioning: D35.

We see no reason yet to move the provisional range of three to four working weeks for a draft.4 validator. The
range depends on how many of D27 to D31 are accepted as proposed. NSC-GEN's build and end-to-end integration remain
outside it.
