CREATE OR REPLACE FUNCTION public.sync_membro_quitanda()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    UPDATE public.membros SET papel = 'pendente'
    WHERE user_id = OLD.user_id AND organizacao_id = '00000000-0000-4000-8000-000000000001';
    RETURN OLD;
  END IF;
  INSERT INTO public.membros (organizacao_id, user_id, papel)
  VALUES ('00000000-0000-4000-8000-000000000001', NEW.user_id, NEW.role)
  ON CONFLICT (user_id) DO UPDATE SET papel = EXCLUDED.papel
  WHERE public.membros.organizacao_id = '00000000-0000-4000-8000-000000000001';
  RETURN NEW;
END $$;

REVOKE EXECUTE ON FUNCTION public.sync_membro_quitanda() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_sync_membro_quitanda
AFTER INSERT OR UPDATE OR DELETE ON public.user_roles
FOR EACH ROW EXECUTE FUNCTION public.sync_membro_quitanda();

INSERT INTO public.membros (organizacao_id, user_id, papel)
SELECT DISTINCT ON (user_id) '00000000-0000-4000-8000-000000000001'::uuid, user_id, role
FROM public.user_roles
ORDER BY user_id, CASE role WHEN 'admin' THEN 1 WHEN 'editor' THEN 2 ELSE 3 END
ON CONFLICT (user_id) DO NOTHING;