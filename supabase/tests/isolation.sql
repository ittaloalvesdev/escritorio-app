-- Testes de isolamento entre escritórios. Cada bloco falha com exceção
-- se uma regra for quebrada. Rodar: ver supabase/tests/run.sh
\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned
set client_min_messages = notice;

-- Usuários de teste
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'a@teste.dev', '{"full_name":"Ana Titular"}'),
  ('00000000-0000-0000-0000-00000000000b', 'b@teste.dev', '{"full_name":"Bruno Titular"}'),
  ('00000000-0000-0000-0000-00000000000c', 'c@teste.dev', '{"full_name":"Carla Convidada"}'),
  ('00000000-0000-0000-0000-00000000000d', 'd@teste.dev', '{}');

create or replace function pg_temp.as_user(p uuid, p_email text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'email', p_email, 'role', 'authenticated')::text, false);
  execute 'set role authenticated';
end $$;

create or replace function pg_temp.expect_error(p_sql text, p_label text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    raise notice 'ok (bloqueado): %', p_label;
    return;
  end;
  raise exception 'FALHA: deveria ter sido bloqueado: %', p_label;
end $$;

create or replace function pg_temp.expect_count(p_sql text, p_n int, p_label text) returns void language plpgsql as $$
declare v int;
begin
  execute 'select count(*) from (' || p_sql || ') q' into v;
  if v <> p_n then raise exception 'FALHA: % (esperado %, veio %)', p_label, p_n, v; end if;
  raise notice 'ok: %', p_label;
end $$;

-- 1) Perfis criados pelo gatilho
do $$ begin
  if (select count(*) from public.profiles) <> 4 then raise exception 'FALHA: perfis não criados'; end if;
  if (select full_name from public.profiles where id = '00000000-0000-0000-0000-00000000000a') <> 'Ana Titular' then raise exception 'FALHA: nome do perfil'; end if;
end $$;

-- 1b) Código de acesso: sem código não cria escritório; Ana é administradora da plataforma
insert into public.platform_admins (user_id) values ('00000000-0000-0000-0000-00000000000a');
update public.profiles set access_granted_at = now() where id = '00000000-0000-0000-0000-00000000000a';
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b', 'b@teste.dev');
select pg_temp.expect_error($$select public.create_office('Sem código', 'sem-codigo')$$, 'criar escritório sem código de acesso');
select pg_temp.expect_error($$select * from public.admin_users()$$, 'quem não é administrador ver usuários');
select pg_temp.expect_error($$select public.admin_create_codes(1, 1, 30, 'x')$$, 'quem não é administrador gerar código');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a', 'a@teste.dev');
select code as acode from public.admin_create_codes(1, 1, 30, 'Cliente teste') as code \gset
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b', 'b@teste.dev');
select public.redeem_access_code(:'acode');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c', 'c@teste.dev');
select pg_temp.expect_error($$select public.redeem_access_code('$$ || :'acode' || $$')$$, 'reusar código de uso único');
reset role;

-- 2) Ana cria o escritório A; Bruno cria o B
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a', 'a@teste.dev');
select public.create_office('Escritório A', 'escritorio-a') as office_a \gset
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b', 'b@teste.dev');
select public.create_office('Escritório B', 'escritorio-b') as office_b \gset
reset role;

-- 3) Ana só enxerga o A
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a', 'a@teste.dev');
select pg_temp.expect_count('select * from public.offices', 1, 'Ana vê só 1 escritório');
select pg_temp.expect_count($$select * from public.offices where slug = 'escritorio-b'$$, 0, 'Ana não vê o escritório B');
select pg_temp.expect_count($$select * from public.office_members where office_id = '$$ || :'office_b' || $$'$$, 0, 'Ana não vê membros do B');
select pg_temp.expect_count($$select * from public.profiles$$, 1, 'Ana vê só o próprio perfil');
select pg_temp.expect_count($$select * from public.audit_log$$, 2, 'Ana vê só a auditoria do A');

