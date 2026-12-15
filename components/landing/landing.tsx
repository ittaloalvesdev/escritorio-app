import Link from "next/link";
import { BellRing, CalendarCheck, CalendarDays, FileText, Handshake, KeyRound, Landmark, Lock, MessageCircle, MessagesSquare, Server, ShieldCheck, Smartphone, Sparkles, Users, Wallet } from "lucide-react";
import { BrandMark, Wordmark } from "@/components/brand";
import { BrandShowcaseWords } from "./words";
import { Reveal } from "./reveal";

const CONTACT = "mailto:contato@nossojuridico.com?subject=Quero%20contratar%20o%20Nosso%20Jur%C3%ADdico";

const FEATURES = [
  { icon: CalendarCheck, title: "Prazos que se contam sozinhos", text: "Dias úteis, feriados nacionais e do escritório e recesso forense, como manda o CPC.", ex: <div className="mt-4 flex items-center gap-3 rounded-2xl bg-[#0b1f3a] p-3 text-white"><span className="grid size-9 place-items-center rounded-full bg-[#e3b866] text-[#0b1f3a]">✓</span><span className="text-[13px]"><span className="block opacity-70">15 dias úteis a partir de 04/12</span><b className="text-[16px]">Vence em 27 de janeiro</b></span></div> },
  { icon: Landmark, title: "Andamentos direto do tribunal", text: "DataJud e Diário de Justiça Eletrônico. Importe seus processos pelo número da OAB.", ex: <div className="mt-4 flex flex-col gap-2">{["Conclusos para decisão · TRF5", "Intimação publicada · TJCE"].map((x, i) => <div key={x} className="flex items-center gap-3 rounded-xl bg-[#f3f6fb] p-2.5 text-[13px]"><span className={`size-2.5 rounded-full ${i ? "bg-[#7c5cff]" : "bg-[#2f6bff]"}`} />{x}<span className="ml-auto text-[11px] text-[#6b7a90]">agora</span></div>)}</div> },
  { icon: FileText, title: "Contratos no seu timbrado", text: "Contrato de honorários, procuração e declaração preenchidos com o cadastro do cliente.", ex: <div className="mt-4 flex gap-2">{[["PDF", "#e5484d"], ["DOCX", "#2f6bff"]].map(([l, c]) => <span key={l} className="rounded-xl px-4 py-3 text-[14px] font-extrabold text-white" style={{ background: c }}>{l}</span>)}<span className="self-center text-[13px] text-[#6b7a90]">em um clique</span></div> },
  { icon: CalendarDays, title: "Agenda no celular", text: "Audiências, prazos e tarefas aparecem no calendário do iPhone e do Google, com alarme.", ex: <div className="mt-4 grid grid-cols-7 gap-1.5">{Array.from({ length: 14 }, (_, i) => <span key={i} className={`grid h-8 place-items-center rounded-lg text-[12px] font-semibold ${i === 8 ? "bg-[#2f6bff] text-white" : i === 3 || i === 11 ? "bg-[#e8f0ff] text-[#2f6bff]" : "bg-[#f3f6fb] text-[#0b1f3a]"}`}>{i + 7}</span>)}</div> },
  { icon: MessagesSquare, title: "Equipe em sintonia", text: "Conversa em tempo real, comentários nos processos e recados que viram tarefas com lembrete.", ex: <div className="mt-4 flex flex-col gap-2 text-[13px]"><div className="w-fit rounded-2xl rounded-bl-md bg-[#f3f6fb] px-3 py-2">Alguém retira a certidão hoje?</div><div className="ml-auto w-fit rounded-2xl rounded-br-md bg-[#2f6bff] px-3 py-2 text-white">Pego às 14h 👍</div></div> },
  { icon: Handshake, title: "Parcerias entre escritórios", text: "Compartilhe só o processo combinado, registre a divisão de honorários e converse no mesmo lugar.", ex: <div className="mt-4 flex items-center gap-3"><span className="relative grid size-14 place-items-center rounded-full text-[13px] font-extrabold" style={{ background: "conic-gradient(#18a67a 0 40%, #e6ecf5 40% 100%)" }}><span className="absolute inset-1.5 rounded-full bg-white" /><span className="relative">40%</span></span><span className="text-[13px] text-[#6b7a90]">parte do parceiro<br />nos honorários</span></div> },
  { icon: Wallet, title: "Financeiro e contratos", text: "Honorários, parcelas, despesas e relatórios. Exporta para o Excel quando quiser.", ex: <div className="mt-4 flex h-16 items-end gap-2">{[45, 62, 52, 78, 70, 100].map((h, i) => <span key={i} className="flex-1 rounded-md" style={{ height: `${h}%`, background: i === 5 ? "#2f6bff" : "#cddcff" }} />)}</div> },
  { icon: MessageCircle, title: "Clientes sempre informados", text: "Atualização do processo em linguagem simples, Natal, Ano Novo e aniversários, pelo WhatsApp.", ex: <div className="mt-4 rounded-2xl rounded-tr-md bg-[#d9fdd3] p-3 text-[13px] leading-snug">Olá, Maria! Seu processo foi concluso para decisão. Assim que houver novidade, eu aviso. <span className="block text-right text-[11px] text-[#53bdeb]">✓✓</span></div> },
];

