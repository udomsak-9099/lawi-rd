-- LAWI R&D — Migration 0001
-- Universities + publishers (foundational reference tables)

create extension if not exists "pgcrypto";

create table universities (
  id           uuid primary key default gen_random_uuid(),
  code         text unique not null,
  name         text not null,
  country      text not null,
  saml_metadata_url text,
  created_at   timestamptz not null default now()
);

create table publishers (
  id                          uuid primary key default gen_random_uuid(),
  code                        text unique not null,
  name                        text not null,
  default_ref_style           text,
  manuscript_template_path    text,
  cover_letter_template_path  text,
  bibtex_style                text,
  submission_portal           text,
  created_at                  timestamptz not null default now()
);

comment on table universities is '6 partner institutions (KKU, KMITL, KMUTT, PSU, UM, UTCC).';
comment on table publishers  is 'Target publishers (Elsevier, Springer, future MDPI/Wiley).';
