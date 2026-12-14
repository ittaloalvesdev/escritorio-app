-- =====================================================================
-- Etapa 2 — Base multi-tenant: perfis, escritórios, membros, convites,
-- auditoria e armazenamento de logotipos. Toda tabela tem RLS.
-- =====================================================================

-- ---------- Tipos ----------------------------------------------------
create type public.office_role as enum ('titular', 'administrador', 'advogado', 'estagiario', 'financeiro');
create type public.oab_status as enum ('inscrito', 'estagiario', 'em_andamento', 'nao_se_aplica');
create type public.theme_mode as enum ('light', 'dark', 'system');
create type public.theme_preset as enum ('padrao', 'ardosia', 'marinho');

-- ---------- Utilitário: updated_at -----------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------- Perfis ---------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text check (char_length(full_name) <= 120),
  preferred_name text check (char_length(preferred_name) <= 40),
  cpf text check (cpf is null or cpf ~ '^\d{11}$'),
  phone text check (phone is null or phone ~ '^\d{10,13}$'),
  oab_status public.oab_status,
  oab_number text check (oab_number is null or oab_number ~ '^\d{1,7}[A-Z]?$'),
  oab_uf char(2) check (oab_uf is null or oab_uf ~ '^[A-Z]{2}$'),
  theme_mode public.theme_mode not null default 'system',
  onboarding_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();