-- 4) Ana não altera nem se infiltra no B
update public.offices set name = 'Invadido' where id = :'office_b';
reset role;
do $$ begin if exists (select 1 from public.offices where name = 'Invadido') then raise exception 'FALHA: Ana alterou o escritório B'; end if; end $$;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a', 'a@teste.dev');
select pg_temp.expect_error($$insert into public.office_members (office_id, user_id, role) values ('$$ || :'office_b' || $$', '00000000-0000-0000-0000-00000000000a', 'titular')$$, 'Ana se adicionar ao B');
select pg_temp.expect_error($$insert into public.offices (name, slug) values ('Direto', 'direto')$$, 'criar escritório sem a função');
select pg_temp.expect_error($$select public.create_invitation('$$ || :'office_b' || $$', 'x@teste.dev', 'advogado')$$, 'Ana convidar para o B');
select pg_temp.expect_error($$update public.offices set created_by = '00000000-0000-0000-0000-00000000000b' where slug = 'escritorio-a'$$, 'alterar coluna protegida created_by');
select pg_temp.expect_error($$select public.create_office('Reservado', 'onboarding')$$, 'endereço reservado');

-- 5) Storage: Ana envia logo no A, não no B, e não lê o do B
insert into storage.objects (bucket_id, name) values ('office-assets', :'office_a' || '/logo.png');
select pg_temp.expect_error($$insert into storage.objects (bucket_id, name) values ('office-assets', '$$ || :'office_b' || $$/logo.png')$$, 'Ana enviar arquivo no B');
reset role;
insert into storage.objects (bucket_id, name) values ('office-assets', :'office_b' || '/logo-b.png');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a', 'a@teste.dev');
select pg_temp.expect_count($$select * from storage.objects$$, 1, 'Ana vê só o arquivo do A');

-- 6) Convite: Ana convida Carla como advogada
select public.create_invitation(:'office_a', 'C@teste.dev', 'advogado') as token \gset
select pg_temp.expect_error($$select public.create_invitation('$$ || :'office_a' || $$', 'z@teste.dev', 'titular')$$, 'convite como titular');
reset role;

-- Dani (outro e-mail) não pode usar o convite da Carla
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d', 'd@teste.dev');
select pg_temp.expect_error($$select public.accept_invitation('$$ || :'token' || $$')$$, 'convite usado por outro e-mail');
select pg_temp.expect_count($$select * from public.get_invitation('$$ || :'token' || $$')$$, 1, 'quem tem o link vê de qual escritório é');
reset role;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000c', 'c@teste.dev');
select pg_temp.expect_count('select * from public.offices', 0, 'Carla não vê nada antes de aceitar');
select public.accept_invitation(:'token') as slug \gset
do $$ begin if current_setting('vars.x', true) is not null then null; end if; end $$;
select pg_temp.expect_count('select * from public.offices', 1, 'Carla vê o A depois de aceitar');
select pg_temp.expect_count('select * from public.profiles', 2, 'Carla vê o próprio perfil e o da Ana');
select pg_temp.expect_error($$select public.accept_invitation('$$ || :'token' || $$')$$, 'convite reutilizado');
-- Advogada não edita o escritório nem promove a si mesma
update public.offices set name = 'Mudado pela Carla' where slug = 'escritorio-a';
update public.office_members set role = 'titular' where user_id = '00000000-0000-0000-0000-00000000000c';
select pg_temp.expect_count($$select * from public.invitations$$, 0, 'advogada não vê convites');
select pg_temp.expect_count($$select * from public.audit_log$$, 0, 'advogada não vê auditoria');
select pg_temp.expect_error($$insert into storage.objects (bucket_id, name) values ('office-assets', '$$ || :'office_a' || $$/x.png')$$, 'advogada trocar logotipo');
reset role;
do $$ begin if exists (select 1 from public.offices where name = 'Mudado pela Carla') then raise exception 'FALHA: advogada alterou o escritório'; end if; end $$;
do $$ begin if exists (select 1 from public.office_members where user_id = '00000000-0000-0000-0000-00000000000c' and role = 'titular') then raise exception 'FALHA: advogada virou titular'; end if; end $$;

