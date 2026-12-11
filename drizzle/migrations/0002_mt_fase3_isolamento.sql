-- A) Padrão da coluna passa a ser a empresa de quem está logado (sem login: Quitanda).
ALTER TABLE public.ig_config ALTER COLUMN organizacao_id SET DEFAULT COALESCE(public.minha_organizacao(), '00000000-0000-4000-8000-000000000001'::uuid);
ALTER TABLE public.automacoes ALTER COLUMN organizacao_id SET DEFAULT COALESCE(public.minha_organizacao(), '00000000-0000-4000-8000-000000000001'::uuid);
ALTER TABLE public.contatos ALTER COLUMN organizacao_id SET DEFAULT COALESCE(public.minha_organizacao(), '00000000-0000-4000-8000-000000000001'::uuid);
ALTER TABLE public.conversas ALTER COLUMN organizacao_id SET DEFAULT COALESCE(public.minha_organizacao(), '00000000-0000-4000-8000-000000000001'::uuid);
ALTER TABLE public.mensagens ALTER COLUMN organizacao_id SET DEFAULT COALESCE(public.minha_organizacao(), '00000000-0000-4000-8000-000000000001'::uuid);
ALTER TABLE public.posts_agendados ALTER COLUMN organizacao_id SET DEFAULT COALESCE(public.minha_organizacao(), '00000000-0000-4000-8000-000000000001'::uuid);
ALTER TABLE public.post_tentativas ALTER COLUMN organizacao_id SET DEFAULT COALESCE(public.minha_organizacao(), '00000000-0000-4000-8000-000000000001'::uuid);
ALTER TABLE public.eventos_webhook ALTER COLUMN organizacao_id SET DEFAULT COALESCE(public.minha_organizacao(), '00000000-0000-4000-8000-000000000001'::uuid);
ALTER TABLE public.meta_oauth_states ALTER COLUMN organizacao_id SET DEFAULT COALESCE(public.minha_organizacao(), '00000000-0000-4000-8000-000000000001'::uuid);

-- B) Trava por empresa. RESTRICTIVE: soma (AND) com as regras de papel que já existem.
CREATE POLICY "isolamento por empresa" ON public.ig_config AS RESTRICTIVE FOR ALL TO authenticated
  USING (organizacao_id = public.minha_organizacao())
  WITH CHECK (organizacao_id = public.minha_organizacao());
CREATE POLICY "isolamento por empresa" ON public.automacoes AS RESTRICTIVE FOR ALL TO authenticated
  USING (organizacao_id = public.minha_organizacao())
  WITH CHECK (organizacao_id = public.minha_organizacao());
CREATE POLICY "isolamento por empresa" ON public.contatos AS RESTRICTIVE FOR ALL TO authenticated
  USING (organizacao_id = public.minha_organizacao())
  WITH CHECK (organizacao_id = public.minha_organizacao());
CREATE POLICY "isolamento por empresa" ON public.conversas AS RESTRICTIVE FOR ALL TO authenticated
  USING (organizacao_id = public.minha_organizacao())
  WITH CHECK (organizacao_id = public.minha_organizacao()
    AND EXISTS (SELECT 1 FROM public.contatos p WHERE p.id = conversas.contato_id AND p.organizacao_id = conversas.organizacao_id));
CREATE POLICY "isolamento por empresa" ON public.mensagens AS RESTRICTIVE FOR ALL TO authenticated
  USING (organizacao_id = public.minha_organizacao())
  WITH CHECK (organizacao_id = public.minha_organizacao()
    AND EXISTS (SELECT 1 FROM public.conversas p WHERE p.id = mensagens.conversa_id AND p.organizacao_id = mensagens.organizacao_id));
CREATE POLICY "isolamento por empresa" ON public.posts_agendados AS RESTRICTIVE FOR ALL TO authenticated
  USING (organizacao_id = public.minha_organizacao())
  WITH CHECK (organizacao_id = public.minha_organizacao());
CREATE POLICY "isolamento por empresa" ON public.post_tentativas AS RESTRICTIVE FOR ALL TO authenticated
  USING (organizacao_id = public.minha_organizacao())
  WITH CHECK (organizacao_id = public.minha_organizacao()
    AND EXISTS (SELECT 1 FROM public.posts_agendados p WHERE p.id = post_tentativas.post_id AND p.organizacao_id = post_tentativas.organizacao_id));
CREATE POLICY "isolamento por empresa" ON public.eventos_webhook AS RESTRICTIVE FOR ALL TO authenticated
  USING (organizacao_id = public.minha_organizacao())
  WITH CHECK (organizacao_id = public.minha_organizacao());
CREATE POLICY "isolamento por empresa" ON public.meta_oauth_states AS RESTRICTIVE FOR ALL TO authenticated
  USING (organizacao_id = public.minha_organizacao())
  WITH CHECK (organizacao_id = public.minha_organizacao());

-- C) Papéis: admin só enxerga e altera gente da própria empresa.
CREATE POLICY "isolamento por empresa" ON public.user_roles AS RESTRICTIVE FOR ALL TO authenticated
  USING (user_id = auth.uid() OR EXISTS (SELECT 1 FROM public.membros m WHERE m.user_id = user_roles.user_id AND m.organizacao_id = public.minha_organizacao()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.membros m WHERE m.user_id = user_roles.user_id AND m.organizacao_id = public.minha_organizacao()));

-- D) O gatilho de papéis passa a valer para membros de qualquer empresa.
CREATE OR REPLACE FUNCTION public.sync_membro_quitanda()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    UPDATE public.membros SET papel = 'pendente' WHERE user_id = OLD.user_id;
    RETURN OLD;
  END IF;
  INSERT INTO public.membros (organizacao_id, user_id, papel)
  VALUES ('00000000-0000-4000-8000-000000000001', NEW.user_id, NEW.role)
  ON CONFLICT (user_id) DO UPDATE SET papel = EXCLUDED.papel;
  RETURN NEW;
END $$;

-- E) Unicidade: o mesmo cliente do Instagram pode falar com duas empresas; uma conta do Instagram pertence a uma só.
ALTER TABLE public.contatos DROP CONSTRAINT IF EXISTS contatos_ig_id_key;
CREATE UNIQUE INDEX ig_config_ig_user_id_unico ON public.ig_config (ig_user_id);

-- F) Arquivos: links públicos continuam funcionando (bucket é público), mas ninguém de fora lista os arquivos.
DROP POLICY IF EXISTS "leitura publica videos-instagram" ON storage.objects;
CREATE POLICY "equipe le videos-instagram" ON storage.objects
  FOR SELECT TO authenticated USING (
    bucket_id = 'videos-instagram'
    AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'editor'))
  );
CREATE POLICY "isolamento videos-instagram" ON storage.objects AS RESTRICTIVE FOR ALL TO authenticated
  USING (bucket_id <> 'videos-instagram' OR EXISTS (SELECT 1 FROM public.membros m WHERE m.user_id::text = owner_id AND m.organizacao_id = public.minha_organizacao()))
  WITH CHECK (bucket_id <> 'videos-instagram' OR public.minha_organizacao() IS NOT NULL);