// Server-only: processa eventos do webhook do Instagram
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { ehParada, ehRetorno } from "@/lib/opt-out";

import { configPorContaInstagram } from "@/lib/organizacao.server";
import { GRAPH } from "@/lib/graph";

type Automacao = {
  id: string;
  nome: string;
  tipo: "gatilho_comentario" | "palavra_chave_dm" | "boas_vindas";
  ativa: boolean;
  palavras: string[];
  post_ig_id: string | null;
  resposta_comentario: string | null;
  resposta_dm: string;
  botoes: Array<{ titulo: string }>;
  etiqueta_aplicar: string | null;
  execucoes: number;
};

type IgConfig = {
  id: string;
  ig_user_id: string;
  access_token: string;
  page_id: string | null;
  page_access_token: string | null;
  organizacao_id: string;
};

async function logEvento(tipo: string, payload: unknown, erro?: string, organizacaoId?: string) {
  await (supabaseAdmin as any).from("eventos_webhook").insert({
    tipo,
    payload: payload as any,
    processado: !erro,
    erro: erro ?? null,
    ...(organizacaoId ? { organizacao_id: organizacaoId } : {}),
  });
}

// Retorna o page access token do cfg, buscando/persistindo se necessário.
// A API do Instagram (mensagens/comentários/perfil do remetente) exige page token,
// não o token de usuário.
async function getPageToken(cfg: IgConfig): Promise<string | null> {
  const org = cfg.organizacao_id;
  if (cfg.page_access_token) return cfg.page_access_token;
  if (!cfg.page_id) {
    await logEvento("erro_page_token", { cfg_id: cfg.id }, "page_id ausente em ig_config", org);
    return null;
  }
  try {
    const r = await fetch(
      `${GRAPH}/${cfg.page_id}?fields=access_token&access_token=${encodeURIComponent(cfg.access_token)}`,
    );
    const j: any = await r.json().catch(() => ({}));
    if (!r.ok || !j?.access_token) {
      await logEvento("erro_page_token", j, j?.error?.message ?? `HTTP ${r.status}`, org);
      return null;
    }
    const pageToken = j.access_token as string;
    await (supabaseAdmin as any)
      .from("ig_config")
      .update({ page_access_token: pageToken })
      .eq("organizacao_id", org).eq("id", cfg.id);
    return pageToken;
  } catch (e: any) {
    await logEvento("erro_page_token", { err: e?.message ?? String(e) }, e?.message ?? String(e), org);
    return null;
  }
}

async function fetchUserInfo(token: string, userId: string) {
  try {
    const url = `${GRAPH}/${userId}?fields=username,name,profile_pic&access_token=${encodeURIComponent(token)}`;
    const r = await fetch(url);
    const j = await r.json();
    if (j.error) return null;
    return { username: j.username as string | undefined, nome: j.name as string | undefined, foto_url: j.profile_pic as string | undefined };
  } catch {
    return null;
  }
}

async function upsertContato(org: string, igId: string, extra: { username?: string; nome?: string; foto_url?: string }) {
  const { data: existing } = await (supabaseAdmin as any)
    .from("contatos")
    .select("*").eq("organizacao_id", org).eq("ig_id", igId)
    .maybeSingle();
  const now = new Date().toISOString();
  if (existing) {
    await (supabaseAdmin as any)
      .from("contatos")
      .update({
        username: extra.username ?? existing.username,
        nome: extra.nome ?? existing.nome,
        foto_url: extra.foto_url ?? existing.foto_url,
        ultima_interacao: now,
      })
      .eq("organizacao_id", org).eq("id", existing.id);
    return existing;
  }
  const { data: created } = await (supabaseAdmin as any)
    .from("contatos")
    .insert({ organizacao_id: org,
      ig_id: igId,
      username: extra.username ?? null,
      nome: extra.nome ?? null,
      foto_url: extra.foto_url ?? null,
      primeira_interacao: now,
      ultima_interacao: now,
    })
    .select("*")
    .single();
  return created;
}

