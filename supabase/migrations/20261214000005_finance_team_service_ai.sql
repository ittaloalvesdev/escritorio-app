-- =====================================================================
-- Etapas 5 a 7 — Contratos, financeiro, atendimento e uso do assistente.
-- Financeiro: titular, administrador e financeiro gravam; advogado lê;
-- estagiário não vê.
-- =====================================================================

create type public.contract_status as enum ('ativo', 'encerrado', 'cancelado');
create type public.fee_type as enum ('fixo', 'exito', 'mensal', 'misto');
create type public.tx_kind as enum ('receita', 'despesa');
create type public.lead_status as enum ('novo', 'em_contato', 'proposta', 'convertido', 'perdido');
create type public.lead_channel as enum ('whatsapp', 'telefone', 'presencial', 'instagram', 'indicacao', 'site', 'outro');

create or replace function public.can_see_finance(p_office uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.has_role(p_office, array['titular', 'administrador', 'financeiro', 'advogado']::public.office_role[])
$$;
create or replace function public.can_edit_finance(p_office uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.has_role(p_office, array['titular', 'administrador', 'financeiro']::public.office_role[])
$$;

-- Exclusão suave no financeiro segue o papel financeiro (não o de cadastro).
create or replace function public.guard_finance_row()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.office_id is distinct from old.office_id then
    raise exception 'Não é possível mover registros entre escritórios.' using errcode = '42501';
  end if;
  return new;
end $$;

-- ---------- Contratos ---------------------------------------------------
create table public.contracts (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices (id) on delete cascade,
  client_id uuid not null,
  case_id uuid,
  title text not null check (char_length(trim(title)) between 2 and 200),
  fee_type public.fee_type not null default 'fixo',
  total_cents bigint check (total_cents is null or total_cents >= 0),
  success_percent numeric(5,2) check (success_percent is null or success_percent between 0 and 100),
  starts_on date,
  ends_on date,
  status public.contract_status not null default 'ativo',
  document_id uuid references public.documents (id) on delete set null,
  notes text check (char_length(notes) <= 5000),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, office_id),
  foreign key (client_id, office_id) references public.clients (id, office_id) on delete cascade,
  foreign key (case_id, office_id) references public.cases (id, office_id) on delete set null (case_id)
);
create index contracts_office_idx on public.contracts (office_id, status) where deleted_at is null;

-- ---------- Lançamentos financeiros ------------------------------------
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices (id) on delete cascade,
  kind public.tx_kind not null,
  description text not null check (char_length(trim(description)) between 2 and 200),
  category text check (char_length(category) <= 60),
  amount_cents bigint not null check (amount_cents > 0),
  due_date date not null,
  paid_on date,
  method text check (char_length(method) <= 40),
  client_id uuid,
  case_id uuid,
  contract_id uuid,
  installment smallint,
  installments smallint,
  notes text check (char_length(notes) <= 2000),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (client_id, office_id) references public.clients (id, office_id) on delete set null (client_id),
  foreign key (case_id, office_id) references public.cases (id, office_id) on delete set null (case_id),
  foreign key (contract_id, office_id) references public.contracts (id, office_id) on delete cascade
);
create index transactions_office_due_idx on public.transactions (office_id, due_date) where deleted_at is null;

-- ---------- Atendimento (novos contatos) --------------------------------
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 160),
  phone text check (phone is null or phone ~ '^\d{10,13}$'),
  email text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  channel public.lead_channel not null default 'whatsapp',
  subject text check (char_length(subject) <= 300),
  status public.lead_status not null default 'novo',
  notes text check (char_length(notes) <= 5000),
  assignee_id uuid references public.profiles (id) on delete set null,
  client_id uuid,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (client_id, office_id) references public.clients (id, office_id) on delete set null (client_id)
);
create index leads_office_status_idx on public.leads (office_id, status) where deleted_at is null;

-- ---------- Uso do assistente (registro, sem o conteúdo) -----------------
create table public.ai_usage (
  id bigint generated always as identity primary key,
  office_id uuid not null references public.offices (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete set null,
  case_id uuid,
  action text not null check (char_length(action) <= 40),
  input_tokens int,
  output_tokens int,
  created_at timestamptz not null default now()
);

-- ---------- Gatilhos ----------------------------------------------------
create trigger contracts_touch before update on public.contracts for each row execute function public.touch_updated_at();
create trigger contracts_guard before update on public.contracts for each row execute function public.guard_finance_row();
create trigger contracts_author before insert on public.contracts for each row execute function public.set_created_by();
create trigger contracts_audit after insert or update or delete on public.contracts for each row execute function public.audit_row();
create trigger transactions_touch before update on public.transactions for each row execute function public.touch_updated_at();
create trigger transactions_guard before update on public.transactions for each row execute function public.guard_finance_row();
create trigger transactions_author before insert on public.transactions for each row execute function public.set_created_by();
create trigger transactions_audit after insert or update or delete on public.transactions for each row execute function public.audit_row();
create trigger leads_touch before update on public.leads for each row execute function public.touch_updated_at();
create trigger leads_guard before update on public.leads for each row execute function public.guard_tenant_row();
create trigger leads_author before insert on public.leads for each row execute function public.set_created_by();

-- ---------- RLS ---------------------------------------------------------
alter table public.contracts enable row level security;
alter table public.transactions enable row level security;
alter table public.leads enable row level security;
alter table public.ai_usage enable row level security;

create policy contracts_select on public.contracts for select to authenticated using (public.can_see_finance(office_id));
create policy contracts_insert on public.contracts for insert to authenticated with check (public.can_edit_finance(office_id));
create policy contracts_update on public.contracts for update to authenticated using (public.can_edit_finance(office_id)) with check (public.can_edit_finance(office_id));

create policy transactions_select on public.transactions for select to authenticated using (public.can_see_finance(office_id));
create policy transactions_insert on public.transactions for insert to authenticated with check (public.can_edit_finance(office_id));
create policy transactions_update on public.transactions for update to authenticated using (public.can_edit_finance(office_id)) with check (public.can_edit_finance(office_id));

create policy leads_select on public.leads for select to authenticated using (public.is_member(office_id));
create policy leads_insert on public.leads for insert to authenticated with check (public.can_write(office_id));
create policy leads_update on public.leads for update to authenticated using (public.can_write(office_id)) with check (public.can_write(office_id));

create policy ai_usage_select on public.ai_usage for select to authenticated
  using (public.has_role(office_id, array['titular', 'administrador']::public.office_role[]));
create policy ai_usage_insert on public.ai_usage for insert to authenticated with check (public.is_member(office_id) and user_id = auth.uid());

revoke all on public.contracts, public.transactions, public.leads, public.ai_usage from anon, authenticated;
grant select, insert on public.contracts, public.transactions, public.leads, public.ai_usage to authenticated;
grant update (client_id, case_id, title, fee_type, total_cents, success_percent, starts_on, ends_on, status, document_id, notes, deleted_at)
  on public.contracts to authenticated;
grant update (kind, description, category, amount_cents, due_date, paid_on, method, client_id, case_id, contract_id, installment, installments, notes, deleted_at)
  on public.transactions to authenticated;
grant update (name, phone, email, channel, subject, status, notes, assignee_id, client_id, deleted_at) on public.leads to authenticated;
grant execute on function public.can_see_finance(uuid), public.can_edit_finance(uuid) to authenticated;
revoke execute on function public.guard_finance_row() from public, anon, authenticated;
