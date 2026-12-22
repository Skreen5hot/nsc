"""Turn docs/NSC-VAL-V0.4-SPEC.md (a copy of v0.3.3) into the v0.4 draft edition.
Each replacement must match exactly once. Run from the repository root: python -I review/draft4/edit-spec-v0.4.py
"""
P = 'docs/NSC-VAL-V0.4-SPEC.md'
s = open(P, encoding='utf-8').read()
s = s.replace('\r\n', '\n')

def rep(old, new):
    global s
    n = s.count(old)
    assert n == 1, f'{n} matches for: {old[:70]!r}'
    s = s.replace(old, new)

head_end = s.index('**How to read identifiers.**')
s = '''# NSC Validator Specification (NSC-VAL) v0.4

**Status:** Draft for the architect, 2026-12-22. Written from decisions D24 to D35, accepted by the architect on 2026-12-22 (`review/eg-step1/STEP1-EVIDENCE.md` §5). Not ratified and not built. **Edition:** build edition, prepared for an agent build loop. **Governs:** Normalized Source Contract (NSC) contract versions 1.0 and 1.1, schema `1.0-draft.4`.

**What v0.4 changes from v0.3.3.** A contract of version 1.0 keeps its verdict, its diagnostics and its readiness under `nsc-exec/1`; only the version identifiers in its report change (T-24). Version 1.1 adds the members the Evidence Graph requests need, the members SDD asked for on 2026-12-05 (R4, R7), and a second execution profile.

| Change | Decision | Where | Effect on the v0.3.3 build |
| --- | --- | --- | --- |
| Schema `1.0-draft.4`: contract version `1.1`, a declared `profile`, and the members below. Every draft.3 contract has the same Level 1 result under draft.4 | D35 | §3.2, §3.4, §5.5 | New vendored schema function; rebuild `types` |
| A 1.0 contract may not hold a 1.1 member (FR-122) | D35 | §3.4 | Rebuild `rules-reference` |
| Execution profile `nsc-exec/2`, chosen by the contract; `nsc-exec/1` unchanged. FR-202 depends on the profile; two new blockers (FR-208, FR-209) | D35 | §3.4, §5.3, §12 | Rebuild `rules-reference`, `report` |
| Records established from the parts of a value: a collection with `parent` (FR-123; FR-107, FR-112 and FR-206 extended) | D27 | §13.2, §13.7 I-17 | Rebuild `contract-index`, `rules-reference`, `rules-value` |
| Per-collection contributions and locators (FR-124; FR-107 reads the effective locator) | D28, request R4 | §13.7 I-18 | As above |
| Identity assurance, `source-key` or `designation` (FR-125) | D28 | §13.7 I-19 | Rebuild `rules-reference` |
| References by location (FR-126), by component (FR-127), and to another contract (FR-128, FR-208), with supplied target contracts | D29, D31, D30 | §7, §13.7 I-20, I-22, I-23 | Rebuild `rules-reference`, `nsc-validator` (option `targets`), `cli` (`--target`) |
| Lineage: `id` and `version` on a normalization step (FR-129) | D26 | §13.3 | Rebuild `rules-value` |
| How `split` and `regex-extract` run, and what an empty element gives | D24, D25 | §13.3, §13.4 | None: the validator runs nothing |
| The identity recipe N1; gate G4 closes | D32 | §13.7 I-21 | None |
| `NSC-A03` reworded | D33 | §5.4 | None: message text is not tested |
| `NSC-A08`: two non-reference attributes of different entities read the same place | D34 | §5.4 | Rebuild `rules-value` |
| An entity's own source id and a source type hierarchy (FR-130). **Proposed for the impact assessment; not frozen** | SDD R7, R4 (2026-12-07) | §13.10 | Rebuild `rules-reference` |
| Build `nsc-validator/1.2.0`, validator `nsc-val/0.4` | | §3.3 | Rebuild `types`, `nsc-validator` |
| Fixtures `eg.library.json` and `eg.roster.json`; groups T-21 to T-25 | | §9 | None |

**Not taken.** Step 1's finding F1 (a `provisional` identity must still name a component) is left as it is: relaxing it in the shared schema would make some contracts valid that are invalid under v0.3.3.

''' + s[head_end:]

# Workspace table
rep('| `vendor/nsc-schema-validate.mjs` | The NSC JSON Schema `1.0-draft.3` precompiled',
    '| `vendor/nsc-schema-validate.mjs` | The NSC JSON Schema `1.0-draft.4` precompiled')
rep('| `schema/nsc-v1.0-draft.3.schema.json` | The schema text, for reference and for the schema digest |',
    '| `schema/nsc-v1.0-draft.4.schema.json` | The schema text, for reference and for the schema digest. `schema/nsc-v1.0-draft.3.schema.json` stays for reference |')
rep('| `test/fixtures/` | Four contracts and `expected.json` (§9.1) |', '| `test/fixtures/` | Six contracts and `expected.json` (§9.1) |')

