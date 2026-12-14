-- Parcerias entre escritórios: convite, compartilhamento processo a processo e comentários entre os dois.
create type public.partnership_status as enum ('pendente', 'ativa', 'encerrada');

create table public.partnerships (
  id uuid primary key default gen_random_uuid(),
  inviter_office_id uuid not null references public.offices (id) on delete cascade,
  partner_office_id uuid references public.offices (id) on delete cascade,
  invited_email text not null check (invited_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  token_hash text not null unique,
  status public.partnership_status not null default 'pendente',
  note text check (char_length(note) <= 500),
  created_by uuid references public.profiles (id) on delete set null,
  accepted_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  accepted_at timestamptz,
  ended_at timestamptz,
  check (partner_office_id is null or partner_office_id <> inviter_office_id)
);
create unique index partnerships_pair_active on public.partnerships (least(inviter_office_id, partner_office_id), greatest(inviter_office_id, partner_office_id)) where status = 'ativa';

create table public.case_shares (
  id uuid primary key default gen_random_uuid(),
  partnership_id uuid not null references public.partnerships (id) on delete cascade,
  case_id uuid not null references public.cases (id) on delete cascade,
  owner_office_id uuid not null references public.offices (id) on delete cascade,
  partner_office_id uuid not null references public.offices (id) on delete cascade,
  fee_split_percent numeric(5,2) check (fee_split_percent between 0 and 100),
  share_documents boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create unique index case_shares_active on public.case_shares (case_id, partner_office_id) where revoked_at is null;
create index case_shares_partner_idx on public.case_shares (partner_office_id) where revoked_at is null;

create table public.partner_comments (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  author_name text not null check (char_length(author_name) <= 120),
  author_office_name text not null check (char_length(author_office_name) <= 120),
  body text not null check (char_length(trim(body)) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index partner_comments_case_idx on public.partner_comments (case_id, created_at);

-- O processo está compartilhado com um escritório do qual a pessoa faz parte?
create or replace function public.shared_case(p_case uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.case_shares s
    join public.partnerships p on p.id = s.partnership_id and p.status = 'ativa'
    where s.case_id = p_case and s.revoked_at is null and public.is_member(s.partner_office_id)
  )
$$;
create or replace function public.shared_case_docs(p_case uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.case_shares s
    join public.partnerships p on p.id = s.partnership_id and p.status = 'ativa'
    where s.case_id = p_case and s.revoked_at is null and s.share_documents and public.is_member(s.partner_office_id)
  )
$$;
-- Quem pode conversar sobre o processo: o escritório dono e o parceiro.
create or replace function public.case_party(p_case uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.cases c where c.id = p_case and public.is_member(c.office_id)) or public.shared_case(p_case)
$$;

-- Leitura dos dados do processo pelo parceiro (só leitura; cliente e financeiro não são compartilhados)
create policy cases_partner_select on public.cases for select to authenticated using (public.shared_case(id));
create policy updates_partner_select on public.case_updates for select to authenticated using (public.shared_case(case_id));
create policy parties_partner_select on public.case_parties for select to authenticated using (public.shared_case(case_id));
create policy deadlines_partner_select on public.deadlines for select to authenticated using (case_id is not null and public.shared_case(case_id));
create policy events_partner_select on public.events for select to authenticated using (case_id is not null and public.shared_case(case_id));
create policy documents_partner_select on public.documents for select to authenticated using (case_id is not null and public.shared_case_docs(case_id));
create policy office_files_partner_select on storage.objects for select to authenticated
  using (bucket_id = 'office-files' and exists (
    select 1 from public.documents d where d.storage_path = storage.objects.name and d.deleted_at is null and d.case_id is not null and public.shared_case_docs(d.case_id)));

alter table public.partnerships enable row level security;
alter table public.case_shares enable row level security;
alter table public.partner_comments enable row level security;
create policy partnerships_select on public.partnerships for select to authenticated
  using (public.is_member(inviter_office_id) or (partner_office_id is not null and public.is_member(partner_office_id)));
create policy case_shares_select on public.case_shares for select to authenticated
  using (public.is_member(owner_office_id) or public.is_member(partner_office_id));
create policy partner_comments_select on public.partner_comments for select to authenticated using (public.case_party(case_id));
create policy partner_comments_insert on public.partner_comments for insert to authenticated
  with check (author_id = (select auth.uid()) and public.case_party(case_id));
revoke all on public.partnerships, public.case_shares, public.partner_comments from anon, authenticated;
grant select on public.partnerships, public.case_shares to authenticated;
grant select, insert on public.partner_comments to authenticated;

-- Nome do escritório parceiro (as regras normais só mostram o próprio escritório).
create or replace function public.my_partnerships(p_office uuid)
returns table (id uuid, status public.partnership_status, invited_email text, other_office_id uuid, other_office_name text, other_office_city text,
  i_invited boolean, created_at timestamptz, accepted_at timestamptz, expires_at timestamptz, note text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.status, p.invited_email,
    case when p.inviter_office_id = p_office then p.partner_office_id else p.inviter_office_id end,
    o.name, o.city, p.inviter_office_id = p_office, p.created_at, p.accepted_at, p.expires_at, p.note
  from public.partnerships p
  left join public.offices o on o.id = case when p.inviter_office_id = p_office then p.partner_office_id else p.inviter_office_id end
  where public.is_member(p_office) and (p.inviter_office_id = p_office or p.partner_office_id = p_office)
  order by p.created_at desc
$$;

create or replace function public.create_partnership_invite(p_office uuid, p_email text, p_note text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_token text := encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text || clock_timestamp()::text, 'UTF8')), 'hex');
begin
  if not public.has_role(p_office, array['titular', 'administrador', 'advogado']::public.office_role[]) then
    raise exception 'Seu papel não permite convidar parceiros.' using errcode = '42501';
  end if;
  insert into public.partnerships (inviter_office_id, invited_email, token_hash, note, created_by)
  values (p_office, lower(trim(p_email)), encode(sha256(convert_to(v_token, 'UTF8')), 'hex'), nullif(trim(p_note), ''), auth.uid());
  return v_token;
end $$;

create or replace function public.get_partnership_invite(p_token text)
returns table (office_name text, office_city text, inviter_name text, email text, note text, expired boolean, used boolean)
language sql stable security definer set search_path = '' as $$
  select o.name, o.city, pr.full_name, p.invited_email, p.note, p.expires_at < now(), p.status <> 'pendente'
  from public.partnerships p
  join public.offices o on o.id = p.inviter_office_id
  left join public.profiles pr on pr.id = p.created_by
  where p.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
$$;

create or replace function public.accept_partnership(p_token text, p_office uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_p public.partnerships;
begin
  if auth.uid() is null then raise exception 'É preciso estar conectado.' using errcode = '42501'; end if;
  if not public.has_role(p_office, array['titular', 'administrador', 'advogado']::public.office_role[]) then
    raise exception 'Escolha um escritório em que você seja titular, administrador ou advogado.' using errcode = '42501';
  end if;
  select * into v_p from public.partnerships where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex') for update;
  if not found then raise exception 'Convite não encontrado.' using errcode = 'P0002'; end if;
  if v_p.status <> 'pendente' then raise exception 'Este convite já foi usado.' using errcode = '23514'; end if;
  if v_p.expires_at < now() then raise exception 'Este convite expirou. Peça um novo.' using errcode = '23514'; end if;
  if v_p.invited_email <> lower(auth.jwt() ->> 'email') then raise exception 'Este convite foi enviado para outro e-mail.' using errcode = '42501'; end if;
  if v_p.inviter_office_id = p_office then raise exception 'Não dá para fazer parceria com o próprio escritório.' using errcode = '23514'; end if;
  if exists (select 1 from public.partnerships x where x.status = 'ativa'
      and ((x.inviter_office_id = v_p.inviter_office_id and x.partner_office_id = p_office) or (x.inviter_office_id = p_office and x.partner_office_id = v_p.inviter_office_id))) then
    raise exception 'Os dois escritórios já são parceiros.' using errcode = '23505';
  end if;
  update public.partnerships set partner_office_id = p_office, status = 'ativa', accepted_by = auth.uid(), accepted_at = now() where id = v_p.id;
  return v_p.id;
end $$;

create or replace function public.end_partnership(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_p public.partnerships;
begin
  select * into v_p from public.partnerships where id = p_id for update;
  if not found or not (public.has_role(v_p.inviter_office_id, array['titular', 'administrador']::public.office_role[])
      or (v_p.partner_office_id is not null and public.has_role(v_p.partner_office_id, array['titular', 'administrador']::public.office_role[]))) then
    raise exception 'Só o titular ou um administrador pode encerrar a parceria.' using errcode = '42501';
  end if;
  update public.partnerships set status = 'encerrada', ended_at = now() where id = p_id;
  update public.case_shares set revoked_at = now() where partnership_id = p_id and revoked_at is null;
end $$;

create or replace function public.share_case(p_case uuid, p_partnership uuid, p_fee numeric, p_docs boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_office uuid; v_p public.partnerships; v_other uuid; v_id uuid;
begin
  select office_id into v_office from public.cases where id = p_case and deleted_at is null;
  if v_office is null or not public.has_role(v_office, array['titular', 'administrador', 'advogado']::public.office_role[]) then
    raise exception 'Seu papel não permite compartilhar este processo.' using errcode = '42501';
  end if;
  select * into v_p from public.partnerships where id = p_partnership and status = 'ativa';
  if not found or v_office not in (v_p.inviter_office_id, v_p.partner_office_id) then raise exception 'Parceria não encontrada.' using errcode = 'P0002'; end if;
  v_other := case when v_p.inviter_office_id = v_office then v_p.partner_office_id else v_p.inviter_office_id end;
  update public.case_shares set fee_split_percent = p_fee, share_documents = p_docs
    where case_id = p_case and partner_office_id = v_other and revoked_at is null returning id into v_id;
  if v_id is null then
    insert into public.case_shares (partnership_id, case_id, owner_office_id, partner_office_id, fee_split_percent, share_documents, created_by)
    values (p_partnership, p_case, v_office, v_other, p_fee, p_docs, auth.uid()) returning id into v_id;
  end if;
  return v_id;
end $$;

create or replace function public.unshare_case(p_share uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.case_shares set revoked_at = now()
  where id = p_share and revoked_at is null
    and (public.has_role(owner_office_id, array['titular', 'administrador', 'advogado']::public.office_role[])
      or public.has_role(partner_office_id, array['titular', 'administrador']::public.office_role[]));
  if not found then raise exception 'Sem permissão.' using errcode = '42501'; end if;
end $$;

-- Processos compartilhados com o escritório (com o nome de quem compartilhou).
create or replace function public.shared_with_me(p_office uuid)
returns table (share_id uuid, case_id uuid, title text, number text, court text, status text, owner_office_name text, fee_split_percent numeric, share_documents boolean, shared_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select s.id, c.id, c.title, c.number, c.court, c.status::text, o.name, s.fee_split_percent, s.share_documents, s.created_at
  from public.case_shares s
  join public.partnerships p on p.id = s.partnership_id and p.status = 'ativa'
  join public.cases c on c.id = s.case_id and c.deleted_at is null
  join public.offices o on o.id = s.owner_office_id
  where s.partner_office_id = p_office and s.revoked_at is null and public.is_member(p_office)
  order by s.created_at desc
$$;

revoke execute on function public.shared_case(uuid), public.shared_case_docs(uuid), public.case_party(uuid),
  public.my_partnerships(uuid), public.create_partnership_invite(uuid, text, text), public.accept_partnership(text, uuid),
  public.end_partnership(uuid), public.share_case(uuid, uuid, numeric, boolean), public.unshare_case(uuid), public.shared_with_me(uuid) from public, anon;
grant execute on function public.shared_case(uuid), public.shared_case_docs(uuid), public.case_party(uuid),
  public.my_partnerships(uuid), public.create_partnership_invite(uuid, text, text), public.accept_partnership(text, uuid),
  public.end_partnership(uuid), public.share_case(uuid, uuid, numeric, boolean), public.unshare_case(uuid), public.shared_with_me(uuid) to authenticated;
grant execute on function public.get_partnership_invite(text) to anon, authenticated;
