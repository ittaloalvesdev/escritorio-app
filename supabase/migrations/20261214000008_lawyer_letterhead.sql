-- Papel timbrado de cada advogado(a) e margens dos timbrados.
alter table public.profiles
  add column letterhead_path text check (char_length(letterhead_path) <= 300),
  add column letterhead_margins jsonb;
grant update (letterhead_path, letterhead_margins) on public.profiles to authenticated;

alter table public.offices add column letterhead_margins jsonb;
grant update (letterhead_margins) on public.offices to authenticated;

-- Arquivos pessoais: pasta = id do usuário. Só o dono grava; colegas de escritório leem
-- (para gerar documentos assinados por essa pessoa).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('user-assets', 'user-assets', false, 5242880, array['image/png', 'image/jpeg'])
on conflict (id) do nothing;

create policy user_assets_select on storage.objects for select to authenticated
  using (bucket_id = 'user-assets' and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or public.shares_office(((storage.foldername(name))[1])::uuid)));
create policy user_assets_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'user-assets' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy user_assets_update on storage.objects for update to authenticated
  using (bucket_id = 'user-assets' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy user_assets_delete on storage.objects for delete to authenticated
  using (bucket_id = 'user-assets' and (storage.foldername(name))[1] = (select auth.uid())::text);
