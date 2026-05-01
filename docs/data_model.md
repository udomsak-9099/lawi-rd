# LAWI R&D — Data Model

Postgres on Supabase. **Multi-tenancy:** row-level by `university_id` for university-scoped data; cross-university collaboration via `project_members` (a researcher from UM can be a member of a KKU-led project).

## ER overview

```
universities ──┬─< users ──┬─< project_members >──┐
               │           │                       │
               │           ├─< paper_authors >─────┤
               │           │                       │
               │           └─< comments            │
               │                                   │
               └─< departments (optional)          │
                                                   │
projects ──< papers ──┬─< documents (files)        │
                      ├─< matlab_jobs              │
                      ├─< citations >── bib_items  │
                      ├─< paper_authors >──────────┘
                      └─< paper_status_history
```

## Core tables

### universities
```sql
create table universities (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,           -- 'UM', 'KKU', 'KMITL', 'KMUTT', 'PSU', 'UTCC'
  name text not null,                  -- 'Universiti Malaya'
  country text not null,               -- 'MY', 'TH'
  saml_metadata_url text,              -- Phase 3 SSO
  created_at timestamptz default now()
);
```

Seed: 6 rows (UM, KKU, KMITL, KMUTT, PSU, UTCC).

### users (extends `auth.users`)
```sql
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  university_id uuid not null references universities,
  email text unique not null,
  full_name text not null,
  orcid text,                          -- 0000-0000-0000-0000
  role text not null default 'researcher', -- 'eic' | 'pi' | 'researcher' | 'student' | 'reviewer' | 'admin'
  zotero_user_id text,                 -- linked via OAuth
  zotero_api_key text,                 -- encrypted (pgsodium)
  mendeley_access_token text,          -- encrypted
  avatar_url text,
  created_at timestamptz default now()
);
```

### projects (umbrella for related papers, e.g. "AI in Biomass Combustion programme")
```sql
create table projects (
  id uuid primary key default gen_random_uuid(),
  lead_university_id uuid not null references universities,
  code text unique not null,           -- 'PROG-AI-BIOMASS'
  title text not null,
  description text,
  status text not null default 'active', -- 'active' | 'archived' | 'paused'
  start_date date,
  end_date date,
  created_by uuid not null references profiles,
  created_at timestamptz default now()
);

create table project_members (
  project_id uuid references projects on delete cascade,
  user_id uuid references profiles on delete cascade,
  role text not null default 'member', -- 'owner' | 'admin' | 'member' | 'viewer'
  joined_at timestamptz default now(),
  primary key (project_id, user_id)
);
```

### publishers (Elsevier, Springer, others)
```sql
create table publishers (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,           -- 'elsevier' | 'springer' | 'mdpi' | 'wiley' | ...
  name text not null,
  default_ref_style text,              -- 'vancouver' | 'springer-basic' | 'apa'
  manuscript_template_path text,       -- Storage key to .docx template
  cover_letter_template_path text,
  bibtex_style text,                   -- 'elsarticle-num' | 'spbasic' | ...
  submission_portal text,              -- 'editorial-manager' | 'snapp' | 'scholarone'
  created_at timestamptz default now()
);
```

Seed: 2 rows (elsevier, springer) at minimum.

### papers (the 13+ Q1 papers, Elsevier + Springer targets)
```sql
create table papers (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references projects,
  code text unique not null,           -- 'Paper-01-UM' (matches folder prefix)
  lead_university_id uuid not null references universities,
  publisher_id uuid references publishers,  -- elsevier or springer (set when target chosen)
  title text not null,
  target_journal text,                 -- 'Applied Energy' (Elsevier) | 'Renewable Energy' (Springer/Elsevier)
  stage text not null default 'outline', -- 'outline'|'draft'|'review'|'revise'|'final'|'submitted'|'accepted'|'published'
  doi text,
  local_folder_path text,              -- 'Paper-01-UM-Mitigating Chlorine-Induced...' (relative to 01_Papers/)
  abstract text,
  keywords text[],
  created_by uuid not null references profiles,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table paper_authors (
  paper_id uuid references papers on delete cascade,
  user_id uuid references profiles on delete cascade,
  author_order int not null,
  is_corresponding boolean default false,
  affiliation_university_id uuid references universities,
  primary key (paper_id, user_id)
);

create table paper_status_history (
  id bigserial primary key,
  paper_id uuid not null references papers on delete cascade,
  from_stage text,
  to_stage text not null,
  changed_by uuid references profiles,
  note text,
  changed_at timestamptz default now()
);
```

