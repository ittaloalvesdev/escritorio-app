-- Códigos de acesso (só quem tem código cria escritório), painel da plataforma, suspensão e lembretes de tarefas.

-- ---------- Administração da plataforma ----------
create table public.platform_admins (user_id uuid primary key references auth.users (id) on delete cascade, created_at timestamptz not null default now());
alter table public.platform_admins enable row level security;
revoke all on public.platform_admins from anon, authenticated;

create or replace function public.is_platform_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_admins where user_id = auth.uid())
$$;

-- ---------- Códigos de acesso ----------
create table public.access_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^NJ-[A-Z0-9]{4}-[A-Z0-9]{4}$'),
  max_uses int not null default 1 check (max_uses between 1 and 1000),
  uses int not null default 0,
  expires_at timestamptz,
  note text check (char_length(note) <= 200),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
alter table public.access_codes enable row level security;
revoke all on public.access_codes from anon, authenticated;

alter table public.profiles
  add column access_granted_at timestamptz,
  add column access_code_id uuid references public.access_codes (id) on delete set null;
-- Quem já usa o sistema continua com acesso.
update public.profiles set access_granted_at = now() where access_granted_at is null;

alter table public.offices add column suspended_at timestamptz;

-- Escritório suspenso: ninguém da equipe acessa os dados até reativar.
create or replace function public.is_member(p_office uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.office_members m join public.offices o on o.id = m.office_id and o.suspended_at is null
    where m.office_id = p_office and m.user_id = auth.uid() and m.active
  )
