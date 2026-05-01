# LAWI R&D — Roadmap

5 phases, ~5–7 months to full feature set. Pilot launches end of Phase 1 with UM (4 papers, ~10 users) before opening to all 6 universities.

## Phase 1 — Core platform + PM (6–8 weeks)

**Goal:** EIC + 4 UM co-authors manage Paper-01, 02, 11, 12 in the app — folder structure, comments, plus full project schedule view (Gantt, CPM, PERT, S-Curve).

- [ ] Supabase project provisioned (free tier dev → Pro for prod)
- [ ] Schema migrations 0001–0007 (universities, profiles, projects, papers, documents, comments, citations, matlab_jobs, **tasks/dependencies/baselines/progress**)
- [ ] RLS policies
- [ ] Auth: email + Google OAuth, invite-by-domain
- [ ] Expo workspace scaffold
- [ ] Screens: Login → Dashboard (papers) → Paper detail → **Gantt+CPM** → **S-Curve** → Documents → Comments → Members
- [ ] CPM client lib (`src/lib/cpm.ts`) with PERT helpers, unit tests
- [ ] Bootstrap script: read 01_Papers/, populate papers + documents
- [ ] Seed: 6 universities, 4 publishers, EIC profile, 5 known collaborators, 13 papers
- [ ] Deploy: Expo Web on Vercel, Supabase on Pro
- [ ] **Pilot: UM team uses for 2 weeks, gather feedback**

**Exit criteria:** EIC dashboard shows 13 papers with stage, last activity, recent comments. UM team can log in, comment on papers.

## Phase 2 — Filesystem sync + Word co-editing (4–6 weeks)

**Goal:** EIC's `01_Papers/` stays in lockstep with cloud automatically; any user can open a `.docx` in the app and co-edit live.

- [ ] EIC sync agent (Tauri): watch 01_Papers/, push/pull, conflict handling
- [ ] sync_events table + dashboard for monitoring
- [ ] Self-hosted OnlyOffice Document Server (Docker on small VPS, ~$20/mo)
- [ ] WOPI Edge Function: signed JWT, file callbacks
- [ ] Document viewer screen: iframe OnlyOffice, fallback to download
- [ ] Version history UI per document
- [ ] python-docx Edge Function: generate cover letter, manuscript scaffold from template
- [ ] **Pilot: EIC + UM team co-edits Paper-11 manuscript**

**Exit criteria:** EIC edits .docx locally → other users see update within 30 sec. Two users open same .docx in app → see each other's cursor + edits in real time.

## Phase 3 — Citations: Zotero + Mendeley + ORCID/Crossref (3–4 weeks)

**Goal:** unified citation store; Zotero changes propagate to Mendeley and vice versa; DOIs enriched automatically.

- [ ] Schema: bib_items, citations
- [ ] Zotero OAuth1 flow + Edge Function (zotero-sync) for pull/push
- [ ] Mendeley OAuth2 flow + Edge Function (mendeley-sync) for pull/push
- [ ] Crossref enrichment: paste DOI → fetch metadata → create bib_item
- [ ] ORCID OAuth + profile linking
- [ ] BibTeX export per paper (reuse `tools/gen_bib.py` logic)
- [ ] Citation picker UI (search bib_items, attach to paper)
- [ ] Conflict handling: Zotero is source of truth on disagreement

**Exit criteria:** 200+ citations from existing Mendeley library imported; adding new citation in Zotero appears in app within 15 min and is also created in Mendeley.

## Phase 4 — MATLAB execution (4–6 weeks)

**Goal:** users upload `.m` / `.slx`, click Run, get results back.

- [ ] Schema: matlab_jobs
- [ ] Linux VM with MATLAB Engine for Python (university license server)
- [ ] BullMQ (Redis) job queue
- [ ] Edge Function: `/matlab/submit` (validate, enqueue), `/matlab/cancel`
- [ ] Worker process (Node + Python wrapper around MATLAB Engine)
- [ ] Realtime broadcast for job status
- [ ] Result viewer: render `.mat` plots (export to PNG via worker)
- [ ] Octave fallback for licence-free scripts
- [ ] Resource limits + queue priority by role
- [ ] **Pilot: KKU team runs Wood Pellet combustion sim**

**Exit criteria:** user submits 5-min MATLAB job → result visible in app within 10 min. 5 concurrent jobs work without crash.

## Phase 5 — Scale + future integrations (ongoing)

**Goal:** all 6 universities onboarded, ~1000 users, extensibility for new tools.

- [ ] SAML SSO per university (UM, KKU, etc.)
- [ ] University-specific role enrolment (PI, student, postdoc)
- [ ] Gantt / timeline view (project deadlines, milestones)
- [ ] Grant tracking module
- [ ] IRB / ethics document workflow
- [ ] Slack / Teams notifications (paper stage transitions, comments, jobs done)
- [ ] LaTeX/Overleaf mirror (treat .tex like .docx)
- [ ] GitHub / GitLab repo linking
- [ ] Jupyter notebook execution (parallel to MATLAB)
- [ ] Zenodo / Figshare DOI minting for datasets
- [ ] Mobile app build (App Store, Play Store)

## Cost ballpark (monthly, after Phase 4)

| Item | Cost |
|------|------|
| Supabase Pro | $25 |
| Vercel (Expo Web) | $20 |
| OnlyOffice VPS (4 GB) | $20 |
| MATLAB worker VM (8 GB, 4 vCPU) | $40 |
| Redis (managed) | $15 |
| Storage (200 GB papers/PDFs) | $15 |
| MATLAB licence | university-supplied |
| **Total** | **~$135/mo** for ~1000 users |

Compares favourably to commercial alternatives (LabArchives ~$40/user/yr, OSF for Institutions ~$5k/yr).

## Risks & mitigations

| Risk | Mitigation |
|------|------------|
| Mendeley API shutdown mid-project | Zotero is primary; Mendeley is mirror only. App keeps working if Mendeley dies. |
| MATLAB licence per-user complexity | Use one license server per university; jobs run as anonymous workers. Octave fallback for unlicensed users. |
| OnlyOffice scaling beyond ~50 concurrent edits | Horizontal scale: load balancer + multiple DocServer instances; each .docx pinned to one server via consistent hashing. |
| Sync agent corrupts EIC's files | Hard rule: never overwrite local; always rename cloud copy on conflict. Daily snapshot of `documents` table for rollback. |
| University SSO integration delays Phase 3 | Phase 3 ships with email/Google only; SAML is per-university opt-in, not blocking. |
| 1000-user load on Supabase free tier | Move to Pro day 1; Compute add-on if Postgres slows. |
