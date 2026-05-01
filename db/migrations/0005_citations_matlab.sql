-- LAWI R&D — Migration 0005
-- Citation store (Zotero+Mendeley unified) + MATLAB job queue records

create table bib_items (
  id                uuid primary key default gen_random_uuid(),
  doi               text,
  title             text not null,
  authors           jsonb,                  -- [{"family":"Smith","given":"J."}]
  year              int,
  journal           text,
  volume            text,
  issue             text,
  pages             text,
  url               text,
  abstract          text,
  keywords          text[],
  zotero_key        text,
  mendeley_id       text,
  bibtex            text,
  pdf_storage_path  text,
  added_by          uuid references profiles,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (doi)
);
create unique index bib_zotero_key_uq on bib_items(zotero_key) where zotero_key is not null;
create unique index bib_mendeley_id_uq on bib_items(mendeley_id) where mendeley_id is not null;
create trigger bib_items_touch before update on bib_items
  for each row execute function public.touch_updated_at();

create table citations (
  paper_id      uuid references papers on delete cascade,
  bib_item_id   uuid references bib_items on delete cascade,
  citation_key  text not null,            -- 'smith2024chlorine'
  primary key (paper_id, bib_item_id)
);

create table matlab_jobs (
  id                  uuid primary key default gen_random_uuid(),
  paper_id            uuid references papers on delete cascade,
  submitted_by        uuid references profiles,
  script_document_id  uuid references documents,
  script_github_sha   text,                -- alt: pull from GitHub commit instead of doc upload
  inputs              jsonb,
  status              text not null default 'queued'
                      check (status in ('queued','running','success','failed','cancelled','timeout')),
  output_storage_path text,
  stdout              text,
  stderr              text,
  started_at          timestamptz,
  finished_at         timestamptz,
  created_at          timestamptz not null default now()
);
create index matlab_jobs_paper_idx on matlab_jobs(paper_id, created_at desc);
create index matlab_jobs_status_idx on matlab_jobs(status) where status in ('queued','running');
