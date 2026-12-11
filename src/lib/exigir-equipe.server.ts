// Guarda das rotas de IA: só equipe logada (admin ou editor) passa.
// Usa o cliente com o token do próprio usuário (RLS ativo) — nunca o supabaseAdmin.
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { jsonResponse } from "@/lib/ai-gateway.server";

function isNewSupabaseApiKey(value: string): boolean {
  return value.startsWith("sb_publishable_") || value.startsWith("sb_secret_");
}

function createSupabaseFetch(supabaseKey: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(
      typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
    );
    if (init?.headers) {
      new Headers(init.headers).forEach((value, key) => headers.set(key, value));
    }
    // Chaves novas são strings opacas, não JWTs.
    if (isNewSupabaseApiKey(supabaseKey) && headers.get("Authorization") === `Bearer ${supabaseKey}`) {
      headers.delete("Authorization");
    }
    headers.set("apikey", supabaseKey);
    return fetch(input, { ...init, headers });
  };
}

export async function exigirEquipe(request: Request): Promise<Response | null> {
  const naoLogado = () => jsonResponse({ error: "Faça login para usar este recurso." }, 401);

  const authHeader = request.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) return naoLogado();
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) return naoLogado();

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    console.error("[exigir-equipe] SUPABASE_URL/SUPABASE_PUBLISHABLE_KEY ausentes");
    return jsonResponse({ error: "Serviço indisponível." }, 500);
  }

  const supabase = createClient<Database>(url, key, {
    global: { fetch: createSupabaseFetch(key), headers: { Authorization: `Bearer ${token}` } },
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await supabase.auth.getClaims(token);
  const sub = data?.claims?.sub;
  if (error || !sub) return naoLogado();

  // Fase 5: IA só para o dono da plataforma até haver créditos pagos.
  const soDono = async (): Promise<Response | null> => {
    const { data: ehDono, error: erroDono } = await supabase.rpc("eh_dono_plataforma");
    if (erroDono || ehDono !== true) {
      return jsonResponse({ error: "Fotos com IA estará disponível nos planos pagos. Em breve!" }, 403);
    }
    return null;
  };

  const { data: ehAdmin } = await supabase.rpc("has_role", { _user_id: sub, _role: "admin" });
  if (ehAdmin === true) return soDono();
  const { data: ehEditor } = await supabase.rpc("has_role", { _user_id: sub, _role: "editor" });
  if (ehEditor === true) return soDono();

  return jsonResponse({ error: "Sua conta ainda não tem acesso a este recurso." }, 403);
}
