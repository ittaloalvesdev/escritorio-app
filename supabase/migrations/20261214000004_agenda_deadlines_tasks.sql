-- =====================================================================
-- Etapa 4 — Agenda (compromissos), prazos, tarefas, feriados do
-- escritório e link do calendário para o celular.
-- =====================================================================

create type public.event_kind as enum ('audiencia', 'reuniao', 'diligencia', 'pericia', 'outro');
create type public.deadline_status as enum ('pendente', 'cumprido', 'cancelado');
create type public.count_mode as enum ('uteis', 'corridos');
create type public.task_status as enum ('a_fazer', 'fazendo', 'feita');
create type public.task_priority as enum ('baixa', 'normal', 'alta');

-- ---------- Compromissos ------------------------------------------------
create table public.events (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices (id) on delete cascade,
  kind public.event_kind not null default 'reuniao',
  title text not null check (char_length(trim(title)) between 2 and 200),
  starts_at timestamptz not null,
  ends_at timestamptz,
  all_day boolean not null default false,
  location text check (char_length(location) <= 200),
  video_url text check (video_url is null or video_url ~* '^https://'),
  case_id uuid,
  client_id uuid,
  notes text check (char_length(notes) <= 5000),
  responsible_id uuid references public.profiles (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (ends_at is null or ends_at >= starts_at),
  foreign key (case_id, office_id) references public.cases (id, office_id) on delete set null (case_id),
  foreign key (client_id, office_id) references public.clients (id, office_id) on delete set null (client_id)
);
create index events_office_time_idx on public.events (office_id, starts_at) where deleted_at is null;
create index events_case_idx on public.events (case_id);

-- ---------- Prazos ------------------------------------------------------
create table public.deadlines (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices (id) on delete cascade,
  case_id uuid,
  title text not null check (char_length(trim(title)) between 2 and 200),
  start_date date,
  days smallint check (days is null or days between 1 and 365),
  count_mode public.count_mode not null default 'uteis',
  due_date date not null,
  status public.deadline_status not null default 'pendente',
  done_at timestamptz,
  notes text check (char_length(notes) <= 5000),
  responsible_id uuid references public.profiles (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (case_id, office_id) references public.cases (id, office_id) on delete cascade
);
create index deadlines_office_due_idx on public.deadlines (office_id, due_date) where deleted_at is null;
create index deadlines_case_idx on public.deadlines (case_id);

-- ---------- Tarefas -----------------------------------------------------
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 2 and 200),
  notes text check (char_length(notes) <= 5000),
  due_date date,
  priority public.task_priority not null default 'normal',
  status public.task_status not null default 'a_fazer',
  assignee_id uuid references public.profiles (id) on delete set null,
  case_id uuid,
  client_id uuid,
  done_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (case_id, office_id) references public.cases (id, office_id) on delete set null (case_id),
  foreign key (client_id, office_id) references public.clients (id, office_id) on delete set null (client_id)
);
create index tasks_office_status_idx on public.tasks (office_id, status) where deleted_at is null;

-- ---------- Feriados do escritório (municipais, estaduais, suspensões) --
create table public.office_holidays (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices (id) on delete cascade,
  date date not null,
  name text not null check (char_length(trim(name)) between 2 and 120),
  created_at timestamptz not null default now(),
  unique (office_id, date)
);

-- ---------- Gatilhos comuns ---------------------------------------------
create trigger events_touch before update on public.events for each row execute function public.touch_updated_at();
create trigger events_guard before update on public.events for each row execute function public.guard_tenant_row();
create trigger events_author before insert on public.events for each row execute function public.set_created_by();
create trigger events_audit after insert or update or delete on public.events for each row execute function public.audit_row();

create trigger deadlines_touch before update on public.deadlines for each row execute function public.touch_updated_at();
create trigger deadlines_guard before update on public.deadlines for each row execute function public.guard_tenant_row();
create trigger deadlines_author before insert on public.deadlines for each row execute function public.set_created_by();
create trigger deadlines_audit after insert or update or delete on public.deadlines for each row execute function public.audit_row();

create trigger tasks_touch before update on public.tasks for each row execute function public.touch_updated_at();
create trigger tasks_guard before update on public.tasks for each row execute function public.guard_tenant_row();
create trigger tasks_author before insert on public.tasks for each row execute function public.set_created_by();

-- ---------- RLS ---------------------------------------------------------
alter table public.events enable row level security;
alter table public.deadlines enable row level security;
alter table public.tasks enable row level security;
alter table public.office_holidays enable row level security;

create policy events_select on public.events for select to authenticated using (public.is_member(office_id));
create policy events_insert on public.events for insert to authenticated with check (public.can_write(office_id));
create policy events_update on public.events for update to authenticated using (public.can_write(office_id)) with check (public.can_write(office_id));

