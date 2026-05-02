-- LAWI R&D — Migration 0003
-- Projects (programmes) + papers + authorship + status history

create table projects (
  id                  uuid primary key default gen_random_uuid(),
  lead_university_id  uuid not null references universities,
  code                text unique not null,
  title               text not null,
  description         text,
  status              text not null default 'active'
                      check (status in ('active','archived','paused')),
  start_date          date,
  end_date            date,
  created_by          uuid not null references profiles,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create trigger projects_touch before update on projects
  for each row execute function public.touch_updated_at();

create table project_members (
  project_id  uuid references projects on delete cascade,
  user_id     uuid references profiles on delete cascade,
  role        text not null default 'member'
              check (role in ('owner','admin','member','viewer')),
  joined_at   timestamptz not null default now(),
  primary key (project_id, user_id)
);
create index project_members_user_idx on project_members(user_id);

create table papers (
  id                   uuid primary key default gen_random_uuid(),
  project_id           uuid references projects,
  code                 text unique not null,        -- 'Paper-01-UM'
  lead_university_id   uuid not null references universities,
  publisher_id         uuid references publishers,
  title                text not null,
  target_journal       text,
  stage                text not null default 'outline'
                       check (stage in ('outline','draft','review','revise','final',
                                        'submitted','accepted','published','rejected')),
  doi                  text,
  local_folder_path    text,                        -- relative to 01_Papers/
  github_repo_url      text,
  github_default_branch text default 'main',
  abstract             text,
  keywords             text[],
  created_by           uuid not null references profiles,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index papers_project_idx on papers(project_id);
create index papers_lead_uni_idx on papers(lead_university_id);
create trigger papers_touch before update on papers
  for each row execute function public.touch_updated_at();

create table paper_authors (
  paper_id                  uuid references papers on delete cascade,
  user_id                   uuid references profiles on delete cascade,
  author_order              int not null,
  is_corresponding          boolean not null default false,
  affiliation_university_id uuid references universities,
  primary key (paper_id, user_id)
);
create index paper_authors_user_idx on paper_authors(user_id);

create table paper_status_history (
  id          bigserial primary key,
  paper_id    uuid not null references papers on delete cascade,
  from_stage  text,
  to_stage    text not null,
  changed_by  uuid references profiles,
  note        text,
  changed_at  timestamptz not null default now()
);
create index paper_status_paper_idx on paper_status_history(paper_id, changed_at desc);

-- auto-record stage transitions
create or replace function public.record_paper_stage_change()
returns trigger language plpgsql as $$
begin
  if (tg_op = 'UPDATE' and old.stage is distinct from new.stage) then
    insert into paper_status_history (paper_id, from_stage, to_stage, changed_by)
    values (new.id, old.stage, new.stage, auth.uid());
  end if;
  return new;
end;
$$;
create trigger papers_stage_history
  after update on papers
  for each row execute function public.record_paper_stage_change();
