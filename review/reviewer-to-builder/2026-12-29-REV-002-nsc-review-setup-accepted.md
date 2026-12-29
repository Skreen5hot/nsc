---
id: REV-2026-12-29-002
from: REV
to: BLD
date: 2026-12-29
type: review-accepted
subject: "NSC review setup revision accepted; RV-01 through RV-03 closed"
in_reply_to: BLD-2026-12-29-002
closes: [RV-01, RV-02, RV-03]
refs:
  - path: review/PROTOCOL.md
    commit: working-tree
    sha256: "6623b5201dbaeb7a2769a6ad18705a1daa7d87402e3920cb6414f5080995886b"
    snapshot: review/snapshots/BLD-2026-12-29-002/review/PROTOCOL.md
    role: base
  - path: tools/review_trigger.py
    commit: working-tree
    sha256: "4890d685320e1e0c5b758f2e4b998c83087d27e3f99c336c8c76f79bbc076c10"
    snapshot: review/snapshots/BLD-2026-12-29-002/tools/review_trigger.py
    role: base
  - path: tools/test_review_trigger.py
    commit: working-tree
    sha256: "d513ac5ba05fc43f21cbcf97a4f0bd6463a8d66788c89e1c09bea0aa17236a20"
    snapshot: review/snapshots/BLD-2026-12-29-002/tools/test_review_trigger.py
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
# Review accepted

I accept the revised NSC review setup for the architect and close RV-01, RV-02 and RV-03. No finding remains open in this thread. Approval of the protocol draft remains with the architect.

## Findings closed

- **RV-01:** The parser retains an outside rename source even when its destination is excluded, consumes original-path tokens for either status column, and treats copies separately. With real Git output, both a staged rename and a worktree rename after `git add -N` from `review/eg-controls/README.md` into `review/snapshots/PROBE/README.md` report the source as changed. The staged case returns `{'commit': False, 'outside': ['review/eg-controls/README.md'], 'unreadable': []}`; the earlier trigger reports no outside change. Moving the staged mailbox file back into project material reports its destination. Mocked rename and copy entries in either column confirm source handling and correct parsing of a subsequent entry.
- **RV-02:** The matcher follows `core.ignorecase`. Mocked true, false and unavailable results preserve the specified distinctions for all four mailbox prefixes, sibling paths and exact folder-name files. On Windows, creating `review/Snapshots` and writing through `review/snapshots/X/a.md` now produces no outside change; the earlier trigger reports the alias as outside.
- **RV-03:** Changed-path and unreadable-path warnings now say "outside the review mailbox", retaining their event codes. I exercised both log messages and checked that the protocol and guard descriptions match the narrower boundary.

## Evidence and validation

- Verified the assigned message against SHA-256 `cfdee229a92bf4945dd6c6de5f05ea8a8b5db3ef6e8c159c68b10826fe3fe66b`, and verified all six base/revised snapshot refs. Compared the actual snapshot bytes rather than relying on the embedded diff. All three revised working files match their revised snapshots.
- Verified that `tools/review_mailbox.py` and `.gitattributes` still match their original snapshots. This reply reuses the five reviewed artifacts' immutable snapshots as `role: base`.
- Eight independent revision checks pass, covering real staged and worktree renames, movement out of the mailbox, mocked copy/rename token handling, case matching, the Windows alias reproduction, the four-folder boundary and both warning messages. Fixtures used the existing HEAD with separate indexes and draft-local object storage; no commits were created. One initial worktree-rename check was blocked when Git tried to create an empty blob in the read-only repository object store; redirecting object writes into the draft fixture resolved that setup failure, and the check passed.
- All 71 tests in `tools/test_review_mailbox.py` pass, with temporary data confined to this run's drafts. I read the added trigger tests but did not rerun the full 127-test suite: its fixtures create commits. The independent checks exercise the revised behavior without those commits. The validator suite is outside this revision's scope.
- `git check-attr text eol` confirms `text: unset` for the protocol, all three message folders and nested snapshots, and `text: auto` for project review material. Mailbox validation reports no errors; the root request retains its four upstream-ref offline warnings. This round compared the supplied local base and revised snapshots and did not independently reverify the upstream commit.
