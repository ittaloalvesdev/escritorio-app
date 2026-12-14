"use client";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
export function PrintButton() {
  return <Button variant="secondary" className="print:hidden" onClick={() => window.print()}><Printer />Imprimir ou salvar PDF</Button>;
}
