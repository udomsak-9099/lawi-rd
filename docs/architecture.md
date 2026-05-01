# LAWI R&D — Architecture

## Principles

1. **EIC's filesystem is canonical** for documents. App mirrors it; never replaces it.
2. **Multi-tenant by row**, not by schema. One Postgres, RLS by `university_id` + `project_members`.
3. **Edge Functions for all third-party I/O** (Zotero, Mendeley, OnlyOffice, MATLAB, Crossref). App never holds third-party tokens client-side.
4. **Realtime over polling** wherever practical (comments, MATLAB job status, presence).
5. **Build for both Elsevier and Springer** publishing pipelines from day 1 (template, ref style, submission requirements differ).
6. **Skill-compatible:** generated artifacts (manuscripts, BibTeX) match local workflow so EIC can keep using `docx`, `phd-q1-research-writer`, `reviewer-2-critical` skills.

## Components

### Frontend — Expo (React Native)
- Web (primary, served via Vercel) + iOS + Android (Phase 5).
- Mirrors WTE_Tracker patterns: TypeScript, expo-router, Supabase JS client, Tamagui or NativeWind for UI.
- Auth: Supabase Auth UI (email + Google) → SAML in Phase 3.

### Backend — Supabase
- Postgres 15 with RLS, pgsodium (token encryption), pg_cron (sync schedules).
- Auth, Storage, Realtime, Edge Functions (Deno).
- Migrations in `db/migrations/` (sqitch or supabase CLI).

### OnlyOffice Document Server
- Docker on a small VPS or campus server.
- WOPI integration via Edge Function for JWT signing + Storage callbacks.

### MATLAB worker
- Linux VM, MATLAB Engine for Python, connected to a university license server (e.g. UM or KMUTT campus).
- Node.js worker subscribed to BullMQ queue (Redis).
- Octave fallback for license-free scripts.

### EIC Sync Agent
- Tauri app on EIC's Mac (signed, auto-update).
- Watches `01_Papers/` via `notify` (rust crate).
- Pushes to Storage via Supabase JS; pulls on changes notified by Realtime.
- Single-user (only EIC) in Phase 2; could expand to other PIs later.

## Publisher-aware pipelines (Elsevier + Springer)

The app must support both target publishers since papers will be split across them.

### Elsevier path
- Template: CAS single-column `.docx` (already in EIC's workflow).
- References: **Vancouver style** (per `elsevier_book_publishing` memory).
- Submission: Editorial Manager (out of app scope).
- BibTeX style: `unsrt-vancouver` or `elsarticle-num`.
- Cover letter template stored in app, generated per paper.

### Springer path
- Template: Springer Nature `.docx` template (single-column standard).
- References: **Springer Basic (Numeric)** or **APA**, depending on journal subset.
  - Engineering journals (e.g. Renewable Energy) → numeric.
  - Some Springer Nature journals → APA.
- Submission: Snapp / Editorial Manager (varies, out of app scope).
- BibTeX style: `spbasic` or `spphys`.

### Implementation
- New table `publishers` (`code`: 'elsevier' | 'springer' | other), referenced by `papers.publisher_id`.
- New table `journal_templates` per publisher: ref style, .docx template Storage path, cover letter template.
- Word generation Edge Function picks template + ref style based on `papers.publisher_id` + `papers.target_journal`.
- BibTeX export likewise switches style per paper.
- Paper stage history records `submission_format` for auditability.

## Skill integration map

| EIC skill | When app uses it |
|-----------|------------------|
| `phd-q1-research-writer` | Generate first-pass manuscript scaffold from outline + abstract |
| `research-gap-finder` | Stage 1 gap analysis from imported references |
| `reviewer-2-critical` | Internal pre-submission review (Stage 3) |
| `engineering-model-builder` | Build MATLAB scripts auto-attached to paper |
| `scientific-visual-engineer-md` | Generate figures from data uploaded to paper |
| `docx` | Manuscript / cover letter generation, validate before delivering |
| `elsevier_book_publishing` | Apply Elsevier book/paper structure |
| `pdf` | Extract text from imported references |
| `xlsx` | Process datasets attached to papers |

Skills run on EIC's Mac via Claude Code. App stores their inputs/outputs and tracks lineage (which version of script produced which figure).

## Security boundaries

- Third-party tokens (Zotero, Mendeley, MATLAB licence): encrypted via pgsodium, only decrypted inside Edge Functions. Never sent to client.
- File access: Storage URLs are signed with short TTL (5 min) per request.
- OnlyOffice JWT: signed per-session, includes user identity + paper-scoped permissions.
- MATLAB jobs: sandboxed (worker runs as unprivileged user, network egress restricted).
- RLS deny-by-default; explicit allow policies per role.
- Audit log: `paper_status_history`, `sync_events`, `matlab_jobs` are append-only.

## What this is NOT

- Not a journal submission system (no auto-submit to Editorial Manager / Snapp).
- Not a replacement for Word/MATLAB/Zotero — it's the connective tissue.
- Not a generic research data repository (Zenodo/Figshare handle that).
- Not a learning management system — papers and projects only, no courses.