create policy deadlines_select on public.deadlines for select to authenticated using (public.is_member(office_id));
create policy deadlines_insert on public.deadlines for insert to authenticated with check (public.can_write(office_id));
create policy deadlines_update on public.deadlines for update to authenticated using (public.can_write(office_id)) with check (public.can_write(office_id));

create policy tasks_select on public.tasks for select to authenticated using (public.is_member(office_id));
create policy tasks_insert on public.tasks for insert to authenticated with check (public.can_write(office_id));
create policy tasks_update on public.tasks for update to authenticated using (public.can_write(office_id)) with check (public.can_write(office_id));

create policy holidays_select on public.office_holidays for select to authenticated using (public.is_member(office_id));
create policy holidays_insert on public.office_holidays for insert to authenticated
  with check (public.has_role(office_id, array['titular', 'administrador']::public.office_role[]));
create policy holidays_delete on public.office_holidays for delete to authenticated
  using (public.has_role(office_id, array['titular', 'administrador']::public.office_role[]));

revoke all on public.events, public.deadlines, public.tasks, public.office_holidays from anon, authenticated;
grant select, insert on public.events, public.deadlines, public.tasks, public.office_holidays to authenticated;
grant delete on public.office_holidays to authenticated;
grant update (kind, title, starts_at, ends_at, all_day, location, video_url, case_id, client_id, notes, responsible_id, deleted_at)
  on public.events to authenticated;
grant update (case_id, title, start_date, days, count_mode, due_date, status, done_at, notes, responsible_id, deleted_at)
  on public.deadlines to authenticated;
grant update (title, notes, due_date, priority, status, assignee_id, case_id, client_id, done_at, deleted_at)
  on public.tasks to authenticated;

-- ---------- Link do calendário (assinatura no celular) ------------------
-- Cada pessoa tem um link secreto; no banco fica só o hash. Gerar um novo
-- link invalida o anterior.
create table public.calendar_tokens (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now()
);
alter table public.calendar_tokens enable row level security;
create policy calendar_tokens_select on public.calendar_tokens for select to authenticated using (user_id = auth.uid());
create policy calendar_tokens_delete on public.calendar_tokens for delete to authenticated using (user_id = auth.uid());
revoke all on public.calendar_tokens from anon, authenticated;
grant select (user_id, created_at), delete on public.calendar_tokens to authenticated;

create or replace function public.create_calendar_token()
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_token text := encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text || clock_timestamp()::text, 'UTF8')), 'hex');
begin
  if v_user is null then raise exception 'É preciso estar conectado.' using errcode = '42501'; end if;
  insert into public.calendar_tokens (user_id, token_hash) values (v_user, encode(sha256(convert_to(v_token, 'UTF8')), 'hex'))
  on conflict (user_id) do update set token_hash = excluded.token_hash, created_at = now();
  return v_token;
end $$;

-- Lido pelo aplicativo de calendário (sem login): só funciona com o link
-- secreto e só devolve o que a pessoa pode ver hoje nos escritórios dela.
create or replace function public.calendar_feed(p_token text)
returns table (uid text, kind text, title text, starts_at timestamptz, ends_at timestamptz, all_day boolean,
               location text, description text, office_name text, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  with me as (
    select t.user_id from public.calendar_tokens t
    where p_token ~ '^[a-f0-9]{64}$' and t.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
  ), offices as (
    select m.office_id, o.name from public.office_members m join public.offices o on o.id = m.office_id
    where m.user_id = (select user_id from me) and m.active
  )
  select 'evento-' || e.id, e.kind::text, e.title, e.starts_at, e.ends_at, e.all_day,
         nullif(concat_ws(' · ', e.location, e.video_url), ''),
         nullif(concat_ws(E'\n', (select k.title from public.cases k where k.id = e.case_id), e.notes), ''),
         ofc.name, e.updated_at
  from public.events e join offices ofc on ofc.office_id = e.office_id
  where e.deleted_at is null and e.starts_at > now() - interval '120 days'
  union all
  select 'prazo-' || d.id, 'prazo', 'Prazo: ' || d.title, (d.due_date + time '12:00') at time zone 'America/Fortaleza', null, true, null,
         nullif(concat_ws(E'\n', (select k.title from public.cases k where k.id = d.case_id), d.notes), ''),
         ofc.name, d.updated_at
  from public.deadlines d join offices ofc on ofc.office_id = d.office_id
  where d.deleted_at is null and d.status = 'pendente' and d.due_date > current_date - 60
$$;

revoke execute on function public.create_calendar_token(), public.calendar_feed(text) from public;
grant execute on function public.create_calendar_token() to authenticated;
grant execute on function public.calendar_feed(text) to anon, authenticated;
