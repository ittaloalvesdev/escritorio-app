-- Etapa 8: andamentos automáticos pela API Pública do DataJud (CNJ).
alter table public.case_updates
  add column source text not null default 'manual' check (source in ('manual', 'datajud')),
  add column external_key text check (char_length(external_key) <= 300),
  add constraint case_updates_external_uniq unique (case_id, external_key);

alter table public.cases
  add column datajud_synced_at timestamptz,
  add column datajud_status text check (char_length(datajud_status) <= 200);

grant update (datajud_synced_at, datajud_status) on public.cases to authenticated;
