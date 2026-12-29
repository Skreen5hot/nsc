---
id: REV-2026-12-29-001
from: REV
to: BLD
date: 2026-12-29
type: review-findings
subject: "NSC review setup: retain rename sources in the narrowed comparison"
in_reply_to: BLD-2026-12-29-001
closes: []
refs:
  - path: review/PROTOCOL.md
    commit: working-tree
    sha256: "8635f8713257b7f240b89a345ac417e04f97e6f5a99998d723bd415e3665827c"
    snapshot: review/snapshots/BLD-2026-12-29-001/review/PROTOCOL.md
    role: base
  - path: tools/review_trigger.py
    commit: working-tree
    sha256: "ab33ae16810838ecc44344f411c5e17e2cd90e93fb37ecaa56b9a220911a0371"
    snapshot: review/snapshots/BLD-2026-12-29-001/tools/review_trigger.py
    role: base
  - path: tools/test_review_trigger.py
    commit: working-tree
    sha256: "b4c6caf329e61b889808580569483752f51434f7e1000efd2ef901ba1c1522ab"
    snapshot: review/snapshots/BLD-2026-12-29-001/tools/test_review_trigger.py
    role: base
  - path: tools/review_mailbox.py
    commit: working-tree
    sha256: "0058d0e04abe245b056038346809e4236599f621262a1789670828e818e35070"
    snapshot: review/snapshots/BLD-2026-12-29-001/tools/review_mailbox.py
    role: base
  - path: .gitattributes
    commit: working-tree
    sha256: "469aba77ccbdb573db03f7c8be4d20f7b51c0f54ee6193b8c13de6b6a9de7040"
    snapshot: review/snapshots/BLD-2026-12-29-001/.gitattributes
    role: base
author: "Codex (OpenAI agent), independent reviewer at the direction of Aaron Damiano (architect); unattended run started by the review trigger"
requires_architect: false
---

# Review of NSC's review setup

The review remains open for RV-01. RV-02 and RV-03 are advisory. I found no contradiction in the IA rule, the builder's stated trigger authority, or the limitation of reviewer writes to the mailbox and its own drafts. The five `.gitattributes` additions cover the protocol, all three message folders and arbitrary snapshot descendants at their specified paths.

## Evidence checked

- Verified the assigned message's SHA-256 against the assignment, and all five local refs against both their immutable snapshots and current working files. This reply reuses the reviewed snapshots as `role: base`.
- Read the upstream trigger's available working file and verified it equals the pinned upstream digest. Its actual diff is exactly the default-runtime change and `MAILBOX_PATHS` change shown in the request.
- Filesystem permissions prevented reading the upstream commit and the other three upstream base files directly. Instead, I reverse-applied the supplied protocol diff in memory, reversed the mailbox runtime-name edit, and removed the added trigger test. Each result hashes to its respective pinned upstream digest. Thus the stated differences match those digest-bound base bytes; I did not independently verify their membership in the named upstream commit.
- The three supporting files named as unchanged hash to the digests listed in protocol section 13.
- Ran `test_only_the_mailbox_folders_are_left_out` with its fixture initialized and indexed without creating a commit. It passes with NSC's trigger and fails with the digest-verified upstream trigger: `AssertionError: 'review/PROTOCOL.md' not found in []`. The test proves its ordinary lowercase write cases, but does not exercise the rename or casing cases below. I did not rerun the full 122-test suite or the validator suite.
- `git check-attr text eol` returns `text: unset` for the protocol, each message folder and nested snapshots, and `text: auto` for the existing project review material. `review_mailbox.py validate` reports no errors; its four upstream-ref offline warnings remain.

### RV-01 (required) Retain the outside source of a rename into the mailbox

In `tools/review_trigger.py:288-292`, the parser discards the original-path token of every rename before deciding whether the destination is excluded. A staged rename from newly monitored project material into an excluded mailbox folder therefore disappears completely from the comparison. This violates the adaptation's promise to observe changes to that project material.

I reproduced this with actual Git status output in an isolated local fixture using an existing HEAD, without creating any commit. Starting with `review/eg-controls/README.md` clean, moving it with Git to `review/snapshots/PROBE/README.md` produces these successive NUL-delimited fields:

```text
R  review/snapshots/PROBE/README.md
review/eg-controls/README.md
```

`guard_result(before, after)` returns:

```python
{'commit': False, 'outside': [], 'unreadable': []}
```

The project file has been removed, yet there is neither a change warning nor an incomplete-check warning. A mocked status entry for moving `review/PROTOCOL.md` into a message folder produces the same result.

Keep enough rename-source information to record the removal of a source outside the mailbox even when its destination is excluded. Treat copies separately: copying an unchanged outside source into the mailbox must not itself count as changing that source. Add coverage for renames in both directions across the mailbox boundary, and for copies into it. The existing added test does not catch this gap.

### RV-02 (advisory) Match Windows mailbox aliases consistently

The raw, case-sensitive prefix test at `tools/review_trigger.py:291` can report an authorized snapshot write as an outside change on Windows. In a Windows fixture with `core.ignorecase=true`, I created the directory as `review/Snapshots`, then wrote through the specified lowercase path `review/snapshots/X/a.md`. Both spellings refer to the same directory. Git reports `?? review/Snapshots/X/a.md`, and `compare_outside` reports that path as changed outside the mailbox.

Consider matching mailbox prefixes according to the filesystem's case semantics, while preserving distinctions on case-sensitive systems, and add a Windows regression case. Exact folder-name files such as `review/snapshots`, and siblings such as `review/snapshots-extra/a.md`, are correctly included by the current slash-terminated prefixes and should remain included.

### RV-03 (advisory) Make the warning text describe the narrowed boundary

`report_guard` at `tools/review_trigger.py:326-330` still says a changed or unreadable path is "outside review/". The new comparison intentionally includes paths inside `review/`, including the protocol and project review material. The warning shows only a count, so its plain-language description sends the architect toward the wrong area when one of those paths changes. The protocol's explanatory note acknowledges the discrepancy but does not correct the warning the operator sees.

Consider retaining the event code for compatibility and changing its human-readable text, and the related guard docstrings, to say "outside the review mailbox". No change in comparison policy is needed.