# §1.3
rep('`valid` is true only when `levelReached` equals the `maxLevel` asked for (§6.2), so a consumer that requires `levelReached: 2` calls `validate` with the default.',
    '`valid` is true only when `levelReached` equals the `maxLevel` asked for (§6.2), so a consumer that requires `levelReached: 2` calls `validate` with the default.\n\nA consumer whose validator binds schema `1.0-draft.3` refuses every version 1.1 contract with `NSC-S01` at `/contractVersion` (§3.4). That path tells it the contract is of a version it does not read, not that the contract is invalid.')

# §3.2, §3.3
rep('- `schemaVersion` is the string `1.0-draft.3`.', '- `schemaVersion` is the string `1.0-draft.4`.')
rep('For `1.0-draft.3` it is `59ff1b52a884a9f35e9b2e0bd73981f8ee079c5fea2cb05c3a74daad3d25663b`.',
    'For `1.0-draft.4` it is `f121c14a093809a0aee58473f241849e55cb47b7c7a2dae3456962d229b094b4`. (For `1.0-draft.3` it was `59ff1b52a884a9f35e9b2e0bd73981f8ee079c5fea2cb05c3a74daad3d25663b`.)')
rep('| `validator` | `nsc-val/0.3` |', '| `validator` | `nsc-val/0.4` |')
rep('| `build` | `nsc-validator/1.1.1`, naming this implementation and release. The v0.3.2 build was `nsc-validator/1.0.0` |',
    '| `build` | `nsc-validator/1.2.0`, naming this implementation and release. The v0.3.3 build was `nsc-validator/1.1.1` |')
rep('| `schemaVersion` | `1.0-draft.3` |\n', '''| `schemaVersion` | `1.0-draft.4` |

### 3.4 Contract versions and profiles

Decided by the architect on 2026-12-22 (D35).

- `contractVersion` is `"1.0"` or `"1.1"`. A contract that holds any member introduced in version 1.1 MUST state `"1.1"`; FR-122 lists those members.
- A validator that binds schema `1.0-draft.3` (v0.3.3 and earlier) fixes `contractVersion` to `"1.0"`, so it refuses every 1.1 contract at Level 1 with `NSC-S01` at `/contractVersion`, whatever else the contract holds. That is how an earlier reader refuses a newer contract. `$schema` plays no part in it.
- `profile`, a 1.1 member, names the execution profile the contract is written for: `nsc-exec/1` or `nsc-exec/2`. Absent means `nsc-exec/1`. Readiness is assessed against that profile (§12), and the report names it (§6.1). There is no option to choose another.
- A 1.0 contract is assessed against `nsc-exec/1` exactly as in v0.3.3, with the same diagnostics.
- A 1.1 contract assessed against `nsc-exec/1` is blocked by FR-209 wherever it uses a capability that only `nsc-exec/2` has. The same content may be ready under one profile and blocked under the other; nothing promises that readiness agrees across profiles.
''')

# §5 counts
rep('The catalogue has 33 codes in four families.', 'The catalogue has 45 codes in four families.')
rep('| R | `validity` | 16 | `valid: false` |', '| R | `validity` | 25 | `valid: false` |')
rep('| X | `readiness` | 7 | readiness `blocked`; `valid` unaffected |', '| X | `readiness` | 9 | readiness `blocked`; `valid` unaffected |')
rep('| A | `advisory` | 7 | none on either verdict |', '| A | `advisory` | 8 | none on either verdict |')
rep('"artifact" is `/source/artifacts/k`.', '"artifact" is `/source/artifacts/k`. A member name inside a path is escaped as RFC 6901 requires: the attribute id `att:agent/name` as a member of `locators` is `/collections/i/locators/att:agent~1name`.')

# §5.2
rep('every attribute `value.targetEntity` and every entity', 'every attribute `value.targetEntity` that is a string, and every entity')
rep('| FR-104 | NSC-R04 | A named `collection.artifact` MUST be defined.',
    '| FR-104 | NSC-R04 | This rule applies to collections without `parent`; a collection with `parent` has its root\'s bound artifact (§8.1). A named `collection.artifact` MUST be defined.')
rep('| FR-107 | NSC-R07 | An attribute locator or predicate locator MUST use a language allowed inside every collection that evaluates it (§13.2). | Locator, at `/language` |',
    '| FR-107 | NSC-R07 | An attribute\'s effective locator (§8.1) MUST use a language allowed inside each collection that the attribute is contributed by (§13.2). A predicate locator MUST use a language allowed inside the collection that holds it. The locator of a collection with `parent` MUST use a language allowed inside the parent. | Locator, at its `/language`: the attribute\'s `/source/locator/language` (once, however many collections it fails in), a per-collection locator\'s `/collections/i/locators/<id>/language`, a predicate locator\'s, or `/collections/i/locator/language` |')
rep('| FR-112 | NSC-R12 | Every `pattern` in a normalization operation (on an attribute or in `normalization.defaultStringOperations`)',
    '| FR-112 | NSC-R12 | Every `pattern` in a normalization operation (on an attribute, on a collection, or in `normalization.defaultStringOperations`)')