-- 7) O escritório nunca fica sem titular
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a', 'a@teste.dev');
select pg_temp.expect_error($$update public.office_members set role = 'advogado' where user_id = '00000000-0000-0000-0000-00000000000a'$$, 'único titular deixar de ser titular');
select pg_temp.expect_error($$update public.office_members set active = false where user_id = '00000000-0000-0000-0000-00000000000a'$$, 'único titular se desativar');
-- Titular pode mudar o papel da Carla
update public.office_members set role = 'estagiario' where user_id = '00000000-0000-0000-0000-00000000000c';
select pg_temp.expect_count($$select * from public.office_members where role = 'estagiario'$$, 1, 'titular altera papel de membro');
-- Tema salvo na conta
update public.profiles set theme_mode = 'dark' where id = '00000000-0000-0000-0000-00000000000a';
select pg_temp.expect_count($$select * from public.profiles where theme_mode = 'dark'$$, 1, 'preferência de tema salva no perfil');
-- Não altera perfil alheio
update public.profiles set full_name = 'Hack' where id = '00000000-0000-0000-0000-00000000000c';
reset role;
do $$ begin if exists (select 1 from public.profiles where full_name = 'Hack') then raise exception 'FALHA: alterou perfil alheio'; end if; end $$;

-- 8) Anônimo não lê nada
set role anon;
select pg_temp.expect_error('select * from public.offices', 'anônimo ler escritórios');
select pg_temp.expect_error($$select public.create_office('X', 'xx-anon')$$, 'anônimo criar escritório');
reset role;


-- 8b) Etapa 3: clientes, processos e documentos
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a', 'a@teste.dev');
insert into public.clients (office_id, name, document) values (:'office_a', 'Cliente do A', '52998224725') returning id as client_a \gset
insert into public.cases (office_id, client_id, title, number) values (:'office_a', :'client_a', 'Inventário', '00012345620268060001') returning id as case_a \gset
insert into public.case_updates (office_id, case_id, description) values (:'office_a', :'case_a', 'Petição inicial protocolada');
insert into public.documents (office_id, client_id, case_id, name, storage_path, size_bytes) values (:'office_a', :'client_a', :'case_a', 'procuracao.pdf', :'office_a' || '/x/procuracao.pdf', 100);
select pg_temp.expect_count($$select * from public.clients where created_by = '00000000-0000-0000-0000-00000000000a'$$, 1, 'autor preenchido pelo banco');
select pg_temp.expect_count($$select * from public.search_office('$$ || :'office_a' || $$', 'invent')$$, 1, 'busca encontra o processo');
select pg_temp.expect_count($$select * from public.search_office('$$ || :'office_a' || $$', '529.982')$$, 1, 'busca por CPF');
-- Ana não grava no escritório B nem liga processo a cliente de outro escritório
select pg_temp.expect_error($$insert into public.clients (office_id, name) values ('$$ || :'office_b' || $$', 'Intruso')$$, 'cliente no escritório alheio');
reset role;
insert into public.clients (office_id, name) values (:'office_b', 'Cliente do B') returning id as client_b \gset
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a', 'a@teste.dev');
select pg_temp.expect_error($$insert into public.cases (office_id, client_id, title) values ('$$ || :'office_a' || $$', '$$ || :'client_b' || $$', 'Cruzado')$$, 'processo com cliente de outro escritório');
select pg_temp.expect_error($$update public.clients set office_id = '$$ || :'office_b' || $$' where id = '$$ || :'client_a' || $$'$$, 'mover cliente de escritório');
select pg_temp.expect_error($$insert into public.documents (office_id, name, storage_path, size_bytes) values ('$$ || :'office_a' || $$', 'x', '$$ || :'office_b' || $$/x.pdf', 1)$$, 'documento apontando para pasta de outro escritório');
select pg_temp.expect_count($$select * from public.clients$$, 1, 'Ana vê só os clientes do A');
select pg_temp.expect_count($$select * from public.search_office('$$ || :'office_b' || $$', 'cliente')$$, 0, 'busca no escritório alheio não traz nada');
reset role;
-- Carla (estagiária) cadastra, mas não exclui
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c', 'c@teste.dev');
insert into public.clients (office_id, name) values (:'office_a', 'Cliente da Carla');
select pg_temp.expect_error($$update public.clients set deleted_at = now() where id = '$$ || :'client_a' || $$'$$, 'estagiária excluir cliente');
select pg_temp.expect_count($$select * from public.cases$$, 1, 'estagiária vê processos do escritório');
reset role;
-- Arquivos no Storage
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c', 'c@teste.dev');
insert into storage.objects (bucket_id, name) values ('office-files', :'office_a' || '/x/peticao.pdf');
select pg_temp.expect_error($$insert into storage.objects (bucket_id, name) values ('office-files', '$$ || :'office_b' || $$/x/a.pdf')$$, 'arquivo na pasta de outro escritório');
reset role;
-- Titular exclui (suave) e o cliente some da busca
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a', 'a@teste.dev');
update public.clients set deleted_at = now() where name = 'Cliente da Carla';
select pg_temp.expect_count($$select * from public.search_office('$$ || :'office_a' || $$', 'carla')$$, 0, 'excluído some da busca');
reset role;

