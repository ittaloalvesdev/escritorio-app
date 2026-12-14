-- =====================================================================
-- Etapa 3 — Clientes, processos (partes e andamentos) e documentos.
-- Tudo preso ao escritório (office_id) com RLS; vínculos entre tabelas
-- usam chaves compostas para que um processo nunca aponte para um
-- cliente de outro escritório.
-- =====================================================================

create type public.client_kind as enum ('pf', 'pj');
create type public.case_status as enum ('ativo', 'suspenso', 'arquivado', 'encerrado');
create type public.case_side as enum ('ativo', 'passivo', 'terceiro', 'interessado');
create type public.party_role as enum ('autor', 'reu', 'terceiro', 'outro');

-- ---------- Permissões por papel ---------------------------------------
-- Quem pode cadastrar e editar (o financeiro só lê nesta etapa).
create or replace function public.can_write(p_office uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.has_role(p_office, array['titular', 'administrador', 'advogado', 'estagiario']::public.office_role[])
$$;

-- Quem pode excluir (exclusão suave, recuperável).
create or replace function public.can_delete(p_office uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.has_role(p_office, array['titular', 'administrador', 'advogado']::public.office_role[])
$$;

-- Impede mover um registro para outro escritório e controla a exclusão.
create or replace function public.guard_tenant_row()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.office_id is distinct from old.office_id then
    raise exception 'Não é possível mover registros entre escritórios.' using errcode = '42501';
  end if;
  if new.deleted_at is distinct from old.deleted_at and auth.uid() is not null
     and not public.can_delete(new.office_id) then
    raise exception 'Seu papel não permite excluir ou restaurar.' using errcode = '42501';
  end if;
  return new;
end $$;

-- ---------- Clientes ---------------------------------------------------
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices (id) on delete cascade,
  kind public.client_kind not null default 'pf',
  name text not null check (char_length(trim(name)) between 2 and 160),
  document text check (document is null or document ~ '^\d{11}$|^\d{14}$'),
  email text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text check (phone is null or phone ~ '^\d{10,13}$'),
  phone2 text check (phone2 is null or phone2 ~ '^\d{10,13}$'),
  birth_date date,
  profession text check (char_length(profession) <= 80),
  marital_status text check (char_length(marital_status) <= 40),
  rg text check (char_length(rg) <= 30),
  contact_name text check (char_length(contact_name) <= 120),
  cep text check (cep is null or cep ~ '^\d{8}$'),
  street text check (char_length(street) <= 160),
  number text check (char_length(number) <= 20),
  complement text check (char_length(complement) <= 80),
  district text check (char_length(district) <= 80),
  city text check (char_length(city) <= 80),
  uf char(2) check (uf is null or uf ~ '^[A-Z]{2}$'),
  origin text check (char_length(origin) <= 80),
  notes text check (char_length(notes) <= 5000),
  lgpd_consent_at timestamptz,
  responsible_id uuid references public.profiles (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, office_id)
);
create unique index clients_document_uniq on public.clients (office_id, document) where document is not null and deleted_at is null;
create index clients_office_name_idx on public.clients (office_id, lower(name)) where deleted_at is null;
create trigger clients_touch before update on public.clients for each row execute function public.touch_updated_at();
create trigger clients_guard before update on public.clients for each row execute function public.guard_tenant_row();
create trigger clients_audit after insert or update or delete on public.clients for each row execute function public.audit_row();

-- ---------- Processos ---------------------------------------------------
create table public.cases (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices (id) on delete cascade,
  client_id uuid not null,
  number text check (number is null or number ~ '^\d{20}$'),
  title text not null check (char_length(trim(title)) between 2 and 200),
  court text check (char_length(court) <= 80),
  court_unit text check (char_length(court_unit) <= 160),
  area text check (char_length(area) <= 40),
  action_class text check (char_length(action_class) <= 160),
  side public.case_side,
  opposing_party text check (char_length(opposing_party) <= 200),
  value_cents bigint check (value_cents is null or value_cents >= 0),
  status public.case_status not null default 'ativo',
  started_on date,
  notes text check (char_length(notes) <= 5000),
  responsible_id uuid references public.profiles (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, office_id),
  foreign key (client_id, office_id) references public.clients (id, office_id) on delete cascade
);
create unique index cases_number_uniq on public.cases (office_id, number) where number is not null and deleted_at is null;
create index cases_office_status_idx on public.cases (office_id, status) where deleted_at is null;
create index cases_client_idx on public.cases (client_id);
create trigger cases_touch before update on public.cases for each row execute function public.touch_updated_at();
create trigger cases_guard before update on public.cases for each row execute function public.guard_tenant_row();
create trigger cases_audit after insert or update or delete on public.cases for each row execute function public.audit_row();

-- Partes do processo
create table public.case_parties (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null,
  case_id uuid not null,
  name text not null check (char_length(trim(name)) between 2 and 160),
  role public.party_role not null,
  document text check (document is null or document ~ '^\d{11}$|^\d{14}$'),
  lawyer text check (char_length(lawyer) <= 160),
  created_at timestamptz not null default now(),
  foreign key (case_id, office_id) references public.cases (id, office_id) on delete cascade
);
create index case_parties_case_idx on public.case_parties (case_id);

-- Andamentos (lançados à mão nesta etapa)
create table public.case_updates (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null,
  case_id uuid not null,
  happened_on date not null default current_date,
  description text not null check (char_length(trim(description)) between 2 and 5000),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (case_id, office_id) references public.cases (id, office_id) on delete cascade
);
create index case_updates_case_idx on public.case_updates (case_id, happened_on desc);
create trigger case_updates_audit after insert or update or delete on public.case_updates for each row execute function public.audit_row();

-- ---------- Documentos --------------------------------------------------
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices (id) on delete cascade,
  client_id uuid,
  case_id uuid,
  name text not null check (char_length(trim(name)) between 1 and 200),
  storage_path text not null unique,
  size_bytes bigint not null check (size_bytes >= 0),
  mime_type text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (client_id, office_id) references public.clients (id, office_id) on delete set null (client_id),
  foreign key (case_id, office_id) references public.cases (id, office_id) on delete set null (case_id),
  check (storage_path like office_id::text || '/%')
);
create index documents_office_idx on public.documents (office_id, created_at desc) where deleted_at is null;
create index documents_client_idx on public.documents (client_id);
create index documents_case_idx on public.documents (case_id);
create trigger documents_touch before update on public.documents for each row execute function public.touch_updated_at();
create trigger documents_guard before update on public.documents for each row execute function public.guard_tenant_row();
create trigger documents_audit after insert or update or delete on public.documents for each row execute function public.audit_row();

