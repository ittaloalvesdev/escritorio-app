# Escritório — plataforma de gestão jurídica

Etapas 1 e 2 de 7: sistema de design, login, cadastro do escritório e isolamento entre escritórios.

## O que já funciona

- Três temas com os mesmos tokens: padrão (azul do briefing), **Jossylene Alves** (azul-ardósia #2B3E51) e **Ittalo Alves** (marinho #092052 sobre bege #F8F0E5), cada um em modo claro, escuro e automático (segue o sistema). A escolha fica salva no navegador; na Etapa 2 passa a ficar na conta.
- Barra lateral com os 14 módulos, recolhível (botão ou ⌘\\), lembrando a posição.
- Cabeçalho com busca global (⌘K), menu **Novo**, notificações, ajuda com atalhos e menu do perfil (aparência e troca de escritório).
- No celular e no tablet: abas fixas embaixo e a folha "Mais" com todos os módulos.
- Visão geral com saudação e data no fuso de quem usa, calendário do mês e estados vazios. Não há dados de exemplo: os números aparecem quando os módulos existirem.
- Configurações → Aparência e Sistema de design (cores, tipografia, botões, campos, avisos, confirmação, carregamento e estado vazio).
- Módulos das próximas etapas abrem uma página que diz o que farão e em que etapa chegam.
- Animações curtas, desligadas quando o sistema pede menos movimento.

## Etapa 2: o que entrou

- Banco no Supabase com RLS em todas as tabelas (`supabase/migrations`): perfis, escritórios, membros com papéis (titular, administrador, advogado, estagiário, financeiro), convites, catálogo de áreas e registro de auditoria.
- Testes de isolamento entre escritórios (`supabase/tests/isolation.sql`): 28 verificações, todas passando.
- Entrar, criar conta (com confirmação por e-mail), recuperar e redefinir senha.
- Cadastro em 8 passos: conta, dados pessoais, OAB, escritório, logotipo (claro e escuro), áreas de atuação, preferências (tema do escritório, aparência e antecedência dos avisos de prazo) e convites.
- Convites por link (7 dias, só valem para o e-mail indicado; no banco fica só o hash).
- Configurações do escritório para titular e administrador; aparência salva na conta.
- Temas: Azul (padrão), Ardósia e Marinho e bege.

## Etapa 3 e 4: o que entrou

- Clientes (PF/PJ, CEP automático, LGPD), processos (CNJ conferido, partes, andamentos), documentos privados e busca global (⌘K).
- Agenda mensal com compromissos e prazos; link pessoal para assinar no calendário do iPhone, Mac, Google Agenda ou Outlook (`/api/calendario/<token>.ics`), e arquivo .ics por compromisso.
- Prazos com cálculo em dias úteis (CPC, arts. 219, 220 e 224): feriados nacionais, recesso de 20/12 a 20/01 e feriados locais cadastrados em Configurações. O vencimento pode ser ajustado à mão.
- Tarefas em quadro (A fazer, Fazendo, Feita) e avisos no sino.

## Configurar o Supabase

1. Crie o projeto na região **South America (São Paulo)**.
2. Rode os arquivos de `supabase/migrations` no SQL Editor, em ordem.
3. Em Authentication → URL Configuration: Site URL = endereço do site; em Redirect URLs, adicione `<endereço>/auth/callback`.
4. Copie `.env.example` para `.env.local` e preencha URL e chave pública (Project Settings → API).

## Testar o isolamento (opcional, precisa de PostgreSQL)

```bash
PGHOST=... PGUSER=postgres ./supabase/tests/run.sh
```

## Publicar na internet (Vercel, sem GitHub)

No Terminal do Mac, dentro desta pasta:

```bash
npx vercel --prod
```

Na primeira vez ele pede para entrar na conta da Vercel e confirmar o projeto (aceite as opções sugeridas). No fim, mostra o endereço do site. Para publicar uma versão nova, rode o mesmo comando de novo na pasta nova.

Depois da primeira publicação, no Supabase → Authentication → URL Configuration:
- **Site URL:** o endereço que a Vercel mostrou (ex.: https://escritorio-app.vercel.app)
- **Redirect URLs:** adicione `https://escritorio-app.vercel.app/**` e `http://localhost:3000/**`

## Rodar no MacBook

1. Instale o Node.js 22 (LTS) em https://nodejs.org.
2. No Terminal, dentro desta pasta:

```bash
npm install
npm run dev
```

3. Abra http://localhost:3000 no Safari ou Chrome. (A partir da Etapa 2 é preciso o `.env.local` preenchido.)

Para a versão otimizada: `npm run build` e depois `npm start`.

## Estrutura

```
app/                     rotas (escolha do escritório, /[escritorio]/…)
components/ui/           botão, campo, menus, diálogo, dica, controle segmentado
components/feedback/     avisos (toast), confirmação, skeleton, estado vazio
components/shell/        barra lateral, cabeçalho, busca ⌘K, abas do celular
components/theme/        claro/escuro/automático sem "piscar" ao abrir
lib/tenant/              escritório ativo e tema, lidos do banco com RLS
lib/supabase/            clientes do Supabase (servidor e navegador)
modules/                 ações do servidor (login, escritório, conta)
supabase/                migrações, testes de isolamento
proxy.ts                 renova a sessão e protege as áreas internas
lib/navigation/modules.ts os 14 módulos e a etapa de cada um
styles/tokens.css        cores de cada escritório, claro e escuro
public/logos/            monogramas dos dois escritórios
```

## Próxima etapa

Etapa 3: Clientes, Processos e Documentos.

## Etapas 5 a 8

- **Financeiro e Contratos**: lançamentos de receitas e despesas, parcelas geradas a partir do contrato, resumo do mês no início. Quem vê: titular, administrador, advogado e financeiro. A estagiária não vê.
- **Equipe**: papéis, remoção e devolução de acesso, convites.
- **Atendimento**: registro de contatos, link para o WhatsApp e conversão em cliente.
- **Relatórios**: indicadores do ano, impressão em PDF e exportação CSV (`/api/relatorios/<tipo>`, com BOM e `;` para o Excel).
- **Assistente IA**: fica desativado até existir `ANTHROPIC_API_KEY` nas variáveis de ambiente da Vercel. Opcional: `ANTHROPIC_MODEL`.
- **DataJud (CNJ)**: busca os andamentos dos processos públicos pelo número CNJ, sem duplicar. A chave pública do CNJ já vem embutida. Se o CNJ trocar a chave, defina `DATAJUD_API_KEY` na Vercel com a chave nova da wiki do DataJud.

## Documentos, backup e importação

- **Documentos no timbrado** (Contratos, ficha do cliente): contrato de honorários, procuração e declaração de hipossuficiência, preenchidos com o cadastro e gerados em PDF e Word. Os arquivos ficam salvos nos documentos do cliente. O timbrado é a imagem enviada em Configurações → Papel timbrado. Sem ela, os escritórios `jossylene-alves-advocacia` e `ittalo-alves-advocacia` usam o timbrado embutido em `lib/docs/builtin-letterheads.ts`.
- **Backup** (Configurações → Backup): arquivo .zip gerado no navegador, com planilhas CSV, um JSON completo e os arquivos dos documentos. O sino avisa quando o último backup tem mais de 7 dias.
- **Importar pela OAB** (Processos): usa a API pública do DJEN (comunicaapi.pje.jus.br), que só atende IPs do Brasil. Por isso as funções rodam em `gru1` (`vercel.json`).