-- 8c) Etapa 4: agenda, prazos, tarefas e link do calendário
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a', 'a@teste.dev');
insert into public.events (office_id, title, starts_at, case_id) values (:'office_a', 'Audiência de conciliação', now() + interval '2 days', :'case_a');
insert into public.deadlines (office_id, case_id, title, due_date, days, start_date) values (:'office_a', :'case_a', 'Contestação', current_date + 10, 15, current_date);
insert into public.tasks (office_id, title) values (:'office_a', 'Ligar para a cliente');
select pg_temp.expect_error($$insert into public.events (office_id, title, starts_at) values ('$$ || :'office_b' || $$', 'Intruso', now())$$, 'compromisso no escritório alheio');
select pg_temp.expect_error($$insert into public.deadlines (office_id, case_id, title, due_date) values ('$$ || :'office_b' || $$', '$$ || :'case_a' || $$', 'Cruzado', current_date)$$, 'prazo ligado a processo de outro escritório');
select public.create_calendar_token() as cal_token \gset
reset role;
-- Bruno também tem compromisso no escritório B: não pode aparecer no calendário da Ana
insert into public.events (office_id, title, starts_at) values (:'office_b', 'Compromisso do B', now() + interval '1 day');
set role anon;
select pg_temp.expect_count($$select * from public.calendar_feed('$$ || :'cal_token' || $$')$$, 2, 'calendário da Ana traz o compromisso e o prazo dela');
select pg_temp.expect_count($$select * from public.calendar_feed('$$ || :'cal_token' || $$') where title like '%B'$$, 0, 'calendário não traz o escritório alheio');
select pg_temp.expect_count($$select * from public.calendar_feed('0000000000000000000000000000000000000000000000000000000000000000')$$, 0, 'link inválido não traz nada');
select pg_temp.expect_error($$select * from public.events$$, 'anônimo ler a agenda direto');
reset role;
-- Gerar novo link invalida o antigo
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a', 'a@teste.dev');
select public.create_calendar_token() as cal_token2 \gset
reset role;
set role anon;
select pg_temp.expect_count($$select * from public.calendar_feed('$$ || :'cal_token' || $$')$$, 0, 'link antigo para de funcionar');
reset role;
-- Estagiária marca prazo como cumprido, mas não exclui
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c', 'c@teste.dev');
update public.deadlines set status = 'cumprido', done_at = now() where title = 'Contestação';
select pg_temp.expect_count($$select * from public.deadlines where status = 'cumprido'$$, 1, 'estagiária marca prazo cumprido');
select pg_temp.expect_error($$update public.deadlines set deleted_at = now() where title = 'Contestação'$$, 'estagiária excluir prazo');
select pg_temp.expect_error($$insert into public.office_holidays (office_id, date, name) values ('$$ || :'office_a' || $$', current_date, 'Feriado')$$, 'estagiária cadastrar feriado');
reset role;

