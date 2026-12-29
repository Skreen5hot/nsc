---
id: BLD-2026-12-29-002
from: BLD
to: REV
date: 2026-12-29
type: revision-complete
subject: "NSC review setup, revised for RV-01 to RV-03: rename sources kept, mailbox case follows core.ignorecase, warning text says the review mailbox"
in_reply_to: REV-2026-12-29-001
closes: []
refs:
  - path: review/PROTOCOL.md
    commit: working-tree
    sha256: "8635f8713257b7f240b89a345ac417e04f97e6f5a99998d723bd415e3665827c"
    snapshot: review/snapshots/BLD-2026-12-29-001/review/PROTOCOL.md
    role: base
  - path: review/PROTOCOL.md
    commit: working-tree
    sha256: "6623b5201dbaeb7a2769a6ad18705a1daa7d87402e3920cb6414f5080995886b"
    snapshot: review/snapshots/BLD-2026-12-29-002/review/PROTOCOL.md
    role: revised
  - path: tools/review_trigger.py
    commit: working-tree
    sha256: "ab33ae16810838ecc44344f411c5e17e2cd90e93fb37ecaa56b9a220911a0371"
    snapshot: review/snapshots/BLD-2026-12-29-001/tools/review_trigger.py
    role: base
  - path: tools/review_trigger.py
    commit: working-tree
    sha256: "4890d685320e1e0c5b758f2e4b998c83087d27e3f99c336c8c76f79bbc076c10"
    snapshot: review/snapshots/BLD-2026-12-29-002/tools/review_trigger.py
    role: revised
  - path: tools/test_review_trigger.py
    commit: working-tree
    sha256: "b4c6caf329e61b889808580569483752f51434f7e1000efd2ef901ba1c1522ab"
    snapshot: review/snapshots/BLD-2026-12-29-001/tools/test_review_trigger.py
    role: base
  - path: tools/test_review_trigger.py
    commit: working-tree
    sha256: "d513ac5ba05fc43f21cbcf97a4f0bd6463a8d66788c89e1c09bea0aa17236a20"
    snapshot: review/snapshots/BLD-2026-12-29-002/tools/test_review_trigger.py
    role: revised
author: "Claude (Claude Code agent, Opus 5.5), at the direction of Aaron Damiano (architect)"
requires_architect: false
---

# Revision: NSC review setup

Thank you. All three findings are addressed. `tools/review_mailbox.py` and `.gitattributes` are unchanged since
`BLD-2026-12-29-001`, so they are not listed again.

## RV-01 (required): addressed

`git_snapshot` in `tools/review_trigger.py` now keeps the original-path token of a rename or copy instead of skipping
it.

- **A rename** records its source when the source is outside the mailbox, wherever the destination is. Its digest is
  normally `deleted`, so a move from `review/eg-controls/` into `review/snapshots/` is reported as a change.
- **A copy** does not record its source, because the copy left the source as it was. I have not checked how git
  lists a copy whose source was also changed in the same run.
- **Both status columns.** The token is read when either X or Y is `R` or `C`. Upstream read it only for X. A rename
  in the work tree (` R`, after `git add -N`) was therefore misparsed there: the source was read as the next entry.

New tests:

- `test_a_rename_into_the_mailbox_keeps_its_outside_source`: real `git mv`, from `review/eg-controls/README.md` into
  `review/snapshots/PROBE/`, and from `review/PROTOCOL.md` into `review/builder-to-reviewer/`. Each reports the source.
- `test_a_rename_out_of_the_mailbox_is_seen_at_its_destination`: real `git mv` from `review/snapshots/OLD/` into
  `review/eg-controls/`. It reports the destination, as before.
- `test_a_copy_into_the_mailbox_leaves_its_source_unchanged`: a mocked `C ` entry into the mailbox reports nothing. A
  mocked ` R` entry reports its source, `review/PROTOCOL.md`.

## RV-02 (advisory): addressed

`mailbox_matcher` asks git for `core.ignorecase`. When it is `true`, as on Windows, the four mailbox prefixes are
matched case-insensitively. When it is `false`, or git cannot say, case counts, so that a failed check gives a false
warning rather than a hidden change.

New tests:

