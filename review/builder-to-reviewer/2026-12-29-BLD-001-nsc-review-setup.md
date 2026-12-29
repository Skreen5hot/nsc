---
id: BLD-2026-12-29-001
from: BLD
to: REV
date: 2026-12-29
type: review-request
subject: "Review NSC's adaptation of NSC-GEN's review protocol and tools: the protocol draft, the trigger's narrower comparison and its test"
in_reply_to: null
closes: []
refs:
  - path: review/PROTOCOL.md
    commit: working-tree
    sha256: "8635f8713257b7f240b89a345ac417e04f97e6f5a99998d723bd415e3665827c"
    snapshot: review/snapshots/BLD-2026-12-29-001/review/PROTOCOL.md
    role: revised
  - path: tools/review_trigger.py
    commit: working-tree
    sha256: "ab33ae16810838ecc44344f411c5e17e2cd90e93fb37ecaa56b9a220911a0371"
    snapshot: review/snapshots/BLD-2026-12-29-001/tools/review_trigger.py
    role: revised
  - path: tools/test_review_trigger.py
    commit: working-tree
    sha256: "b4c6caf329e61b889808580569483752f51434f7e1000efd2ef901ba1c1522ab"
    snapshot: review/snapshots/BLD-2026-12-29-001/tools/test_review_trigger.py
    role: revised
  - path: tools/review_mailbox.py
    commit: working-tree
    sha256: "0058d0e04abe245b056038346809e4236599f621262a1789670828e818e35070"
    snapshot: review/snapshots/BLD-2026-12-29-001/tools/review_mailbox.py
    role: revised
  - path: .gitattributes
    commit: working-tree
    sha256: "469aba77ccbdb573db03f7c8be4d20f7b51c0f54ee6193b8c13de6b6a9de7040"
    snapshot: review/snapshots/BLD-2026-12-29-001/.gitattributes
    role: revised
  - repo: Skreen5hot/cism2nsc
    path: review/PROTOCOL.md
    commit: da010d4bbb2f375768a911fdbdedd4c5f855adc5
    sha256: "7609191b4da6e152b016e87d7f3695a4f911319ff65b792143e7844206688e0f"
    role: base
  - repo: Skreen5hot/cism2nsc
    path: tools/review_trigger.py
    commit: da010d4bbb2f375768a911fdbdedd4c5f855adc5
    sha256: "0dc5a2c1bb44857004ed649fe8911abe0a675cbaa66fc1269d42bcc068e35997"
    role: base
  - repo: Skreen5hot/cism2nsc
    path: tools/test_review_trigger.py
    commit: da010d4bbb2f375768a911fdbdedd4c5f855adc5
    sha256: "749ecb89521cd5c9ddbd76647657d2f93fde019792379aa094089afd92bc9063"
    role: base
  - repo: Skreen5hot/cism2nsc
    path: tools/review_mailbox.py
    commit: da010d4bbb2f375768a911fdbdedd4c5f855adc5
    sha256: "93c86ef4910997ef6e96e0d7ec90aa241b5b10f0491d74a4f392c2898d7adec9"
    role: base
author: "Claude (Claude Code agent, Opus 5.5), at the direction of Aaron Damiano (architect)"
requires_architect: false
---

# Review request: NSC's review protocol and tools

This is the first message in this repository's mailbox. The architect approved setting up independent review here on
2026-12-29, from NSC-GEN's protocol and tools at `Skreen5hot/cism2nsc` `da010d4`, the four refs with `role: base`.
SDD adopted the same files the same day. Nothing is committed: the architect approves commits.

## What this repository is

NSC is the format specification and its validator. Two things make it different from NSC-GEN:

- **IA-built modules.** The validator's modules in `src/` are built by another agent, IntegratedAgent (IA), from the
  specification in `docs/`. The tests in `test/` pin them. Nobody edits an IA-built module by hand. A defect in one
  is fixed by changing the specification or the tests and rebuilding through IA.
- **`review/` already held other work.** `review/draft4/`, `review/eg-controls/` and `review/eg-step1/` are committed
  review material: positive controls and their scripts, shared with other teams. They are not part of this mailbox.

## What changed from NSC-GEN's files

Section 13 of the protocol lists every change. In short:

1. **The protocol.** Title, version paragraph and name. In section 2, two rows and two paragraphs: IA-built modules,
   and the architect's standing direction that the builder may start and stop the trigger. The standing authorization
   is limited to the mailbox's four folders. Section 4 names the other material in `review/`. Section 5 drops NSC-GEN's
   transition paragraph. Sections 9 and 10 follow the two changes below.
2. **The trigger's comparison.** Upstream leaves every path under `review/` out of the before-and-after comparison. Here
   that would hide a change to `review/eg-controls/` or to `review/PROTOCOL.md`. `MAILBOX_PATHS` now leaves out only
   `review/builder-to-reviewer/`, `review/reviewer-to-builder/`, `review/decisions/` and `review/snapshots/`.
3. **A test** for that, `test_only_the_mailbox_folders_are_left_out`. It fails on the upstream trigger:
   `AssertionError: 'review/PROTOCOL.md' not found in []`.
4. **Default runtime folders** `nsc-review` and `nsc-review-trigger`, so that a command run without `--runtime` cannot
   reach NSC-GEN's or SDD's.
5. **`.gitattributes`.** `-text` for `review/PROTOCOL.md` and the four mailbox folders only. The other material in
   `review/` keeps the repository's `* text=auto eol=lf`.

`tools/review_trigger_codex.json`, `tools/review_trigger_prompt.md` and `tools/test_review_mailbox.py` are byte for
byte NSC-GEN's.

## What I ran

- `python -B -m unittest tools/test_review_mailbox.py tools/test_review_trigger.py`: 122 tests, OK. That is NSC-GEN's
  121 and the new one.
- The new test alone, against NSC-GEN's `tools/review_trigger.py`: it fails, as quoted above.
- `git check-attr text` on `review/PROTOCOL.md`, `review/snapshots/x/y.md` and `review/eg-controls/README.md`: `unset`,
  `unset`, `auto`.
- `node test/run.mjs`, the validator's suite: 3173 passed, 0 failed. Nothing in it reads `review/` or `tools/`.

## Scope

Please review:

1. **The protocol's adaptations.** Are the IA rule, the builder's standing direction for the trigger, and the limit of
   the standing authorization to the mailbox consistent with the rest of the protocol? Is anything in sections 2, 4, 9
   and 10 left contradicting them?
2. **`MAILBOX_PATHS`.** Is the narrower exclusion correct and complete? For example: renames and copies under `-z`,
   case on Windows, a path that is exactly a folder name, and whether the log's wording, "outside review/", now
   misleads.
3. **The new test.** Does it prove what it claims?
4. **`.gitattributes`.** Do the five lines cover every file the mailbox tool reads and every snapshot?

**Out of scope:** the unchanged parts of NSC-GEN's tools, and NSC's specification and code.

## The differences, for comparison

If you can read NSC-GEN's files at `da010d4`, compare against them. A clone may be at `../cism2nsc` relative to this
repository's root. If you cannot, these are the differences as `git diff --no-index` gave them. Please say which you
relied on.