rep('''| FR-121 | NSC-R21 | When any collection declares at least one transport-artifact rule, `validation.accounting.classifications` MUST include `transport-artifact`. | Contract, at `/validation/accounting/classifications` |
''', '''| FR-121 | NSC-R21 | When any collection declares at least one transport-artifact rule, `validation.accounting.classifications` MUST include `transport-artifact`. | Contract, at `/validation/accounting/classifications` |
| FR-122 | NSC-R22 | A contract whose `contractVersion` is `"1.0"` MUST NOT hold a member introduced in version 1.1: `profile`; `id` or `version` on a normalization operation (on an attribute, on a collection, or in `normalization.defaultStringOperations`); `parent`, `normalization`, `contributes` or `locators` on a collection; `identity.assurance`; `value.resolution`; `value.match`; a `value.targetEntity` that is an object; `source` or `supertypes` on an entity. | Each such member, at its own path |
| FR-123 | NSC-R23 | A collection's `parent` MUST name a defined collection, and following `parent` from a collection MUST NOT return to it. | Collection, at `/parent`: once for each collection whose `parent` names no collection or that lies on a cycle |
| FR-124 | NSC-R24 | Each entry of a collection's `contributes` MUST name an attribute of the collection's entity. Each member name of its `locators` MUST name an attribute of that entity and, when `contributes` is present, one that it lists. When `contributes` is present it MUST list every identity component of the entity. | `/contributes/k` for an entry naming no such attribute; `/locators/<name>` for a member name that fails; `/contributes` once when an identity component is missing |
| FR-125 | NSC-R25 | `identity.assurance` MUST NOT be `designation` under `direct` or `composite` identity, and MUST NOT be stated under `provisional` identity. | Entity, at `/identity/assurance` |
| FR-126 | NSC-R26 | An attribute whose `value.resolution` is `same-location` MUST target a defined entity of this contract with `provisional` identity. For each collection of the attribute's entity, that target entity MUST have exactly one collection without `parent` whose bound artifact is the bound artifact of the collection's root (§8.1) and whose locator has the same `language` and `expression` as the root's. Not checked when the target is undefined (FR-102). | Attribute, at `/value/resolution`, once |
| FR-127 | NSC-R27 | In `value.match`, each `attribute` MUST name an attribute of the same entity that has a `source`, is not of kind `reference` and has `cardinality.max` 1, and no attribute may be named twice. When the target entity is known, defined in this contract or in a supplied target contract that FR-128 accepts, the `targetComponent` entries MUST be exactly its `identity.components`, in order. An attribute with `match` MUST have `cardinality.max` 1. | `/value/match/k/attribute` for an entry that fails or repeats; `/value/match` when the components differ; `/value/cardinality` for the maximum |
| FR-128 | NSC-R28 | A reference whose `targetEntity` is an object MUST have `containment` of `referenced`. When the caller supplies one or more target contracts (§7.1) with the pinned `contractId`, one of them MUST have the pinned `sha256` as its digest (§6.5), compared case-insensitively, and that contract MUST define an entity whose `id` is the pinned `entity`. | `/value/containment`; `/value/targetEntity/contract/sha256`; `/value/targetEntity/entity` |
| FR-129 | NSC-R29 | Within one normalization sequence (an attribute's `normalization`, a collection's `normalization`, or `normalization.defaultStringOperations`) the operations' `id`s MUST be distinct. | Operation, at `/normalization/n/id` (or `/normalization/defaultStringOperations/n/id`) for each repeat after the first |
| FR-130 | NSC-R30 | Each entry of an entity's `supertypes` MUST name a defined entity other than itself, and following `supertypes` from an entity MUST NOT return to it. | `/supertypes/k` for an entry that fails; `/supertypes` once when the entity lies on a cycle |
''')

# §5.3
rep('### 5.3 Readiness blockers (X), profile `nsc-exec/1`\n\nA blocker marks a valid contract that does not satisfy a capability of §12.',
    '### 5.3 Readiness blockers (X)\n\nA blocker marks a valid contract that does not satisfy a capability of its profile (§3.4, §12).')
rep('| FR-201 | NSC-X01 | A locator (collection, attribute or predicate) has `confidence` of `placeholder`. | Locator |',
    '| FR-201 | NSC-X01 | A locator (collection, attribute, per-collection or predicate) has `confidence` of `placeholder`. | Locator |')
rep('| FR-202 | NSC-X02 | An attribute of kind `reference` targets a defined entity whose identity strategy is not `direct`. | Attribute, at `/value/targetEntity` |',
    '| FR-202 | NSC-X02 | Under `nsc-exec/1`: an attribute of kind `reference` with a string `targetEntity`, no `resolution` of `same-location` and no `match` targets a defined entity whose identity strategy is not `direct`. Under `nsc-exec/2`: a reference resolved by value (no `resolution` of `same-location`) targets an entity, defined in this contract or in a supplied target contract that FR-128 accepts, whose identity is `provisional`; or, when the reference has no `match`, whose identity is `composite`, or `observation` with more than one component. | Attribute, at `/value/targetEntity` |')
rep('| FR-204 | NSC-X04 | A collection has no bound artifact because the source lists none. | Collection |',
    '| FR-204 | NSC-X04 | A collection without `parent` has no bound artifact because the source lists none. | Collection |')
