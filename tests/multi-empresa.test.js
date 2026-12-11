import { beforeEach, afterEach, describe, expect, mock, test } from "bun:test";

const ORG_A = "00000000-0000-4000-8000-000000000001";
const ORG_B = "00000000-0000-4000-8000-000000000002";
const configs = [ORG_A, ORG_B].map((org, i) => ({
  id: `config-${i}`, organizacao_id: org, ig_user_id: `instagram-${i}`,
  access_token: `test-token-${i}`, page_id: `page-${i}`, page_access_token: `test-page-${i}`,
}));
let calls;
let resolveQuery;
const client = { from(table) {
  const q = { table, action: "select", filters: [], value: null };
  const chain = {
    select() { return chain; },
    insert(value) { q.action = "insert"; q.value = value; return chain; },
    update(value) { q.action = "update"; q.value = value; return chain; },
    delete() { q.action = "delete"; return chain; },
    eq(key, value) { q.filters.push([key, value]); return chain; },
    neq(key, value) { q.filters.push([`not:${key}`, value]); return chain; },
    lte() { return chain; }, not() { return chain; }, or() { return chain; },
    order() { return chain; }, limit() { return chain; },
    single() { q.single = true; return chain; }, maybeSingle() { q.single = true; return chain; },
    then(ok, fail) { calls.push(q); return Promise.resolve().then(() => resolveQuery(q)).then(ok, fail); },
  };
  return chain;
} };
const filter = (q, key) => q.filters.find(([k]) => k === key)?.[1];
const standardQuery = (q) => {
  if (q.action !== "select") return { data: null, error: null };
  if (q.table === "ig_config") {
    const matches = configs.filter(c => (!filter(q, "organizacao_id") || c.organizacao_id === filter(q, "organizacao_id")) && (!filter(q, "ig_user_id") || c.ig_user_id === filter(q, "ig_user_id")) && (!filter(q, "not:organizacao_id") || c.organizacao_id !== filter(q, "not:organizacao_id")));
    return { data: filter(q, "ig_user_id") ? matches[0] ?? null : matches, error: null };
  }
  return { data: q.single ? null : [], error: null };
};
mock.module("../src/integrations/supabase/client.server", () => ({ supabaseAdmin: client }));
const { organizacaoDoUsuario, configPorContaInstagram } = await import("../src/lib/organizacao.server");
const { executarMotor } = await import("../src/lib/motor-publicacao.server");
const { verificarPublicados } = await import("../src/lib/verificar-publicados.server");
const { registrarTentativa } = await import("../src/lib/tentativas.server");
const { finalizarConexaoMeta } = await import("../src/lib/meta-oauth.server");
const { processarWebhook } = await import("../src/lib/quitamany-motor.server");
const originalFetch = globalThis.fetch;
beforeEach(() => { calls = []; resolveQuery = standardQuery; globalThis.fetch = mock(async () => { throw new Error("Unexpected external request"); }); });
afterEach(() => { globalThis.fetch = originalFetch; });