-- ---------- RLS ---------------------------------------------------------
alter table public.clients enable row level security;
alter table public.cases enable row level security;
alter table public.case_parties enable row level security;
alter table public.case_updates enable row level security;
alter table public.documents enable row level security;

create policy clients_select on public.clients for select to authenticated using (public.is_member(office_id));
create policy clients_insert on public.clients for insert to authenticated with check (public.can_write(office_id));
create policy clients_update on public.clients for update to authenticated using (public.can_write(office_id)) with check (public.can_write(office_id));

create policy cases_select on public.cases for select to authenticated using (public.is_member(office_id));
create policy cases_insert on public.cases for insert to authenticated with check (public.can_write(office_id));
create policy cases_update on public.cases for update to authenticated using (public.can_write(office_id)) with check (public.can_write(office_id));

create policy parties_select on public.case_parties for select to authenticated using (public.is_member(office_id));
create policy parties_insert on public.case_parties for insert to authenticated with check (public.can_write(office_id));
create policy parties_update on public.case_parties for update to authenticated using (public.can_write(office_id)) with check (public.can_write(office_id));
create policy parties_delete on public.case_parties for delete to authenticated using (public.can_write(office_id));

create policy updates_select on public.case_updates for select to authenticated using (public.is_member(office_id));
create policy updates_insert on public.case_updates for insert to authenticated with check (public.can_write(office_id));
create policy updates_delete on public.case_updates for delete to authenticated using (public.can_delete(office_id));

create policy documents_select on public.documents for select to authenticated using (public.is_member(office_id));
create policy documents_insert on public.documents for insert to authenticated with check (public.can_write(office_id));
create policy documents_update on public.documents for update to authenticated using (public.can_write(office_id)) with check (public.can_write(office_id));

