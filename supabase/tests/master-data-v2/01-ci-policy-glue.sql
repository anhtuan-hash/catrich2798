\set ON_ERROR_STOP on
DO $$ BEGIN IF current_database()<>'brian_master_ci' OR current_user<>'brian_ci' OR to_regclass('private.ci_history') IS NULL THEN RAISE EXCEPTION 'Disposable CI database required'; END IF; END $$;
-- Mirrors existing live select-policy delegate, after the candidate assignment RPC exists.
CREATE FUNCTION public.bes_has_any_class_assignment(p_class_name text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO public,pg_temp AS $$
 SELECT auth.uid() IS NOT NULL AND nullif(trim(p_class_name),'') IS NOT NULL AND EXISTS(
 SELECT 1 FROM public.get_my_assigned_school_classes() AS a WHERE lower(trim(a.class_name))=lower(trim(p_class_name)))
$$;
-- The review replaces the function body in place; create the actual policy after candidate DDL.
