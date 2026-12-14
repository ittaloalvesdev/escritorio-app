"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HardDriveDownload } from "lucide-react";
import { zip, strToU8, type Zippable } from "fflate";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { markBackup } from "@/modules/backup/actions";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/feedback/toaster";

const TABLES: [string, string][] = [
  ["clients", "clientes"], ["cases", "processos"], ["case_parties", "partes"], ["case_updates", "andamentos"], ["documents", "documentos"],
  ["events", "agenda"], ["deadlines", "prazos"], ["tasks", "tarefas"], ["contracts", "contratos"], ["transactions", "financeiro"],
  ["leads", "atendimentos"], ["office_holidays", "feriados"], ["office_members", "equipe"],
];

const cell = (v: unknown) => {
  if (v == null) return "";
  const t = typeof v === "object" ? JSON.stringify(v) : String(v);
  const s = /^[=+\-@]/.test(t) ? `'${t}` : t;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
function csv(rows: Record<string, unknown>[]) {
  if (!rows.length) return "﻿";
  const cols = Object.keys(rows[0]);
  return "﻿" + [cols.join(";"), ...rows.map((r) => cols.map((c) => cell(r[c])).join(";"))].join("\r\n");
}

export function BackupPanel({ officeId, officeSlug, officeName, lastBackup }: { officeId: string; officeSlug: string; officeName: string; lastBackup: string | null }) {
  const router = useRouter();
  const [files, setFiles] = useState(true);
  const [progress, setProgress] = useState<string | null>(null);
  const old = !lastBackup || Date.now() - new Date(lastBackup).getTime() > 7 * 86400000;

  async function run() {
    const sb = createBrowserSupabase();
    const out: Zippable = {};
    const summary: string[] = [];
    try {
      const all: Record<string, Record<string, unknown>[]> = {};
      for (const [table, label] of TABLES) {
        setProgress(`Copiando ${label}…`);
        const rows: Record<string, unknown>[] = [];
        for (let from = 0; ; from += 1000) {
          const { data, error } = await sb.from(table).select("*").eq("office_id", officeId).range(from, from + 999);
          if (error) throw new Error(`Falha ao ler ${label}.`);
          rows.push(...(data ?? []));
          if (!data || data.length < 1000) break;
        }
        all[label] = rows;
        out[`planilhas/${label}.csv`] = strToU8(csv(rows));
        summary.push(`${label}: ${rows.length}`);
      }
      const { data: office } = await sb.from("offices").select("*").eq("id", officeId).single();
      out["dados-completos.json"] = strToU8(JSON.stringify({ geradoEm: new Date().toISOString(), escritorio: office, ...all }, null, 1));

      let copied = 0, failed = 0;
      if (files) {
        const docs = (all.documentos ?? []).filter((d) => !d.deleted_at) as { storage_path: string; name: string; id: string }[];
        for (let i = 0; i < docs.length; i += 50) {
          const batch = docs.slice(i, i + 50);
          const { data: signed } = await sb.storage.from("office-files").createSignedUrls(batch.map((d) => d.storage_path), 600);
          for (const [j, d] of batch.entries()) {
            setProgress(`Baixando arquivos… ${i + j + 1} de ${docs.length}`);
            const url = signed?.[j]?.signedUrl;
            try {
              if (!url) throw new Error();
              const res = await fetch(url);
              if (!res.ok) throw new Error();
              const safe = d.name.replace(/[\\/:*?"<>|]/g, "_");
              out[`arquivos/${d.id.slice(0, 8)} - ${safe}`] = [new Uint8Array(await res.arrayBuffer()), { level: 0 }];
              copied++;
            } catch { failed++; }
          }
        }
      }
      out["LEIA-ME.txt"] = strToU8(
        `Backup de ${officeName}\r\nGerado em ${new Date().toLocaleString("pt-BR", { timeZone: "America/Fortaleza" })}\r\n\r\n` +
        `- planilhas/: um arquivo por módulo, abre no Excel (separado por ponto e vírgula).\r\n- dados-completos.json: tudo em um só arquivo, para restaurar o sistema se preciso.\r\n` +
        (files ? `- arquivos/: ${copied} documentos${failed ? ` (${failed} não puderam ser copiados)` : ""}.\r\n` : "- Arquivos dos documentos não incluídos neste backup.\r\n") +
        `\r\nQuantidades:\r\n${summary.join("\r\n")}\r\n\r\nGuarde este arquivo em um lugar seguro (HD externo ou nuvem particular): ele contém dados sigilosos dos clientes.\r\n`,
      );
      setProgress("Compactando…");
      const zipped = await new Promise<Uint8Array>((res, rej) => zip(out, { level: 6 }, (e, d) => (e ? rej(e) : res(d))));
      const date = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Fortaleza" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([zipped.slice().buffer as ArrayBuffer], { type: "application/zip" }));
      a.download = `Backup ${officeSlug} ${date}.zip`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      await markBackup({ officeId });
      toast.success("Backup baixado", { description: failed ? `${failed} arquivos não puderam ser copiados.` : undefined });
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error && e.message ? e.message : "Não foi possível gerar o backup.");
    } finally {
      setProgress(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-[14px] text-text-2">
        Baixa uma cópia de tudo do escritório para o seu computador: planilhas de cada módulo, um arquivo completo para restauração e os documentos enviados. Faça uma vez por semana e guarde fora do computador do dia a dia.
      </p>
      <p className={`text-[14px] font-medium ${old ? "text-warning" : "text-success"}`}>
        {lastBackup ? `Último backup: ${new Date(lastBackup).toLocaleString("pt-BR", { timeZone: "America/Fortaleza", dateStyle: "long", timeStyle: "short" })}` : "Nenhum backup feito ainda."}
      </p>
      <label className="flex items-center gap-2.5 text-[14px]">
        <input type="checkbox" checked={files} onChange={(e) => setFiles(e.target.checked)} className="size-4 accent-[var(--accent)]" />
        Incluir os arquivos dos documentos (pode demorar e ficar grande)
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={run} loading={!!progress}><HardDriveDownload />Baixar backup agora</Button>
        {progress ? <span className="text-[13px] text-text-2">{progress}</span> : null}
      </div>
    </div>
  );
}
