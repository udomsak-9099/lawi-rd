-- LAWI R&D — Seed data
-- Idempotent: uses on conflict do nothing on natural keys

insert into universities (code, name, country) values
  ('UM',    'Universiti Malaya',                                       'MY'),
  ('KKU',   'Khon Kaen University',                                    'TH'),
  ('KMITL', 'King Mongkut''s Institute of Technology Ladkrabang',      'TH'),
  ('KMUTT', 'King Mongkut''s University of Technology Thonburi',       'TH'),
  ('PSU',   'Prince of Songkla University',                            'TH'),
  ('UTCC',  'University of the Thai Chamber of Commerce',              'TH')
on conflict (code) do nothing;

insert into publishers (code, name, default_ref_style, bibtex_style, submission_portal) values
  ('elsevier', 'Elsevier',         'vancouver',     'elsarticle-num', 'editorial-manager'),
  ('springer', 'Springer Nature',  'springer-basic','spbasic',        'snapp'),
  ('mdpi',     'MDPI',             'numeric',       'unsrt',          'susy'),
  ('wiley',    'Wiley',            'numeric',       'unsrt',          'scholarone')
on conflict (code) do nothing;
