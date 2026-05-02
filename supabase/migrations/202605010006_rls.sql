-- LAWI R&D — Migration 0006
-- Row-Level Security policies

-- helper: is the current user EIC or admin?
create or replace function public.is_eic()
returns boolean language sql stable as $$
  select exists (
    select 1 from profiles where id = auth.uid() and role in ('eic','admin')
  );
$$;

-- helper: shared project ids for current user
create or replace function public.my_project_ids()
returns setof uuid language sql stable as $$
  select project_id from project_members where user_id = auth.uid()
$$;

-- ---------- universities, publishers ----------
alter table universities enable row level security;
alter table publishers   enable row level security;

create policy universities_read_all on universities for select using (true);
create policy publishers_read_all   on publishers   for select using (true);

create policy universities_admin_write on universities for all
  using (is_eic()) with check (is_eic());
create policy publishers_admin_write on publishers for all
  using (is_eic()) with check (is_eic());

-- ---------- profiles ----------
alter table profiles enable row level security;

create policy profiles_self_read on profiles for select using (id = auth.uid());
create policy profiles_self_update on profiles for update using (id = auth.uid())
  with check (id = auth.uid());
create policy profiles_collab_read on profiles for select using (
  id in (
    select user_id from project_members
    where project_id in (select my_project_ids())
  )
);
create policy profiles_eic_all on profiles for all using (is_eic()) with check (is_eic());

-- ---------- projects ----------
alter table projects enable row level security;

create policy projects_member_read on projects for select using (
  id in (select my_project_ids()) or is_eic()
);
create policy projects_owner_write on projects for all using (
  id in (
    select project_id from project_members
    where user_id = auth.uid() and role in ('owner','admin')
  ) or is_eic()
) with check (
  id in (
    select project_id from project_members
    where user_id = auth.uid() and role in ('owner','admin')
  ) or is_eic()
);

-- ---------- project_members ----------
alter table project_members enable row level security;

create policy pm_self_read on project_members for select using (
  user_id = auth.uid() or
  project_id in (select my_project_ids()) or
  is_eic()
);
create policy pm_owner_manage on project_members for all using (
  project_id in (
    select project_id from project_members
    where user_id = auth.uid() and role in ('owner','admin')
  ) or is_eic()
);

-- ---------- papers ----------
alter table papers enable row level security;

create policy papers_member_read on papers for select using (
  project_id in (select my_project_ids()) or is_eic()
);
create policy papers_author_write on papers for update using (
  exists (select 1 from paper_authors where paper_id = papers.id and user_id = auth.uid())
  or is_eic()
);
create policy papers_eic_insert on papers for insert with check (is_eic());

-- ---------- paper_authors, paper_status_history ----------
alter table paper_authors enable row level security;
alter table paper_status_history enable row level security;

create policy pa_via_paper_read on paper_authors for select using (
  paper_id in (select id from papers where project_id in (select my_project_ids()))
  or is_eic()
);
create policy pa_eic_write on paper_authors for all using (is_eic()) with check (is_eic());

create policy psh_via_paper_read on paper_status_history for select using (
  paper_id in (select id from papers where project_id in (select my_project_ids()))
  or is_eic()
);

-- ---------- documents ----------
alter table documents enable row level security;

create policy docs_via_paper_read on documents for select using (
  paper_id in (select id from papers where project_id in (select my_project_ids()))
  or is_eic()
);
create policy docs_member_write on documents for insert with check (
  paper_id in (select id from papers where project_id in (select my_project_ids()))
  or is_eic()
);
create policy docs_uploader_update on documents for update using (
  uploaded_by = auth.uid() or is_eic()
);

-- ---------- comments ----------
alter table comments enable row level security;

create policy comments_paper_read on comments for select using (
  (paper_id is not null and paper_id in
    (select id from papers where project_id in (select my_project_ids())))
  or (document_id is not null and document_id in
    (select id from documents where paper_id in
      (select id from papers where project_id in (select my_project_ids()))))
  or is_eic()
);
create policy comments_member_write on comments for insert with check (
  author_id = auth.uid()
);
create policy comments_author_update on comments for update using (author_id = auth.uid());
create policy comments_author_delete on comments for delete using (author_id = auth.uid() or is_eic());

-- ---------- bib_items, citations ----------
alter table bib_items enable row level security;
alter table citations enable row level security;

create policy bib_read_all on bib_items for select using (auth.uid() is not null);
create policy bib_self_write on bib_items for all using (added_by = auth.uid() or is_eic())
  with check (added_by = auth.uid() or is_eic());

create policy citations_via_paper_read on citations for select using (
  paper_id in (select id from papers where project_id in (select my_project_ids()))
  or is_eic()
);
create policy citations_member_write on citations for all using (
  paper_id in (select id from papers where project_id in (select my_project_ids()))
  or is_eic()
);

-- ---------- matlab_jobs ----------
alter table matlab_jobs enable row level security;

create policy matlab_via_paper_read on matlab_jobs for select using (
  paper_id in (select id from papers where project_id in (select my_project_ids()))
  or is_eic()
);
create policy matlab_member_submit on matlab_jobs for insert with check (
  submitted_by = auth.uid() and (
    paper_id in (select id from papers where project_id in (select my_project_ids()))
    or is_eic()
  )
);

-- ---------- sync_events ----------
alter table sync_events enable row level security;
create policy sync_eic_only on sync_events for all using (is_eic()) with check (is_eic());
