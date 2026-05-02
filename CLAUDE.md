# LAWI R&D — Research Collaboration Platform

Multi-tenant research collaboration app for **~1000 users × 6 universities** (KKU, KMITL, KMUTT, PSU, UM, UTCC) coordinating **13+ Q1 papers** targeting **Elsevier and Springer** journals.

EIC: Udomsak Kaewsiri. Pattern: parallel to WTE Tracker (Expo + Supabase + RLS).

## Hard requirements (locked 2026-05-01)

| # | Area | Decision |
|---|------|----------|
| 1 | Reference manager | **Zotero primary** + **Mendeley secondary** (bidirectional sync, both kept in lockstep) |
| 2 | MATLAB | **Execute + store** (.m/.mat/.slx run on Linux worker, results back to user) |
| 3 | Word | **Real-time co-editing** (OnlyOffice Document Server, self-hosted) |
| 4 | Filesystem sync | **Bidirectional with `Documents/Work in Process/01_Papers/`** — EIC's local folder is canonical |
| 5 | Auth | Email + Google login (Phase 1); University SSO via SAML (Phase 3) |
| 6 | Source control + CI/CD | **GitHub** (private org repo `lawi-rd`); GitHub Actions deploys Expo Web → Vercel and Supabase migrations; per-paper GitHub repo link for code/data |
| 7 | Project management | **CPM, PERT, S-Curve, Gantt, WBS** — first-class. Tasks with PDM dependencies (FS/SS/FF/SF + lag), 3-point PERT estimates, baselines, weighted progress, critical path computed in app + cached in DB |
| 8 | Future-proof | Architect for: LaTeX/Overleaf, GitLab, ORCID, Crossref, Scopus, ScienceDirect, Slack/Teams, Google Drive, Jupyter, grants, IRB, Zenodo |

## Stack

```
┌──────────────────────────────────────────────────────────────┐
│  Expo (React Native) — iOS, Android, Web                     │
│  • EIC dashboard, paper status, comment threads              │
│  • Document viewer (OnlyOffice iframe), Zotero browser       │
│  • MATLAB job submit + result viewer                         │
└────────────┬─────────────────────────────────────────────────┘
             │ HTTPS + Realtime (websocket)
┌────────────▼─────────────────────────────────────────────────┐
│  Supabase                                                    │
│  • Postgres (RLS multi-tenant by university_id)              │
│  • Auth (Google + future SAML)                               │
│  • Storage (.docx, .m, .mat, .pdf, .bib)                     │
│  • Realtime (comments, presence, status)                     │
│  • Edge Functions (Zotero, Mendeley, Crossref, Word→docx)    │
└────────────┬───────────────────┬────────────────┬────────────┘
             │                   │                │
┌────────────▼─────┐  ┌──────────▼──────┐  ┌──────▼──────────┐
│ OnlyOffice DS    │  │ MATLAB worker    │  │ EIC Sync Agent  │
│ (Docker, WOPI)   │  │ (Linux + MATLAB  │  │ (Tauri/Electron │
│ Word co-edit     │  │  Engine, BullMQ) │  │  on Mac, watches│
│                  │  │                  │  │  01_Papers/)    │
└──────────────────┘  └──────────────────┘  └─────────────────┘
```

## Folder structure (GitHub repo: `lawi-rd`)

```
lawi-rd/                         ← GitHub: <org>/lawi-rd (private)
├── .github/workflows/           ← CI/CD: deploy Expo Web, Supabase migrations, lint, test
│   ├── deploy-web.yml           ← push main → Vercel
│   ├── supabase-migrate.yml     ← push main → supabase db push
│   ├── pr-checks.yml            ← typecheck + lint + unit tests
│   └── matlab-worker-build.yml  ← build/push Docker image
├── CLAUDE.md                    ← this file
├── README.md
├── docs/                        ← architecture, ADRs
│   ├── architecture.md
│   ├── data_model.md
│   ├── integrations.md
│   └── roadmap.md
├── db/migrations/               ← Supabase SQL migrations (numbered, append-only)
├── app/                         ← Expo workspace (scaffolded with `create-expo-app`)
├── supabase/
│   ├── config.toml
│   ├── functions/               ← Edge Functions (zotero-sync, mendeley-sync, matlab-submit, wopi, github-link, …)
│   └── seed.sql
├── sync-agent/                  ← (Phase 2) Tauri Mac app for 01_Papers sync
├── infra/                       ← (Phase 2) Docker compose for OnlyOffice + MATLAB worker
└── planning/                    ← scratch notes, sprint plans
```