const FAQ = [
  ["Preciso instalar alguma coisa?", "Não. O Nosso Jurídico funciona no navegador do computador, do tablet e do celular. No iPhone, dá para salvar na tela inicial como um aplicativo."],
  ["Meus dados ficam seguros?", "Cada escritório fica separado dos outros por regras no próprio banco de dados, com conexão criptografada e servidores no Brasil. Só a sua equipe vê os seus clientes. Você ainda pode baixar um backup completo quando quiser."],
  ["Ele se conecta ao PJe?", "Os andamentos dos processos públicos vêm do DataJud, do CNJ, e as intimações do Diário de Justiça Eletrônico Nacional. Protocolar petições continua sendo feito no PJe, com o seu certificado digital."],
  ["Posso usar com a minha equipe?", "Sim. Convide advogados, estagiários e o financeiro, cada um com o que pode ver e fazer. Quem entra por convite não precisa de código."],
  ["Como faço para contratar?", "Fale com a gente. Ao contratar, você recebe um código de acesso para criar a conta e configurar o escritório em poucos minutos."],
];

export function Landing() {
  return (
    <div className="lp min-h-dvh overflow-x-hidden bg-[#f6f8fc] text-[#0b1f3a]" style={{ ["--accent" as string]: "#2f6bff" }}>
      {/* Navegação */}
      <header className="sticky top-0 z-30 border-b border-[#0b1f3a]/5 bg-[#f6f8fc]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-6 px-5">
          <Link href="/" className="flex items-center gap-2.5"><BrandMark size={34} /><Wordmark className="text-[20px] leading-none" /></Link>
          <nav className="ml-6 hidden gap-6 text-[14px] font-medium text-[#3a4a62] md:flex">
            <a href="#recursos" className="hover:text-[#0b1f3a]">Recursos</a><a href="#como-funciona" className="hover:text-[#0b1f3a]">Como funciona</a><a href="#seguranca" className="hover:text-[#0b1f3a]">Segurança</a><a href="#perguntas" className="hover:text-[#0b1f3a]">Perguntas</a>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Link href="/entrar" className="rounded-full px-4 py-2 text-[14px] font-semibold hover:bg-white">Entrar</Link>
            <Link href="/criar-conta" className="hidden rounded-full bg-[#0b1f3a] px-4 py-2 text-[14px] font-semibold text-white sm:inline-block">Tenho um código</Link>
          </div>
        </div>
      </header>

      {/* Destaque */}
      <section className="relative overflow-hidden">
        <div aria-hidden className="nj-blob-a absolute -left-40 -top-40 size-[620px] rounded-full bg-[#9fc0ff] opacity-50 blur-[110px]" />
        <div aria-hidden className="nj-blob-b absolute -right-40 top-40 size-[520px] rounded-full bg-[#f3dcae] opacity-40 blur-[110px]" />
        <div className="relative mx-auto grid max-w-[1200px] items-center gap-12 px-5 pb-20 pt-16 lg:grid-cols-[1.05fr_1fr] lg:pt-24">
          <div>
            <span className="nj-card inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-[13px] font-semibold text-[#2f6bff] shadow-[0_6px_20px_rgba(11,31,58,.08)]"><Sparkles className="size-4" />Feito para a advocacia brasileira</span>
            <h1 className="nj-word mt-6 text-[44px] font-extrabold leading-[1.02] tracking-[-0.045em] sm:text-[64px]">Seu escritório de advocacia, <span className="lp-grad bg-gradient-to-r from-[#0b1f3a] to-[#2f6bff] bg-clip-text text-transparent">inteiro.</span></h1>
            <p className="nj-word mt-6 max-w-[540px] text-[18px] leading-relaxed text-[#3a4a62]" style={{ animationDelay: ".15s" }}>Clientes, processos, prazos, agenda, documentos, financeiro e equipe em um só lugar, com os andamentos chegando direto do tribunal.</p>
            <BrandShowcaseWords />
            <div className="nj-word mt-8 flex flex-wrap gap-3" style={{ animationDelay: ".3s" }}>
              <a href={CONTACT} className="rounded-full bg-[#2f6bff] px-6 py-3.5 text-[16px] font-semibold text-white shadow-[0_14px_30px_rgba(47,107,255,.35)] transition-transform hover:-translate-y-0.5">Quero contratar</a>
              <Link href="/criar-conta" className="rounded-full bg-white px-6 py-3.5 text-[16px] font-semibold shadow-[0_8px_24px_rgba(11,31,58,.08)] transition-transform hover:-translate-y-0.5">Já tenho um código</Link>
            </div>
            <p className="mt-5 flex items-center gap-2 text-[13px] text-[#6b7a90]"><Lock className="size-4" />Dados separados por escritório, servidores no Brasil e cuidado com a LGPD.</p>
          </div>

          {/* Mockup animado */}
          <div className="relative h-[460px] sm:h-[520px]">
            <div className="nj-card absolute inset-x-0 top-0 mx-auto w-full max-w-[560px] rounded-[26px] bg-white p-6 shadow-[0_40px_90px_rgba(11,31,58,.16)]" style={{ animationDelay: ".2s" }}>
              <div className="flex items-center gap-3"><BrandMark size={30} /><span className="text-[13px] font-semibold tracking-[.18em] text-[#6b7a90]">DUARTE ADVOCACIA</span></div>
              <p className="mt-5 text-[26px] font-extrabold tracking-[-0.03em]">Bom dia, Dra. Helena</p>
              <div className="mt-4 grid grid-cols-3 gap-3">
                {[["Processos", "48", "#2f6bff"], ["Clientes", "126", "currentColor"], ["Prazos", "7", "#e5484d"]].map(([l, v, c], i) => (
                  <div key={l} className="nj-card rounded-2xl bg-[#f3f6fb] p-4" style={{ animationDelay: `${0.4 + i * 0.12}s` }}><p className="text-[12px] text-[#6b7a90]">{l}</p><p className="mt-1 text-[32px] font-extrabold" style={{ color: c }}>{v}</p></div>
                ))}
              </div>
              <div className="mt-4 flex h-24 items-end gap-2.5 rounded-2xl bg-[#f3f6fb] p-4">
                {[40, 58, 48, 74, 66, 100].map((h, i) => <span key={i} className="nj-bar flex-1 rounded-md" style={{ height: `${h}%`, background: i === 5 ? "#2f6bff" : "#cddcff", animationDelay: `${0.7 + i * 0.08}s` }} />)}
              </div>
            </div>
            <div className="nj-card absolute -left-2 top-[300px] w-[270px] sm:left-[-30px]" style={{ animationDelay: ".9s" }}>
              <div className="nj-float flex items-center gap-3 rounded-2xl bg-[#0b1f3a] p-4 text-white shadow-[0_24px_50px_rgba(11,31,58,.35)]">
                <span className="nj-pulse grid size-11 shrink-0 place-items-center rounded-full bg-[#e3b866] text-[#0b1f3a]"><CalendarCheck className="size-5" /></span>
                <span><span className="block text-[12px] opacity-70">Prazo calculado</span><b className="text-[17px]">27 de janeiro</b></span>
              </div>
            </div>
            <div className="nj-card absolute right-0 top-[340px] w-[260px] sm:right-[-20px]" style={{ animationDelay: "1.15s" }}>
              <div className="nj-float flex items-center gap-3 rounded-2xl bg-white p-4 shadow-[0_24px_50px_rgba(11,31,58,.16)]" style={{ animationDelay: "1.5s" }}>
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#e8f0ff] text-[#2f6bff]"><BellRing className="size-5" /></span>
                <span className="text-[13px]"><b className="block text-[15px]">Nova movimentação</b><span className="text-[#6b7a90]">DataJud · TJCE · agora</span></span>
              </div>
            </div>
            <div className="nj-card absolute bottom-0 left-1/2 -translate-x-1/2" style={{ animationDelay: "1.35s" }}>
              <span className="nj-float inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-[14px] font-semibold shadow-[0_14px_30px_rgba(11,31,58,.12)]" style={{ animationDelay: "2s" }}><FileText className="size-4 text-[#e5484d]" />Contrato gerado em PDF e Word</span>
            </div>
          </div>
        </div>
      </section>

      {/* Faixa de confiança */}
      <section className="border-y border-[#0b1f3a]/5 bg-white">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-center gap-x-10 gap-y-3 px-5 py-6 text-[14px] font-semibold text-[#6b7a90]">
          {["Prazos pelo CPC", "Recesso forense", "DataJud · CNJ", "Diário de Justiça Eletrônico", "LGPD", "Servidores no Brasil"].map((x) => <span key={x} className="flex items-center gap-2"><span className="size-1.5 rounded-full bg-[#e3b866]" />{x}</span>)}
        </div>
      </section>

      {/* Recursos */}
      <section id="recursos" className="mx-auto max-w-[1200px] scroll-mt-20 px-5 py-24">
        <Reveal><p className="text-center text-[14px] font-bold uppercase tracking-[.16em] text-[#2f6bff]">Recursos</p></Reveal>
        <Reveal delay={80}><h2 className="mx-auto mt-3 max-w-[760px] text-center text-[38px] font-extrabold leading-[1.08] tracking-[-0.035em] sm:text-[48px]">Tudo o que o escritório faz no dia a dia, sem planilha e sem papel.</h2></Reveal>
        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} delay={(i % 4) * 90}>
              <article className="h-full rounded-[24px] bg-white p-6 shadow-[0_14px_40px_rgba(11,31,58,.06)] ring-1 ring-[#0b1f3a]/5 transition-transform duration-300 hover:-translate-y-1">
                <span className="grid size-11 place-items-center rounded-2xl bg-[#e8f0ff] text-[#2f6bff]"><f.icon className="size-5" /></span>
                <h3 className="mt-4 text-[18px] font-bold leading-snug tracking-[-0.01em]">{f.title}</h3>
                <p className="mt-2 text-[14px] leading-relaxed text-[#5a6a80]">{f.text}</p>
                {f.ex}
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Paletas */}
      <section className="bg-white py-24">
        <div className="mx-auto max-w-[1200px] px-5">
          <Reveal><h2 className="text-center text-[38px] font-extrabold tracking-[-0.035em] sm:text-[48px]">Com a cara do seu escritório.</h2></Reveal>
          <Reveal delay={80}><p className="mx-auto mt-3 max-w-[620px] text-center text-[17px] text-[#5a6a80]">Sua logo, sua paleta de cores e o seu papel timbrado. Modo claro e escuro.</p></Reveal>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[["Padrão", "#f5f5f7", "#ffffff", "#0071e3", "#1d1d1f"], ["Ardósia", "#eef1f4", "#e3e8ed", "#2b3e51", "#2b3e51"], ["Marinho", "#f8f0e5", "#efe4d3", "#092052", "#092052"], ["Escuro", "#000000", "#1c1c1e", "#0a84ff", "#f5f5f7"]].map(([n, bg, side, acc, txt], i) => (
              <Reveal key={n} delay={i * 100}>
                <div className="overflow-hidden rounded-[20px] shadow-[0_20px_50px_rgba(11,31,58,.12)] ring-1 ring-black/5">
                  <div className="flex h-44" style={{ background: bg, color: txt }}>
                    <div className="w-1/3 p-3" style={{ background: side }}><span className="block size-6 rounded-md" style={{ background: acc }} />{[0, 1, 2, 3].map((k) => <span key={k} className="mt-2.5 block h-2 rounded" style={{ background: txt, opacity: k ? 0.15 : 0.35, width: `${80 - k * 10}%` }} />)}</div>
                    <div className="flex-1 p-3"><span className="block text-[13px] font-extrabold">Bom dia</span><div className="mt-2 grid grid-cols-2 gap-1.5">{[0, 1].map((k) => <span key={k} className="block h-12 rounded-lg" style={{ background: n === "Escuro" ? "#2c2c2e" : "#fff" }} />)}</div><span className="mt-2 block h-6 rounded-lg" style={{ background: acc, opacity: .9 }} /></div>
                  </div>
                  <p className="lp-label bg-white px-4 py-3 text-[14px] font-semibold">{n}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Como funciona */}
      <section id="como-funciona" className="mx-auto max-w-[1200px] scroll-mt-20 px-5 py-24">
        <Reveal><h2 className="text-center text-[38px] font-extrabold tracking-[-0.035em] sm:text-[48px]">Como funciona</h2></Reveal>
        <div className="mt-12 grid gap-5 md:grid-cols-4">
          {[[KeyRound, "Contrate", "Você recebe um código de acesso exclusivo."], [Sparkles, "Crie sua conta", "Com o código, cadastre-se e confirme o e-mail."], [Smartphone, "Configure", "Logo, cores, áreas de atuação e timbrado em poucos passos."], [Users, "Traga a equipe", "Convide quem trabalha com você e importe processos pela OAB."]].map(([I, t, d], i) => {
            const Icon = I as typeof KeyRound;
            return (
              <Reveal key={t as string} delay={i * 100}>
                <div className="relative h-full rounded-[24px] bg-white p-6 shadow-[0_14px_40px_rgba(11,31,58,.06)] ring-1 ring-[#0b1f3a]/5">
                  <span className="absolute right-5 top-4 text-[48px] font-extrabold text-[#e8f0ff]">{i + 1}</span>
                  <span className="relative grid size-11 place-items-center rounded-2xl bg-[#0b1f3a] text-white"><Icon className="size-5" /></span>
                  <h3 className="relative mt-4 text-[19px] font-bold">{t as string}</h3>
                  <p className="relative mt-2 text-[14px] leading-relaxed text-[#5a6a80]">{d as string}</p>
                </div>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* Segurança */}
      <section id="seguranca" className="lp-sec scroll-mt-20 bg-[#0b1f3a] py-24 text-white">
        <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-5 lg:grid-cols-2">
          <Reveal>
            <h2 className="text-[38px] font-extrabold leading-[1.08] tracking-[-0.035em] sm:text-[48px]">Sigilo profissional levado a sério.</h2>
            <p className="mt-5 max-w-[520px] text-[17px] leading-relaxed text-white/70">Os dados de cada escritório ficam isolados no próprio banco de dados. Nem outro escritório, nem um parceiro, vê o que não foi compartilhado com ele.</p>
          </Reveal>
          <div className="grid gap-4 sm:grid-cols-2">
            {[[ShieldCheck, "Isolamento por escritório", "Regras de acesso testadas a cada atualização."], [Server, "Servidores no Brasil", "Banco de dados e sistema hospedados em São Paulo."], [Lock, "Conexão criptografada", "Todo o tráfego protegido, do login aos documentos."], [Users, "Papéis por pessoa", "Estagiário não vê o financeiro; parceiro só vê o processo combinado."]].map(([I, t, d], i) => {
              const Icon = I as typeof Lock;
              return (
                <Reveal key={t as string} delay={i * 90}>
                  <div className="h-full rounded-[22px] bg-white/8 p-5 ring-1 ring-white/10"><Icon className="size-6 text-[#e3b866]" /><p className="mt-3 text-[16px] font-bold">{t as string}</p><p className="mt-1 text-[14px] text-white/65">{d as string}</p></div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* Perguntas */}
      <section id="perguntas" className="mx-auto max-w-[820px] scroll-mt-20 px-5 py-24">
        <Reveal><h2 className="text-center text-[38px] font-extrabold tracking-[-0.035em]">Perguntas frequentes</h2></Reveal>
        <div className="mt-10 flex flex-col gap-3">
          {FAQ.map(([q, a], i) => (
            <Reveal key={q} delay={i * 60}>
              <details className="group rounded-[20px] bg-white p-5 shadow-[0_8px_24px_rgba(11,31,58,.05)] ring-1 ring-[#0b1f3a]/5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[17px] font-semibold">{q}<span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#f3f6fb] text-[18px] transition-transform group-open:rotate-45">+</span></summary>
                <p className="mt-3 text-[15px] leading-relaxed text-[#5a6a80]">{a}</p>
              </details>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Chamada final */}
      <section className="px-5 pb-24">
        <Reveal>
          <div className="relative mx-auto max-w-[1100px] overflow-hidden rounded-[36px] p-10 text-center text-white sm:p-16" style={{ background: "linear-gradient(155deg, #0b1f3a 0%, #12305f 55%, #2f6bff 120%)" }}>
            <div aria-hidden className="nj-blob-b absolute -right-20 -top-20 size-[360px] rounded-full bg-[#e3b866] opacity-25 blur-[90px]" />
            <BrandMark size={64} inverted className="relative mx-auto" />
            <h2 className="relative mt-6 text-[36px] font-extrabold tracking-[-0.035em] sm:text-[48px]">Pronto para organizar o escritório?</h2>
            <p className="relative mx-auto mt-3 max-w-[560px] text-[17px] text-white/75">Fale com a gente e receba seu código de acesso.</p>
            <div className="relative mt-8 flex flex-wrap justify-center gap-3">
              <a href={CONTACT} className="lp-keep rounded-full bg-white px-6 py-3.5 text-[16px] font-semibold text-[#0b1f3a]">Quero contratar</a>
              <Link href="/entrar" className="rounded-full bg-white/10 px-6 py-3.5 text-[16px] font-semibold ring-1 ring-white/25">Entrar</Link>
            </div>
          </div>
        </Reveal>
      </section>

      <footer className="border-t border-[#0b1f3a]/5 bg-white">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-4 px-5 py-8 text-[13px] text-[#6b7a90]">
          <span className="flex items-center gap-2"><BrandMark size={24} /><Wordmark className="text-[15px] text-[#0b1f3a]" withDomain /></span>
          <span className="ml-auto">© {new Date().getFullYear()} Nosso Jurídico · Juazeiro do Norte – CE</span>
        </div>
      </footer>
    </div>
  );
}