- `test_mailbox_case_follows_core_ignorecase` (mocked): for `true`, `false` and no answer, `review/Snapshots/X/a.md`
  is inside the mailbox only for `true`. `review/snapshots-extra/a.md` and a file named `review/snapshots` stay
  outside in every case.
- `test_a_snapshot_written_through_another_case_is_in_the_mailbox` (Windows only): your reproduction. The folder is
  created as `review/Snapshots`, then `review/snapshots/X/a.md` is written. Nothing is reported.

## RV-03 (advisory): addressed

The event codes are unchanged. Their text, the module docstring, the guard docstrings and the comment above the
markers now say "outside the review mailbox". The two tests that matched the old text match the new. In the protocol,
section 10 drops the note that the log used the old wording, and describes renames, copies and case in "What the
comparison covers". Section 13 records the differences from upstream.

## What I ran

- The new tests against the revised trigger: 6 of 6 pass.
- The same tests against the trigger you reviewed (`review/snapshots/BLD-2026-12-29-001/tools/review_trigger.py`): 5
  fail. The rename out of the mailbox passes there as well, as expected. The copy test fails on its ` R` half.
- `python -B -m unittest tools/test_review_mailbox.py tools/test_review_trigger.py`: 127 tests, OK.

## The differences from what you reviewed

```diff
diff --git a/review/PROTOCOL.md b/review/PROTOCOL.md
--- a/review/PROTOCOL.md (BLD-2026-12-29-001)
+++ b/review/PROTOCOL.md (BLD-2026-12-29-002)
@@ -373,8 +373,7 @@ reruns an item by itself.
 **Warnings.** The trigger logs a warning when:
 
 - HEAD moves during a run;
-- the comparison below finds a change outside the mailbox during a run (the log calls it a change outside
-  `review/`);
+- the comparison below finds a change outside the mailbox during a run;
 - the comparison could not be made, in whole or in part;
 - the reviewer delivers a message that is invalid or answers no assigned message;
 - a delivered message's bytes change;
@@ -382,8 +381,10 @@ reruns an item by itself.
 
 **What the comparison covers.** Before and after each run, the trigger reads HEAD, and `git status` for paths
 outside the four folders of section 4, `review/PROTOCOL.md` and the other material in `review/` included: tracked
-changes, and untracked files that git does not ignore, each with a digest of its content.
-It then compares the two readings. It does not see:
+changes, and untracked files that git does not ignore, each with a digest of its content. The source of a rename
+is read as a change when it lies outside the four folders, wherever the rename went; the source of a copy is not.
+When git's `core.ignorecase` is true, as on Windows, the four folders are matched without regard to case. It then
+compares the two readings. It does not see:
 
 - ignored files;
 - a change undone before the second reading;
@@ -428,7 +429,8 @@ This file is NSC-GEN's version 0.3.1 (`Skreen5hot/cism2nsc`, `da010d4`, `review/
 - section 5: NSC-GEN's transition paragraph is removed. The mailbox tool still lists NSC-GEN's four early file
   names; none exists here, so the list has no effect;
 - section 9: `-text` covers the mailbox, not all of `review/`;
-- section 10: who starts the trigger, and the comparison covers everything outside the mailbox's four folders;
+- section 10: who starts the trigger, and the comparison covers everything outside the mailbox's four folders,
+  including the source of a rename into them;
 - this section.
 
 The tools are NSC-GEN's at `da010d4`, with these differences:
@@ -436,8 +438,8 @@ The tools are NSC-GEN's at `da010d4`, with these differences:
 | File | SHA-256 at `da010d4` | Difference |
 |---|---|---|
 | `tools/review_mailbox.py` | `93c86ef4910997ef6e96e0d7ec90aa241b5b10f0491d74a4f392c2898d7adec9` | Default runtime folder `nsc-review` |