-- 8d) Etapas 5 a 7: financeiro, contratos e atendimento
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a', 'a@teste.dev');
insert into public.contracts (office_id, client_id, title, total_cents) values (:'office_a', :'client_a', 'Honorários do inventário', 500000) returning id as contract_a \gset
insert into public.transactions (office_id, kind, description, amount_cents, due_date, contract_id, client_id) values (:'office_a', 'receita', 'Parcela 1/2', 250000, current_date, :'contract_a', :'client_a');
insert into public.leads (office_id, name, channel) values (:'office_a', 'Contato novo', 'whatsapp');
select pg_temp.expect_count('select * from public.transactions', 1, 'titular vê o financeiro');
select pg_temp.expect_error($$insert into public.transactions (office_id, kind, description, amount_cents, due_date) values ('$$ || :'office_b' || $$', 'despesa', 'Intruso', 100, current_date)$$, 'lançamento no escritório alheio');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c', 'c@teste.dev');
select pg_temp.expect_count('select * from public.transactions', 0, 'estagiária não vê o financeiro');
select pg_temp.expect_count('select * from public.contracts', 0, 'estagiária não vê contratos');
select pg_temp.expect_error($$insert into public.transactions (office_id, kind, description, amount_cents, due_date) values ('$$ || :'office_a' || $$', 'despesa', 'Teste', 100, current_date)$$, 'estagiária lançar no financeiro');
select pg_temp.expect_count('select * from public.leads', 1, 'estagiária vê o atendimento');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b', 'b@teste.dev');
select pg_temp.expect_count('select * from public.transactions', 0, 'outro escritório não vê o financeiro do A');
select pg_temp.expect_count('select * from public.leads', 0, 'outro escritório não vê o atendimento do A');
reset role;

-- 8e) DataJud: andamentos automáticos sem duplicar
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c', 'c@teste.dev');
insert into public.case_updates (office_id, case_id, description, source, external_key) values (:'office_a', :'case_a', 'Distribuído', 'datajud', 'G1|26|x')
  on conflict (case_id, external_key) do nothing;
insert into public.case_updates (office_id, case_id, description, source, external_key) values (:'office_a', :'case_a', 'Distribuído', 'datajud', 'G1|26|x')
  on conflict (case_id, external_key) do nothing;
select pg_temp.expect_count($$select * from public.case_updates where source = 'datajud'$$, 1, 'andamento do DataJud não duplica');
update public.cases set datajud_synced_at = now() where id = :'case_a';
select pg_temp.expect_count('select * from public.cases where datajud_synced_at is not null', 1, 'estagiária registra consulta ao DataJud');
select pg_temp.expect_error($$insert into public.case_updates (office_id, case_id, description, source) values ('$$ || :'office_a' || $$', '$$ || :'case_a' || $$', 'X y', 'pje')$$, 'origem inválida');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b', 'b@teste.dev');
select pg_temp.expect_count($$select * from public.case_updates where source = 'datajud'$$, 0, 'outro escritório não vê andamentos do A');
reset role;

-- 8f) Timbrado pessoal: só o dono grava; colegas do escritório leem; outros não
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a', 'a@teste.dev');
insert into storage.objects (bucket_id, name) values ('user-assets', '00000000-0000-0000-0000-00000000000a/timbrado.png');
select pg_temp.expect_error($$insert into storage.objects (bucket_id, name) values ('user-assets', '00000000-0000-0000-0000-00000000000c/timbrado.png')$$, 'gravar timbrado na pasta de outra pessoa');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c', 'c@teste.dev');
select pg_temp.expect_count($$select * from storage.objects where bucket_id = 'user-assets'$$, 1, 'colega do escritório lê o timbrado');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b', 'b@teste.dev');
select pg_temp.expect_count($$select * from storage.objects where bucket_id = 'user-assets'$$, 0, 'outro escritório não lê o timbrado');
reset role;

-- 8g) Conversa da equipe: só membros leem; ninguém escreve em nome de outro nem edita mensagem alheia
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a', 'a@teste.dev');
insert into public.team_messages (office_id, body) values (:'office_a', 'Bom dia, equipe!');
insert into public.team_messages (office_id, case_id, body) values (:'office_a', :'case_a', 'Comentário no processo');
select pg_temp.expect_error($$insert into public.team_messages (office_id, author_id, body) values ('$$ || :'office_a' || $$', '00000000-0000-0000-0000-00000000000c', 'falso')$$, 'escrever em nome de outra pessoa');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c', 'c@teste.dev');
select pg_temp.expect_count('select * from public.team_messages', 2, 'colega lê a conversa');
update public.team_messages set body = 'alterado' where body = 'Bom dia, equipe!';
select pg_temp.expect_count($$select * from public.team_messages where body = 'alterado'$$, 0, 'colega não edita mensagem alheia');
insert into public.chat_reads (office_id) values (:'office_a');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b', 'b@teste.dev');
select pg_temp.expect_count('select * from public.team_messages', 0, 'outro escritório não lê a conversa');
select pg_temp.expect_count('select * from public.chat_reads', 0, 'leituras são pessoais');
select pg_temp.expect_error($$insert into public.team_messages (office_id, body) values ('$$ || :'office_a' || $$', 'intruso')$$, 'escrever na conversa de outro escritório');
reset role;