$$;
create or replace function public.has_role(p_office uuid, p_roles public.office_role[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.office_members m join public.offices o on o.id = m.office_id and o.suspended_at is null
    where m.office_id = p_office and m.user_id = auth.uid() and m.active and m.role = any (p_roles)
  )
$$;

create or replace function public.office_suspended(p_slug text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.offices o join public.office_members m on m.office_id = o.id and m.user_id = auth.uid() and m.active
    where o.slug = lower(p_slug) and o.suspended_at is not null
  )
$$;

create or replace function public.access_code_status(p_code text)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce((
    select case when c.revoked_at is not null then 'invalido'
                when c.expires_at is not null and c.expires_at < now() then 'expirado'
                when c.uses >= c.max_uses then 'esgotado' else 'valido' end
    from public.access_codes c where c.code = upper(trim(p_code))
  ), 'invalido')
$$;

create or replace function public.redeem_access_code(p_code text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_c public.access_codes;
begin
  if auth.uid() is null then raise exception 'É preciso estar conectado.' using errcode = '42501'; end if;
  if exists (select 1 from public.profiles where id = auth.uid() and access_granted_at is not null) then return; end if;
  select * into v_c from public.access_codes where code = upper(trim(p_code)) for update;
  if not found or v_c.revoked_at is not null then raise exception 'Código de acesso inválido.' using errcode = '23514'; end if;
  if v_c.expires_at is not null and v_c.expires_at < now() then raise exception 'Este código de acesso expirou.' using errcode = '23514'; end if;
  if v_c.uses >= v_c.max_uses then raise exception 'Este código de acesso já foi usado.' using errcode = '23514'; end if;
  update public.access_codes set uses = uses + 1 where id = v_c.id;
  update public.profiles set access_granted_at = now(), access_code_id = v_c.id where id = auth.uid();
end $$;

create or replace function public.has_access()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_platform_admin() or exists (select 1 from public.profiles where id = auth.uid() and access_granted_at is not null)
$$;

create or replace function public.create_office(
  p_name text, p_slug text, p_tagline text default null, p_cnpj text default null, p_email text default null,
  p_phone text default null, p_city text default null, p_uf text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_id uuid;
  v_count int;
begin
  if v_user is null then
    raise exception 'É preciso estar conectado.' using errcode = '42501';
  end if;
  if not public.has_access() then
    raise exception 'Para criar um escritório, informe um código de acesso válido.' using errcode = '42501';
  end if;
  if public.reserved_slug(lower(p_slug)) then
    raise exception 'Este endereço é reservado. Escolha outro.' using errcode = '23514';
  end if;
  select count(*) into v_count from public.offices where created_by = v_user;
  if v_count >= 5 then
    raise exception 'Limite de escritórios criados por conta atingido.' using errcode = '54000';
  end if;
  insert into public.offices (name, slug, tagline, cnpj, email, phone, city, uf, created_by)
  values (trim(p_name), lower(p_slug), nullif(trim(p_tagline), ''), nullif(p_cnpj, ''), nullif(lower(trim(p_email)), ''),
          nullif(p_phone, ''), nullif(trim(p_city), ''), nullif(upper(p_uf), ''), v_user)
  returning id into v_id;
  perform set_config('app.internal', 'on', true);
  insert into public.office_members (office_id, user_id, role) values (v_id, v_user, 'titular');
  perform set_config('app.internal', 'off', true);
  return v_id;
end $$;

-- ---------- Funções do painel (só administradores da plataforma) ----------
create or replace function public.admin_offices()
returns table (id uuid, name text, slug text, city text, uf text, created_at timestamptz, suspended_at timestamptz,
  titular_name text, titular_email text, members bigint, clients bigint, cases bigint, last_activity timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  return query
  select o.id, o.name, o.slug, o.city, o.uf::text, o.created_at, o.suspended_at,
    (select p.full_name from public.office_members m join public.profiles p on p.id = m.user_id where m.office_id = o.id and m.role = 'titular' order by m.created_at limit 1),
    (select u.email::text from public.office_members m join auth.users u on u.id = m.user_id where m.office_id = o.id and m.role = 'titular' order by m.created_at limit 1),
    (select count(*) from public.office_members m where m.office_id = o.id and m.active),
    (select count(*) from public.clients c where c.office_id = o.id and c.deleted_at is null),
    (select count(*) from public.cases k where k.office_id = o.id and k.deleted_at is null),
    (select max(a.at) from public.audit_log a where a.office_id = o.id)
  from public.offices o order by o.created_at desc;
end $$;

create or replace function public.admin_users()
returns table (id uuid, full_name text, email text, created_at timestamptz, last_sign_in_at timestamptz, access_granted_at timestamptz, code text, offices text, is_admin boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  return query
  select u.id, p.full_name, u.email::text, u.created_at, u.last_sign_in_at, p.access_granted_at, c.code,
    (select string_agg(o.name, ', ' order by o.name) from public.office_members m join public.offices o on o.id = m.office_id where m.user_id = u.id and m.active),
    exists (select 1 from public.platform_admins a where a.user_id = u.id)
  from auth.users u left join public.profiles p on p.id = u.id left join public.access_codes c on c.id = p.access_code_id
  order by u.created_at desc;
end $$;

create or replace function public.admin_codes()
returns setof public.access_codes language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  return query select * from public.access_codes order by created_at desc;
end $$;

create or replace function public.admin_create_codes(p_qty int, p_max_uses int, p_days int, p_note text)
returns setof text language plpgsql security definer set search_path = '' as $$
declare v_code text; i int; alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; b bytea;
begin
  if not public.is_platform_admin() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  if p_qty < 1 or p_qty > 50 then raise exception 'Gere de 1 a 50 códigos por vez.' using errcode = '23514'; end if;
  for i in 1..p_qty loop
    loop
      b := decode(md5(gen_random_uuid()::text || clock_timestamp()::text), 'hex');
      v_code := 'NJ-';
      for j in 0..7 loop
        if j = 4 then v_code := v_code || '-'; end if;
        v_code := v_code || substr(alphabet, (get_byte(b, j) % 32) + 1, 1);
      end loop;
      exit when not exists (select 1 from public.access_codes where code = v_code);
    end loop;
    insert into public.access_codes (code, max_uses, expires_at, note, created_by)
    values (v_code, greatest(1, p_max_uses), case when p_days > 0 then now() + make_interval(days => p_days) end, nullif(trim(p_note), ''), auth.uid());
    return next v_code;
  end loop;
end $$;

create or replace function public.admin_revoke_code(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  update public.access_codes set revoked_at = now() where id = p_id;
end $$;

create or replace function public.admin_set_suspended(p_office uuid, p_suspended boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  update public.offices set suspended_at = case when p_suspended then now() end where id = p_office;
end $$;

create or replace function public.admin_grant_access(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  update public.profiles set access_granted_at = coalesce(access_granted_at, now()) where id = p_user;
end $$;

revoke execute on function public.is_platform_admin(), public.office_suspended(text), public.redeem_access_code(text), public.has_access(),
  public.admin_offices(), public.admin_users(), public.admin_codes(), public.admin_create_codes(int, int, int, text),
  public.admin_revoke_code(uuid), public.admin_set_suspended(uuid, boolean), public.admin_grant_access(uuid), public.access_code_status(text) from public, anon;
grant execute on function public.is_platform_admin(), public.office_suspended(text), public.redeem_access_code(text), public.has_access(),
  public.admin_offices(), public.admin_users(), public.admin_codes(), public.admin_create_codes(int, int, int, text),
  public.admin_revoke_code(uuid), public.admin_set_suspended(uuid, boolean), public.admin_grant_access(uuid) to authenticated;
grant execute on function public.access_code_status(text) to anon, authenticated;

-- Você (titular do escritório Ittalo Alves) é o administrador da plataforma.
insert into public.platform_admins (user_id)
select m.user_id from public.office_members m join public.offices o on o.id = m.office_id
where o.slug = 'ittalo-alves-advocacia' and m.role = 'titular'
on conflict do nothing;

-- ---------- Lembretes de tarefas ----------
alter table public.tasks add column remind_at timestamptz;
grant update (remind_at) on public.tasks to authenticated;

-- Agenda do celular: tarefas com prazo de quem assina o link entram com alarme.
create or replace function public.calendar_feed(p_token text)
returns table (uid text, kind text, title text, starts_at timestamptz, ends_at timestamptz, all_day boolean,
               location text, description text, office_name text, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  with me as (
    select t.user_id from public.calendar_tokens t
    where p_token ~ '^[a-f0-9]{64}$' and t.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
  ), offices as (
    select m.office_id, o.name from public.office_members m join public.offices o on o.id = m.office_id and o.suspended_at is null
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
  union all
  select 'tarefa-' || t.id, 'tarefa', 'Tarefa: ' || t.title,
         coalesce(t.remind_at, (t.due_date + time '09:00') at time zone 'America/Fortaleza'), null, false, null,
         nullif(concat_ws(E'\n', (select k.title from public.cases k where k.id = t.case_id), t.notes), ''),
         ofc.name, t.updated_at
  from public.tasks t join offices ofc on ofc.office_id = t.office_id
  where t.deleted_at is null and t.status <> 'feita' and (t.due_date is not null or t.remind_at is not null)
    and t.assignee_id = (select user_id from me) and coalesce(t.due_date, current_date) > current_date - 30
$$;