## Roadmap (5 phases)

See [docs/roadmap.md](docs/roadmap.md). Summary:

1. **Phase 1 — Core (6–8 weeks):** Auth, university/user/project/paper CRUD, document repo with Storage, comments, basic dashboard. Pilot with UM (4 papers).
2. **Phase 2 — Filesystem & Word (4–6 weeks):** EIC sync agent for 01_Papers, OnlyOffice integration for Word co-editing.
3. **Phase 3 — Citations (3–4 weeks):** Zotero+Mendeley bidirectional sync, BibTeX canonical store, Crossref enrichment.
4. **Phase 4 — MATLAB (4–6 weeks):** MATLAB worker, job queue, result streaming, .slx upload.
5. **Phase 5 — Scale & Extras (ongoing):** SAML SSO per university, Gantt, grants, IRB, ORCID, Zenodo DOI, Slack notify.

## Live data layer (current)

The frontend currently runs **fully client-side** with persistent storage:

- `src/lib/store.ts` — Zustand store with `persist` middleware writing to
  `localStorage` (`lawi-rd-data-v1`). Hydrated on first load from the static
  mock arrays in `src/lib/mock.ts`.
- All mutations (post comment, resolve comment, advance/revert paper stage,
  add/edit/delete task, set task progress, attach/detach citations,
  add bib_item) go through actions on this store.
- `Profile → Demo data → Reset demo data` button (or `window.__lawiResetData()`
  in DevTools) wipes localStorage and reseeds from mock.

This means edits **persist across refreshes** in a single browser, but they
are not shared across devices. That's the next milestone.

## Migration to Supabase backend

When ready to go multi-user, the swap is mechanical:

1. **Provision** — `supabase init`, `supabase link --project-ref <ref>`,
   then `supabase db push` to apply migrations 0001..0007 (already in
   `db/migrations/`).
2. **Bootstrap** — `uv run scripts/bootstrap_papers.py --papers-root ../01_Papers`
   then load the resulting `0099_seed_papers.sql`.
3. **Replace store mutations with Supabase calls** — each action in
   `src/lib/store.ts` becomes
   `await supabase.from('papers').update({ stage }).eq('id', id);`
   (plus optimistic local update for snappy UX). The store keeps its
   shape so the rest of the app continues to read via the same selectors.
4. **Replace static seed reads** — `usePapers()` etc. become Supabase
   subscriptions: `useEffect(() => supabase.channel('papers').on(...).subscribe(), []);`
5. **Auth** — restore the `createClient` block in `src/lib/supabase.ts`,
   re-enable the redirect in `app/index.tsx` if logged out, swap the
   persona switcher for Supabase Auth.

The existing UI (Dashboard, Org Chart, Schedule, Paper detail, Book detail)
needs no changes once selectors return the same `Paper[]`/`Book[]`/`Task[]`
shapes from Supabase.

## How to invoke Claude on this project

When working on LAWI R&D:
- Read `CLAUDE.md` first, then `docs/architecture.md` and `docs/data_model.md`.
- For UI tasks: refer to WTE_Tracker patterns (Expo + Supabase + RLS).
- For citation logic: reuse `Work in Process/tools/gen_bib.py`.
- For Word generation: use `docx` skill + `validate.py` (per `feedback_docx_generation` memory).
- Reference sourcing rule still applies (ScienceDirect Open Access only).

## Out of scope (not now)

- Mobile-native compiled binaries (Phase 1 ships web + Expo Go for testing only).
- Replacing 01_Papers as canonical store. App **mirrors** it; EIC's filesystem stays authoritative.
- Replacing Mendeley/Zotero — app integrates, doesn't replace.
- Manuscript submission to journals (Editorial Manager etc.) — out of scope, EIC does manually.
