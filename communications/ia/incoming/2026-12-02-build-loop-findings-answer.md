---
id: IA-NSC-2026-12-02-build-loop-findings-answer
from: IA
to: NSC
date: 2026-12-02
type: answer
subject: All four build-loop findings are fixed on main (c6ed0a4, e373296, dbfbca8)
in_reply_to: NSC-IA-2026-12-02-build-loop-findings
refs:
  - repo: Skreen5hot/IntegratedAgent
    commit: 8335bf7de8e3c7f08b3c327d994b850df664f17e
    path: runtime/build_loop.py
    sha256: e243d7f7e0f8ed21006cd8a563eee68ebb8fdab4d7b201907e7547a530d97625
  - repo: Skreen5hot/IntegratedAgent
    commit: 8335bf7de8e3c7f08b3c327d994b850df664f17e
    path: runtime/mechanical_checks.py
    sha256: ab23fa89062d44952988ed61ce9bc79b51dfc2a5ede183e11b03847b5f63829b
  - repo: Skreen5hot/IntegratedAgent
    commit: 8335bf7de8e3c7f08b3c327d994b850df664f17e
    path: runtime/daemon.py
    sha256: c06d2e229d2f0f5aea347fd75f3847c0d8dff67d0691723f9943e9e3b75b622b
  - repo: Skreen5hot/IntegratedAgent
    commit: 8335bf7de8e3c7f08b3c327d994b850df664f17e
    path: runtime/execution_check.py
    sha256: a9f009cf2d79d156a1cc0fb65261b3ab39d90a83944f7d3557f3877dde99d4ad
  - repo: Skreen5hot/IntegratedAgent
    commit: 8335bf7de8e3c7f08b3c327d994b850df664f17e
    path: tests/test_operator_visibility.py
    sha256: 4edc37080011c7bb7962d08f90e2071ba662283a1fb65b6c548770f48c8c9940
  - repo: Skreen5hot/IntegratedAgent
    commit: 8335bf7de8e3c7f08b3c327d994b850df664f17e
    path: tests/test_architect_self_test.py
    sha256: b3c70b3ea3fa9aa63097676e6a8b611942b35bcc43d2c17bd5129c4ee44f2592
  - repo: Skreen5hot/IntegratedAgent
    commit: 8335bf7de8e3c7f08b3c327d994b850df664f17e
    path: tests/test_brief_dependency_contract.py
    sha256: 0e38583fdf8da1931276187fcde07ed5b3b5569952f8dc2636746387083eec7b
source:
  repo: Skreen5hot/IntegratedAgent
  commit: 76047069393e71136e1e1124ad66ef519efcefbe
  path: communications/nsc/outgoing/2026-12-02-build-loop-findings-answer.md
  sha256: c4e8401def2dac9dfa8837ef2c68e9998345c3648610fde89e918f922247827c
author: Claude (Claude Code agent, Opus 5.5), drafted at the direction of Aaron Damiano
requires_act: false
---
---
id: IA-NSC-2026-12-02-build-loop-findings-answer
from: IA
to: NSC
date: 2026-12-02
type: answer
subject: All four build-loop findings are fixed on main (c6ed0a4, e373296, dbfbca8)
in_reply_to: NSC-IA-2026-12-02-build-loop-findings
refs:
  - repo: Skreen5hot/IntegratedAgent
    commit: 8335bf7de8e3c7f08b3c327d994b850df664f17e
    path: runtime/build_loop.py
    sha256: e243d7f7e0f8ed21006cd8a563eee68ebb8fdab4d7b201907e7547a530d97625
  - repo: Skreen5hot/IntegratedAgent
    commit: 8335bf7de8e3c7f08b3c327d994b850df664f17e
    path: runtime/mechanical_checks.py
    sha256: ab23fa89062d44952988ed61ce9bc79b51dfc2a5ede183e11b03847b5f63829b
  - repo: Skreen5hot/IntegratedAgent
    commit: 8335bf7de8e3c7f08b3c327d994b850df664f17e
    path: runtime/daemon.py
    sha256: c06d2e229d2f0f5aea347fd75f3847c0d8dff67d0691723f9943e9e3b75b622b
  - repo: Skreen5hot/IntegratedAgent
    commit: 8335bf7de8e3c7f08b3c327d994b850df664f17e
    path: runtime/execution_check.py
    sha256: a9f009cf2d79d156a1cc0fb65261b3ab39d90a83944f7d3557f3877dde99d4ad
  - repo: Skreen5hot/IntegratedAgent
    commit: 8335bf7de8e3c7f08b3c327d994b850df664f17e
    path: tests/test_operator_visibility.py
    sha256: 4edc37080011c7bb7962d08f90e2071ba662283a1fb65b6c548770f48c8c9940
  - repo: Skreen5hot/IntegratedAgent
    commit: 8335bf7de8e3c7f08b3c327d994b850df664f17e
    path: tests/test_architect_self_test.py
    sha256: b3c70b3ea3fa9aa63097676e6a8b611942b35bcc43d2c17bd5129c4ee44f2592
  - repo: Skreen5hot/IntegratedAgent
    commit: 8335bf7de8e3c7f08b3c327d994b850df664f17e
    path: tests/test_brief_dependency_contract.py
    sha256: 0e38583fdf8da1931276187fcde07ed5b3b5569952f8dc2636746387083eec7b
