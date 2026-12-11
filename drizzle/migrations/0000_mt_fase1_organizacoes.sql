CREATE TABLE public.organizacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.membros (
  organizacao_id uuid NOT NULL REFERENCES public.organizacoes(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  papel public.app_role NOT NULL DEFAULT 'pendente',
  criado_em timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organizacao_id, user_id),
  UNIQUE (user_id)
);

GRANT SELECT ON public.organizacoes, public.membros TO authenticated;
GRANT ALL ON public.organizacoes, public.membros TO service_role;
ALTER TABLE public.organizacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.membros ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.minha_organizacao()
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT organizacao_id FROM public.membros WHERE user_id = auth.uid() $$;
REVOKE EXECUTE ON FUNCTION public.minha_organizacao() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.minha_organizacao() TO authenticated, service_role;

CREATE POLICY "membro le sua organizacao" ON public.organizacoes
  FOR SELECT TO authenticated USING (id = public.minha_organizacao());
CREATE POLICY "membro le colegas" ON public.membros
  FOR SELECT TO authenticated USING (user_id = auth.uid() OR organizacao_id = public.minha_organizacao());

INSERT INTO public.organizacoes (id, nome)
VALUES ('00000000-0000-4000-8000-000000000001', 'Quitanda 3D');

INSERT INTO public.membros (organizacao_id, user_id, papel)
SELECT DISTINCT ON (user_id) '00000000-0000-4000-8000-000000000001'::uuid, user_id, role
FROM public.user_roles
ORDER BY user_id, CASE role WHEN 'admin' THEN 1 WHEN 'editor' THEN 2 ELSE 3 END;

-- Default TEMPORÁRIO: o código atual ainda não informa a organização. Será removido numa fase futura.
ALTER TABLE public.ig_config ADD COLUMN organizacao_id uuid NOT NULL DEFAULT '00000000-0000-4000-8000-000000000001' REFERENCES public.organizacoes(id);
ALTER TABLE public.automacoes ADD COLUMN organizacao_id uuid NOT NULL DEFAULT '00000000-0000-4000-8000-000000000001' REFERENCES public.organizacoes(id);
ALTER TABLE public.contatos ADD COLUMN organizacao_id uuid NOT NULL DEFAULT '00000000-0000-4000-8000-000000000001' REFERENCES public.organizacoes(id);
ALTER TABLE public.conversas ADD COLUMN organizacao_id uuid NOT NULL DEFAULT '00000000-0000-4000-8000-000000000001' REFERENCES public.organizacoes(id);
ALTER TABLE public.mensagens ADD COLUMN organizacao_id uuid NOT NULL DEFAULT '00000000-0000-4000-8000-000000000001' REFERENCES public.organizacoes(id);
ALTER TABLE public.posts_agendados ADD COLUMN organizacao_id uuid NOT NULL DEFAULT '00000000-0000-4000-8000-000000000001' REFERENCES public.organizacoes(id);
ALTER TABLE public.post_tentativas ADD COLUMN organizacao_id uuid NOT NULL DEFAULT '00000000-0000-4000-8000-000000000001' REFERENCES public.organizacoes(id);
ALTER TABLE public.eventos_webhook ADD COLUMN organizacao_id uuid NOT NULL DEFAULT '00000000-0000-4000-8000-000000000001' REFERENCES public.organizacoes(id);
ALTER TABLE public.meta_oauth_states ADD COLUMN organizacao_id uuid NOT NULL DEFAULT '00000000-0000-4000-8000-000000000001' REFERENCES public.organizacoes(id);

CREATE UNIQUE INDEX ig_config_uma_por_organizacao ON public.ig_config (organizacao_id);
CREATE UNIQUE INDEX contatos_organizacao_ig_id ON public.contatos (organizacao_id, ig_id);
CREATE INDEX idx_automacoes_org ON public.automacoes (organizacao_id);
CREATE INDEX idx_conversas_org ON public.conversas (organizacao_id);
CREATE INDEX idx_mensagens_org ON public.mensagens (organizacao_id);
CREATE INDEX idx_posts_org ON public.posts_agendados (organizacao_id);