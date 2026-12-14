-- Endereços que não podem virar escritório (rotas do sistema).
create or replace function public.reserved_slug(p_slug text)
returns boolean language sql immutable set search_path = '' as $$
  select p_slug = any (array['entrar','sair','criar-conta','recuperar-senha','redefinir-senha','onboarding','convite','auth','api','admin','app',
    'configuracoes','ajuda','suporte','termos','privacidade','parceria','parcerias','demonstracao','planos','precos','sobre','contato','blog'])
$$;
