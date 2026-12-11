-- Exercise the requested role-sync trigger without persisting any test changes.
BEGIN;
DO $$
DECLARE
  usuario uuid := current_setting('quitamany.test_user_id')::uuid;
  empresa constant uuid := '00000000-0000-4000-8000-000000000001';
  papel_atual public.app_role;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = usuario) THEN
    RAISE EXCEPTION 'Create a temporary test user and set quitamany.test_user_id before running';
  END IF;
  UPDATE public.user_roles SET role = 'editor' WHERE user_id = usuario;
  SELECT papel INTO papel_atual FROM public.membros WHERE user_id = usuario AND organizacao_id = empresa;
  IF papel_atual IS DISTINCT FROM 'editor'::public.app_role THEN RAISE EXCEPTION 'UPDATE did not sync editor'; END IF;
  DELETE FROM public.user_roles WHERE user_id = usuario;
  SELECT papel INTO papel_atual FROM public.membros WHERE user_id = usuario AND organizacao_id = empresa;
  IF papel_atual IS DISTINCT FROM 'pendente'::public.app_role THEN RAISE EXCEPTION 'DELETE did not sync pendente'; END IF;
  INSERT INTO public.user_roles(user_id, role) VALUES (usuario, 'admin');
  SELECT papel INTO papel_atual FROM public.membros WHERE user_id = usuario AND organizacao_id = empresa;
  IF papel_atual IS DISTINCT FROM 'admin'::public.app_role THEN RAISE EXCEPTION 'INSERT did not sync admin'; END IF;
END $$;
ROLLBACK;
