import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/** Resolve a empresa usando apenas a sessão do próprio usuário. */
export async function organizacaoDoUsuario(supabase: SupabaseClient<Database>): Promise<string> {
  const { data, error } = await supabase.rpc("minha_organizacao");
  if (error || !data) throw new Error("Sua conta não está vinculada a uma empresa.");
  return data;
}

/** Webhooks assinados identificam sua empresa pela conta do Instagram. */
export async function configPorContaInstagram(igAccountId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("ig_config").select("*")
    .eq("ig_user_id", igAccountId).maybeSingle();
  if (error) throw new Error(error.message);
  return data ?? null;
}
/** Recursos da plataforma (webhook do app Meta, conexão manual) só para o dono. */
export async function assertDonoPlataforma(supabase: SupabaseClient<Database>): Promise<void> {
  const { data, error } = await supabase.rpc("eh_dono_plataforma");
  if (error || data !== true) throw new Error("Disponível apenas para o administrador da plataforma.");
}
