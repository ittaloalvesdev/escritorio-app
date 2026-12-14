"use client";

import { useState } from "react";
import { FilePen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DocumentGenerator, type GenPreset } from "./document-generator";

type Opt = { value: string; label: string };
export function GenerateDocButton({ officeId, clients, cases, lawyers, meId, preset, label = "Gerar documento" }: { officeId: string; clients: Opt[]; cases: Opt[]; lawyers: Opt[]; meId: string; preset?: GenPreset; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}><FilePen />{label}</Button>
      <DocumentGenerator open={open} onOpenChange={setOpen} officeId={officeId} clients={clients} cases={cases} lawyers={lawyers} defaultLawyer={lawyers.some((l) => l.value === meId) ? meId : undefined} preset={preset} />
    </>
  );
}