### documents (files in Storage, mirrors 01_Papers/Paper-NN/{word,matlab,refs,figures}/)
```sql
create table documents (
  id uuid primary key default gen_random_uuid(),
  paper_id uuid references papers on delete cascade,
  category text not null,              -- 'word' | 'matlab' | 'refs' | 'figures' | 'data' | 'other'
  filename text not null,
  storage_path text not null,          -- supabase storage key
  local_path text,                     -- relative path in 01_Papers/ (for sync agent)
  size_bytes bigint,
  mime_type text,
  sha256 text,                         -- for sync conflict detection
  version int not null default 1,
  is_current boolean default true,
  uploaded_by uuid references profiles,
  uploaded_at timestamptz default now(),
  unique (paper_id, category, filename, version)
);
```

### comments (threaded, on papers or specific documents)
```sql
create table comments (
  id uuid primary key default gen_random_uuid(),
  paper_id uuid references papers on delete cascade,
  document_id uuid references documents on delete cascade,
  parent_id uuid references comments on delete cascade,  -- threading
  author_id uuid not null references profiles,
  body text not null,
  resolved boolean default false,
  created_at timestamptz default now()
);
```

### citations & bib_items (Zotero+Mendeley unified)
```sql
create table bib_items (
  id uuid primary key default gen_random_uuid(),
  doi text,
  title text not null,
  authors jsonb,                       -- [{"family":"Smith","given":"J."}]
  year int,
  journal text,
  volume text,
  issue text,
  pages text,
  url text,
  abstract text,
  keywords text[],
  zotero_key text,                     -- Zotero item key
  mendeley_id text,                    -- Mendeley document UUID
  bibtex text,                         -- raw BibTeX entry
  pdf_storage_path text,
  added_by uuid references profiles,
  created_at timestamptz default now(),
  unique (doi)
);

create table citations (
  paper_id uuid references papers on delete cascade,
  bib_item_id uuid references bib_items on delete cascade,
  citation_key text not null,          -- e.g. 'smith2024chlorine'
  primary key (paper_id, bib_item_id)
);
```

### matlab_jobs (Phase 4)
```sql
create table matlab_jobs (
  id uuid primary key default gen_random_uuid(),
  paper_id uuid references papers on delete cascade,
  submitted_by uuid references profiles,
  script_document_id uuid references documents,  -- the .m or .slx file
  inputs jsonb,                        -- mat-file refs, scalar params
  status text not null default 'queued', -- 'queued'|'running'|'success'|'failed'|'cancelled'
  output_storage_path text,            -- result .mat / log file
  stdout text,
  stderr text,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz default now()
);
```

### sync_log (for the EIC's local 01_Papers sync agent)
```sql
create table sync_events (
  id bigserial primary key,
  agent_id text not null,              -- 'eic-mbp-m5max'
  direction text not null,             -- 'up' | 'down'
  document_id uuid references documents,
  local_path text,
  action text not null,                -- 'create'|'update'|'delete'|'rename'
  conflict boolean default false,
  conflict_resolution text,            -- 'local-wins'|'cloud-wins'|'manual'
  occurred_at timestamptz default now()
);
```

## Row-Level Security policies (sketch)

```sql
-- profiles: user sees own profile + members of shared projects
alter table profiles enable row level security;
create policy profiles_self on profiles for all using (id = auth.uid());
create policy profiles_collaborators on profiles for select
  using (id in (
    select user_id from project_members
    where project_id in (select project_id from project_members where user_id = auth.uid())
  ));

-- papers: visible to project members
alter table papers enable row level security;
create policy papers_member_read on papers for select using (
  project_id in (select project_id from project_members where user_id = auth.uid())
  or auth.jwt() ->> 'role' = 'eic'
);
create policy papers_lead_write on papers for update using (
  exists (select 1 from project_members
          where project_id = papers.project_id and user_id = auth.uid()
          and role in ('owner','admin'))
);

-- documents: same as paper visibility
alter table documents enable row level security;
create policy docs_via_paper on documents for select using (
  paper_id in (select id from papers where project_id in
    (select project_id from project_members where user_id = auth.uid()))
);
```

## Seed data plan

1. Insert 6 universities.
2. Insert EIC profile (Udomsak) with role='eic', university_id=UM (or whichever home).
3. Insert 5 known collaborators (Poo Balan, Tanakorn, Arkom, Piyabutr, Montri) as researchers.
4. Insert 13 papers from `01_Papers/` folder (script reads CLAUDE.md per paper).
5. Migration script: walk filesystem, register existing files as `documents` rows, hash for sync baseline.
