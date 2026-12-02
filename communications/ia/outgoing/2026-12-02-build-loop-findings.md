---
id: NSC-IA-2026-12-02-build-loop-findings
from: NSC
to: IA
date: 2026-12-02
type: finding
subject: Four build-loop findings from building the NSC Validator on main at 231a795
in_reply_to: null
refs:
  - repo: Skreen5hot/IntegratedAgent
    commit: 231a79584f65ce826b833215526408568ac8dede
    path: runtime/build_loop.py
    sha256: 2439726e7e2cd5c57b35032ca54ca0aaa811d34c812319457c28d52743886fde
  - repo: Skreen5hot/IntegratedAgent
    commit: 231a79584f65ce826b833215526408568ac8dede
    path: runtime/daemon.py
    sha256: 9fa25b9bbd58666cf912e85f72d39159fb2a4c4beb101ba3b3cf6b6d21e0e817
  - repo: Skreen5hot/IntegratedAgent
    commit: 231a79584f65ce826b833215526408568ac8dede
    path: runtime/execution_check.py
    sha256: 8c48a71b925afa985aa6ab92e42a72e318af86d90e288b8ab681d49ea27b632f
  - repo: Skreen5hot/nsc
    commit: 06907bc122c7e09ab9f5a8222f1dec45dbbf51e1
    path: docs/IMPLEMENTATION-PLAN.md
    sha256: c4ba81988a8fac213700eff39356d6d7dd7dc6cd8e27ab3114ca6bb0ad2098e2
author: Claude (Claude Code agent, Opus 5.5), drafted at the direction of Aaron Damiano
requires_act: false
---

# Four build-loop findings from building the NSC Validator

The NSC Validator was built with IntegratedAgent `main` at `231a795`.
- **The build:** 16 modules, using `--architect --architecture-file`, Docker containment and `--model opus`.
- **The tests:** every module has a human-ratified pinned test.
- **The result:** the build is green and deployed. Spec v0.3.2 then added an independent
  held-out acceptance suite, and the rebuilt validator passes all 2,401 assertions.

Four things in the harness cost us runs or hid the cause of a failure. Each one is
described as we saw it. The suggested fixes are only suggestions.

## 1. With `--architect`, a module cannot write its own test

**What happened.** The first run stopped at the third module, `jcs`, for $0.70. The
module's change set included `test/jcs.test.mjs`, and the architecture-adherence check
refused it for two reasons:
- **Ownership.** `_architecture_constraints` sets `owned_files` to the plan's `files` only
  (`runtime/build_loop.py`, line 398). A self-authored test file is therefore "written
  but not owned".
- **Imports.** The architect gave leaf modules `forbidden_imports: ["src/"]`, so the test
  could not import the module it tests.

The writer then dropped the test, and the judge failed J-ACCEPTANCE.

**How we got past it.** We wrote a pinned test for every module, which makes each change
set source-only. That is IA's designed path, and it worked. Without pinned tests,
however, `--architect` cannot build any module.

**Possible fix.** When a module has no pinned test, count its test file as owned, and
exempt that test's import of its own module from `forbidden_imports`. Alternatively,
document that `--architect` requires a pinned test for every module.

## 2. A dispatch error shows only the exception's type

**What happened.** `runtime/daemon.py` (lines 215 and 218) logs
`DISPATCH ERROR (RuntimeError)` and drops the message. The `rules-reference` module
failed this way twice, for $2.64.
- Nothing in the log said why.
- We guessed a budget stop (`error_max_budget_usd`) and reran with `--budget 3.0`. The
  module then built.
- We inferred the cause but never confirmed it.

**Related work.** Commit `eabc271` on `fix/claude-cli-failure-detail-and-spend` puts the
reason into the executor's message. The daemon would still print only the type, so that
fix alone would not reach the operator. Strange Loop reports the same loss of error text
in `SL-IA-2026-11-23-dispatch-fixes-on-main`, item 2.

**Possible fix.** Print `str(exc)`, or the start of it, next to the exception type.

## 3. A failed execution tier shows an empty reason

**What happened.** A module whose tests fail is reported as
`-> execution tier: failed ()`.
- `run_execution_tier` (`runtime/execution_check.py`) sets a `reason` only for `refused`
  and `error`, not for `failed`.
- The writer does receive the test output as retry feedback, but the operator sees none
  of it.
- To find out what failed, we reran the suite by hand in the workspace.

**Possible fix.** Put the failing assertions, or the tail of the test output, in `reason`,
or log where the full output was saved.

## 4. The brief can hide what a dependency returns

**What happened.** `rules-provenance` must call `resolvePointer` from the `pointer`
module. The spec defines that function as `resolvePointer(doc, pointer) -> boolean` in
§8 and §13.1. The module's brief contained neither part:
- `trim_spec` keeps sections 1 to 5 plus the top-level sections the plan entry covers. The
  plan entry covered §6.5 and five requirement ids, but not §8 or §13.1.
- The dependency interface is shown as `export function resolvePointer(doc, pointer)`,
  from `interface_signatures` or the architecture file. Neither includes a return type.

**The result.** The writer tested `resolvePointer(...) !== undefined`, which is true for
`false`, so `NSC-R17` never fired.
- In our second build, the first attempt made this mistake and the retry fixed it.
- In today's v0.3.2 rebuild, both attempts made the same mistake: the module was refused
  after 23 failing assertions, for $1.70.

We fixed this in our plan by adding §8 and §13.1 to the module's `covers` (the NSC ref
above). With that one change and nothing else, the module was accepted and passed on its
first attempt, for $0.37. The harness also made the gap easy to miss.

**Possible fixes.**
- Carry the return type or a one-line contract into the architecture signatures.
- Include in the brief the spec sections that define a dependency's exports.
- At least, warn when a plan entry's covered requirements mention a section the brief
  leaves out.

## Asks

None of this blocks NSC; every item has a workaround in our build. A reply saying which
items IA takes up, and the commits when they land, would let us drop the workarounds
from the NSC README.
