# Skill Observation Log

Observations captured during task-oriented work.

**Status key:** OPEN = not yet actioned | ACTIONED (YYYY-MM-DD) = skill
updated/created | DECLINED (YYYY-MM-DD) = user decided not to pursue —
resolved statuses always carry their resolution date

---

## 2026-08-29

### Observation 1: Parallel-session commit can absorb your in-flight files

**Status:** OPEN
**Date:** 2026-08-29
**Session context:** CLARA portfolio sync — proposal file written, then a parallel session committed "chore: sync proposed snapshots" which included my freshly-created proposal.
**Skill:** New skill candidate: "parallel-session-safety" (or CLARA pipeline guidance)
**Type:** open-source
**Phase/Area:** Git workflow / shared-repo collaboration

**Issue:** While running a multi-step sync (snapshots → proposal → approval → SSOT write), a parallel session committed `git add content/proposed/` and swept my just-created proposal file into their commit. My later edits to that file then showed as "modified" against a tracked file I never staged — confusing until `git log` revealed the timeline. The pre-existing resume-engine working-tree changes also disappeared mid-session (committed by the parallel session), so a stale `git status` snapshot is unreliable.

**Suggested improvement:** Before any commit in a shared repo, re-run `git status` + `git log --oneline -5` immediately before staging, and diff the staged set against the intended file list. Treat any file that changed tracking state (untracked → tracked) as a signal a parallel writer is active. For the CLARA pipeline specifically: write proposals, then verify tracking state before editing them further.

**Principle:** In a shared working tree, git state is a live document — never trust a status snapshot taken more than a few tool calls ago; re-verify immediately before every mutation.

### Observation 2: Scanned PDFs defeat text extraction — filenames + owner are the source of truth

**Status:** OPEN
**Date:** 2026-08-29
**Session context:** CLARA personal-info sync — award certificates, AI auction cert, and Web Design cert are scanned image PDFs; extraction produced binary garbage.
**Skill:** New skill candidate: "scanned-doc-handling" (or CLARA pipeline guidance)
**Type:** open-source
**Phase/Area:** Personal snapshot ingestion

**Issue:** The personal-snapshot extractor reports `chars` counts for scanned PDFs that are actually binary noise (e.g. "Web Design for Beginners" showed 479 chars of garbage). Relying on extracted text for scanned docs would fabricate facts. The reliable signals were the filename and the owner's confirmation of issuer/date.

**Suggested improvement:** In the snapshot index, flag docs whose extracted text fails a printable-ratio heuristic (e.g. < 60% printable ASCII) as `"scanned": true` so the curator knows to ask the owner instead of trusting extraction. Add a note in AGENTS.md: scanned PDFs → confirm facts with owner.

**Principle:** Extraction quality must be verified before facts are trusted; a filename is evidence, an owner confirmation is proof, and garbage text is neither.

### Observation 3: Date schema granularity truncates owner-provided facts

**Status:** OPEN
**Date:** 2026-08-29
**Session context:** CLARA profile sync — owner confirmed Web Design cert awarded 23 Aug 2026; validator rejected "2026-08-23".
**Skill:** New skill candidate: "date-granularity" (or CLARA schema guidance)
**Type:** open-source
**Phase/Area:** Profile schema / validation

**Issue:** The validator's DATE regex only accepts `YYYY` or `YYYY-MM`, so the owner's precise award date had to be truncated to `2026-08`, losing information the owner explicitly provided.

**Suggested improvement:** Either extend the schema/validator to accept full ISO dates (`YYYY-MM-DD`) for `date` fields, or add an optional `dateExact` field to preserve the full date while keeping `date` at month granularity for display.

**Principle:** When a schema forces data loss, prefer extending the schema over silently discarding verified facts.

### Observation 4: spawnSync with shell:true mangles args on Windows

**Status:** OPEN
**Date:** 2026-08-29
**Session context:** CLARA auto-sync shortcut — `spawnSync('git', ['commit', '-m', msg], { shell: true })` produced a broken commit command (DEP0190 warning + args split on spaces).
**Skill:** New skill candidate: "windows-spawn-safety" (or CLARA pipeline guidance)
**Type:** open-source
**Phase/Area:** Scripting / child processes on Windows

**Issue:** On Windows, `shell: true` re-parses the command line and mangles arguments containing spaces (the commit message became multiple args). Node also emits a DEP0190 deprecation warning. The fix was to drop `shell: true` entirely — `spawnSync` without a shell handles quoting correctly.

**Suggested improvement:** Never use `shell: true` in spawnSync/spawn on Windows unless the command genuinely needs shell features (globs, pipes). For git and other native CLIs, pass args as an array without a shell.

**Principle:** On Windows, the shell is a liability, not a convenience — pass argv arrays directly.

### Observation 5: Unauthenticated GitHub API calls hit the 60/hr IP rate limit fast

**Status:** OPEN
**Date:** 2026-08-29
**Session context:** CLARA auto-sync — repeated test runs exhausted the unauthenticated GitHub API rate limit (403 on `/users/ksathu07/repos`), crashing the snapshot script with a libuv assertion.
**Skill:** New skill candidate: "github-auth-fallback" (or CLARA pipeline guidance)
**Type:** open-source
**Phase/Area:** GitHub snapshot ingestion

**Issue:** `github-snapshot.mjs` only used `GITHUB_TOKEN` if set; otherwise it ran unauthenticated (60 req/hr per IP). A few sync runs + language/topic calls blew through the limit. Fix: fall back to `gh auth token` via spawnSync when no env token exists — the gh CLI is already authenticated on this machine (5000 req/hr).

**Suggested improvement:** Always prefer an authenticated token; `gh auth token` is a zero-config fallback. Also wrap the snapshot fetch in a try/catch so a 403 degrades gracefully instead of crashing with a libuv assertion.

**Principle:** Authenticated requests are the default, not the exception — and a failed snapshot should degrade, not crash.

### Observation 6: Ingest proof paths are subfolder-relative, SSOT paths are root-relative

**Status:** OPEN
**Date:** 2026-08-29
**Session context:** CLARA auto-sync dedupe — the chess profile proof kept reappearing in drafts because the ingest path (`Chess_Profile.png`) never matched the SSOT path (`Course Certificates/Chess_Profile.png`).
**Skill:** New skill candidate: "path-normalization" (or CLARA pipeline guidance)
**Type:** open-source
**Phase/Area:** Personal snapshot ingestion / dedupe

**Issue:** `personal-ingest.mjs` records `path` relative to the personal subfolder, while the SSOT stores paths relative to the personal root. A naive `existingPaths.has(rec.path)` dedupe never matches, so already-curated items resurface as "new" every sync.

**Suggested improvement:** Normalize before comparing: `source.replace(/^personal\//, '') + '/' + path`. Document the path convention in AGENTS.md so future scripts use one reference frame.

**Principle:** Two systems comparing paths must share one reference frame — normalize at the boundary.