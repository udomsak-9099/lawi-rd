-- LAWI R&D — Migration 0004
-- Documents (mirrors 01_Papers/ files) + threaded comments + sync events

create table documents (
  id            uuid primary key default gen_random_uuid(),
  paper_id      uuid not null references papers on delete cascade,
  category      text not null
                check (category in ('word','matlab','refs','figures','data','other')),
  filename      text not null,
  storage_path  text not null,                  -- supabase storage object key
  local_path    text,                           -- relative path inside 01_Papers/
  size_bytes    bigint,
  mime_type     text,
  sha256        text,
  version       int not null default 1,
  is_current    boolean not null default true,
  generated_by  text,                           -- 'matlab-job' | 'docx-skill' | NULL
  uploaded_by   uuid references profiles,
  uploaded_at   timestamptz not null default now(),
  unique (paper_id, category, filename, version)
);
create index documents_paper_current_idx on documents(paper_id) where is_current;
create index documents_sha256_idx on documents(sha256);

create table comments (
  id          uuid primary key default gen_random_uuid(),
  paper_id    uuid references papers on delete cascade,
  document_id uuid references documents on delete cascade,
  parent_id   uuid references comments on delete cascade,
  author_id   uuid not null references profiles,
  body        text not null,
  resolved    boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (paper_id is not null or document_id is not null)
);
create index comments_paper_idx on comments(paper_id, created_at desc);
create index comments_doc_idx on comments(document_id, created_at desc);
create trigger comments_touch before update on comments
  for each row execute function public.touch_updated_at();

create table sync_events (
  id                  bigserial primary key,
  agent_id            text not null,           -- 'eic-mbp-m5max'
  direction           text not null check (direction in ('up','down')),
  document_id         uuid references documents,
  local_path          text,
  action              text not null
                      check (action in ('create','update','delete','rename')),
  conflict            boolean not null default false,
  conflict_resolution text,
  occurred_at         timestamptz not null default now()
);
create index sync_events_recent_idx on sync_events(occurred_at desc);
