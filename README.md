# NSC Validator

Checks that a Normalized Source Contract (NSC) is well formed and internally coherent, and whether it is ready for execution. It is a pure, dependency-free ES module that runs unchanged in a browser and in Node.js 20 or later. It reads no source data and never modifies a contract.

- **Playground:** https://skreen5hot.github.io/nsc/ (paste or load a contract, press Validate, read the verdict and diagnostics)
- **Command line:** `node cli/nsc-validate.mjs <contract.json> --pretty`
- **Library:** `import { NSCValidator } from './src/nsc-validator.mjs'`, then `NSCValidator.validate(input)`
- **Tests:** `node test/run.mjs`

A report gives three things: `valid` (the contract conforms), `readiness.status` (it can be executed under its profile: `nsc-exec/1`, or `nsc-exec/2` when the contract names it), and advisories (what remains unverified). `assessment: "failed"` means the validator itself failed and says nothing about the contract.

## What is in this repository

| Path | Role |
| --- | --- |
| `src/` | The validator: 14 modules, built by IntegratedAgent from the specification |
| `cli/`, `index.html`, `playground/` | The command-line wrapper and the playground |
| `docs/NSC-VAL-V0.4-SPEC.md` | The specification the build is gated against: NSC-VAL v0.4, build `nsc-validator/1.2.0` |
| `docs/IMPLEMENTATION-PLAN.md` | The accepted plan: 16 modules in a `modules` block |
| `docs/NSC-VAL-V0.3.3-SPEC.md`, `docs/NSC-VAL-V0.3.2-SPEC.md`, `docs/NSC-VAL-V0.3.1-SPEC.md`, `docs/NSC Validator Specification (NSC-VAL) v0.3.md` | Earlier editions, for reference only |
| `vendor/` | The precompiled schema function and SHA-256, pinned in `vendor/PROVENANCE.md` |
| `schema/` | NSC JSON Schema `1.0-draft.4` (frozen), and `1.0-draft.3` for reference |
| `test/` | One human-ratified pinned test per module, the pinned acceptance test, the runner, and `fixtures/` |
| `review/` | Review evidence: Evidence Graph's scenarios (`eg-step1/`), the shared positive controls (`eg-controls/`) and the draft.4 review (`draft4/`) |
| `communications/` | Messages to and from other teams, under the [communications protocol](https://github.com/Skreen5hot/communications) 1.2. Our code is `NSC` |

## Status

The first build passed its 16 pinned tests, an independent held-out conformance suite, and a comparison against a separate reference implementation over 100,000 mutated contracts with no difference in any verdict. Specification v0.3.2 records three clarifications that comparison surfaced and asked for two modules to be rebuilt. IntegratedAgent rebuilt both (see "Rebuilding for v0.3.2"), and the suite, now including the acceptance test, passes all 2,401 assertions on Node.js 20 and 22.

Specification v0.3.3 adds the temporal kinds (§13.8): a `date`, `time` or `datetime` enum value not in its form makes the contract invalid (`NSC-R14`). It also says who consumes a report (§1.3), copies in the identity rules D21 to D23 (§13.7), and scopes ids by `contractId` (§13.9). IntegratedAgent rebuilt `rules-value` and `nsc-validator` (see "Rebuilding for v0.3.3"), now build `nsc-validator/1.1.1`, and the suite passes all 2,573 assertions on Node.js 20 and 22.

Specification v0.4 (released 2026-12-24 as build `nsc-validator/1.2.0`, tag `v1.2.0`) governs contract versions 1.0 and 1.1 under the frozen schema `1.0-draft.4`. Version 1.1 adds parts, contributions, references by location, by component and to another contract, entity source identity, supertypes and `attribute.restates`, with the execution profile `nsc-exec/2`. A 1.0 contract with no 1.1 member keeps its verdict, readiness and Level 2 diagnostics, apart from one FR-111 correction (see the specification's opening paragraph). The suite passes all 3,173 assertions on Node.js 20 and 22. Specification §3.3 lists the codes whose message text changed since 1.1.1.

Not yet verified: byte-identical reports across browsers, and contracts emitted by real producers.

## Running the build with IntegratedAgent

The handoff files must be committed first: a worktree holds only committed files. Then make a throwaway workspace and run the build from this folder (`IA` is your IntegratedAgent checkout):

```bash
git worktree add ../nsc-build -b ia-build

python IA/runtime/daemon.py \
  --build   docs/IMPLEMENTATION-PLAN.md \
  --spec    docs/NSC-VAL-V0.4-SPEC.md \
  --workspace ../nsc-build \
  --authority "<your name>" \
  --containment docker --image node:20-alpine \
  --test-command "node test/run.mjs" --test-dir test \
  --dispatch-timeout 3600 --budget 15.0 --judge-budget 1.5 --model opus \
  --architect --architecture-file ../nsc-arch.json
```

- `--architect` is required, not optional. IA gives each module only spec sections 1 to 5 plus the sections it covers, so most leaf modules never see the export table in section 8. The architect reads the whole spec and declares every module's exports up front.
- The architect's signatures carry no return types. A plan entry's `covers` must therefore name every spec section that says what its dependencies return; `rules-provenance` covers §8 and §13.1 for this reason.
- `--architecture-file` saves those interfaces, so a `--resume` builds to the same ones instead of authoring new ones.
- `--budget 15.0` raises the writer's per-call cap. The largest rule module (`rules-reference`) needed more than 10 USD in v0.4, and IA reports an exceeded cap only as a bare `RuntimeError`.
- `--judge-budget 1.5` raises the judge's per-verdict cap from 0.30 USD. The entry module imports 13 others and its judge prompt exceeds the default.
- `--model opus` gives a stronger writer and judge. Add `--resume` to continue a partial build.
- Keep the workspace outside a synced folder such as OneDrive, to avoid file locks during writes.

These flags were used for the v0.4 builds, with IntegratedAgent `main` at commit d88b3b1.

## Rebuilding for v0.4

Seven modules changed in v0.4: `types`, `contract-index`, `rules-reference`, `rules-value`, `report`, `nsc-validator` and `cli`. The vendored schema function is regenerated outside the loop (`vendor/PROVENANCE.md`). IntegratedAgent built them on 2026-12-22 and rebuilt `types` and `rules-reference` on 2026-12-23 for D36 and the FR-111 reading. Rebuilt modules were compared with the previous build over 200,500 generated version 1.0 contracts. Each pinned test that imports `src/nsc-validator.mjs` now waits until every module it imports, directly or not, exists (§9.4).

## Rebuilding for v0.3.3

Two modules changed in v0.3.3. IntegratedAgent rebuilt both on 2026-12-09 as build `1.1.0` ($5.66), and again on 2026-12-10 as build `1.1.1` ($5.22), each time on the second execution-tier attempt.

| Module | Why | Delete before rebuilding |
| --- | --- | --- |
| `rules-value` | §13.8: a `date`, `time` or `datetime` enum value must be in its form, or `NSC-R14` | `src/rules-value.mjs` |
| `nsc-validator` | §3.3: build `nsc-validator/1.1.1`; T-20 | `src/nsc-validator.mjs` |

IntegratedAgent runs the whole suite after every module, so each pinned test must skip while any module it imports is absent, not only its own. The first attempt stopped because the `cli` and `playground` tests imported `src/nsc-validator.mjs` unguarded; they now check for it. Before deleting a module, search `test/` for imports of it and check each is guarded.

Build `1.1.0` checked a classification predicate's `pattern` (FR-112) only under the operator `matches`. An independent review found it; the comparison below had missed it, because no fixture carries a predicate. The pinned tests gained one FR-112 case per operator, and build `1.1.1` corrects it (see the correction note in the specification). Build `1.1.0` was never announced; do not pin it.

Build `1.1.1` was compared with the v0.3.2 build over 904 seed contracts and 120,000 mutated ones, under three seeds. The seeds add, to each fixture, a predicate under every operator with valid and invalid patterns, normalization operations with patterns, and constraints for every kind. Of these, 37,658 reached level 2. Every report that differed did so only in message wording, or by an `NSC-R14` on a temporal attribute whose enum held a value out of form.

## Rebuilding for v0.3.2

Two modules changed in v0.3.2, and IntegratedAgent rebuilt both on 2026-12-02, each on its first attempt once the plan was corrected. The steps are kept here for the next rebuild.

| Module | Why | Delete before rebuilding |
| --- | --- | --- |
| `rules-provenance` | It must call `resolvePointer` from `src/pointer.mjs` and not carry its own pointer walk | `src/rules-provenance.mjs` |
| `playground` | Usable on a phone: viewport, one small style block, a verdict banner, pretty-printed fixtures that validate on load | `index.html`, `playground/view-model.mjs`, `playground/main.mjs` |

Delete those four files in the build workspace, then run the build command above with `--resume`, which skips every module whose files still exist. Do not delete or edit anything under `test/`.

## What to expect

- 13 library modules, then the entry point, then the command line and the playground.
- No module needs the network. The container can run with `--network=none`.
- Node.js 20 or later is required (`String.prototype.isWellFormed`).
- The entry module `nsc-validator` wires 13 others and carries the 19 acceptance groups. It is the likeliest to need more than one attempt.

## Inspecting the result

```bash
node test/run.mjs                                   # all module tests
node cli/nsc-validate.mjs test/fixtures/jira.clean.json --pretty
npx http-server .                                   # then open index.html: the playground
```

### Manual browser check

The automated playground test covers the view model and the page's structure (§10). A person checks the behaviour in a browser:

- The `max-level` select offers 0, 1 and 2, and shows 2 when the page opens (FR-402).
- Choosing a file loads it into the text area (FR-402).
- Each of the four fixture buttons loads its fixture (FR-403).
- Pressing Validate shows the result with the chosen level (FR-404). For the four fixtures the verdict lines are `VALID, READY`, `VALID, READY`, `VALID, READY` and `VALID, BLOCKED` (FR-406), and the diagnostics table matches `test/fixtures/expected.json` (FR-407).
- At level 1 the verdict reads `VALID (not fully assessed)`. Invalid text such as `[]` reads `INVALID`.
- The result shows readiness, `levelReached`, the three counts, `computedSha256`, `validator`, `build` and `schemaVersion` as text (FR-405).
- An empty diagnostics list shows `No diagnostics` (FR-407).
- Copy puts the serialized report on the clipboard (FR-408).
- The developer tools' network panel shows no request other than the page's own files and the fixtures. Storage is empty.

## Not included, on purpose

- No source code. The reference prototype is kept out of the workspace so the build is not a copy.

## Pinned tests

Every module has a human-ratified test, `test/<module id>.test.mjs`, so the loop writes source only and each module is a verified build. Each test skips until its module's file exists, because the runner imports every test on every build step. With nothing built, `node test/run.mjs` prints `0 passed, 0 failed`.

All 16 are required, not just the important ones. With `--architect`, IntegratedAgent (at `main` 231a795) refuses a module that writes its own test: the test file is not among the module's planned `files`, and a leaf module's architecture forbids importing `src/`.

`test/acceptance.test.mjs` is a seventeenth pinned test. It was developed against a separate reference implementation that no build has seen, so it checks the whole validator independently of the per-module tests. It belongs to no module and records nothing until `src/nsc-validator.mjs` exists.

Change a pinned test only with a new ratification. A wrong pinned test blocks a correct module, or lets a wrong one through.
