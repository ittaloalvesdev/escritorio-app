-- Modelos com timbrado, backup e publicações do DJEN.
alter table public.offices
  add column letterhead_path text,
  add column last_backup_at timestamptz;
grant update (letterhead_path, last_backup_at) on public.offices to authenticated;

alter table public.case_updates drop constraint case_updates_source_check;
alter table public.case_updates add constraint case_updates_source_check check (source in ('manual', 'datajud', 'djen'));