rep('| FR-206 | NSC-X06 | A normalization operation receives a value whose statically known type or shape it does not accept (§13.3). | Attribute, at `/normalization/n` for the first such operation |',
    '| FR-206 | NSC-X06 | A normalization operation, on an attribute or on a collection, receives a value whose statically known type or shape it does not accept (§13.3). | Attribute or collection, at `/normalization/n` for the first such operation |')
rep('''| FR-207 | NSC-X07 | A bound artifact states a media type that is neither JSON nor delimited text, and FR-104 did not fire for that binding. | Artifact, at `/mediaType` |
''', '''| FR-207 | NSC-X07 | A bound artifact states a media type that is neither JSON nor delimited text, and FR-104 did not fire for that binding. | Artifact, at `/mediaType` |
| FR-208 | NSC-X08 | Under `nsc-exec/2`: a reference's `targetEntity` names another contract, and no supplied target contract has the pinned `contractId`. | Attribute, at `/value/targetEntity` |
| FR-209 | NSC-X09 | A contract of version `1.1` whose profile is `nsc-exec/1` uses a capability that only `nsc-exec/2` has: a collection's `parent`, `contributes` or `locators`; a `value.resolution` of `same-location`; a `value.match`; or a `value.targetEntity` that is an object. | The member, at its path |
''')

# §5.4
rep('| FR-303 | NSC-A03 | A component of a `direct` or `composite` identity has any such absence action. | Attribute, at `/absence` |',
    '| FR-303 | NSC-A03 | A component of a `direct` or `composite` identity has any such absence action, so a match whose key is absent will be rejected (§13.4). | Attribute, at `/absence` |')
rep('''| FR-307 | NSC-A07 | An entity has `observation` identity and states no `collisionPolicy`. | Entity, at `/identity` |
''', '''| FR-307 | NSC-A07 | An entity has `observation` identity and states no `collisionPolicy`. | Entity, at `/identity` |
| FR-308 | NSC-A08 | Two attributes of different entities, neither of kind `reference`, have the same effective locator (`language` and `expression`) in collections without `parent` that have the same bound artifact and locators with the same `language` and `expression`. The column or member is read by two owners; the Semantic Data Dictionary decides which one the value is about (D34). | Attribute, at the attribute, for each such attribute after the first in contract order |
''')

# §5.5
rep('required operands of each classification predicate; the `observation` and `rejected` accounting classifications; identity component counts per strategy.',
    'required operands of each classification predicate; the `observation` and `rejected` accounting classifications; identity component counts per strategy; the two forms of a collection, with and without `parent`; which attributes have no `source` (a `same-location` reference, or a reference with `match`); that `resolution` and `match` appear only on references and never together; that a `same-location` reference names its target by a string; `version` only beside `id` on a normalization operation.')

# §6.1
rep('  validator: string             // "nsc-val/0.3"', '  validator: string             // "nsc-val/0.4"')
rep('  schemaVersion: string         // "1.0-draft.3"', '  schemaVersion: string         // "1.0-draft.4"')
rep('  options: { maxLevel: 0 | 1 | 2 }  // the options in effect, after defaulting',
    '  options: { maxLevel: 0 | 1 | 2, targets?: { contractId: string, sha256: string }[] }  // the options in effect')
rep('  readiness: { profile: "nsc-exec/1", status: "ready" | "blocked" | "not-assessed" }',
    '  readiness: { profile: "nsc-exec/1" | "nsc-exec/2", status: "ready" | "blocked" | "not-assessed" }')
rep('''  message: string               // one English sentence
}
```
''', '''  message: string               // one English sentence
}
```

- `options.targets` is present only when the caller passed `targets` (§7.1). It lists each supplied target contract that was used, as its `contractId` and digest, sorted by `contractId` and then by `sha256`.
- `readiness.profile` is `nsc-exec/2` when Level 1 passed and the contract states `profile: "nsc-exec/2"`. Otherwise it is `nsc-exec/1`, the fault report included.
''')

# §7.1
rep('validate(input: ArrayBuffer | ArrayBufferView | string | unknown, options?: { maxLevel?: 0 | 1 | 2 }): ValidationReport',
    'validate(input: ArrayBuffer | ArrayBufferView | string | unknown, options?: { maxLevel?: 0 | 1 | 2, targets?: unknown[] }): ValidationReport')
rep('- There is no option to disable a rule.',
    '''- `targets` is honored only when it is an own data property of `options` holding an array. Each element is read as an own data property and admitted as §4 admits an input. An element that is not admissible, is not a JSON object, or has no string `contractId` is ignored. A target contract is never validated: only its `contractId`, its digest (§6.5) and its `entities` are read, by FR-127, FR-128, FR-202 and FR-208.
- There is no option to disable a rule or to choose a profile.''')

# §7.2
rep('''`--pretty` prints the report as indented JSON instead of the canonical form. |
''', '''`--pretty` prints the report as indented JSON instead of the canonical form. |
| FR-504 | `--target <file>` may be given any number of times. Each file is read as bytes and passed in `targets`, in the order given. A file that cannot be read is a usage error with exit code 64 and a one-line message on standard error. |
''')

