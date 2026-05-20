-- GEO Visibility Scanner - add crawler audit + action plan columns

alter table public.scans
  add column if not exists crawler_audit jsonb,
  add column if not exists action_plan jsonb;