-- Cria o perfil assim que a conta é criada no Supabase Auth.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------- Escritórios ----------------------------------------------
create table public.offices (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$'),
  name text not null check (char_length(name) between 2 and 120),
  tagline text check (char_length(tagline) <= 120),
  cnpj text check (cnpj is null or cnpj ~ '^\d{14}$'),
  email text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text check (phone is null or phone ~ '^\d{10,13}$'),
  city text check (char_length(city) <= 80),
  uf char(2) check (uf is null or uf ~ '^[A-Z]{2}$'),
  logo_path text,
  logo_dark_path text,
  theme_preset public.theme_preset not null default 'padrao',
  practice_areas text[] not null default '{}',
  timezone text not null default 'America/Fortaleza',
  deadline_reminder_days smallint not null default 3 check (deadline_reminder_days between 0 and 30),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger offices_touch before update on public.offices for each row execute function public.touch_updated_at();

-- ---------- Membros --------------------------------------------------
create table public.office_members (
  office_id uuid not null references public.offices (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.office_role not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (office_id, user_id),
  -- liga também ao perfil, para a API trazer o nome junto com o membro
  constraint office_members_profile_fk foreign key (user_id) references public.profiles (id) on delete cascade
);
create index office_members_user_idx on public.office_members (user_id) where active;
create trigger office_members_touch before update on public.office_members for each row execute function public.touch_updated_at();

-- ---------- Funções de acesso (usadas pelas políticas) ----------------
-- security definer + search_path vazio: leem office_members sem cair
-- em recursão de RLS e sem risco de sequestro de search_path.
create or replace function public.is_member(p_office uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.office_members m
    where m.office_id = p_office and m.user_id = auth.uid() and m.active
  )
$$;

create or replace function public.has_role(p_office uuid, p_roles public.office_role[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.office_members m
    where m.office_id = p_office and m.user_id = auth.uid() and m.active and m.role = any (p_roles)
  )
$$;

create or replace function public.shares_office(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.office_members a
    join public.office_members b on b.office_id = a.office_id
    where a.user_id = auth.uid() and a.active and b.user_id = p_user and b.active
  )
$$;

-- Regras de papel: só o titular cria ou remove outro titular, e o
-- escritório nunca fica sem titular ativo.
create or replace function public.guard_office_members()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_office uuid := coalesce(new.office_id, old.office_id);
  v_actor_is_titular boolean := public.has_role(v_office, array['titular']::public.office_role[]);
  v_remaining int;
begin
  -- chamadas internas (create_office / accept_invitation) não têm restrição de papel
  -- sem usuário (painel do Supabase, rotinas de serviço) ou escritório
  -- sendo apagado em cascata: não se aplica
  if current_setting('app.internal', true) = 'on'
     or auth.uid() is null
     or not exists (select 1 from public.offices o where o.id = v_office) then
    return coalesce(new, old);
  end if;

  if (tg_op in ('INSERT', 'UPDATE') and new.role = 'titular' and not v_actor_is_titular)
     or (tg_op in ('UPDATE', 'DELETE') and old.role = 'titular' and not v_actor_is_titular) then
    raise exception 'Somente o titular pode alterar o papel de titular.' using errcode = '42501';
  end if;

  if tg_op in ('UPDATE', 'DELETE') and old.role = 'titular' then
    select count(*) into v_remaining
    from public.office_members m
    where m.office_id = v_office and m.role = 'titular' and m.active
      and m.user_id <> old.user_id;
    if v_remaining = 0 and (tg_op = 'DELETE' or new.role <> 'titular' or not new.active) then
      raise exception 'O escritório precisa de pelo menos um titular ativo.' using errcode = '23514';
    end if;
  end if;

  return coalesce(new, old);
end $$;
create trigger office_members_guard
  before insert or update or delete on public.office_members
  for each row execute function public.guard_office_members();

-- ---------- Convites -------------------------------------------------
create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices (id) on delete cascade,
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role public.office_role not null check (role <> 'titular'),
  token_hash text not null unique,
  expires_at timestamptz not null default now() + interval '7 days',
  invited_by uuid references auth.users (id) on delete set null,
  accepted_at timestamptz,
  accepted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index invitations_office_idx on public.invitations (office_id);

-- ---------- Catálogo de áreas de atuação -----------------------------
create table public.practice_area_catalog (
  key text primary key,
  label text not null,
  sort smallint not null default 0
);
insert into public.practice_area_catalog (key, label, sort) values
  ('civil', 'Direito Civil', 1),
  ('familia', 'Família e Sucessões', 2),
  ('trabalhista', 'Trabalhista', 3),
  ('previdenciario', 'Previdenciário', 4),
  ('penal', 'Penal', 5),
  ('consumidor', 'Consumidor', 6),
  ('empresarial', 'Empresarial', 7),
  ('tributario', 'Tributário', 8),
  ('administrativo', 'Administrativo', 9),
  ('imobiliario', 'Imobiliário', 10),
  ('ambiental', 'Ambiental', 11),
  ('saude', 'Direito da Saúde', 12),
  ('digital', 'Digital e Proteção de Dados', 13),
  ('eleitoral', 'Eleitoral', 14);

-- ---------- Auditoria ------------------------------------------------
-- Sem chave estrangeira de propósito: o registro sobrevive à exclusão
-- do escritório (prestação de contas / LGPD).
create table public.audit_log (
  id bigint generated always as identity primary key,
  office_id uuid,
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id text,
  changes jsonb,
  at timestamptz not null default now()
);
create index audit_log_office_idx on public.audit_log (office_id, at desc);

create or replace function public.audit_row()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_row jsonb := to_jsonb(coalesce(new, old));
  v_office uuid := case when tg_table_name = 'offices' then (v_row ->> 'id')::uuid else (v_row ->> 'office_id')::uuid end;
  v_id text := coalesce(v_row ->> 'id', (v_row ->> 'office_id') || ':' || (v_row ->> 'user_id'));
begin
  insert into public.audit_log (office_id, actor_id, action, entity, entity_id, changes)
  values (
    v_office, auth.uid(), lower(tg_op), tg_table_name, v_id,
    case when tg_op = 'UPDATE' then jsonb_build_object('before', to_jsonb(old) - 'token_hash', 'after', to_jsonb(new) - 'token_hash')
         else v_row - 'token_hash' end
  );
  return coalesce(new, old);
end $$;
create trigger offices_audit after insert or update or delete on public.offices for each row execute function public.audit_row();
create trigger office_members_audit after insert or update or delete on public.office_members for each row execute function public.audit_row();
create trigger invitations_audit after insert or update or delete on public.invitations for each row execute function public.audit_row();

-- ---------- Operações atômicas ----------------------------------------
-- Nomes reservados: coincidem com rotas da aplicação.
create or replace function public.reserved_slug(p_slug text)
returns boolean language sql immutable set search_path = '' as $$
  select p_slug = any (array['entrar','sair','criar-conta','recuperar-senha','redefinir-senha','onboarding','convite','auth','api','admin','app','configuracoes','ajuda','suporte','termos','privacidade'])
$$;

-- Cria o escritório e torna quem chamou o titular, na mesma transação.
create or replace function public.create_office(
  p_name text,
  p_slug text,
  p_tagline text default null,
  p_cnpj text default null,
  p_email text default null,
  p_phone text default null,
  p_city text default null,
  p_uf text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_id uuid;
  v_count int;
begin
  if v_user is null then
    raise exception 'É preciso estar conectado.' using errcode = '42501';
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

-- Gera um convite e devolve o código uma única vez (no banco fica só o hash).
create or replace function public.create_invitation(p_office uuid, p_email text, p_role public.office_role)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_token text := encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text || clock_timestamp()::text, 'UTF8')), 'hex');
begin
  if not public.has_role(p_office, array['titular', 'administrador']::public.office_role[]) then
    raise exception 'Sem permissão para convidar.' using errcode = '42501';
  end if;
  if p_role = 'titular' then
    raise exception 'Convites não podem dar o papel de titular.' using errcode = '23514';
  end if;
  insert into public.invitations (office_id, email, role, token_hash, invited_by)
  values (p_office, lower(trim(p_email)), p_role, encode(sha256(convert_to(v_token, 'UTF8')), 'hex'), auth.uid());
  return v_token;
end $$;

-- Mostra para quem recebeu o link de qual escritório é o convite.
create or replace function public.get_invitation(p_token text)
returns table (office_name text, role public.office_role, email text, expired boolean, accepted boolean)
language sql stable security definer set search_path = '' as $$
  select o.name, i.role, i.email, i.expires_at < now(), i.accepted_at is not null
  from public.invitations i
  join public.offices o on o.id = i.office_id
  where i.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
$$;

create or replace function public.accept_invitation(p_token text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_email text := lower(auth.jwt() ->> 'email');
  v_inv public.invitations;
  v_slug text;
begin
  if v_user is null then
    raise exception 'É preciso estar conectado.' using errcode = '42501';
  end if;
  select * into v_inv from public.invitations
  where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
  for update;
  if not found then raise exception 'Convite não encontrado.' using errcode = 'P0002'; end if;
  if v_inv.accepted_at is not null then raise exception 'Este convite já foi usado.' using errcode = '23514'; end if;
  if v_inv.expires_at < now() then raise exception 'Este convite expirou. Peça um novo.' using errcode = '23514'; end if;
  if v_inv.email <> v_email then
    raise exception 'Este convite foi enviado para outro e-mail.' using errcode = '42501';
  end if;

  perform set_config('app.internal', 'on', true);
  insert into public.office_members (office_id, user_id, role)
  values (v_inv.office_id, v_user, v_inv.role)
  on conflict (office_id, user_id) do update set role = excluded.role, active = true
  where public.office_members.role <> 'titular';
  perform set_config('app.internal', 'off', true);

  update public.invitations set accepted_at = now(), accepted_by = v_user where id = v_inv.id;
  select slug into v_slug from public.offices where id = v_inv.office_id;
  return v_slug;
end $$;

-- ---------- RLS ------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.offices enable row level security;
alter table public.office_members enable row level security;
alter table public.invitations enable row level security;
alter table public.practice_area_catalog enable row level security;
alter table public.audit_log enable row level security;

-- Perfis: cada um vê o seu e o de colegas de escritório; edita só o seu.
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_office(id));
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Escritórios: membros leem; titular e administrador editam.
-- Criação só pela função create_office; exclusão fica fora do app.
create policy offices_select on public.offices for select to authenticated
  using (public.is_member(id));
create policy offices_update on public.offices for update to authenticated
  using (public.has_role(id, array['titular', 'administrador']::public.office_role[]))
  with check (public.has_role(id, array['titular', 'administrador']::public.office_role[]));

-- Membros: colegas se veem; titular e administrador gerenciam.
create policy members_select on public.office_members for select to authenticated
  using (public.is_member(office_id));
create policy members_update on public.office_members for update to authenticated
  using (public.has_role(office_id, array['titular', 'administrador']::public.office_role[]))
  with check (public.has_role(office_id, array['titular', 'administrador']::public.office_role[]));
create policy members_delete on public.office_members for delete to authenticated
  using (public.has_role(office_id, array['titular', 'administrador']::public.office_role[]) and user_id <> auth.uid());

-- Convites: só titular e administrador veem e revogam; criação pela função.
create policy invitations_select on public.invitations for select to authenticated
  using (public.has_role(office_id, array['titular', 'administrador']::public.office_role[]));
create policy invitations_delete on public.invitations for delete to authenticated
  using (public.has_role(office_id, array['titular', 'administrador']::public.office_role[]));

create policy catalog_select on public.practice_area_catalog for select to authenticated using (true);

create policy audit_select on public.audit_log for select to authenticated
  using (public.has_role(office_id, array['titular', 'administrador']::public.office_role[]));

-- ---------- Permissões ------------------------------------------------
-- O Supabase concede tudo por padrão; aqui fica só o necessário.
revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon;
grant select, update on public.profiles to authenticated;
grant select, update on public.offices to authenticated;
grant select, update, delete on public.office_members to authenticated;
grant select, delete on public.invitations to authenticated;
grant select on public.practice_area_catalog to authenticated;
grant select on public.audit_log to authenticated;
grant execute on function
  public.is_member(uuid),
  public.has_role(uuid, public.office_role[]),
  public.shares_office(uuid),
  public.create_office(text, text, text, text, text, text, text, text),
  public.create_invitation(uuid, text, public.office_role),
  public.get_invitation(text),
  public.accept_invitation(text)
to authenticated;

-- O que o usuário pode mudar no próprio perfil e no escritório.
revoke update on public.profiles from authenticated;
grant update (full_name, preferred_name, cpf, phone, oab_status, oab_number, oab_uf, theme_mode, onboarding_completed_at)
  on public.profiles to authenticated;
revoke update on public.offices from authenticated;
grant update (name, tagline, cnpj, email, phone, city, uf, logo_path, logo_dark_path, theme_preset, practice_areas, timezone, deadline_reminder_days)
  on public.offices to authenticated;
revoke update on public.office_members from authenticated;
grant update (role, active) on public.office_members to authenticated;

-- ---------- Storage: logotipos ----------------------------------------
-- Caminho obrigatório: <office_id>/<arquivo>. Bucket privado; o app usa
-- links assinados e temporários.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('office-assets', 'office-assets', false, 2097152, array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'])
on conflict (id) do nothing;

create policy office_assets_select on storage.objects for select to authenticated
  using (bucket_id = 'office-assets' and public.is_member(((storage.foldername(name))[1])::uuid));
create policy office_assets_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'office-assets'
    and public.has_role(((storage.foldername(name))[1])::uuid, array['titular', 'administrador']::public.office_role[]));
create policy office_assets_update on storage.objects for update to authenticated
  using (bucket_id = 'office-assets'
    and public.has_role(((storage.foldername(name))[1])::uuid, array['titular', 'administrador']::public.office_role[]));
create policy office_assets_delete on storage.objects for delete to authenticated
  using (bucket_id = 'office-assets'
    and public.has_role(((storage.foldername(name))[1])::uuid, array['titular', 'administrador']::public.office_role[]));
