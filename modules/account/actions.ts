"use server";

import { revalidatePath } from "next/cache";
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

/** Grava (ou remove) a foto de perfil, já enviada pelo navegador à pasta da pessoa. */
export async function setAvatar(path: string | null) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false as const };
  if (path !== null && (typeof path !== "string" || !path.startsWith(`${data.user.id}/avatar-`) || path.length > 200)) return { ok: false as const };
  const { data: before } = await supabase.from("profiles").select("avatar_path").eq("id", data.user.id).single();
  const { error } = await supabase.from("profiles").update({ avatar_path: path }).eq("id", data.user.id);
  if (error) return { ok: false as const };
  if (before?.avatar_path && before.avatar_path !== path) await supabase.storage.from("user-assets").remove([before.avatar_path]);
  revalidatePath("/[escritorio]", "layout");
  return { ok: true as const };
}

/** Paleta pessoal (cor principal + tom de fundo). null volta às cores do escritório. */
export async function savePalette(input: unknown) {
  const { parsePalette } = await import("@/lib/theme/palette");
  const palette = input === null ? null : parsePalette(input);
  if (input !== null && !palette) return { ok: false as const };
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false as const };
  const { error } = await supabase.auth.updateUser({ data: { palette } });
  if (error) return { ok: false as const };
  revalidatePath("/[escritorio]", "layout");
  return { ok: true as const };
}
