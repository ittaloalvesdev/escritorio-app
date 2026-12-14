"use server";

import { z } from "zod";
import { db } from "@/modules/shared";

export type SearchHit = { kind: "cliente" | "processo" | "documento"; id: string; title: string; subtitle: string };

/** Busca global do escritório (o RLS do banco restringe ao que a pessoa pode ver). */
export async function searchOffice(officeId: string, query: string): Promise<SearchHit[]> {
  const p = z.object({ officeId: z.string().uuid(), query: z.string().trim().min(2).max(80) }).safeParse({ officeId, query });
  if (!p.success) return [];
  const { supabase, user } = await db();
  if (!user) return [];
  const { data } = await supabase.rpc("search_office", { p_office: p.data.officeId, p_query: p.data.query });
  return (data ?? []) as SearchHit[];
}
