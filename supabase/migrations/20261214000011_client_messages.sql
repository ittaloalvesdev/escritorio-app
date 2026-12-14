-- Histórico das mensagens enviadas aos clientes (WhatsApp ou e-mail, abertos pelo próprio advogado).
create table public.client_messages (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices (id) on delete cascade,
  client_id uuid not null,
  case_id uuid,
  kind text not null check (kind in ('atualizacao', 'comemorativa', 'aniversario', 'outro')),
  occasion text check (char_length(occasion) <= 60),
  channel text not null check (channel in ('whatsapp', 'email')),
  body text not null check (char_length(body) between 1 and 4000),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (client_id, office_id) references public.clients (id, office_id) on delete cascade,
  foreign key (case_id, office_id) references public.cases (id, office_id) on delete set null (case_id)
);
create index client_messages_office_idx on public.client_messages (office_id, created_at desc);
create index client_messages_client_idx on public.client_messages (client_id, created_at desc);
alter table public.client_messages enable row level security;
create policy client_messages_select on public.client_messages for select to authenticated using (public.is_member(office_id));
create policy client_messages_insert on public.client_messages for insert to authenticated with check (public.can_write(office_id) and created_by = (select auth.uid()));
revoke all on public.client_messages from anon, authenticated;
grant select, insert on public.client_messages to authenticated;