async function upsertConversa(org: string, contatoId: string) {
  const { data: existing } = await (supabaseAdmin as any)
    .from("conversas")
    .select("*").eq("organizacao_id", org).eq("contato_id", contatoId)
    .maybeSingle();
  if (existing) return existing;
  const { data: created } = await (supabaseAdmin as any)
    .from("conversas")
    .insert({ organizacao_id: org, contato_id: contatoId, modo: "automatico", nao_lidas: 0 })
    .select("*")
    .single();
  return created;
}

async function sendDM(pageId: string, pageToken: string, recipient: { id?: string; comment_id?: string }, text: string, botoes?: Array<{ titulo: string }>) {
  const message: any = { text };
  if (botoes && botoes.length > 0) {
    message.quick_replies = botoes.slice(0, 3).map((b) => ({
      content_type: "text",
      title: b.titulo,
      payload: b.titulo.toUpperCase().replace(/\s+/g, "_"),
    }));
  }
  const body = { recipient, message };
  const r = await fetch(`${GRAPH}/${pageId}/messages?access_token=${encodeURIComponent(pageToken)}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, body: j };
}

async function replyToComment(commentId: string, token: string, text: string) {
  const url = `${GRAPH}/${commentId}/replies`;
  const r = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ message: text, access_token: token }),
  });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, body: j };
}

async function saveMensagem(org: string,
  conversaId: string,
  direcao: "recebida" | "enviada",
  texto: string,
  enviadaPor: "robo" | "humano" | null,
  payload?: any,
  mid?: string | null,
) {
  await (supabaseAdmin as any).from("mensagens").insert({ organizacao_id: org,
    conversa_id: conversaId,
    direcao,
    texto,
    enviada_por: enviadaPor,
    payload_bruto: payload ?? null,
    mid: mid ?? null,
  });
}

async function dentroDaJanela(org: string, conversaId: string): Promise<boolean> {
  const { data } = await (supabaseAdmin as any)
    .from("conversas")
    .select("janela_expira_em").eq("organizacao_id", org).eq("id", conversaId)
    .maybeSingle();
  const j = data?.janela_expira_em;
  if (!j) return true;
  return new Date(j).getTime() > Date.now();
}

async function primeiraMensagemDoRobo(org: string, conversaId: string): Promise<boolean> {
  const { count } = await (supabaseAdmin as any)
    .from("mensagens")
    .select("id", { count: "exact", head: true }).eq("organizacao_id", org).eq("conversa_id", conversaId)
    .eq("direcao", "enviada")
    .eq("enviada_por", "robo");
  return (count ?? 0) === 0;
}

function comRodapeOptOut(texto: string): string {
  return `${texto}\n\nResponda PARAR para não receber mais mensagens.`;
}


async function updateConversaAfterReceive(org: string, conversaId: string, texto: string) {
  const now = new Date();
  const janela = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
  const { data: c } = await (supabaseAdmin as any)
    .from("conversas")
    .select("nao_lidas").eq("organizacao_id", org).eq("id", conversaId)
    .single();
  await (supabaseAdmin as any)
    .from("conversas")
    .update({
      ultima_mensagem: texto,
      ultima_msg_em: now.toISOString(),
      janela_expira_em: janela,
      nao_lidas: (c?.nao_lidas ?? 0) + 1,
    })
    .eq("organizacao_id", org).eq("id", conversaId);
}

async function updateConversaAfterSend(org: string, conversaId: string, texto: string) {
  await (supabaseAdmin as any)
    .from("conversas")
    .update({ ultima_mensagem: texto, ultima_msg_em: new Date().toISOString() }).eq("organizacao_id", org).eq("id", conversaId);
}

async function aplicarEtiqueta(org: string, contatoId: string, etiqueta: string) {
  const { data } = await (supabaseAdmin as any).from("contatos").select("etiquetas").eq("organizacao_id", org).eq("id", contatoId).single();
  const atuais: string[] = data?.etiquetas ?? [];
  if (atuais.includes(etiqueta)) return;
  await (supabaseAdmin as any).from("contatos").update({ etiquetas: [...atuais, etiqueta] }).eq("organizacao_id", org).eq("id", contatoId);
}

async function incAutomacao(org: string, id: string) {
  const { data } = await (supabaseAdmin as any).from("automacoes").select("execucoes").eq("organizacao_id", org).eq("id", id).single();
  await (supabaseAdmin as any).from("automacoes").update({ execucoes: (data?.execucoes ?? 0) + 1 }).eq("organizacao_id", org).eq("id", id);
}

function matchPalavra(texto: string, palavras: string[]) {
  const t = texto.toLowerCase();
  return palavras.some((p) => p && t.includes(p.toLowerCase()));
}

async function getAutomacoes(org: string, tipo: Automacao["tipo"]): Promise<Automacao[]> {
  const { data } = await (supabaseAdmin as any)
    .from("automacoes")
    .select("*").eq("organizacao_id", org).eq("tipo", tipo)
    .eq("ativa", true);
  return (data as Automacao[]) ?? [];
}

async function handleComentario(cfg: IgConfig, value: any) {
  const org = cfg.organizacao_id;
  const commentId: string = value.id;
  const texto: string = value.text ?? "";
  const mediaId: string | undefined = value.media?.id;
  const from = value.from ?? {};

  // Ignora comentários da própria conta
  if (from?.id && from.id === cfg.ig_user_id) return;

  const autos = await getAutomacoes(org, "gatilho_comentario");
  if (autos.length === 0) return;

  const pageToken = await getPageToken(cfg);
  if (!cfg.page_id || !pageToken) {
    await logEvento("erro_page_token", { comment_id: commentId }, "page_id/page_access_token indisponíveis", org);
    return;
  }

  for (const a of autos) {
    if (a.post_ig_id && mediaId && a.post_ig_id !== mediaId) continue;
    if (!matchPalavra(texto, a.palavras)) continue;

    if (a.resposta_comentario) {
      const r = await replyToComment(commentId, pageToken, a.resposta_comentario);
      if (!r.ok && r.body?.error?.code === 190) {
        await logEvento("token_expirado", r.body, "Token expirado", org);
        return;
      }
    }

    // Private reply via DM (não aplica checagem de janela de 24h; regra própria da Meta para comentários)
    const info = from?.id ? await fetchUserInfo(pageToken, from.id) : null;
    let contato: any = null;
    if (from?.id) {
      contato = await upsertContato(org, from.id, { username: info?.username ?? from.username, nome: info?.nome, foto_url: info?.foto_url });
    }

    // Se o contato optou por sair, não envia a DM privada — mas o comentário público já foi respondido acima.
    if (contato?.opt_out === true) {
      await logEvento("opt_out_bloqueou_dm_comentario", { contato_id: contato.id, comment_id: commentId }, undefined, org);
      await incAutomacao(org, a.id);
      break;
    }

    const conv = contato ? await upsertConversa(org, contato.id) : null;
    const textoDM = conv && (await primeiraMensagemDoRobo(org, conv.id))
      ? comRodapeOptOut(a.resposta_dm)
      : a.resposta_dm;
    const send = await sendDM(cfg.page_id, pageToken, { comment_id: commentId }, textoDM, a.botoes);
    if (!send.ok) {
      const errMsg = send.body?.error?.message ?? "Falha ao enviar DM";
      await logEvento("erro_envio_dm", send.body, errMsg, org);
      if (send.body?.error?.code === 190) return;
      break;
    }
    if (contato && conv) {
      await saveMensagem(org, conv.id, "enviada", textoDM, "robo", send.body);
      await updateConversaAfterSend(org, conv.id, textoDM);
      if (a.etiqueta_aplicar) await aplicarEtiqueta(org, contato.id, a.etiqueta_aplicar);
    }
    await incAutomacao(org, a.id);
    break;
  }
}

async function handleMensagem(org: string, pageId: string, pageToken: string, sender: string, texto: string, payload: any) {
  const info = await fetchUserInfo(pageToken, sender);
  const contato = await upsertContato(org, sender, { username: info?.username, nome: info?.nome, foto_url: info?.foto_url });
  const conv = await upsertConversa(org, contato.id);
  const mid = payload?.message?.mid ?? null;
  await saveMensagem(org, conv.id, "recebida", texto, null, payload, mid);
  await updateConversaAfterReceive(org, conv.id, texto);

  // ---- Opt-out / retorno (antes de qualquer automação) ----
  if (ehRetorno(texto)) {
    await (supabaseAdmin as any)
      .from("contatos")
      .update({ opt_out: false, opt_out_em: null }).eq("organizacao_id", org).eq("id", contato.id);
    const send = await sendDM(pageId, pageToken, { id: sender }, "Pronto! Você voltou a receber nossas mensagens.");
    if (send.ok) {
      await saveMensagem(org, conv.id, "enviada", "Pronto! Você voltou a receber nossas mensagens.", "robo", send.body);
      await updateConversaAfterSend(org, conv.id, "Pronto! Você voltou a receber nossas mensagens.");
    } else {
      await logEvento("erro_envio_dm", send.body, send.body?.error?.message ?? "Falha ao enviar DM (retorno)", org);
    }
    return;
  }

  if (ehParada(texto)) {
    await (supabaseAdmin as any)
      .from("contatos")
      .update({ opt_out: true, opt_out_em: new Date().toISOString() }).eq("organizacao_id", org).eq("id", contato.id);
    const msg = "Você não receberá mais mensagens automáticas. Envie VOLTAR quando quiser retomar.";
    const send = await sendDM(pageId, pageToken, { id: sender }, msg);
    if (send.ok) {
      await saveMensagem(org, conv.id, "enviada", msg, "robo", send.body);
      await updateConversaAfterSend(org, conv.id, msg);
    } else {
      await logEvento("erro_envio_dm", send.body, send.body?.error?.message ?? "Falha ao enviar DM (parada)", org);
    }
    return;
  }

  // Se contato já estava em opt-out, robô não responde. Mensagem já foi gravada para atendimento humano.
  const { data: contatoAtual } = await (supabaseAdmin as any)
    .from("contatos")
    .select("opt_out").eq("organizacao_id", org).eq("id", contato.id)
    .maybeSingle();
  if (contatoAtual?.opt_out === true) return;

  // Não responder se modo humano
  const { data: convAtual } = await (supabaseAdmin as any)
    .from("conversas")
    .select("modo").eq("organizacao_id", org).eq("id", conv.id)
    .single();
  if (convAtual?.modo === "humano") return;

  // Primeira mensagem? conta mensagens recebidas
  const { count } = await (supabaseAdmin as any)
    .from("mensagens")
    .select("id", { count: "exact", head: true }).eq("organizacao_id", org).eq("conversa_id", conv.id)
    .eq("direcao", "recebida");

  if (count === 1) {
    const bv = await getAutomacoes(org, "boas_vindas");
    if (bv.length > 0) {
      const a = bv[0];
      if (!(await dentroDaJanela(org, conv.id))) {
        await logEvento("fora_da_janela", { conversa_id: conv.id, automacao_id: a.id, tipo: "boas_vindas" }, undefined, org);
        return;
      }
      const textoBV = (await primeiraMensagemDoRobo(org, conv.id)) ? comRodapeOptOut(a.resposta_dm) : a.resposta_dm;
      const send = await sendDM(pageId, pageToken, { id: sender }, textoBV, a.botoes);
      if (send.ok) {
        await saveMensagem(org, conv.id, "enviada", textoBV, "robo", send.body);
        await updateConversaAfterSend(org, conv.id, textoBV);
        if (a.etiqueta_aplicar) await aplicarEtiqueta(org, contato.id, a.etiqueta_aplicar);
        await incAutomacao(org, a.id);
        return;
      }
      const errMsg = send.body?.error?.message ?? "Falha ao enviar DM";
      await logEvento("erro_envio_dm", send.body, errMsg, org);
      if (send.body?.error?.code === 190) return;
    }
  }

  const kws = await getAutomacoes(org, "palavra_chave_dm");
  for (const a of kws) {
    if (!matchPalavra(texto, a.palavras)) continue;
    if (!(await dentroDaJanela(org, conv.id))) {
      await logEvento("fora_da_janela", { conversa_id: conv.id, automacao_id: a.id, tipo: "palavra_chave_dm" }, undefined, org);
      break;
    }
    const textoKW = (await primeiraMensagemDoRobo(org, conv.id)) ? comRodapeOptOut(a.resposta_dm) : a.resposta_dm;
    const send = await sendDM(pageId, pageToken, { id: sender }, textoKW, a.botoes);
    if (send.ok) {
      await saveMensagem(org, conv.id, "enviada", textoKW, "robo", send.body);
      await updateConversaAfterSend(org, conv.id, textoKW);
      if (a.etiqueta_aplicar) await aplicarEtiqueta(org, contato.id, a.etiqueta_aplicar);
      await incAutomacao(org, a.id);
    } else {
      const errMsg = send.body?.error?.message ?? "Falha ao enviar DM";
      await logEvento("erro_envio_dm", send.body, errMsg, org);
    }
    break;
  }
}

async function handleUnsend(org: string, mid: string) {
  const { data: msg } = await (supabaseAdmin as any)
    .from("mensagens")
    .select("id, conversa_id").eq("organizacao_id", org).eq("mid", mid)
    .maybeSingle();
  if (!msg) return;
  await (supabaseAdmin as any).from("mensagens").update({ apagada: true }).eq("organizacao_id", org).eq("id", msg.id);

  // Se era a última mensagem da conversa, ajusta ultima_mensagem
  const { data: ultima } = await (supabaseAdmin as any)
    .from("mensagens")
    .select("id").eq("organizacao_id", org).eq("conversa_id", msg.conversa_id)
    .order("criado_em", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (ultima?.id === msg.id) {
    await (supabaseAdmin as any)
      .from("conversas")
      .update({ ultima_mensagem: "Mensagem apagada" }).eq("organizacao_id", org).eq("id", msg.conversa_id);
  }
}

export async function processarWebhook(body: any): Promise<{ ok: true }> {
  const entries = body?.entry ?? [];
  for (const entry of entries) {
    const cfg = await configPorContaInstagram(String(entry.id));
    if (!cfg) {
      await logEvento("conta_desconhecida", { entry_id: entry.id });
      continue;
    }
    const org = cfg.organizacao_id;
    await logEvento("webhook_recebido", body, undefined, org);
    const pageToken = await getPageToken(cfg);
    // DMs
    const messaging = entry.messaging ?? [];
    for (const m of messaging) {
      const senderId = m.sender?.id;
      const isEcho = m.message?.is_echo === true;
      const isDeleted = m.message?.is_deleted === true;
      // Ignora ecos da própria conta
      if (isEcho) continue;
      if (!cfg) continue;
      if (senderId && senderId === cfg.ig_user_id) continue;

      // Exclusão de mensagem pelo remetente (unsend) — não roda automação
      if (isDeleted) {
        const midDel = m.message?.mid;
        if (midDel) {
          try {
            await handleUnsend(org, midDel);
          } catch (e: any) {
            await logEvento("erro_unsend", m, e?.message ?? String(e), org);
          }
        }
        continue;
      }

      const texto = m.message?.text ?? "";
      if (!texto || !senderId) continue;
      if (!cfg.page_id || !pageToken) {
        await logEvento("erro_page_token", { sender: senderId }, "page_id/page_access_token indisponíveis", org);
        continue;
      }
      try {
        await handleMensagem(org, cfg.page_id, pageToken, senderId, texto, m);
      } catch (e: any) {
        await logEvento("erro_mensagem", m, e?.message ?? String(e), org);
      }
    }
    // Comentários
    const changes = entry.changes ?? [];
    for (const ch of changes) {
      if (ch.field !== "comments") continue;
      try {
        await handleComentario(cfg, ch.value);
      } catch (e: any) {
        await logEvento("erro_comentario", ch, e?.message ?? String(e), org);
      }
    }
  }
  return { ok: true };
}