describe("Empresa do usuário e da conta Instagram", () => {
  test("resolve usando o RPC do próprio usuário", async () => {
    const rpc = mock(async () => ({ data: ORG_A, error: null }));
    expect(await organizacaoDoUsuario({ rpc })).toBe(ORG_A);
    expect(rpc).toHaveBeenCalledWith("minha_organizacao");
  });
  test("recusa usuário sem vínculo e erro no RPC", async () => {
    for (const response of [{ data: null, error: null }, { data: ORG_A, error: { message: "failure" } }]) {
      await expect(organizacaoDoUsuario({ rpc: async () => response })).rejects.toThrow("Sua conta não está vinculada a uma empresa.");
    }
  });
  test("resolve a conta pelo ID exato, sem pegar a primeira config", async () => {
    expect((await configPorContaInstagram("instagram-1"))?.organizacao_id).toBe(ORG_B);
    expect(await configPorContaInstagram("unknown")).toBeNull();
  });
});
describe("Motor de publicação", () => {
  test("cron consulta posts separadamente para todas as empresas", async () => {
    const result = await executarMotor();
    expect(result.ok).toBe(true);
    expect(calls.filter(q => q.table === "posts_agendados").map(q => filter(q, "organizacao_id"))).toEqual([ORG_A, ORG_A, ORG_B, ORG_B]);
    expect(calls.filter(q => q.table === "ig_config" && q.action === "update").map(q => filter(q, "id"))).toEqual(["config-0", "config-1"]);
  });
  test("execução manual processa apenas a empresa informada", async () => {
    await executarMotor(ORG_B);
    expect(calls.filter(q => q.table === "posts_agendados").map(q => filter(q, "organizacao_id"))).toEqual([ORG_B, ORG_B]);
  });
  test("exceção na primeira empresa não impede a segunda", async () => {
    resolveQuery = q => {
      if (q.table === "posts_agendados" && filter(q, "organizacao_id") === ORG_A) throw new Error("failure A");
      return standardQuery(q);
    };
    await executarMotor();
    expect(calls.some(q => q.table === "posts_agendados" && filter(q, "organizacao_id") === ORG_B)).toBe(true);
    expect(calls.find(q => q.action === "update" && filter(q, "id") === "config-0")?.value.ultima_execucao_resultado.ok).toBe(false);
  });
  test("sem config conserva o erro atual", async () => {
    resolveQuery = () => ({ data: [], error: null });
    expect(await executarMotor()).toEqual({ ok: false, error: "Sem configuração Meta" });
  });
});
describe("Verificação e histórico", () => {
  test("token inválido interrompe só sua empresa", async () => {
    resolveQuery = q => q.table === "posts_agendados" && q.action === "select" ? { data: [{ id: filter(q, "organizacao_id"), media_id: "media" }], error: null } : standardQuery(q);
    globalThis.fetch = mock(async url => Response.json(String(url).includes("test-token-0") ? { error: { code: 190, message: "expired" } } : { id: "media", like_count: 7, comments_count: 2 }));
    const result = await verificarPublicados();
    expect(result.interrompidoPorToken).toBe(true);
    expect(result.verificados).toBe(1);
    expect(result.metricasAtualizadas).toBe(1);
    expect(calls.filter(q => q.table === "posts_agendados" && q.action === "select").map(q => filter(q, "organizacao_id"))).toEqual([ORG_A, ORG_B]);
  });
  test("verificação manual filtra sua empresa", async () => {
    await verificarPublicados(ORG_B);
    expect(calls.filter(q => q.table === "posts_agendados").map(q => filter(q, "organizacao_id"))).toEqual([ORG_B]);
  });
  test("tentativa herda a empresa do post", async () => {
    resolveQuery = q => q.table === "posts_agendados" ? { data: { organizacao_id: ORG_B }, error: null } : standardQuery(q);
    await registrarTentativa(client, { postId: "post-B", evento: "falha", mensagem: "failure" });
    expect(calls.find(q => q.table === "post_tentativas")?.value.organizacao_id).toBe(ORG_B);
  });
  test("falha na leitura do post não interrompe o chamador nem insere na empresa padrão", async () => {
    resolveQuery = () => ({ data: null, error: { message: "failure" } });
    await registrarTentativa(client, { postId: "missing", evento: "falha", mensagem: "failure" });
    expect(calls.some(q => q.table === "post_tentativas")).toBe(false);
  });
});
describe("Webhook e conexão Meta", () => {
  test("cada entry usa sua conta e unsend procura somente na sua empresa", async () => {
    await processarWebhook({ entry: configs.map(c => ({ id: c.ig_user_id, messaging: [{ sender: { id: "contact" }, message: { is_deleted: true, mid: "same-mid" } }] })) });
    expect(calls.filter(q => q.table === "mensagens").map(q => filter(q, "organizacao_id"))).toEqual([ORG_A, ORG_B]);
    expect(calls.filter(q => q.table === "eventos_webhook").map(q => q.value.organizacao_id)).toEqual([ORG_A, ORG_B]);
  });
  test("conta desconhecida não processa mensagens", async () => {
    await processarWebhook({ entry: [{ id: "unknown", messaging: [{ message: { text: "hello" } }] }] });
    expect(calls.find(q => q.table === "eventos_webhook")?.value.tipo).toBe("conta_desconhecida");
    expect(calls.some(q => q.table === "mensagens")).toBe(false);
  });
  test("conta já vinculada a outra empresa não apaga nenhuma conexão", async () => {
    globalThis.fetch = mock(async () => Response.json({ username: "test" }));
    const result = await finalizarConexaoMeta("test", { id: "page", access_token: "test", instagram_business_account: { id: "instagram-0" } }, "https://example.test/callback", ORG_B);
    expect(result).toEqual({ ok: false, error: "Esta conta do Instagram já está conectada a outra empresa no QuitaMany." });
    expect(calls.some(q => q.action === "delete")).toBe(false);
  });
  test("reconectar altera somente a empresa informada", async () => {
    globalThis.fetch = mock(async () => Response.json({ username: "test", success: true }));
    const result = await finalizarConexaoMeta("test", { id: "page", access_token: "test", instagram_business_account: { id: "new-instagram" } }, "https://example.test/callback", ORG_B);
    expect(result.ok).toBe(true);
    expect(filter(calls.find(q => q.action === "delete"), "organizacao_id")).toBe(ORG_B);
    expect(calls.find(q => q.table === "ig_config" && q.action === "insert")?.value.organizacao_id).toBe(ORG_B);
  });
});

