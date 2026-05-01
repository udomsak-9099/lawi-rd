# LAWI R&D

Research collaboration platform for ~1000 researchers across 6 universities (KKU, KMITL, KMUTT, PSU, UM, UTCC), targeting Elsevier and Springer Q1 journals.

> **Status:** Phase 1 scaffold complete (2026-05-01). Ready for Supabase + Vercel + GitHub setup.

## Features (Phase 1)

- Multi-tenant by university (Postgres RLS)
- Paper lifecycle (outline → draft → review → submitted → published)
- Document repository (Word, MATLAB, refs, figures) mirroring `01_Papers/` filesystem
- Comments + threaded discussion per paper / document
- **Project management:** WBS tasks, PDM dependencies, **CPM** (critical path), **PERT** 3-point estimates, **S-Curve** planned vs actual, Gantt
- Auth: email + Google OAuth (SAML SSO planned for Phase 3)
- GitHub repo linkage per paper (commit SHA → MATLAB run reproducibility)
- Edge Function stubs for Zotero, Mendeley, OnlyOffice (WOPI), MATLAB submit, Crossref enrichment

See [CLAUDE.md](CLAUDE.md) for the full scope and decisions.

## Repo structure

```
lawi-rd/
├── CLAUDE.md, docs/                ← scope, architecture, data model, integrations, roadmap
├── db/migrations/                   ← 7 SQL migrations (idempotent)
├── supabase/
│   ├── config.toml, seed.sql
│   └── functions/                   ← Edge Functions (Deno)
├── app/                             ← Expo workspace (web + iOS + Android)
│   └── src/lib/cpm.ts               ← CPM + PERT pure-function library
├── scripts/bootstrap_papers.py      ← read 01_Papers/, emit seed SQL
└── .github/workflows/               ← PR checks, deploy, migrate, MATLAB worker build
```

## What you (the user) need to do manually

These steps require credentials I cannot create on your behalf:

### 1. Create the GitHub repo
```bash
cd "/Users/udomsakkaewsiri/Documents/Work in Process/05_Applications/lawi-rd"
git init
git add .
git commit -m "feat: scaffold LAWI R&D platform (Phase 1)"
gh repo create lawi-rd --private --source=. --remote=origin --push
```

### 2. Create the Supabase project
1. Go to <https://supabase.com/dashboard> → New project → name it `lawi-rd`, choose region `ap-southeast-1` (Singapore).
2. Copy the project ref (under Settings → General).
3. Locally:
   ```bash
   brew install supabase/tap/supabase   # if not installed
   supabase login
   supabase link --project-ref <YOUR_REF>
   supabase db push                      # applies migrations 0001..0007
   psql "$DATABASE_URL" < supabase/seed.sql
   ```

### 3. Set Google OAuth (Supabase dashboard)
Auth → Providers → Google → enable, paste client ID + secret from Google Cloud Console.

### 4. Bootstrap papers from filesystem
```bash
cd scripts
uv run bootstrap_papers.py \
  --papers-root "/Users/udomsakkaewsiri/Documents/Work in Process/01_Papers" \
  --out ../db/migrations/0099_seed_papers.sql --with-hashes
supabase db push   # applies the new migration
```

### 5. Create Vercel project
1. <https://vercel.com/new> → import `lawi-rd` → root directory `app`, build command `npm run build:web`, output `dist`.
2. Set env vars `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`.

### 6. Add GitHub Actions secrets
Settings → Secrets and variables → Actions:

| Secret | Where it comes from |
|--------|---------------------|
| `SUPABASE_ACCESS_TOKEN` | `supabase login` → printed token |
| `SUPABASE_DB_PASSWORD`  | Supabase dashboard → Settings → Database |
| `SUPABASE_PROJECT_REF`  | Supabase dashboard → Settings → General |
| `EXPO_PUBLIC_SUPABASE_URL` | Supabase dashboard → API |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Supabase dashboard → API |
| `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` | Vercel dashboard |

### 7. Run the app locally
```bash
cd app
npm install
EXPO_PUBLIC_SUPABASE_URL=... EXPO_PUBLIC_SUPABASE_ANON_KEY=... npm run web
```

## Phase 2+ (deferred infra)

| Component | Required from you |
|-----------|-------------------|
| OnlyOffice DocServer | small VPS or campus VM (Docker, ~$20/mo) for Word co-editing |
| MATLAB worker VM | Linux VM with MATLAB Engine for Python; license server access from one of the universities |
| Redis | for BullMQ job queue (Upstash free tier or self-host) |
| EIC sync agent | Tauri Mac app — built from `sync-agent/` (TBD Phase 2) |

## Reference

- [docs/architecture.md](docs/architecture.md) — components, security, publisher-aware pipeline (Elsevier + Springer)
- [docs/data_model.md](docs/data_model.md) — full schema, RLS sketch
- [docs/integrations.md](docs/integrations.md) — Zotero/Mendeley/OnlyOffice/MATLAB/GitHub/01_Papers sync
- [docs/roadmap.md](docs/roadmap.md) — 5 phases, ~5–7 months, ~$135/mo running cost
