# LAWI R&D — Integrations

How each external system connects, OAuth flows, and sync semantics.

## 1. Local filesystem ↔ 01_Papers (canonical for EIC)

**Why bidirectional:** EIC uses Claude Code + skills locally on `Documents/Work in Process/01_Papers/`. App must mirror that for the other ~999 collaborators while letting the EIC keep working in Finder/VS Code.

**Sync agent:** Tauri app on EIC's Mac (small, native, signed). Watches:
- `01_Papers/Paper-NN-INST-Title/word/*.docx`
- `01_Papers/Paper-NN-INST-Title/matlab/*.{m,mat,slx}`
- `01_Papers/Paper-NN-INST-Title/refs/*.{bib,pdf}`
- `01_Papers/Paper-NN-INST-Title/figures/*.{pdf,png,eps}`
- `01_Papers/Paper-NN-INST-Title/CLAUDE.md` (paper status)
- `01_Papers/PROGRESS.md` (cross-paper dashboard)

**Conflict policy:**
- File hash (sha256) + mtime stored in `documents.sha256` and `documents.uploaded_at`.
- On conflict: agent renames cloud copy to `filename.conflict-<timestamp>.docx` and pulls; EIC merges manually. Never silently overwrite.
- For OnlyOffice-edited files: server pushes back to Storage, sync agent pulls down to local. EIC's local edit detected → push wins only if local is newer AND no active OnlyOffice session.

**Bootstrap:** one-shot script reads existing 01_Papers/ tree, creates `papers` rows + `documents` rows, computes baseline hashes.

## 2. Zotero (primary citation manager)

**API:** `https://api.zotero.org/` — REST + Web API v3. OAuth1.0a (legacy but still supported).

**Flow:**
1. User clicks "Connect Zotero" → redirect to `https://www.zotero.org/oauth/authorize`.
2. App exchanges verifier for access token + `userID`.
3. Store encrypted in `profiles.zotero_user_id`, `profiles.zotero_api_key` (pgsodium).

**Sync direction:**
- **Pull (every 15 min):** poll `/users/{id}/items?since={lastVersion}` → upsert into `bib_items` with `zotero_key`. Library `version` header is the watermark.
- **Push:** when user adds citation in app → POST to Zotero `/users/{id}/items`, then mirror to Mendeley.
- **Per-paper collection:** each paper has a Zotero collection `Paper-NN-INST-Title`; citations linked via `citations` table also added to the matching collection.

**Note:** Zotero stores PDF attachments — sync those to Supabase Storage at `bib_items.pdf_storage_path`.

## 3. Mendeley (secondary, kept in lockstep)

**API:** `https://api.mendeley.com/` — REST. OAuth2.

**Status:** Elsevier announced API deprecation but no firm shutdown date as of 2026. We support it because EIC has full Mendeley library; treat as **read-write mirror of Zotero**.

**Flow:**
1. OAuth2 with PKCE → access + refresh token in `profiles.mendeley_access_token`.
2. On Zotero pull → for each new/updated `bib_items`, also POST to Mendeley `/documents`.
3. On Zotero push → also push to Mendeley.
4. If Mendeley API fails or shuts down: log to `sync_events`, continue with Zotero.

**De-dup:** match by DOI first, fallback to `(title, year, first_author)` fuzzy match. Store both `zotero_key` and `mendeley_id` on the same `bib_items` row.

## 4. Microsoft Word — OnlyOffice Document Server (real-time co-edit)

**Why OnlyOffice:** open source, .docx-native (no conversion loss), self-hostable, MIT-licensed Community Edition. Used by Nextcloud, ownCloud. Alternatives evaluated and rejected:
- **Microsoft 365 / Graph API:** requires every collaborator to have MS 365 license — not realistic for ~1000 university users.
- **Google Docs:** lossy .docx import/export, breaks Elsevier templates.
- **Collabora Online:** also viable; OnlyOffice has better .docx fidelity for our use case.

**Architecture:**
```
Expo app (iframe) ──► OnlyOffice DocServer (Docker) ──► WOPI handler (Edge Function)
                                                           │
                                                           ▼
                                                      Supabase Storage
```

**Flow:**
1. User opens `documents.docx` in app → request signed JWT from Edge Function.
2. JWT contains: file URL, callback URL, user identity, permissions.
3. OnlyOffice loads file from signed Storage URL, opens collaborative session.
4. Every save → OnlyOffice POSTs back to callback Edge Function → uploads to Storage with new version.
5. Sync agent pulls new version to EIC's `01_Papers/.../word/` folder.

**Templated generation (separate path):** for cover letters, manuscript scaffolds, response-to-reviewer letters → use `docx` skill (python-docx) to generate from template, save to Storage, open in OnlyOffice for further editing.

## 5. MATLAB — execution + storage

**Architecture:**
```
Expo app ──► Edge Function (submit) ──► BullMQ (Redis) ──► MATLAB worker(s)
                                                              │
                                                              ▼
                                                         Supabase Storage (output)
                                                              │
                                                              ▼
                                                     Realtime channel ──► Expo app
```

**Worker options (decide in Phase 4):**