-- 8h) Parcerias: A convida B, compartilha um processo; B só lê aquele processo; ao encerrar, perde o acesso
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a', 'a@teste.dev');
select public.create_partnership_invite(:'office_a', 'b@teste.dev', 'Parceria em inventários') as ptoken \gset
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c', 'c@teste.dev');
select pg_temp.expect_error($$select public.accept_partnership('$$ || :'ptoken' || $$', '$$ || :'office_a' || $$')$$, 'outra pessoa aceitar o convite de parceria');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b', 'b@teste.dev');
select public.accept_partnership(:'ptoken', :'office_b') as pid \gset
select pg_temp.expect_count($$select * from public.cases where id = '$$ || :'case_a' || $$'$$, 0, 'antes de compartilhar, B não vê o processo de A');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c', 'c@teste.dev');
select pg_temp.expect_error($$select public.share_case('$$ || :'case_a' || $$', '$$ || :'pid' || $$', 50, false)$$, 'estagiária compartilhar processo');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a', 'a@teste.dev');
select public.share_case(:'case_a', :'pid', 50, false) as share_id \gset
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b', 'b@teste.dev');
select pg_temp.expect_count($$select * from public.cases where id = '$$ || :'case_a' || $$'$$, 1, 'parceiro vê o processo compartilhado');
select pg_temp.expect_count($$select * from public.case_updates where case_id = '$$ || :'case_a' || $$'$$, 2, 'parceiro vê os andamentos do processo');
select pg_temp.expect_count($$select * from public.clients where office_id = '$$ || :'office_a' || $$'$$, 0, 'parceiro não vê os clientes');
select pg_temp.expect_count($$select * from public.documents where case_id = '$$ || :'case_a' || $$'$$, 0, 'parceiro não vê documentos sem liberação');
select pg_temp.expect_count('select * from public.transactions', 0, 'parceiro não vê o financeiro');
update public.cases set title = 'invadido' where id = :'case_a';
select pg_temp.expect_count($$select * from public.cases where title = 'invadido'$$, 0, 'parceiro não altera o processo');
insert into public.partner_comments (case_id, author_name, author_office_name, body) values (:'case_a', 'B', 'Escritório B', 'Podemos dividir a audiência?');
select pg_temp.expect_count($$select * from public.shared_with_me('$$ || :'office_b' || $$')$$, 1, 'aba de parcerias lista o processo');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a', 'a@teste.dev');
select public.share_case(:'case_a', :'pid', 50, true);
select pg_temp.expect_count('select * from public.partner_comments', 1, 'dono vê o comentário do parceiro');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b', 'b@teste.dev');
select pg_temp.expect_count($$select * from public.documents where case_id = '$$ || :'case_a' || $$'$$, 1, 'parceiro vê documentos liberados');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a', 'a@teste.dev');
select public.end_partnership(:'pid');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b', 'b@teste.dev');
select pg_temp.expect_count($$select * from public.cases where id = '$$ || :'case_a' || $$'$$, 0, 'ao encerrar, parceiro perde o acesso');
select pg_temp.expect_error($$insert into public.partner_comments (case_id, author_name, author_office_name, body) values ('$$ || :'case_a' || $$', 'B', 'B', 'oi')$$, 'comentar depois de encerrada');
reset role;

-- 8i) Suspensão: escritório suspenso fica sem acesso até reativar
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a', 'a@teste.dev');
select public.admin_set_suspended(:'office_a', true);
select pg_temp.expect_count('select * from public.clients', 0, 'escritório suspenso fica sem acesso');
select public.admin_set_suspended(:'office_a', false);
select pg_temp.expect_count('select * from public.clients', 2, 'reativado volta ao normal');
reset role;

-- 9) Apagar um escritório (painel do Supabase) funciona em cascata
delete from public.offices where slug = 'escritorio-b';
do $$ begin if exists (select 1 from public.office_members where office_id not in (select id from public.offices)) then raise exception 'FALHA: cascata'; end if; end $$;

\echo 'TODOS OS TESTES DE ISOLAMENTO PASSARAM'