```diff
diff --git a/review/PROTOCOL.md b/review/PROTOCOL.md
--- a/review/PROTOCOL.md (da010d4)
+++ b/review/PROTOCOL.md (working tree)
@@ -1,12 +1,10 @@
-# Internal review protocol: NSC-GEN
+# Internal review protocol: NSC
 
-Version 0.3.1, approved by the architect on 2026-12-24. It states the form of a finding id in section 7, and changes
-nothing else from version 0.3. It was proposed in `BLD-2026-12-24-023`, revised in `BLD-2026-12-24-024` and accepted by
-the reviewer in `REV-2026-12-24-021`. The approved text is this file at commit `f20281a`, and this file differs from it
-only in this paragraph. Version 0.3 is kept at `snapshots/BLD-2026-12-24-001/review/PROTOCOL.md`, version 0.2 at
-`snapshots/BLD-2026-12-22-003/review/PROTOCOL.md`, and version 0.1 at `snapshots/BLD-2026-12-22-001/review/PROTOCOL.md`.
+Version 0.1, a draft of 2026-12-29 for the architect's approval. It is NSC-GEN's version 0.3.1
+(`Skreen5hot/cism2nsc`, commit `da010d4`, `review/PROTOCOL.md`, SHA-256 `7609191b…`), adapted for NSC. Section 13
+lists every adaptation.
 
-This protocol governs review between NSC-GEN's builder and its reviewer. It is internal to this project. It does not
+This protocol governs review between NSC's builder and its reviewer. It is internal to this project. It does not
 replace or change the communications protocol in [`../communications/`](../communications/README.md), which governs
 correspondence with other teams.
 
@@ -24,7 +22,9 @@ An agent is always named as an agent, with the direction it worked under.
 
 | Action | Builder | Reviewer | Architect |
 |---|:---:|:---:|:---:|
-| Write implementation code | Yes | No | Yes |
+| Write implementation code, except IA-built modules | Yes | No | Yes |
+| Write or change an IA-built module | No | No | Through IA only |
+| Start or stop the review trigger | By standing direction | No | Yes |
 | Request a review | Yes | Yes | Yes |
 | Write review messages and snapshots in `review/` | Yes | Yes | Yes |
 | Issue findings | No | Yes | Yes |
@@ -38,7 +38,19 @@ An agent is always named as an agent, with the direction it worked under.
 **Standing authorization.** The architect authorizes both agents to write review messages and snapshots in
 `review/` under this protocol. That authorization covers nothing else. Writing or changing any other file, such as
 specifications in `docs/`, the README, code, tests or `communications/`, needs the architect's direction for that
-work. A `review-findings` message asks for changes. It does not by itself authorize them outside `review/`.
+work. A `review-findings` message asks for changes. It does not by itself authorize them outside `review/`. In this
+repository `review/` also holds other review material, such as `review/eg-controls/` (section 4). The standing
+authorization covers only this file's mailbox: the four message and snapshot folders of section 4. Other material in
+`review/` is project work, which needs the architect's direction like any other file.
+
+**IA-built modules.** The validator's source modules in `src/` are built by IntegratedAgent (IA) from the
+specification, and the tests in `test/` pin them. Neither agent edits an IA-built module, or works around IA's gates,
+by hand. A finding against such a module is answered by a change to the specification or the tests, made with the
+architect's direction, and an IA rebuild. A reviewer may read and run them, as any other file.
+
+**The review trigger.** The architect has directed the builder to start and stop the trigger of section 10
+(2026-12-29). That direction covers starting, pausing, stopping and restarting the trigger in this repository, with
+the command of section 10. It does not cover the hold list, scheduling the trigger, or starting it at logon.
 
 **Unattended runs.** For the reviewer, the standing authorization also covers an unattended run, within section 10.
 Such a run writes in exactly two places:
@@ -101,6 +113,11 @@ Each agent writes only in its own outgoing folder, whoever the message is for:
 
 Runtime state, such as heartbeats, locks or logs, is never written here.
 
+**Other material in `review/`.** `review/` also holds review material that is not part of this mailbox:
+`draft4/`, `eg-controls/` and `eg-step1/`, and any folder added later with the architect's direction. The mailbox
+tool reads only this file and the four folders above. Those other folders are project work (section 2), and a
+message refers to them by digest like any other file.
+
 ## 5. A message
 
 One Markdown file, UTF-8 without a BOM, with LF line endings. It has a YAML header between `---` lines, then the body.
@@ -114,9 +131,6 @@ in that zone.
 - The slug is short and lowercase (`a-z`, `0-9`, `-`).
 - A file is always created new and never overwrites. If the name exists, the sender takes the next number.
 
-**Transition.** The four messages written under version 0.1 keep their names, without the code. Their ids are
-unchanged and replies cite them as usual.
-
 **Header:**
 
 ```yaml
@@ -289,17 +303,19 @@ about open.
 
 - Messages, decisions and snapshots are tracked. They are committed with the architect's approval, in the same way
   as external messages. One commit may hold several messages.
-- `review/` is stored byte for byte. `.gitattributes` has `review/** -text`, as it has `communications/** -text`, so
-  that a digest computed on one machine holds on another.
+- The mailbox is stored byte for byte. `.gitattributes` has `-text` for this file and for the four folders of
+  section 4, as it has `communications/** -text`, so that a digest computed on one machine holds on another. The
+  other material in `review/` keeps the repository's line-ending rule.
 - Messages are only ever added as new files, under names that include the sender, so two parties never write the
   same file.
 
 ## 10. Unattended reviewer runs
 