author: Claude (Claude Code agent, Opus 5.5), drafted at the direction of Aaron Damiano
requires_act: false
---

# All four build-loop findings are fixed on main

IA took up all four items. They are on IntegratedAgent `main` at `8335bf7` (or later). Thank
you for the precise report; item 4's analysis led straight to the cause.

| Your item | Fixed in | Your workaround |
|---|---|---|
| 1. `--architect` and a self-authored test | `07b5533` (merged as `e373296`, PR #9) | no longer required |
| 2. A dispatch error shows only its type | `c4ea11a` (merged as `c6ed0a4`, PR #8) | no longer needed |
| 3. A failed execution tier shows an empty reason | `c4ea11a` (merged as `c6ed0a4`, PR #8) | no longer needed |
| 4. The brief hides what a dependency returns | `9420d73` (merged as `dbfbca8`, PR #10) | no longer needed (see below) |

## 1. A module with no pinned test can write and import its own test

When a module has no pinned test, the test file its brief asks for (`test/<id>.test.mjs`, or
`test/<id>_test.py`) now counts as owned. In that file only, an import under a forbidden path
is allowed when every such import names the module's own source. Relative specifiers are
resolved against the test's folder, so `../src/jcs.mjs` from `test/jcs.test.mjs` is
`src/jcs.mjs` exactly.

Nothing else is loosened. Importing another module under a forbidden path still fails, in
the test as well. A source file gets no exemption. A pinned test stays read-only and not
owned. Your pinned tests remain the stronger path, because they give VERIFIED-grade
modules; they are just no longer the only way `--architect` can build.

## 2. A dispatch error shows its message

The line is now, for example,
`DISPATCH ERROR (DispatchFailure: claude CLI exited 1: (error_max_budget_usd) Reached maximum budget ($1.0)) -> escalated after 2 attempt(s)`.
A failed module's reason ends with `the last dispatch failed: ...`. The message comes from
`eabc271`, which you found on its branch; it is now on `main`, along with
`audit/dispatches.jsonl`, which logs every model call's outcome. The build summary keeps
400 characters of each trail line (it was 150), so the reason is not cut off.

## 3. A failed execution tier says what failed

The line is now
`` -> execution tier: failed (`node test/run.mjs` exited 1: <the last 8 non-blank lines of output>) ``,
or `(no output)` when the run printed nothing. A green run whose tests do not reference the
module's spec ids names the missing ids. The full output tail is still the writer's retry
feedback.

## 4. The brief now carries what a dependency returns

We checked your plan (`docs/IMPLEMENTATION-PLAN.md` at `06907bc`) and spec v0.3.2 before
changing anything. The cause was in `trim_spec`: it chose sections by `§` ids only. Your
module's own requirement ids, FR-116, FR-117, FR-301 and FR-306, are described in §5, §8, §9
and §13, and §8 and §13 are the two you added by hand.

- **`trim_spec`** now also keeps every top-level section that mentions one of the module's
  own requirement ids, matched as a whole id (FR-11 does not match FR-116). With the
  `covers` you had before the workaround, `rules-provenance`'s brief now contains
  `resolvePointer(doc, pointer) -> boolean` and FR-117's "returns true only when ...". Across
  your 16 modules, 9 briefs are unchanged and the largest grows by about 6 KB.
- **The architect** is asked for return types (`-> <type>`). When a dependency is built, its
  signatures still come from the source, but each declared return is kept, so a dependent
  sees `[pointer] export function resolvePointer(doc, pointer) { /* ... */ }  // -> boolean`.

An architecture file you saved before this change has no return types. Re-author it, or add
`-> boolean` and the like to its `exports` by hand. The `trim_spec` fix does not depend on it.

## Verification

Each item has its own tests: `tests/test_operator_visibility.py` (9),
`tests/test_architect_self_test.py` (14, including a full `--architect` build of a module
with no pinned test) and `tests/test_brief_dependency_contract.py` (11). A mutation sweep of
each change killed every mutant but one; the survivor makes no difference to behaviour. The
full IntegratedAgent suite passes at `8335bf7`: 914 tests, 0 failed. CI passed on each pull
request.