# §8
rep('| contract-index | `src/contract-index.mjs` | `buildIndex(contract)` (§8.1) | types |',
    '| contract-index | `src/contract-index.mjs` | `buildIndex(contract, targets?)` (§8.1) | types |')
rep('| rules-reference | FR-101, FR-102, FR-103, FR-104, FR-105, FR-106, FR-109, FR-111, FR-121, FR-202, FR-204, FR-305, FR-307 |',
    '| rules-reference | FR-101, FR-102, FR-103, FR-104, FR-105, FR-106, FR-109, FR-111, FR-121, FR-122, FR-123, FR-124, FR-125, FR-126, FR-127, FR-128, FR-130, FR-202, FR-204, FR-208, FR-209, FR-305, FR-307 |')
rep('| rules-value | FR-107, FR-108, FR-112, FR-114, FR-120, FR-201, FR-203, FR-205, FR-206, FR-207, FR-302, FR-303, FR-304 |',
    '| rules-value | FR-107, FR-108, FR-112, FR-114, FR-120, FR-129, FR-201, FR-203, FR-205, FR-206, FR-207, FR-302, FR-303, FR-304, FR-308 |')
rep('| nsc-validator | FR-99 |', '| nsc-validator | FR-99; reading and admitting `targets` (§7.1) |\n| cli | FR-501, FR-502, FR-503, FR-504 |')
rep('''`buildIndex(contract)` is computed once per validation and passed to the rule modules. It never throws on a schema-valid contract. It returns:''',
    '''`buildIndex(contract, targets)` is computed once per validation and passed to the rule modules. `targets` is an array of `{ contractId, sha256, contract }`, one for each supplied target contract that `nsc-validator` admitted (§7.1); it defaults to an empty array. The index never throws on a schema-valid contract. It returns:''')
rep('''- `boundArtifact(collection)`: the collection's **bound artifact**. It is the artifact the collection names; or, when it names none and the source lists exactly one artifact, that artifact; otherwise `undefined`.''',
    '''- `collectionById`: a map from collection id to the first collection with that id;
- `rootOf(collection)`: the collection itself when it has no `parent`; otherwise the collection without `parent` reached by following `parent` through `collectionById`; `undefined` when a `parent` names no collection or a cycle is met;
- `boundArtifact(collection)`: the collection's **bound artifact**. For a collection with `parent`, it is the bound artifact of `rootOf(collection)`, or `undefined` when there is no root. Otherwise it is the artifact the collection names; or, when it names none and the source lists exactly one artifact, that artifact; otherwise `undefined`;
- `effectiveLocator(collection, attribute)`: `undefined` when the collection has `contributes` and it does not list the attribute's id; otherwise the collection's own `locators` member named by the attribute's id, when there is one; otherwise the attribute's `source.locator`, or `undefined` when the attribute has no `source`. An attribute is **contributed by** a collection of its entity when this is not `undefined`;
- `profile`: `"nsc-exec/2"` when the contract's `profile` is exactly that string, else `"nsc-exec/1"`;
- `targets`: a map from `contractId` to the array of supplied target contracts with that id, in the order given.''')

# §9
rep('`test/fixtures/` holds four contracts.', '`test/fixtures/` holds six contracts.')
rep('''| `jira.placeholder.json` | A valid contract holding one placeholder locator | valid, blocked, `NSC-X01` |
''', '''| `jira.placeholder.json` | A valid contract holding one placeholder locator | valid, blocked, `NSC-X01` |
| `eg.library.json` | Version 1.1, `nsc-exec/2`: Evidence Graph scenario A. Authors established from the parts of a credit line, with `observation` identity and `designation` assurance; lineage ids | valid, ready, 2 advisories |
| `eg.roster.json` | Version 1.1, `nsc-exec/2`: Evidence Graph scenario B. Items and stewards from parts, agents from two collections with per-collection contributions, same-location references to per-row duties | valid, ready, 4 advisories |
''')
rep('| T-4 | Isolated negatives | For each of the 16 R, 7 X and 7 A requirements,',
    '| T-4 | Isolated negatives | For each of the 16 R, 7 X and 7 A requirements of v0.3.3,')
