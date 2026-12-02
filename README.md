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

## Not included, on purpose

- No source code. The reference prototype is kept out of the workspace so the build is not a copy.
- No pinned tests. The agents write each module's tests. To raise a module to a verified build, place a human-ratified `test/<module id>.test.mjs` in the workspace before building; the loop then builds source only against it.