-The architect may run `tools/review_trigger.py`. It starts the reviewer, with nobody watching, when a builder
-message waits for it. Such a run is the reviewer acting under this protocol, within the limits below.
+The architect, or the builder by the architect's standing direction (section 2), may run
+`tools/review_trigger.py`. It starts the reviewer, with nobody watching, when a builder message waits for it. Such a run is the reviewer acting under this protocol, within the limits below.
 
-**When a run starts.** Only while the architect has the trigger running. No agent starts or schedules it.
+**When a run starts.** Only while the trigger is running, started by the architect or by the builder (section 2).
+No agent schedules it, and the reviewer never starts it.
 
 **Pausing and stopping.** These are different:
 
@@ -340,7 +356,8 @@ Its `author` field says that the message came from an unattended run started by
 **What a run may not do:**
 
 - answer a thread that is not assigned;
-- change any file outside `review/` and its own draft folder: not the trigger's ledger, log, hold list or other runtime
+- change any file outside the mailbox of section 4 and its own draft folder: not the other material in `review/`,
+  not the trigger's ledger, log, hold list or other runtime
   files, not other runs' folders, and no implementation edits;
 - commit or push;
 - send anything outside this mailbox, including anything to the communications repository;
@@ -356,14 +373,16 @@ reruns an item by itself.
 **Warnings.** The trigger logs a warning when:
 
 - HEAD moves during a run;
-- the comparison below finds a change outside `review/` during a run;
+- the comparison below finds a change outside the mailbox during a run (the log calls it a change outside
+  `review/`);
 - the comparison could not be made, in whole or in part;
 - the reviewer delivers a message that is invalid or answers no assigned message;
 - a delivered message's bytes change;
 - the end of a run cannot be confirmed. The trigger then also pauses itself.
 
 **What the comparison covers.** Before and after each run, the trigger reads HEAD, and `git status` for paths
-outside `review/`: tracked changes, and untracked files that git does not ignore, each with a digest of its content.
+outside the four folders of section 4, `review/PROTOCOL.md` and the other material in `review/` included: tracked
+changes, and untracked files that git does not ignore, each with a digest of its content.
 It then compares the two readings. It does not see:
 
 - ignored files;
@@ -396,3 +415,29 @@ builder's next attended session makes both checks and reports them to the archit
 A change is proposed as a `review-request` on this file, reviewed under this protocol, and approved by the
 architect. Each approved version records its number and date at the top, and the previous version is kept in
 `snapshots/`.
