import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useDonoPlataforma } from "@/hooks/use-dono-plataforma";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const AVISO = "Envie este link para a pessoa (WhatsApp ou e-mail). Vale por 7 dias e só funciona com o e-mail informado.";

function linkDoConvite(token: string): string {
  return `${window.location.origin}/auth?convite=${token}`;
}

async function copiar(token: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(linkDoConvite(token));
    toast.success("Link copiado");
  } catch {
    toast.error("Não consegui copiar. Selecione o link e copie manualmente.");
  }
}

export function ConvitesSection() {
  const qc = useQueryClient();
  const { data: dono } = useDonoPlataforma();
  const [email, setEmail] = useState("");
  const [papel, setPapel] = useState<"editor" | "admin">("editor");
  const [empresa, setEmpresa] = useState("");
  const [emailEmpresa, setEmailEmpresa] = useState("");
  const [gerado, setGerado] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const { data: pendentes = [] } = useQuery({
    queryKey: ["convites-pendentes"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("convites")
        .select("id, token, email, nome_empresa, organizacao_id, expira_em")
        .is("aceito_em", null)
        .gt("expira_em", new Date().toISOString())
        .order("criado_em", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const inserir = async (linha: {
    email: string;
    papel: "editor" | "admin";
    organizacao_id: string | null;
    nome_empresa?: string;
  }): Promise<boolean> => {
    setSalvando(true);
    try {
      const { data, error } = await supabase.from("convites").insert(linha).select("token").single();
      if (error) {
        toast.error(error.message);
        return false;
      }
      setGerado(data.token);
      await copiar(data.token);
      qc.invalidateQueries({ queryKey: ["convites-pendentes"] });
      return true;
    } finally {
      setSalvando(false);
    }
  };

  const convidarEquipe = async () => {
    const e = email.trim().toLowerCase();
    if (!e) return toast.error("Informe o e-mail");
    const { data: org, error } = await supabase.rpc("minha_organizacao");
    if (error || !org) return toast.error(error?.message ?? "Sua conta não está vinculada a uma empresa.");
    if (await inserir({ email: e, papel, organizacao_id: org })) setEmail("");
  };

  const convidarEmpresa = async () => {
    const e = emailEmpresa.trim().toLowerCase();
    const nome = empresa.trim();
    if (!nome || !e) return toast.error("Informe o nome da empresa e o e-mail do responsável");
    if (await inserir({ email: e, papel: "admin", organizacao_id: null, nome_empresa: nome })) {
      setEmpresa("");
      setEmailEmpresa("");
    }
  };

  const cancelar = async (id: string) => {
    const { error } = await supabase.from("convites").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Convite cancelado");
    qc.invalidateQueries({ queryKey: ["convites-pendentes"] });
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2 rounded-lg border p-3">
        <Label htmlFor="convite-email">Convidar para a equipe</Label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input id="convite-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nome@exemplo.com" />
          <Select value={papel} onValueChange={(v) => setPapel(v as "editor" | "admin")}>
            <SelectTrigger className="sm:w-32" aria-label="Papel"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="editor">Editor</SelectItem>
              <SelectItem value="admin">Admin</SelectItem>
            </SelectContent>
          </Select>
          <Button onClick={convidarEquipe} disabled={salvando}>Gerar convite</Button>
        </div>
      </div>

      {dono && (
        <div className="space-y-2 rounded-lg border p-3">
          <Label htmlFor="convite-empresa">Convidar uma nova empresa</Label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input id="convite-empresa" value={empresa} onChange={(e) => setEmpresa(e.target.value)} placeholder="Nome da empresa" />
            <Input type="email" aria-label="E-mail do responsável" value={emailEmpresa} onChange={(e) => setEmailEmpresa(e.target.value)} placeholder="E-mail do responsável" />
            <Button onClick={convidarEmpresa} disabled={salvando}>Gerar convite</Button>
          </div>
        </div>
      )}

      {gerado && (
        <div className="space-y-2 rounded-lg bg-muted p-3 text-sm">
          <div className="flex gap-2">
            <Input readOnly value={linkDoConvite(gerado)} onFocus={(e) => e.currentTarget.select()} />
            <Button variant="outline" onClick={() => copiar(gerado)}><Copy className="mr-1.5 h-4 w-4" />Copiar</Button>
          </div>
          <p className="text-xs text-muted-foreground">{AVISO}</p>
        </div>
      )}

      <div className="space-y-2">
        <p className="text-sm font-medium">Convites pendentes</p>
        {pendentes.length === 0 && <p className="text-sm text-muted-foreground">Nenhum convite pendente.</p>}
        {pendentes.map((c) => (
          <div key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg border p-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{c.email}</p>
              {c.organizacao_id === null && (
                <Badge variant="secondary" className="mt-1 text-[10px]">Empresa nova: {c.nome_empresa}</Badge>
              )}
            </div>
            <div className="flex shrink-0 gap-1">
              <Button variant="ghost" size="icon" onClick={() => copiar(c.token)} aria-label="Copiar link"><Copy className="h-4 w-4" /></Button>
              <Button variant="ghost" size="icon" onClick={() => cancelar(c.id)} aria-label="Cancelar convite"><Trash2 className="h-4 w-4" /></Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
