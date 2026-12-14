"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const Mode = z.enum(["light", "dark", "system"]);

/** Salva a preferência de aparência na conta. */
export async function saveThemeMode(mode: string) {
  const parsed = Mode.safeParse(mode);
  if (!parsed.success) return { ok: false as const };
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false as const };
  const { error } = await supabase.from("profiles").update({ theme_mode: parsed.data }).eq("id", data.user.id);
  return { ok: !error };
}