rep('''| T-20 | Temporal values |''', '''| T-21 | Versions | For each member FR-122 lists, adding it to a clean 1.0 fixture gives exactly one `NSC-R22`, at that member. Each 1.1 fixture with `contractVersion` set to `"1.0"` is invalid with only `NSC-R22` diagnostics |
| T-22 | Version 1.1 fixtures | `eg.library.json` and `eg.roster.json` match `expected.json`, with `readiness.profile` `nsc-exec/2`. Without `profile` they are blocked under `nsc-exec/1` with exactly the diagnostics of §9.5 |
| T-23 | Target contracts | A reference to another contract is blocked by `NSC-X08` when no target is supplied; is ready when the pinned contract is supplied; gives `NSC-R28` at `/value/targetEntity/contract/sha256` when a contract with that `contractId` but another digest is supplied, and at `/value/targetEntity/entity` when the entity is missing. `options.targets` lists what was used. Inadmissible targets are ignored without an exception |
| T-24 | Version 1.0 unchanged | Every report the v0.3.3 pinned tests and the acceptance test assert is the same, except `validator`, `build`, `schemaVersion` and `schemaSha256` |
| T-25 | New rules | One isolated negative on a 1.1 fixture for FR-123 to FR-130, FR-208, FR-209 and FR-308, and for the extensions of FR-107, FR-112 and FR-206 (§9.3) |
| T-20 | Temporal values |''')
rep('''`test/acceptance.test.mjs` belongs to no module. It exercises `NSCValidator` only, covers T-1 to T-19, never asserts on message text, and was developed against a separate reference implementation so that it checks any build independently. It is unchanged in v0.3.3. T-20 is asserted by the pinned tests of `rules-value` and `nsc-validator`.''',
    '''`test/acceptance.test.mjs` belongs to no module. It exercises `NSCValidator` only, covers T-1 to T-19, never asserts on message text, and was developed against a separate reference implementation so that it checks any build independently. In v0.4 one line changes: its API check names schema `1.0-draft.4` and that schema's digest. T-20 to T-25 are asserted by the pinned tests of the modules and of `nsc-validator`.

### 9.5 The version 1.1 fixtures under `nsc-exec/1`

With the member `profile` removed (and the digest recomputed), each fixture is valid and blocked. Its diagnostics are its advisories of §9.1 and:

| Fixture | Blockers |
| --- | --- |
| `eg.library.json` | `NSC-X09` at `/collections/2/parent`; `NSC-X02` at `/entities/0/attributes/3/value/targetEntity` (authors: an `observation` target) |
| `eg.roster.json` | `NSC-X09` at `/collections/1/parent`, `/collections/2/contributes`, `/collections/2/locators`, `/collections/3/parent`, `/collections/3/contributes`, `/entities/1/attributes/1/value/resolution` and `/entities/3/attributes/1/value/resolution`; `NSC-X02` at `/entities/0/attributes/2/value/targetEntity` and `/entities/0/attributes/3/value/targetEntity` |''')

# §10 playground: name the four buttons
rep('| FR-403 | Four buttons load the four fixtures of `test/fixtures/` into the text area',
    '| FR-403 | Four buttons load the four fixtures `jira.clean.json`, `tabular.clean.json`, `jira.default.json` and `jira.placeholder.json` of `test/fixtures/` into the text area')

# §11
rep('- No comparison between two contracts.', '- No comparison between two contracts. A supplied target contract is read only for its `contractId`, its digest and its entities (§7.1); it is not validated.')

# §12
rep('''## 12. Execution profile `nsc-exec/1`

Readiness is `ready` when a valid contract satisfies every row. The X rules of §5.3 are the complete test of this table.''',
    '''## 12. Execution profiles

Readiness is `ready` when a valid contract satisfies every row of its profile (§3.4). The X rules of §5.3 are the complete test of these tables.

### 12.1 `nsc-exec/1`''')
rep('''| Normalization | All 17 operations, in order, element-wise over lists | An operation receives a value it is statically known not to accept | FR-206 |
''', '''| Normalization | All 17 operations, in order, element-wise over lists | An operation receives a value it is statically known not to accept | FR-206 |
| Version 1.1 capabilities | None of `parent`, `contributes`, `locators`, `same-location`, `match`, or a reference to another contract | A 1.1 contract uses one | FR-209 |

### 12.2 `nsc-exec/2`

Everything `nsc-exec/1` supports, with references widened, and:

| Capability | `nsc-exec/2` supports | A valid contract fails it when | Requirement |
| --- | --- | --- | --- |
| Parts | Collections with `parent` (§13.7, I-17) | never | none |
| Contributions | `contributes` and `locators` (I-18) | never | none |
| References by value | To `direct`; to `observation` with one component (I-21); to `composite` or `observation` with `match` (I-23) | The target's identity is `provisional`, or `composite` or multi-component `observation` without `match` | FR-202 |
| References by location | `same-location` to `provisional` (I-20) | never; FR-126 makes it valid | none |
| References to another contract | The pinned target contract is supplied (I-22) | No supplied contract has the pinned `contractId` | FR-208 |
''')

# §13.2
rep('''| `rows` | `column`, `sql-column` |

An attribute's locator must be allowed inside **every** collection that targets its entity. A predicate's locators are value locators of the collection that holds the predicate.''',
    '''| `rows` | `column`, `sql-column` |
| any, for a collection with `parent` | `json-pointer` |

An attribute's effective locator (§8.1) must be allowed inside **every** collection that it is contributed by. A predicate's locators are value locators of the collection that holds the predicate.

Inside a collection with `parent`, the record is one part, a single value (§13.7, I-17). The pointer `""` selects it; any other pointer finds its member missing. The collection's own locator is a value locator of its parent: it is evaluated with each match of the parent as the root, and must use a language allowed inside the parent.''')