| Option | Cost | Pros | Cons |
|--------|------|------|------|
| MATLAB Production Server (MPS) | $$$$ commercial license | Official, scalable | Expensive, locked-in |
| MATLAB Engine for Python on EC2/VM | $$ (university campus license likely covers) | Flexible, can call .m and .slx | Need to manage worker, license server |
| Compiled MATLAB Compiler SDK | $$$ one-time | Distributable, no live MATLAB needed | Build pipeline, less flexible |
| Octave fallback | Free | No license | ~80% .m compatibility, no Simulink |

**Recommendation:** start with MATLAB Engine for Python on a Linux VM connected to one of the universities' campus MATLAB license servers (most TH+MY universities have site licenses). Octave as fallback for unlicensed scripts.

**Job lifecycle:**
1. User uploads `.m` or `.slx` to a paper → `documents` row created.
2. User clicks "Run" → app POSTs to `/matlab/submit` Edge Function → enqueues job, creates `matlab_jobs` row (status=queued).
3. Worker pulls from queue, downloads inputs from Storage, runs MATLAB Engine, captures stdout/stderr, uploads outputs.
4. Realtime broadcasts `matlab_jobs` updates → app shows progress, then results.
5. Result `.mat` files registered as `documents` (category='matlab', generated=true).

**Resource limits:** per-job timeout (configurable, default 30 min), memory cap (8 GB default), max concurrent jobs per user.

## 6. Authentication

**Phase 1:** Supabase Auth — email/password + Google OAuth. Domain-restricted invite codes per university (e.g. only `@um.edu.my` can register as UM).

**Phase 3:** SAML 2.0 SSO per university. Supabase supports SAML on Pro plan. Each university has `saml_metadata_url` in `universities` table.

## 7. GitHub (source control + CI/CD + per-paper code linkage)

GitHub plays **three** roles in this project:

### 7a. Source control for the app itself
- Private repo `<org>/lawi-rd` holds all code, docs, migrations, Edge Functions.
- Branch strategy: `main` (deploy), `develop` (integration), feature branches per task.
- PR template enforces: data_model.md change → migration file; integration change → ADR in `docs/`.
- Required reviews: 1 approval before merge to `main` (EIC or Phase-1 team lead).
- Secrets: stored in GitHub Actions secrets (Supabase service role, Vercel token, Zotero/Mendeley client IDs).

### 7b. CI/CD pipeline (GitHub Actions)
| Workflow | Trigger | Action |
|----------|---------|--------|
| `pr-checks.yml` | PR opened/updated | TypeScript, ESLint, Vitest, Supabase migration dry-run |
| `deploy-web.yml` | push to `main` | Build Expo Web, deploy to Vercel |
| `supabase-migrate.yml` | push to `main` (db/ changed) | `supabase db push` against prod project |
| `edge-functions.yml` | push to `main` (supabase/functions/ changed) | `supabase functions deploy --all` |
| `matlab-worker-build.yml` | push to `main` (worker/ changed) | Build Docker, push to GHCR, redeploy worker VM |
| `release.yml` | tag `v*.*.*` | Build sync-agent (Tauri) for macOS, attach to GitHub Release |

### 7c. Per-paper GitHub repo linkage (integration with research workflow)
Many papers have associated code/datasets that live in GitHub (MATLAB scripts, ML training pipelines, data preprocessing). The app exposes this as a first-class link.

**Schema addition:**
```sql
alter table papers add column github_repo_url text;        -- 'https://github.com/lawi/paper-01-chlorine'
alter table papers add column github_default_branch text;  -- 'main'
```

**Flow:**
1. PI creates GitHub repo for paper code (or app creates one via GitHub API on demand).
2. App stores URL + uses GitHub OAuth (per-user) to fetch:
   - Latest commits on default branch (shown in paper detail "Code" tab).
   - Releases / tags (link release version to paper stage history).
   - Open issues / PRs (visible to project members).
3. **MATLAB jobs** can pull script from a GitHub commit SHA instead of `documents` upload — guarantees reproducibility.
4. **Webhook** from GitHub to Edge Function `/github/webhook` → on push, optionally re-run MATLAB job, append commit to `paper_status_history`.
5. **Release a paper version:** when `papers.stage` → 'submitted', auto-tag the linked repo (e.g. `paper-01-submitted-v1`).

**OAuth:** GitHub App (not OAuth App) installed per-user or per-org for fine-grained repo permissions; access token encrypted in `profiles.github_access_token`.

## 8. Future integrations (architect for, build later)

| Integration | When | Notes |
|-------------|------|-------|
| ORCID | Phase 3 | OAuth, store ORCID iD on profile, push paper publications |
| Crossref | Phase 3 | DOI metadata enrichment for `bib_items` |
| Scopus / ScienceDirect | Phase 5 | Citation count, h-index — paid API |
| LaTeX / Overleaf | Phase 5 | Some authors prefer LaTeX; mirror .tex like .docx |
| GitLab (mirror of GitHub flows) | Phase 5 | For collaborators who prefer GitLab |
| Slack / Teams | Phase 5 | Notify on stage transition, comment, MATLAB job done |
| Google Drive | Phase 5 | Some collaborators have legacy Drive folders |
| Jupyter | Phase 5 | Run Python notebooks like MATLAB jobs |
| Zenodo / Figshare | Phase 5 | Mint DOIs for datasets, archive GitHub releases |
| Editorial Manager / Snapp / EVISE | Out of scope | EIC submits manually |
