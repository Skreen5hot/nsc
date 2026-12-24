# NSC Validator: implementation plan

Plan for building the NSC Validator from `NSC-VAL-V0.4-SPEC.md`. **Draft for the architect, 2026-12-22**; the v0.3.3 edition of this plan was accepted. One module per unit, leaf modules first. Each module imports its dependencies by name and does not re-implement them.

**v0.4 rebuild.** Rebuilt from v0.3.3: `types`, `contract-index`, `rules-reference`, `rules-value`, `report`, `nsc-validator`, `cli` (spec, change table). Kept as built: `pointer`, `jcs`, `strict-json`, `admission`, `locator-grammar`, `normalization`, `schema-check`, `rules-provenance`, `playground`. The build loop resumes past any module whose files exist, so the files of the rebuilt modules are removed before the build starts.

**Revision of 2026-12-23 (D36).** Rebuilt from the candidate at commit `4110132`: `types` (the new schema digest of §3.2; `NSC-R31` in the catalogue) and `rules-reference` (FR-131; `restates` in FR-122's list). Every other module is kept as built. The vendored schema function is regenerated before the build (`vendor/PROVENANCE.md`); it is not built by the loop. D37 to D40 are processor semantics, so they need no rebuild, and so are D41 and D42 (2026-12-24). The first rebuild of `rules-reference` also checked the attributes of an incomplete constraint; FR-111 now says they are not checked, as in build 1.1.1, so `rules-reference` is rebuilt again and `types` is kept from that build.

Already in the workspace and not to be rebuilt: `vendor/nsc-schema-validate.mjs`, `vendor/sha256.mjs`, `schema/`, `test/run.mjs`, `test/_assert.mjs`, `test/fixtures/`, `test/acceptance.test.mjs`.

Test command: `node test/run.mjs`. Test directory: `test`.

```modules
[
  { "id": "types", "files": ["src/types.mjs"], "depends_on": [],
    "covers": ["§3.3", "§3.4", "§5", "§6.1"],
    "scope": "Constants and lookup tables: validator, profile and schema identifiers (both execution profiles); class and level of each diagnostic code; allowed value-locator languages per collection language; the lenient absence actions. No logic beyond lookups." },
  { "id": "pointer", "files": ["src/pointer.mjs"], "depends_on": [],
    "covers": ["§13.1"],
    "scope": "RFC 6901 JSON Pointer: grammar check, segment escaping, and strict resolution against a document (own properties only; array indices without leading zeros)." },
  { "id": "jcs", "files": ["src/jcs.mjs"], "depends_on": [],
    "covers": ["§6.5"],
    "scope": "RFC 8785 canonical JSON serialization of an admitted value." },
  { "id": "strict-json", "files": ["src/strict-json.mjs"], "depends_on": [],
    "covers": ["§4.1", "§4.4"],
    "scope": "A strict RFC 8259 parser that rejects duplicate member names, unpaired surrogates, inexact integers and nesting over 128 levels, and throws Inadmissible with a one-sentence message." },
  { "id": "admission", "files": ["src/admission.mjs"], "depends_on": ["strict-json"],
    "covers": ["§4.2", "§4.3", "§4.5", "FR-10"],
    "scope": "Level 0: admit bytes, text or a parsed value; return a private deep copy that is a JSON object, or throw Inadmissible. Inspect members by property descriptor and never invoke an accessor." },
  { "id": "locator-grammar", "files": ["src/locator-grammar.mjs"], "depends_on": [],
    "covers": ["§13.1"],
    "scope": "The NSC JSONPath profile grammar and the ordered-row-range check, as pure predicates over strings." },
  { "id": "normalization", "files": ["src/normalization.mjs"], "depends_on": ["types"],
    "covers": ["§13.3"],
    "scope": "Static analysis of a normalization sequence over the abstract value: returns a blocker, an advisory, or neither. Must reproduce every vector in the spec table." },
  { "id": "schema-check", "files": ["src/schema-check.mjs"], "depends_on": ["types"],
    "covers": ["§3.2", "§5.1", "§5.5", "FR-11"],
    "scope": "Level 1: call the vendored precompiled schema function and turn each of its errors into one NSC-S01 diagnostic. Does not implement a schema engine." },
  { "id": "contract-index", "files": ["src/contract-index.mjs"], "depends_on": ["types"],
    "covers": ["§3.4", "§8.1", "§13.2"],
    "scope": "Build the per-validation index: entities, artifacts, collections per entity and by id, each collection's root (through parent) and bound artifact, each attribute's effective locator in a collection, the execution profile, and the supplied target contracts by contractId." },
  { "id": "rules-reference", "files": ["src/rules-reference.mjs"], "depends_on": ["types", "contract-index"],
    "covers": ["§3.4", "§8.1", "§12", "FR-101", "FR-102", "FR-103", "FR-104", "FR-105", "FR-106", "FR-109", "FR-111", "FR-121", "FR-122", "FR-123", "FR-124", "FR-125", "FR-126", "FR-127", "FR-128", "FR-130", "FR-131", "FR-202", "FR-204", "FR-208", "FR-209", "FR-305", "FR-307"],
    "scope": "Level 2 rules about identifiers, versions, references, identity, constraints, collections with parent, contributions, supertypes, restated attributes and artifact binding, and the reference capabilities of the execution profile. One diagnostic per unit of emission, at the stated path." },
  { "id": "rules-value", "files": ["src/rules-value.mjs"], "depends_on": ["types", "contract-index", "locator-grammar", "normalization"],
    "covers": ["§8.1", "§12", "§13.2", "§13.4", "§13.5", "§13.6", "§13.8", "FR-107", "FR-108", "FR-112", "FR-114", "FR-120", "FR-129", "FR-201", "FR-203", "FR-205", "FR-206", "FR-207", "FR-302", "FR-303", "FR-304", "FR-308"],
    "scope": "Level 2 rules about locators, patterns, value constraints, evidence, absence, normalization sequences, and the artifact capabilities of the execution profile." },
  { "id": "rules-provenance", "files": ["src/rules-provenance.mjs"], "depends_on": ["types", "contract-index", "pointer", "jcs"],
    "covers": ["§6.5", "§8", "§13.1", "FR-116", "FR-117", "FR-301", "FR-306"],
    "scope": "The contract digest (canonical form without the recorded digest, hashed with the vendored SHA-256) and the Level 2 rules about recorded digests and decision targets." },
  { "id": "report", "files": ["src/report.mjs"], "depends_on": ["types", "jcs"],
    "covers": ["§6.1", "§6.2", "§6.3", "§6.4"],
    "scope": "Assemble a report from diagnostics: ordering, summary counts, both verdicts, the fault report, and canonical serialization." },
  { "id": "nsc-validator", "files": ["src/nsc-validator.mjs"],
    "depends_on": ["types", "pointer", "jcs", "strict-json", "admission", "locator-grammar", "normalization", "schema-check", "contract-index", "rules-reference", "rules-value", "rules-provenance", "report"],
    "covers": ["§3.1", "§3.3", "§3.4", "§6", "§7.1", "§9", "§12", "§13", "FR-99", "T-1", "T-2", "T-3", "T-4", "T-5", "T-6", "T-7", "T-8", "T-9", "T-10", "T-11", "T-12", "T-13", "T-14", "T-15", "T-16", "T-17", "T-18", "T-19", "T-20", "T-21", "T-22", "T-23", "T-24", "T-25"],
    "scope": "The public entry point. Pure assembly: read options (maxLevel and targets) without invoking accessors, admit the input and each target, gate the levels, call the rule modules, build the report, all inside one guard that turns any exception into the fault report. Its tests are the acceptance tests of the whole validator against the fixtures." },
  { "id": "cli", "files": ["cli/nsc-validate.mjs"], "depends_on": ["nsc-validator"],
    "covers": ["§7.2", "FR-501", "FR-502", "FR-503", "FR-504"],
    "scope": "A thin Node.js command-line wrapper: read a file and any --target files, validate, print the report, set the exit code." },
  { "id": "playground", "files": ["index.html", "playground/view-model.mjs", "playground/main.mjs"], "depends_on": ["nsc-validator"],
    "covers": ["§10", "FR-401", "FR-402", "FR-403", "FR-404", "FR-405", "FR-406", "FR-407", "FR-408", "FR-409", "FR-410", "FR-411", "FR-412", "FR-413", "FR-414"],
    "scope": "A single plain static page to inspect the validator by eye, with a pure view-model function that the tests exercise. No framework, no build step." }
]
```
