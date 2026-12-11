CREATE OR REPLACE FUNCTION public.eh_dono_plataforma()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(public.minha_organizacao() = '00000000-0000-4000-8000-000000000001'::uuid, false)
     AND public.has_role(auth.uid(), 'admin')
$$;
REVOKE EXECUTE ON FUNCTION public.eh_dono_plataforma() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.eh_dono_plataforma() TO authenticated, service_role;

CREATE TABLE public.convites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token text NOT NULL UNIQUE DEFAULT (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')),
  organizacao_id uuid REFERENCES public.organizacoes(id) ON DELETE CASCADE,
  nome_empresa text,
  email text NOT NULL,
  papel public.app_role NOT NULL DEFAULT 'editor',
  criado_por uuid NOT NULL DEFAULT auth.uid(),
  criado_em timestamptz NOT NULL DEFAULT now(),
  expira_em timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  aceito_em timestamptz,
  aceito_por uuid,
  CONSTRAINT convites_papel_valido CHECK (papel <> 'pendente'),
  CONSTRAINT convites_empresa_nova CHECK (organizacao_id IS NOT NULL OR (papel = 'admin' AND length(trim(COALESCE(nome_empresa, ''))) > 0))
);
GRANT SELECT, INSERT, DELETE ON public.convites TO authenticated;
GRANT ALL ON public.convites TO service_role;
ALTER TABLE public.convites ENABLE ROW LEVEL SECURITY;

-- Admin vê e cria convites da própria empresa; só o dono da plataforma cria empresa nova.
CREATE POLICY "admin le convites" ON public.convites FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') AND (organizacao_id = public.minha_organizacao() OR (organizacao_id IS NULL AND public.eh_dono_plataforma())));
CREATE POLICY "admin cria convites" ON public.convites FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin') AND criado_por = auth.uid() AND aceito_em IS NULL
    AND (organizacao_id = public.minha_organizacao() OR (organizacao_id IS NULL AND public.eh_dono_plataforma())));
CREATE POLICY "admin apaga convites" ON public.convites FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin') AND (organizacao_id = public.minha_organizacao() OR (organizacao_id IS NULL AND public.eh_dono_plataforma())));

-- Aceite: exige o link secreto E o mesmo e-mail do convite.
CREATE OR REPLACE FUNCTION public.aceitar_convite(_token text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  eu uuid := auth.uid();
  meu_email text;
  c public.convites%ROWTYPE;
  destino uuid;
BEGIN
  IF eu IS NULL THEN RAISE EXCEPTION 'Faça login para aceitar o convite.'; END IF;
  SELECT lower(email) INTO meu_email FROM auth.users WHERE id = eu;
  SELECT * INTO c FROM public.convites WHERE token = _token FOR UPDATE;
  IF NOT FOUND OR c.aceito_em IS NOT NULL OR c.expira_em < now() THEN
    RAISE EXCEPTION 'Convite inválido, já usado ou vencido.';
  END IF;
  IF lower(trim(c.email)) IS DISTINCT FROM meu_email THEN
    RAISE EXCEPTION 'Este convite foi feito para outro e-mail.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.membros WHERE user_id = eu AND papel <> 'pendente') THEN
    RAISE EXCEPTION 'Sua conta já faz parte de uma empresa.';
  END IF;
  destino := c.organizacao_id;
  IF destino IS NULL THEN
    INSERT INTO public.organizacoes (nome) VALUES (trim(c.nome_empresa)) RETURNING id INTO destino;
  END IF;
  DELETE FROM public.membros WHERE user_id = eu;
  INSERT INTO public.membros (organizacao_id, user_id, papel) VALUES (destino, eu, c.papel);
  DELETE FROM public.user_roles WHERE user_id = eu;
  INSERT INTO public.user_roles (user_id, role) VALUES (eu, c.papel);
  UPDATE public.convites SET aceito_em = now(), aceito_por = eu WHERE id = c.id;
  RETURN destino;
END $$;
REVOKE EXECUTE ON FUNCTION public.aceitar_convite(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.aceitar_convite(text) TO authenticated;

-- Cadastro sem convite não entra mais na Quitanda: o gatilho só atualiza quem já é membro.
CREATE OR REPLACE FUNCTION public.sync_membro_quitanda()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    UPDATE public.membros SET papel = 'pendente' WHERE user_id = OLD.user_id;
    RETURN OLD;
  END IF;
  UPDATE public.membros SET papel = NEW.role WHERE user_id = NEW.user_id;
  RETURN NEW;
END $$;