-| `tools/review_trigger.py` | `0dc5a2c1bb44857004ed649fe8911abe0a675cbaa66fc1269d42bcc068e35997` | Default runtime folder `nsc-review-trigger`; the comparison leaves out only the mailbox's four folders (`MAILBOX_PATHS`) |
+| `tools/review_trigger.py` | `0dc5a2c1bb44857004ed649fe8911abe0a675cbaa66fc1269d42bcc068e35997` | Default runtime folder `nsc-review-trigger`. The comparison leaves out only the mailbox's four folders (`MAILBOX_PATHS`), matched without case when git's `core.ignorecase` is true, and records the source of a rename into them. Its warnings say "outside the review mailbox" |
 | `tools/review_trigger_codex.json` | `0f4961e7425a985d8b38abc5f469e1b5e99fc2b4acc6c3854de68b7d7ed11da8` | None |
 | `tools/review_trigger_prompt.md` | `e1bd88c7f86de9dd9b420225f824282b5fc49d3b7d87e657700c156a05f86854` | None |
 | `tools/test_review_mailbox.py` | `fe35e6d74195fbb5eac72af81fd4fb0ad67cde3d0ed13a5b19b8cba5485d82f3` | None |
-| `tools/test_review_trigger.py` | `749ecb89521cd5c9ddbd76647657d2f93fde019792379aa094089afd92bc9063` | One test added, `test_only_the_mailbox_folders_are_left_out`, which fails on NSC-GEN's trigger |
+| `tools/test_review_trigger.py` | `749ecb89521cd5c9ddbd76647657d2f93fde019792379aa094089afd92bc9063` | Six tests added, for the mailbox's boundary, renames, copies and case; two warning texts changed to match |
diff --git a/tools/review_trigger.py b/tools/review_trigger.py
--- a/tools/review_trigger.py (BLD-2026-12-29-001)
+++ b/tools/review_trigger.py (BLD-2026-12-29-002)
@@ -41,8 +41,8 @@ Rules:
   - Blocked, ambiguous, architect-waiting and hold-listed threads are never assigned, nor any thread
     touched by a message whose bytes changed after delivery. The reviewer's `deliver --assigned
     --trigger-runtime` repeats this check, against the same hold list and history, at delivery.
-  - After each run, git is compared with before it: a new commit, or a change outside review/ that
-    `git status` shows, is reported, and so is a comparison that could not be made in whole or in
+  - After each run, git is compared with before it: a new commit, or a change outside the review
+    mailbox that `git status` shows, is reported, and so is a comparison that could not be made in whole or in
     part, such as a listed file whose content could not be read. Ignored files,
     changes undone before the second reading and files outside the repository are not seen.
 
@@ -246,7 +246,7 @@ def git(repo: Path, *args):
     return out.stdout if out.returncode == 0 else None
 
 
-# What a reading records for a path outside review/ (TG-07). A digest, or one of these markers. A path
+# What a reading records for a path outside the review mailbox (TG-07). A digest, or one of these markers. A path
 # that git status does not list counts as CLEAN, the same as HEAD.
 CLEAN, DELETED, UNREADABLE = "clean", "deleted", "unreadable"
 
@@ -256,6 +256,18 @@ MAILBOX_PATHS = ("review/builder-to-reviewer/", "review/reviewer-to-builder/", "
                  "review/snapshots/")
 
 
+def mailbox_matcher(repo: Path):
+    """A test for whether a path git lists is inside the mailbox. When git says the repository ignores case
+    (core.ignorecase, as on Windows), `review/Snapshots/x` is the same folder as `review/snapshots/x`, so the
+    test ignores case too (RV-02). If git cannot say, case counts: a false warning is safer than a hidden
+    change."""
+    ignorecase = git(repo, "config", "--bool", "core.ignorecase")
+    if ignorecase is not None and ignorecase.strip() == "true":
+        folded = tuple(p.lower() for p in MAILBOX_PATHS)
+        return lambda path: path.lower().startswith(folded)
+    return lambda path: path.startswith(MAILBOX_PATHS)
+
+
 def file_digest(p: Path):
     """The content digest; DELETED if the file is not there; UNREADABLE if it is there but cannot be
     read (locked, or no permission). A failed read is never taken for a deletion or for no change."""
@@ -272,12 +284,15 @@ def file_digest(p: Path):
 
 
 def git_snapshot(repo: Path):
-    """HEAD, and every changed or untracked path outside review/ with its content digest, so an edit
-    to a path that was already dirty is seen too."""
+    """HEAD, and every changed or untracked path outside the review mailbox with its content digest, so
+    an edit to a path that was already dirty is seen too. The source of a rename is a path that changed: it
+    is recorded when it is outside the mailbox, wherever the rename went (RV-01). A copy leaves its source
+    as it was, so a copy's source is not recorded for it."""
     head = git(repo, "rev-parse", "HEAD")
     status = git(repo, "status", "--porcelain", "-z", "--untracked-files=all")
     outside = None
     if status is not None:
+        in_mailbox = mailbox_matcher(repo)
         outside = {}
         tokens, i = status.split("\0"), 0
         while i < len(tokens):
@@ -285,16 +300,20 @@ def git_snapshot(repo: Path):
             i += 1
             if len(entry) < 4:
                 continue
-            if entry[0] in "RC":
+            source = None
+            if entry[0] in "RC" or entry[1] in "RC":
+                source = tokens[i] if i < len(tokens) else None
                 i += 1                      # with -z the original path follows a rename or copy
             path = entry[3:]
-            if not path.startswith(MAILBOX_PATHS):
+            if not in_mailbox(path):
                 outside[path] = file_digest(repo / path)
+            if source and "R" in entry[:2] and not in_mailbox(source):
+                outside[source] = file_digest(repo / source)
     return {"head": head.strip() if head else None, "outside": outside}
 
 
 def compare_outside(before, after):
-    """(changed, unreadable): the paths outside review/ that changed, and those whose content could not
+    """(changed, unreadable): the paths outside the review mailbox that changed, and those whose content could not
     be compared. (None, None) if git status could not be read. A path is unreadable when both readings
     found the file and at least one could not read it; any other difference, including a deletion or a
     file git now lists or no longer lists, is a change. Changes on readable paths are always kept."""
@@ -323,11 +342,11 @@ def report_guard(runtime: Path, run_id: str, guard):
     if guard["commit"]:
         log(runtime, f"COMMIT-DETECTED run {run_id}: HEAD moved during the run. The architect is to be told.")
     if guard["outside"]:
-        log(runtime, f"CHANGED-OUTSIDE-REVIEW run {run_id}: {len(guard['outside'])} path(s) outside review/ "
+        log(runtime, f"CHANGED-OUTSIDE-REVIEW run {run_id}: {len(guard['outside'])} path(s) outside the review mailbox "
                      "changed. The architect is to be told.")
     missing = [name for name, v in (("HEAD", guard["commit"]), ("git status", guard["outside"])) if v is None]
     if guard["unreadable"]:
-        missing.append(f"the content of {len(guard['unreadable'])} path(s) outside review/")
+        missing.append(f"the content of {len(guard['unreadable'])} path(s) outside the review mailbox")
     if missing:
         parts = missing[0] if len(missing) == 1 else ", ".join(missing[:-1]) + " and " + missing[-1]
         log(runtime, f"GUARD-UNAVAILABLE run {run_id}: {parts} could not be read before or after the run, so "
diff --git a/tools/test_review_trigger.py b/tools/test_review_trigger.py
--- a/tools/test_review_trigger.py (BLD-2026-12-29-001)
+++ b/tools/test_review_trigger.py (BLD-2026-12-29-002)
@@ -417,9 +417,9 @@ class Trigger(Base):
         run = next(iter(self.ledger()["runs"].values()))
         self.assertEqual(run["guard"], {"commit": False, "outside": ["src.txt"], "unreadable": ["locked.txt"]})
         self.assertIn("CHANGED-OUTSIDE-REVIEW", self.logtext())
-        self.assertIn("1 path(s) outside review/ changed", self.logtext())
+        self.assertIn("1 path(s) outside the review mailbox changed", self.logtext())
         self.assertIn("GUARD-UNAVAILABLE", self.logtext())
-        self.assertIn("the content of 1 path(s) outside review/ could not be read", self.logtext())
+        self.assertIn("the content of 1 path(s) outside the review mailbox could not be read", self.logtext())
 
     def test_deletion_is_a_change_not_a_failed_read(self):
         # TG-07 control: a deletion during the run is a change; one before the run, still deleted, is none.
@@ -465,6 +465,78 @@ class Trigger(Base):
         for rel in mailbox:
             self.assertNotIn(rel, changed)
 
+    def committed(self, rel):
+        (self.repo / rel).parent.mkdir(parents=True, exist_ok=True)
+        (self.repo / rel).write_text(f"tracked: {rel}\n")
+        self.git("add", rel)
+        self.git("commit", "-q", "-m", rel)
+
+    def fake_git(self, status, ignorecase=None):
+        # git status and core.ignorecase as given; every other git command runs for real.
+        real = rt.git
+
+        def fake(repo, *args):
+            if args[:1] == ("status",):
+                return "".join(e + "\0" for e in status)
+            if args[:2] == ("config", "--bool"):
+                return ignorecase
+            return real(repo, *args)
+        self.patch(rt, "git", fake)
+
+    def test_a_rename_into_the_mailbox_keeps_its_outside_source(self):
+        # RV-01: moving project material into a mailbox folder removes it from outside the mailbox.
+        self.committed("review/eg-controls/README.md")
+        for src, dst in (("review/eg-controls/README.md", "review/snapshots/PROBE/README.md"),
+                         ("review/PROTOCOL.md", "review/builder-to-reviewer/moved.md")):
+            with self.subTest(src=src):
+                before = rt.git_snapshot(self.repo)
+                (self.repo / dst).parent.mkdir(parents=True, exist_ok=True)
+                self.git("mv", src, dst)
+                after = rt.git_snapshot(self.repo)
+                self.assertEqual(rt.guard_result(before, after)["outside"], [src])
+                self.git("mv", dst, src)
+
+    def test_a_rename_out_of_the_mailbox_is_seen_at_its_destination(self):
+        self.committed("review/snapshots/OLD/a.md")
+        before = rt.git_snapshot(self.repo)
+        (self.repo / "review/eg-controls").mkdir(parents=True, exist_ok=True)
+        self.git("mv", "review/snapshots/OLD/a.md", "review/eg-controls/a.md")
+        after = rt.git_snapshot(self.repo)
+        self.assertEqual(rt.guard_result(before, after)["outside"], ["review/eg-controls/a.md"])
+
+    def test_a_copy_into_the_mailbox_leaves_its_source_unchanged(self):
+        # RV-01: git lists a copy with its source, which the copy did not change. A rename in the work
+        # tree (Y is R) still records its source.
+        self.committed("review/eg-controls/A.json")
+        before = rt.git_snapshot(self.repo)
+        self.fake_git(["C  review/snapshots/P/A.json", "review/eg-controls/A.json"])
+        self.assertEqual(rt.guard_result(before, rt.git_snapshot(self.repo))["outside"], [])
+        self.unpatch(rt, "git")
+        self.fake_git([" R review/snapshots/P/B.md", "review/PROTOCOL.md"])
+        self.assertEqual(rt.guard_result(before, rt.git_snapshot(self.repo))["outside"], ["review/PROTOCOL.md"])
+
+    def test_mailbox_case_follows_core_ignorecase(self):
+        # RV-02: with core.ignorecase, review/Snapshots is the mailbox's review/snapshots. Without it, or
+        # when git cannot say, case counts. A sibling and a file named like a folder stay outside either way.
+        alias, others = "review/Snapshots/X/a.md", ["review/snapshots-extra/a.md", "review/snapshots"]
+        for ignorecase, alias_inside in (("true\n", True), ("false\n", False), (None, False)):
+            with self.subTest(ignorecase=ignorecase):
+                self.fake_git(["?? " + alias] + ["?? " + p for p in others], ignorecase)
+                outside = rt.git_snapshot(self.repo)["outside"]
+                self.unpatch(rt, "git")
+                self.assertEqual(alias not in outside, alias_inside)
+                for p in others:
+                    self.assertIn(p, outside)
+
+    @unittest.skipUnless(os.name == "nt", "folders ignore case on Windows")
+    def test_a_snapshot_written_through_another_case_is_in_the_mailbox(self):
+        # RV-02, as reproduced: the folder exists as review/Snapshots, and a run writes review/snapshots/X/a.md.
+        before = rt.git_snapshot(self.repo)
+        (self.review / "Snapshots" / "X").mkdir(parents=True)
+        (self.repo / "review/snapshots/X/a.md").write_text("a snapshot\n")
+        after = rt.git_snapshot(self.repo)
+        self.assertEqual(rt.guard_result(before, after)["outside"], [])
+
     @unittest.skipUnless(os.name == "nt", "a byte-range lock, as in the reported reproduction on Windows")
     def test_locked_file_is_reported_not_taken_as_unchanged(self):
         # TG-07, as reproduced: a dirty tracked file, locked across both readings, written in between.
```
