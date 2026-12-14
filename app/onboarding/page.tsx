import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMe } from "@/lib/tenant/server";
import type { OfficeRow } from "@/lib/supabase/types";
import { OnboardingWizard } from "@/components/setup/onboarding-wizard";
import { RedeemCodeForm } from "@/components/auth/redeem-code-form";

export const metadata: Metadata = { title: "Configurar escritório" };

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ novo?: string }> }) {
  const session = await getMe();
  if (!session) redirect("/entrar?proximo=/onboarding");
  const startNew = (await searchParams).novo === "1";
  const supabase = await createClient();

  // Criar escritório exige código de acesso (cliente do Nosso Jurídico).
  const { data: access } = await supabase.rpc("has_access");
  if (!access) {
    const { data: auth } = await supabase.auth.getUser();
    const code = (auth.user?.user_metadata as { access_code?: string } | undefined)?.access_code;
    const redeemed = code ? !(await supabase.rpc("redeem_access_code", { p_code: code })).error : false;
    if (!redeemed) return <RedeemCodeForm />;
  }

  // Retoma um escritório criado por esta pessoa cujo cadastro não terminou.
  let office: (OfficeRow & { logoUrl: string | null; logoDarkUrl: string | null }) | null = null;
  if (!startNew && !session.profile.onboarding_completed_at) {
    const { data } = await supabase
      .from("offices")
      .select("*")
      .eq("created_by", session.me.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle<OfficeRow>();
    if (data) {
      const paths = [data.logo_path, data.logo_dark_path].filter((p): p is string => !!p);
      const urls: Record<string, string> = {};
      if (paths.length) {
        const { data: signed } = await supabase.storage.from("office-assets").createSignedUrls(paths, 3600);
        signed?.forEach((s) => s.path && s.signedUrl && (urls[s.path] = s.signedUrl));
      }
      office = {
        ...data,
        logoUrl: data.logo_path ? urls[data.logo_path] ?? null : null,
        logoDarkUrl: data.logo_dark_path ? urls[data.logo_dark_path] ?? null : null,
      };
    }
  } else if (!startNew && session.profile.onboarding_completed_at) {
    redirect("/");
  }

  const { data: catalog } = await supabase.from("practice_area_catalog").select("key, label").order("sort");
  const host = (await headers()).get("host") ?? "";

  return <OnboardingWizard profile={session.profile} office={office} catalog={catalog ?? []} host={host} startNew={startNew} />;
}
