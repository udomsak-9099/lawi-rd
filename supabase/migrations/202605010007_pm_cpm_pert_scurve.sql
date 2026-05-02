-- LAWI R&D — Migration 0007
-- Project management: tasks, dependencies, baselines, progress (CPM, PERT, S-Curve)

-- WBS task / activity
create table tasks (
  id                  uuid primary key default gen_random_uuid(),
  project_id          uuid not null references projects on delete cascade,
  paper_id            uuid references papers on delete cascade,  -- optional: task scoped to a paper
  parent_task_id      uuid references tasks on delete cascade,    -- WBS hierarchy
  wbs_code            text,                                       -- '1.2.3'
  name                text not null,
  description         text,

  -- Schedule (planned)
  planned_start       date,
  planned_end         date,
  planned_duration_days numeric,                                 -- computed or manual

  -- PERT estimates (3-point), in days
  optimistic_days     numeric,
  most_likely_days    numeric,
  pessimistic_days    numeric,
  -- expected duration via PERT: te = (o + 4m + p) / 6     (computed in app or via generated col)
  -- variance: σ² = ((p - o) / 6)²

  -- Actual
  actual_start        date,
  actual_end          date,
  percent_complete    numeric not null default 0
                      check (percent_complete between 0 and 100),

  -- Cost / weight (for cost-loaded S-Curve)
  budget_cost         numeric,
  actual_cost         numeric,
  weight              numeric default 1,                         -- relative weight for progress aggregation

  -- CPM outputs (cached after recompute)
  early_start         date,
  early_finish        date,
  late_start          date,
  late_finish         date,
  total_float_days    numeric,
  free_float_days     numeric,
  is_critical         boolean default false,

  status              text not null default 'not_started'
                      check (status in ('not_started','in_progress','completed','blocked','cancelled')),

  created_by          uuid references profiles,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index tasks_project_idx on tasks(project_id);
create index tasks_paper_idx on tasks(paper_id);
create index tasks_parent_idx on tasks(parent_task_id);
create index tasks_critical_idx on tasks(project_id) where is_critical;
create trigger tasks_touch before update on tasks
  for each row execute function public.touch_updated_at();

-- Dependencies (precedence diagramming method: FS/SS/FF/SF + lag)
create table task_dependencies (
  id                bigserial primary key,
  predecessor_id    uuid not null references tasks on delete cascade,
  successor_id      uuid not null references tasks on delete cascade,
  dep_type          text not null default 'FS'
                    check (dep_type in ('FS','SS','FF','SF')),  -- finish-to-start, start-to-start, ...
  lag_days          numeric not null default 0,                  -- can be negative (lead)
  created_at        timestamptz not null default now(),
  unique (predecessor_id, successor_id),
  check (predecessor_id <> successor_id)
);
create index td_pred_idx on task_dependencies(predecessor_id);
create index td_succ_idx on task_dependencies(successor_id);

-- Resource assignments (researcher → task)
create table task_assignments (
  task_id           uuid references tasks on delete cascade,
  user_id           uuid references profiles on delete cascade,
  effort_hours      numeric,
  role              text,                                         -- 'lead'|'support'|'reviewer'
  primary key (task_id, user_id)
);

-- Baselines: snapshot of plan at a point in time (for S-Curve planned vs actual)
create table baselines (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references projects on delete cascade,
  name          text not null,                                    -- 'BL1 - 2026-05-01 kickoff'
  baseline_date date not null default current_date,
  created_by    uuid references profiles,
  created_at    timestamptz not null default now()
);

create table baseline_tasks (
  baseline_id           uuid references baselines on delete cascade,
  task_id               uuid references tasks on delete cascade,
  planned_start         date,
  planned_end           date,
  planned_duration_days numeric,
  budget_cost           numeric,
  weight                numeric,
  primary key (baseline_id, task_id)
);

-- Progress updates (time-series) → drives S-Curve actual line
create table progress_updates (
  id                 bigserial primary key,
  task_id            uuid not null references tasks on delete cascade,
  reported_on        date not null default current_date,
  percent_complete   numeric not null check (percent_complete between 0 and 100),
  earned_value       numeric,                       -- weight * pct (for project-level aggregation)
  actual_cost_to_date numeric,
  note               text,
  reported_by        uuid references profiles,
  created_at         timestamptz not null default now()
);
create index pu_task_idx on progress_updates(task_id, reported_on desc);

-- View: project-level S-Curve data (planned vs actual cumulative %)
-- Planned: from baseline_tasks → daily distribution between planned_start..planned_end
-- Actual:  from progress_updates → cumulative weighted % per reporting date
-- Actual computation is non-trivial; expose as SQL function instead of view.

create or replace function public.scurve_actual(p_project_id uuid)
returns table (as_of date, cum_percent numeric) language sql stable as $$
  with totals as (
    select coalesce(sum(coalesce(weight, 1)), 0)::numeric as total_w
    from tasks where project_id = p_project_id
  ),
  weighted as (
    select pu.reported_on as d,
           sum(pu.percent_complete * coalesce(t.weight, 1))::numeric as wsum
    from progress_updates pu
    join tasks t on t.id = pu.task_id
    where t.project_id = p_project_id
    group by pu.reported_on
  )
  select w.d,
         sum(w.wsum) over (order by w.d) / nullif((select total_w from totals), 0) as cum_percent
  from weighted w
  order by w.d;
$$;

create or replace function public.scurve_planned(p_project_id uuid, p_baseline_id uuid)
returns table (as_of date, cum_percent numeric) language sql stable as $$
  -- linear distribution: each task contributes weight * (days_elapsed / total_days)
  with days as (
    select bt.task_id, bt.weight, bt.planned_start, bt.planned_end,
           greatest(1, (bt.planned_end - bt.planned_start)) as dur
    from baseline_tasks bt
    join tasks t on t.id = bt.task_id
    where t.project_id = p_project_id and bt.baseline_id = p_baseline_id
  ),
  total_w as (select sum(weight) as w from days),
  span as (select min(planned_start) s, max(planned_end) e from days),
  ds as (
    select generate_series((select s from span), (select e from span), interval '1 day')::date as d
  ),
  per_day as (
    select ds.d,
           sum(
             case when ds.d < days.planned_start then 0
                  when ds.d >= days.planned_end then days.weight
                  else days.weight * ((ds.d - days.planned_start)::numeric / days.dur)
             end
           ) as accrued
    from ds cross join days group by ds.d
  )
  select per_day.d as as_of,
         100.0 * per_day.accrued / nullif((select w from total_w), 0) as cum_percent
  from per_day order by per_day.d;
$$;

-- RLS
alter table tasks enable row level security;
alter table task_dependencies enable row level security;
alter table task_assignments enable row level security;
alter table baselines enable row level security;
alter table baseline_tasks enable row level security;
alter table progress_updates enable row level security;

create policy tasks_via_project_read on tasks for select using (
  project_id in (select my_project_ids()) or is_eic()
);
create policy tasks_via_project_write on tasks for all using (
  project_id in (
    select project_id from project_members
    where user_id = auth.uid() and role in ('owner','admin','member')
  ) or is_eic()
) with check (
  project_id in (
    select project_id from project_members
    where user_id = auth.uid() and role in ('owner','admin','member')
  ) or is_eic()
);

create policy td_via_task_read on task_dependencies for select using (
  predecessor_id in (
    select id from tasks where project_id in (select my_project_ids())
  ) or is_eic()
);
create policy td_via_task_write on task_dependencies for all using (
  predecessor_id in (
    select id from tasks where project_id in (
      select project_id from project_members
      where user_id = auth.uid() and role in ('owner','admin','member')
    )
  ) or is_eic()
);

create policy ta_via_task_read on task_assignments for select using (
  task_id in (select id from tasks where project_id in (select my_project_ids()))
  or user_id = auth.uid() or is_eic()
);
create policy ta_via_task_write on task_assignments for all using (
  task_id in (
    select id from tasks where project_id in (
      select project_id from project_members
      where user_id = auth.uid() and role in ('owner','admin')
    )
  ) or is_eic()
);

create policy bl_via_project_read on baselines for select using (
  project_id in (select my_project_ids()) or is_eic()
);
create policy bl_via_project_write on baselines for all using (
  project_id in (
    select project_id from project_members
    where user_id = auth.uid() and role in ('owner','admin')
  ) or is_eic()
);

create policy blt_via_baseline_read on baseline_tasks for select using (
  baseline_id in (select id from baselines where project_id in (select my_project_ids()))
  or is_eic()
);
create policy blt_via_baseline_write on baseline_tasks for all using (
  baseline_id in (
    select id from baselines where project_id in (
      select project_id from project_members
      where user_id = auth.uid() and role in ('owner','admin')
    )
  ) or is_eic()
);

create policy pu_via_task_read on progress_updates for select using (
  task_id in (select id from tasks where project_id in (select my_project_ids()))
  or is_eic()
);
create policy pu_member_write on progress_updates for insert with check (
  reported_by = auth.uid() and
  task_id in (
    select id from tasks where project_id in (select my_project_ids())
  )
);

comment on table tasks is 'WBS activities. PERT 3-point estimates + CPM cached fields (early/late start/finish, float, critical).';
comment on table task_dependencies is 'PDM with FS/SS/FF/SF + lag (PMI standard).';
comment on table baselines is 'Plan snapshots — anchor for S-Curve planned line.';
comment on table progress_updates is 'Time-series of % complete per task — drives S-Curve actual line.';
comment on function public.scurve_actual(uuid)
  is 'Returns (date, cumulative %) of actual project progress, weighted across tasks.';
comment on function public.scurve_planned(uuid, uuid)
  is 'Returns (date, cumulative %) of planned progress against a given baseline.';