describe("Publicações somadas e mensagem rejeitada", () => {
  test("PUBLISHED soma as empresas sem republicar na Meta", async () => {
    resolveQuery = q => {
      if (q.table === "posts_agendados" && q.action === "select") {
        if (filter(q, "status") === "processando") return { data: [{ id: `post-${filter(q, "organizacao_id")}`, container_id: "container", media_id: "media" }], error: null };
        if (filter(q, "id")) return { data: { organizacao_id: q.filters[0]?.[1] ?? ORG_A }, error: null };
      }
      return standardQuery(q);
    };
    globalThis.fetch = mock(async url => Response.json(String(url).includes("status_code") ? { status_code: "PUBLISHED" } : { permalink: "https://instagram.test/post" }));
    const result = await executarMotor();
    expect(result.b.publicados).toBe(2);
    expect(globalThis.fetch.mock.calls.some(([url]) => String(url).includes("media_publish"))).toBe(false);
  });
  test("DM rejeitada não é gravada como enviada e todas as leituras usam a mesma empresa", async () => {
    resolveQuery = q => {
      if (q.action !== "select") return standardQuery(q);
      if (q.table === "contatos") return { data: { id: "contact-B", opt_out: false }, error: null };
      if (q.table === "conversas") return { data: { id: "conversation-B", modo: "automatico", nao_lidas: 0 }, error: null };
      if (q.table === "mensagens") return { data: null, count: 2, error: null };
      if (q.table === "automacoes") return { data: [{ id: "automation-B", tipo: "palavra_chave_dm", palavras: ["preço"], resposta_dm: "Resposta", botoes: [] }], error: null };
      return standardQuery(q);
    };
    globalThis.fetch = mock(async (url, init) => init?.method === "POST" ? Response.json({ error: { message: "rejected" } }, { status: 400 }) : Response.json({ username: "test" }));
    await processarWebhook({ entry: [{ id: "instagram-1", messaging: [{ sender: { id: "contact" }, message: { text: "preço", mid: "incoming-B" } }] }] });
    const messages = calls.filter(q => q.table === "mensagens" && q.action === "insert");
    expect(messages.map(q => q.value.direcao)).toEqual(["recebida"]);
    expect(messages[0]?.value.organizacao_id).toBe(ORG_B);
    expect(calls.filter(q => ["contatos", "conversas", "mensagens", "automacoes"].includes(q.table) && q.action === "select").every(q => filter(q, "organizacao_id") === ORG_B)).toBe(true);
    expect(calls.find(q => q.table === "eventos_webhook" && q.value.tipo === "erro_envio_dm")?.value.organizacao_id).toBe(ORG_B);
  });
});

describe("Dono da plataforma", () => {
  test("libera só quando o RPC responde true", async () => {
    const { assertDonoPlataforma } = await import("../src/lib/organizacao.server.ts");
    const rpc = mock(async () => ({ data: true, error: null }));
    await assertDonoPlataforma({ rpc });
    expect(rpc).toHaveBeenCalledWith("eh_dono_plataforma");
    for (const response of [{ data: false, error: null }, { data: true, error: { message: "x" } }]) {
      await expect(assertDonoPlataforma({ rpc: async () => response })).rejects.toThrow("Disponível apenas para o administrador da plataforma.");
    }
  });
});

describe("Fase 5: IA só para o dono da plataforma", () => {
  test("exigir-equipe referencia eh_dono_plataforma", async () => {
    const src = await Bun.file("src/lib/exigir-equipe.server.ts").text();
    expect(src).toContain('rpc("eh_dono_plataforma")');
  });
  test("criarRascunhoDeImagens chama assertDonoPlataforma", async () => {
    const src = await Bun.file("src/lib/fotos-ia.functions.ts").text();
    expect(src).toContain("await assertDonoPlataforma(context.supabase)");
  });
});