# §13.3
rep('A scalar operation applied to a list applies to each element. `parse-date` and `parse-datetime` yield a value in the lexical form of §13.8.',
    '''A scalar operation applied to a list applies to each element. `parse-date` and `parse-datetime` yield a value in the lexical form of §13.8.

**How `split` and `regex-extract` run (D24).** `split` is ECMAScript `String.prototype.split` with the separator taken as a literal string. It keeps empty elements: `"a||b"` split on `|` gives `"a"`, `""` and `"b"`. `regex-extract` runs `new RegExp(pattern, "u")` once against the string. When the pattern has a capture group, the result is the first group's text, or the empty string when that group took no part in the match. When it has none, the result is the whole first match. When nothing matches, the result is the empty string, and what happens to it is said under Empty elements.

**Empty elements (D25).** After the last operation, the attribute's `emptyString` absence action applies to each element of a final list that is the empty string. `preserve` keeps the empty string. `error` makes the observation fail, as for an empty source value. Every other action leaves that position a **hole**: no value, and for a reference no key and no link. A hole is counted as absent, never as unresolved. Positions are not renumbered: in `"QA76.9 - Data structures||TJ211"` split on `|`, `TJ211` keeps position 2. For a collection with `parent`, an empty element is not a part (I-17).

**Lineage (D26).** An operation may carry an `id` and a `version`. For every final value a processor MUST keep its lineage: for each operation in order, its `id` and `version` when it has them, and for each operation that produced a list, the position of the element the value descends from. Positions start at 0 and count empty elements. Lineage is kept whether or not any other member refers to an operation, and the source value stays recoverable (I-4). FR-129 keeps the ids of one sequence distinct.

**Collections with `parent`.** FR-206 also analyzes a collection's `normalization`, as for an attribute of kind `string` with `max` `*`, starting from the collection locator's language. FR-304 does not apply to a collection.''')

# §13.4
rep('The lenient actions are `no-observation`, `no-value` and `normalize-to-null`.',
    '''The lenient actions are `no-observation`, `no-value` and `normalize-to-null`.

The absence policy applies again, element by element, to the empty strings in a final list (§13.3, D25).

A component of `direct` or `composite` identity whose absence action is lenient leaves the match with no key. Its 1..1 cardinality then fails and the match is classified `rejected`. That is how a contract quarantines a record with no key, and it is what `NSC-A03` reports (D33).''')

# §13.7
rep('''*Added 2026-12-02 by decision D20. Amended 2026-12-08 by decision D21. It changes no rule, no schema member and no
report member.*''', '''*Added 2026-12-02 by decision D20. Amended 2026-12-08 by decision D21, 2026-12-09 by decisions D22 and D23, and
2026-12-22 by decisions D26 to D32 (I-17 to I-23), which apply to version 1.1 members.*''')
rep('| Match | One node or row that a collection\'s locator selects in its bound artifact |',
    '| Match | One node or row that a collection\'s locator selects in its bound artifact, or one part of a value (I-17) |')
rep('| `observation` | Derived from the values of the chosen components | One record,',
    '| `observation` | Derived from the values of the chosen components by the recipe of I-21 | One record,')
rep('| `provisional` | The collection match: its collection and its location in the artifact. How it is serialized stays under N1 |',
    '| `provisional` | The collection match: its collection and its location in the artifact, written as I-21 says |')
rep('Under `observation`, when the derived identifiers are equal; the recipe that derives them is N1 and remains open. Under `provisional`, never.',
    'Under `observation`, when the identifiers that I-21 derives are equal. Under `provisional`, never.')
rep('with its location: the artifact id, and the JSON Pointer of the match or its data row number. |',
    'with its location: the artifact id, the JSON Pointer of the match or its data row number, and for a part its part chain (I-17). |')