-- Colunas que o app pode gravar (office_id, autor e datas de sistema ficam fora do update).
revoke all on public.clients, public.cases, public.case_parties, public.case_updates, public.documents from anon, authenticated;
grant select, insert on public.clients, public.cases, public.case_parties, public.case_updates, public.documents to authenticated;
grant delete on public.case_parties, public.case_updates to authenticated;
grant update (kind, name, document, email, phone, phone2, birth_date, profession, marital_status, rg, contact_name, cep, street, number,
  complement, district, city, uf, origin, notes, lgpd_consent_at, responsible_id, deleted_at) on public.clients to authenticated;
grant update (client_id, number, title, court, court_unit, area, action_class, side, opposing_party, value_cents, status, started_on,
  notes, responsible_id, deleted_at) on public.cases to authenticated;
grant update (name, role, document, lawyer) on public.case_parties to authenticated;
grant update (name, client_id, case_id, deleted_at) on public.documents to authenticated;
grant execute on function public.can_write(uuid), public.can_delete(uuid) to authenticated;
revoke execute on function public.guard_tenant_row() from public, anon, authenticated;

-- Autor preenchido pelo banco (não confia no que vem do navegador).
create or replace function public.set_created_by()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then new.created_by := auth.uid(); end if;
  return new;
end $$;
create trigger clients_author before insert on public.clients for each row execute function public.set_created_by();
create trigger cases_author before insert on public.cases for each row execute function public.set_created_by();
create trigger case_updates_author before insert on public.case_updates for each row execute function public.set_created_by();
create trigger documents_author before insert on public.documents for each row execute function public.set_created_by();
revoke execute on function public.set_created_by() from public, anon, authenticated;

-- ---------- Busca global -----------------------------------------------
-- security invoker: roda com as permissões de quem busca, então o RLS vale.
create or replace function public.search_office(p_office uuid, p_query text)
returns table (kind text, id uuid, title text, subtitle text)
language sql stable security invoker set search_path = '' as $$
  with q as (select '%' || replace(replace(replace(lower(trim(p_query)), '\', '\\'), '%', '\%'), '_', '\_') || '%' as like,
                    regexp_replace(p_query, '\D', '', 'g') as digits)
  (select 'cliente', c.id, c.name, coalesce(c.city, case c.kind when 'pf' then 'Pessoa física' else 'Pessoa jurídica' end)
     from public.clients c, q
    where c.office_id = p_office and c.deleted_at is null
      and (lower(c.name) like q.like or (length(q.digits) >= 4 and c.document like '%' || q.digits || '%'))
    order by c.name limit 6)
  union all
  (select 'processo', k.id, k.title, coalesce(k.number, 'Sem número')
     from public.cases k, q
    where k.office_id = p_office and k.deleted_at is null
      and (lower(k.title) like q.like or lower(coalesce(k.opposing_party, '')) like q.like
           or (length(q.digits) >= 4 and k.number like '%' || q.digits || '%'))
    order by k.updated_at desc limit 6)
  union all
  (select 'documento', d.id, d.name, ''
     from public.documents d, q
    where d.office_id = p_office and d.deleted_at is null and lower(d.name) like q.like
    order by d.created_at desc limit 6)
$$;
grant execute on function public.search_office(uuid, text) to authenticated;

-- ---------- Storage: arquivos do escritório -----------------------------
-- Caminho: <office_id>/<cliente ou processo>/<arquivo>. Privado, até 25 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('office-files', 'office-files', false, 26214400, array[
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.oasis.opendocument.text',
  'text/plain',
  'image/png', 'image/jpeg', 'image/webp', 'image/heic',
  'audio/mpeg', 'audio/mp4', 'audio/ogg', 'video/mp4'
])
on conflict (id) do nothing;

create policy office_files_select on storage.objects for select to authenticated
  using (bucket_id = 'office-files' and public.is_member(((storage.foldername(name))[1])::uuid));
create policy office_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'office-files' and public.can_write(((storage.foldername(name))[1])::uuid));
create policy office_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'office-files'
    and public.has_role(((storage.foldername(name))[1])::uuid, array['titular', 'administrador']::public.office_role[]));
