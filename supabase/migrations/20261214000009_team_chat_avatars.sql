-- Conversa da equipe, comentários nos processos e foto de perfil.
alter table public.profiles add column avatar_path text check (char_length(avatar_path) <= 300);
grant update (avatar_path) on public.profiles to authenticated;

create table public.team_messages (
  id uuid primary key default gen_random_uuid(),
  office_id uuid not null references public.offices (id) on delete cascade,
  case_id uuid,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 4000),
  task_id uuid references public.tasks (id) on delete set null,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz,
  foreign key (case_id, office_id) references public.cases (id, office_id) on delete cascade
);
create index team_messages_office_idx on public.team_messages (office_id, created_at desc) where case_id is null;
create index team_messages_case_idx on public.team_messages (case_id, created_at desc) where case_id is not null;

alter table public.team_messages enable row level security;
create policy team_messages_select on public.team_messages for select to authenticated using (public.is_member(office_id));
create policy team_messages_insert on public.team_messages for insert to authenticated
  with check (public.is_member(office_id) and author_id = (select auth.uid()));
create policy team_messages_update on public.team_messages for update to authenticated
  using (author_id = (select auth.uid()) and public.is_member(office_id))
  with check (author_id = (select auth.uid()));
revoke all on public.team_messages from anon, authenticated;
grant select, insert on public.team_messages to authenticated;
grant update (body, edited_at, deleted_at, task_id) on public.team_messages to authenticated;

-- Até onde cada pessoa leu a conversa geral (para o aviso de não lidas).
create table public.chat_reads (
  office_id uuid not null references public.offices (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (office_id, user_id)
);
alter table public.chat_reads enable row level security;
create policy chat_reads_own on public.chat_reads for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and public.is_member(office_id));
revoke all on public.chat_reads from anon, authenticated;
grant select, insert, update on public.chat_reads to authenticated;

-- Mensagens em tempo real
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.team_messages;
  end if;
end $$;
