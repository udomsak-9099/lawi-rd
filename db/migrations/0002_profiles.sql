-- LAWI R&D — Migration 0002
-- profiles extends auth.users; encrypted third-party tokens via pgsodium

create extension if not exists "pgsodium";

create table profiles (
  id                       uuid primary key references auth.users on delete cascade,
  university_id            uuid not null references universities,
  email                    text unique not null,
  full_name                text not null,
  orcid                    text,
  role                     text not null default 'researcher'
                           check (role in ('eic','pi','researcher','student','reviewer','admin')),
  zotero_user_id           text,
  zotero_api_key           text,        -- encrypt at rest via pgsodium
  mendeley_access_token    text,
  mendeley_refresh_token   text,
  github_access_token      text,
  github_username          text,
  avatar_url               text,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);

create index profiles_university_idx on profiles(university_id);

-- auto-create profile row when a new auth.user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  default_uni uuid;
begin
  -- best-effort: pick UM as default; admin reassigns later
  select id into default_uni from universities where code = 'UM' limit 1;

  insert into public.profiles (id, university_id, email, full_name)
  values (
    new.id,
    default_uni,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.email)
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- updated_at trigger
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

create trigger profiles_touch
  before update on profiles
  for each row execute function public.touch_updated_at();