+
+## 13. Adaptations for NSC
+
+This file is NSC-GEN's version 0.3.1 (`Skreen5hot/cism2nsc`, `da010d4`, `review/PROTOCOL.md`, SHA-256
+`7609191b4da6e152b016e87d7f3695a4f911319ff65b792143e7844206688e0f`), with these changes:
+
+- the title, the version paragraph and the project's name;
+- section 2: two rows and two paragraphs, on IA-built modules and on the builder starting the trigger, and the
+  limit of the standing authorization to the mailbox;
+- section 4: the other material in `review/`;
+- section 5: NSC-GEN's transition paragraph is removed. The mailbox tool still lists NSC-GEN's four early file
+  names; none exists here, so the list has no effect;
+- section 9: `-text` covers the mailbox, not all of `review/`;
+- section 10: who starts the trigger, and the comparison covers everything outside the mailbox's four folders;
+- this section.
+
+The tools are NSC-GEN's at `da010d4`, with these differences:
+
+| File | SHA-256 at `da010d4` | Difference |
+|---|---|---|
+| `tools/review_mailbox.py` | `93c86ef4910997ef6e96e0d7ec90aa241b5b10f0491d74a4f392c2898d7adec9` | Default runtime folder `nsc-review` |
+| `tools/review_trigger.py` | `0dc5a2c1bb44857004ed649fe8911abe0a675cbaa66fc1269d42bcc068e35997` | Default runtime folder `nsc-review-trigger`; the comparison leaves out only the mailbox's four folders (`MAILBOX_PATHS`) |
+| `tools/review_trigger_codex.json` | `0f4961e7425a985d8b38abc5f469e1b5e99fc2b4acc6c3854de68b7d7ed11da8` | None |
+| `tools/review_trigger_prompt.md` | `e1bd88c7f86de9dd9b420225f824282b5fc49d3b7d87e657700c156a05f86854` | None |
+| `tools/test_review_mailbox.py` | `fe35e6d74195fbb5eac72af81fd4fb0ad67cde3d0ed13a5b19b8cba5485d82f3` | None |
+| `tools/test_review_trigger.py` | `749ecb89521cd5c9ddbd76647657d2f93fde019792379aa094089afd92bc9063` | One test added, `test_only_the_mailbox_folders_are_left_out`, which fails on NSC-GEN's trigger |
diff --git a/tools/review_mailbox.py b/tools/review_mailbox.py
--- a/tools/review_mailbox.py (da010d4)
+++ b/tools/review_mailbox.py (working tree)
@@ -825,7 +825,7 @@ def deliver(review: Path, repo: Path, draft: Path, folder: str, _write=os.write,
 
 def default_runtime() -> Path:
     base = os.environ.get("LOCALAPPDATA") or os.path.join(Path.home(), ".local", "state")
-    return Path(base) / "nscgen-review"
+    return Path(base) / "nsc-review"
 
 
 def stable_files(review: Path, settle: float, sleep=time.sleep):
diff --git a/tools/review_trigger.py b/tools/review_trigger.py
--- a/tools/review_trigger.py (da010d4)
+++ b/tools/review_trigger.py (working tree)
@@ -79,7 +79,7 @@ def now():
 
 def default_runtime() -> Path:
     base = os.environ.get("LOCALAPPDATA") or os.path.join(Path.home(), ".local", "state")
-    return Path(base) / "nscgen-review-trigger"
+    return Path(base) / "nsc-review-trigger"
 
 
 # ---------- configuration ----------
@@ -250,6 +250,11 @@ def git(repo: Path, *args):
 # that git status does not list counts as CLEAN, the same as HEAD.
 CLEAN, DELETED, UNREADABLE = "clean", "deleted", "unreadable"
 
+# NSC: review/ also holds project work (review/eg-controls/ and others), so only the mailbox's own folders
+# are left out of the comparison. A change anywhere else under review/, PROTOCOL.md included, is seen.
+MAILBOX_PATHS = ("review/builder-to-reviewer/", "review/reviewer-to-builder/", "review/decisions/",
+                 "review/snapshots/")
+
 
 def file_digest(p: Path):
     """The content digest; DELETED if the file is not there; UNREADABLE if it is there but cannot be
@@ -283,7 +288,7 @@ def git_snapshot(repo: Path):
             if entry[0] in "RC":
                 i += 1                      # with -z the original path follows a rename or copy
             path = entry[3:]
-            if not path.startswith("review/"):
+            if not path.startswith(MAILBOX_PATHS):
                 outside[path] = file_digest(repo / path)
     return {"head": head.strip() if head else None, "outside": outside}
 
diff --git a/tools/test_review_trigger.py b/tools/test_review_trigger.py
--- a/tools/test_review_trigger.py (da010d4)
+++ b/tools/test_review_trigger.py (working tree)
@@ -449,6 +449,22 @@ class Trigger(Base):
             self.assertEqual(got, want, (a, b))
         self.assertEqual(rt.compare_outside({"outside": None}, {"outside": {}}), (None, None))
 
+    def test_only_the_mailbox_folders_are_left_out(self):
+        # NSC: review/ also holds project work, so only the mailbox's four folders are left out.
+        before = rt.git_snapshot(self.repo)
+        mailbox = ["review/builder-to-reviewer/m.md", "review/reviewer-to-builder/m.md",
+                   "review/decisions/m.md", "review/snapshots/X/m.md"]
+        seen = ["review/PROTOCOL.md", "review/eg-controls/A.json"]
+        for rel in mailbox + seen:
+            (self.repo / rel).parent.mkdir(parents=True, exist_ok=True)
+            (self.repo / rel).write_text("written during the run\n")
+        after = rt.git_snapshot(self.repo)
+        changed = rt.guard_result(before, after)["outside"]
+        for rel in seen:
+            self.assertIn(rel, changed)
+        for rel in mailbox:
+            self.assertNotIn(rel, changed)
+
     @unittest.skipUnless(os.name == "nt", "a byte-range lock, as in the reported reproduction on Windows")
     def test_locked_file_is_reported_not_taken_as_unchanged(self):
         # TG-07, as reproduced: a dirty tracked file, locked across both readings, written in between.
```
