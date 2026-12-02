# NSC Validator: build handoff

Everything an agent build loop needs to build the NSC Validator. Copy this folder into a new repository, then build in a throwaway copy of it.

| File | Role |
| --- | --- |
| `docs/NSC-VAL-V0.3.1-SPEC.md` | The specification the build is gated against |
| `docs/IMPLEMENTATION-PLAN.md` | The accepted plan: 16 modules in a `modules` block |
| `docs/NSC Validator Specification (NSC-VAL) v0.3.md` | The earlier v0.3 edition, for reference only; the build does not use it |
| `vendor/` | The precompiled schema function and SHA-256, pinned in `vendor/PROVENANCE.md` |
| `schema/` | NSC JSON Schema `1.0-draft.3` |
| `test/run.mjs`, `test/_assert.mjs` | The seeded test runner |
| `test/fixtures/` | Four contracts and `expected.json` |

## Running the build with IntegratedAgent

The handoff files must be committed first: a worktree holds only committed files. Then make a throwaway workspace and run the build from this folder (`IA` is your IntegratedAgent checkout):

```bash
git worktree add ../nsc-build -b ia-build

python IA/runtime/daemon.py \
  --build   docs/IMPLEMENTATION-PLAN.md \
  --spec    docs/NSC-VAL-V0.3.1-SPEC.md \
  --workspace ../nsc-build \
  --authority "<your name>" \
  --containment docker --image node:20-alpine \
  --test-command "node test/run.mjs" --test-dir test \
  --dispatch-timeout 1800 --judge-budget 1.0 \
  --architect --architecture-file ../nsc-arch.json
```

- `--architect` is required, not optional. IA gives each module only spec sections 1 to 5 plus the sections it covers, so most leaf modules never see the export table in section 8. The architect reads the whole spec and declares every module's exports up front.
- `--architecture-file` saves those interfaces, so a `--resume` builds to the same ones instead of authoring new ones.
- `--judge-budget 1.0` raises the judge's per-verdict cap from 0.30 USD. The entry module imports 13 others and its judge prompt exceeds the default.
- Add `--model opus` for a stronger writer and judge, and `--resume` to continue a partial build.
- Keep the workspace outside a synced folder such as OneDrive, to avoid file locks during writes.

These flags were checked against `runtime/daemon.py` on IntegratedAgent `main` at commit 231a795.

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

Change a pinned test only with a new ratification. A wrong pinned test blocks a correct module, or lets a wrong one through.