rep('''**References.** A `reference` resolves when a retained record of the target entity has an identifier equal to the
reference's final normalized value.''', '''**References.** A `reference` resolved by value resolves when a retained record of the target entity has an identifier
equal to the one the reference's final normalized value gives under the target's recipe (I-21), or, with `match`, the
one its components give (I-23).''')
rep('''| I-16 | A `reference` with max `*` holds a sequence of keys.''', '''| I-16 | A `reference` with max `*` holds a sequence of keys.''')
rep('''**Codes.** A finding made while running a contract against data is not a validator finding''', '''**Version 1.1.** *Added 2026-12-22 by decisions D26 to D32.*

| # | Statement |
| --- | --- |
| I-17 | **Parts (D27).** A collection with `parent` takes its matches from the parts of a value. Its locator is evaluated with each match of the parent as the root, for every parent match that the parent's record classification does not class as a transport artifact, whether or not that match is later rejected. A missing, `null`, empty-string or empty-array result gives no parts. Otherwise the collection's `normalization` runs on it (§13.3), and each final scalar that is not the empty string is one match of the collection: a **part**. An empty element is not a match, an observation or a rejection, and I-11 does not count it. A part's location is its root match's location, then the part chains of the parts it descends from, then its own part chain: the positions of §13.3, Lineage. Inside a part the record is the part's value (§13.2). Parts are matches like any other: they are classified, observed, folded (I-1 to I-9) and counted (I-11). |
| I-18 | **Contributions (D28, request R4).** For a match of a collection with `contributes`, an attribute the list does not name has *no observation* (I-5): nothing is located for it. An attribute named in the collection's `locators` is located with that locator in that collection. Observations from several collections fold by identifier (I-1), and an attribute one collection does not contribute contradicts nothing (I-6). Each observation stays traceable to its collection (I-4). |
| I-19 | **Assurance (D28).** `identity.assurance` states what an identifier is: `source-key`, a key the source assigned, or `designation`, a name or label the source uses. `direct` and `composite` identity are `source-key` whether or not they say so. `observation` identity states its assurance; when it does not, a consumer MUST NOT take it as `source-key`. `provisional` identity is a location and states none. Folding never raises assurance: a record of an entity whose identifiers are designations stays a designation, whichever collections contributed to it. Equal designations make one record of the contract (I-1); they establish nothing about real-world identity. |
| I-20 | **Same-location references (D29).** A `reference` with `resolution: same-location` takes no value from the source. For an observation of the owner, its value is the identifier of the match, in the one target collection that FR-126 aligns with the owner's root collection, at the owner's root location. It resolves when that match is part of a retained record; otherwise it is unresolved and keeps that location as its key (I-14). Its value is a stated outcome like any other (I-5 to I-7): when two observations of one record name different targets, they disagree, and the record is in collision under its entity's policy. In Appendix B of the Evidence Graph request, item `AB` is observed in rows 0 and 1, whose duties differ, so `AB` is in collision on its duty reference. |
| I-21 | **The identity recipe (N1, D32).** The string of a component value is the value itself, code point for code point, with no trimming and no change of case, for kinds `string`, `uri`, `date`, `time`, `datetime` and `binary`; the number as RFC 8785 writes it, for `integer` and `decimal`; `true` or `false`, for `boolean`. Each component MUST yield exactly one value in an observation; a match whose component yields none, or several, has no identifier and is classified `rejected`. The identifier is then: under `direct`, its component's string; under `composite`, the component strings in declared order, written out as their RFC 8785 array; under `observation` with `algorithm: concatenate`, the component strings in declared order joined by `separator` (the empty string when absent), so one component gives its own string; under `observation` with `algorithm: sha256`, the lowercase hexadecimal SHA-256 of the UTF-8 bytes of the RFC 8785 array of the component strings in declared order; under `provisional`, the RFC 8785 array of the collection id, the artifact id, the match's JSON Pointer or its data row number written as a decimal string, and the positions of its part chain. `concatenate` with several components can make two different sequences equal; `sha256` cannot. A reference resolved by value to an `observation` target with one component applies the target's recipe to each of its values (I-16). |
| I-22 | **References to another contract (D30).** A `reference` whose `targetEntity` names another contract resolves against the records that contract's run retains, by the target entity's recipe. The pin is the target's `contractId` and its digest (§6.5, the validator's `computedSha256`), not the bytes of its file. The content pin of an accepted target Semantic Data Dictionary is separate, and it belongs to that service. A processor that cannot obtain the pinned contract, or obtains one with another digest, links nothing: every value is unresolved (I-14). A cross-contract reference links records of two contracts; it never states that they are about the same thing. |
| I-23 | **Component matching (D31).** A `reference` with `match` takes one value per observation: the sequence of the matched attributes' final normalized values, in the target's component order, each normalized by its own attribute. It resolves when a retained target record has an identifier equal to it, compared component by component (I-2), or, for an `observation` target, equal to the identifier I-21 derives from that sequence. When any matched attribute has no value, the reference is a statement of no value: absent, never unresolved, and never a partial match. |

**Codes.** A finding made while running a contract against data is not a validator finding''')
rep('''**Still open (gate G4).** The exact recipe for a derived identifier: the canonical form of component values, their
order and the algorithm inputs (N1). It is needed only by `composite`, `observation` and `provisional` identity. A
contract whose entities all have `direct` identity can be executed without it.''',
    '''**Gate G4.** Closed by D32 on 2026-12-22: I-21 is the derivation recipe (N1). N2 and N3 were settled by D20 and D21.''')
rep('''- A producer facing a source with no key defaults to `provisional`.''', '''- A `designation` identifier names a record by what the source calls something. Two records with equal designations
  are one record of the contract; whether two names name one thing is for the Semantic Data Dictionary (I-19).
- A producer facing a source with no key defaults to `provisional`.''')

s = s.rstrip('\n') + '''

### 13.10 Entity source identity and type hierarchy

**Proposed for the impact assessment of draft.4; not frozen** (SDD requests R7 and R4, accepted for draft.4 on 2026-12-07).

- `entity.source.sourceId` is the entity's own identifier in its source system, the counterpart of `attribute.source.sourceId`. A Jira object type's external id goes there. `entity.source.sourceType` is the source's name for the kind of thing it is.
- `entity.supertypes` lists entities of this contract that the source declares this entity a subtype of. FR-130 keeps the hierarchy well formed.
- Neither member changes identity, folding or references. A subtype's records are not records of its supertype, and attributes are not inherited. A consumer may show the hierarchy and use it to flag inherited attributes.
'''
open(P, 'w', encoding='utf-8', newline='\n').write(s)
print('ok', len(s.splitlines()), 'lines')
