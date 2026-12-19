-- REVIEW ONLY, not an applied migration.
-- Narrow canonical mutation to approved managers; do not alter owner-scoped,
-- historical and legacy tables or SELECT behavior. Deploy ONLY after all consumer
-- write flows and approved RPCs are reviewed. Trigger covers legacy definer RPCs.
-- A separate later migration must enforce RPC-only writes, global uniqueness and
-- transaction-safe cross-class transfers. This gate alone is not that guarantee.
CREATE OR REPLACE FUNCTION public.bes_guard_master_roster_mutation_v2()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO public, pg_temp
AS $function$
DECLARE
  old_master boolean := false;
  new_master boolean := false;
BEGIN
  IF TG_OP <> 'INSERT' THEN
    old_master := OLD.roster_key LIKE 'class:%'
      AND OLD.roster_key='class:'||lower(trim(OLD.school_year))||'||'||lower(trim(OLD.class_name));
  END IF;
  IF TG_OP <> 'DELETE' THEN
    new_master := NEW.roster_key LIKE 'class:%'
      AND NEW.roster_key='class:'||lower(trim(NEW.school_year))||'||'||lower(trim(NEW.class_name));
  END IF;
  IF old_master OR new_master THEN
    IF TG_OP='DELETE' THEN
      RAISE EXCEPTION 'Canonical class roster cannot be deleted' USING ERRCODE='42501';
    END IF;
    IF auth.uid() IS NULL OR NOT (
       public.is_admin() OR (
         public.can_manage_brian_team() AND EXISTS (
           SELECT 1 FROM public.school_class_registries r
           WHERE r.owner_id=auth.uid()
             AND EXISTS (SELECT 1 FROM jsonb_array_elements(
                CASE WHEN jsonb_typeof(r.payload->'classes')='array'
                  THEN r.payload->'classes' ELSE '[]'::jsonb END) c
                WHERE c->>'className'=NEW.class_name)
         )
       )
    ) THEN
      RAISE EXCEPTION 'Use Brian Team to maintain the master roster' USING ERRCODE='42501';
    END IF;
    IF NOT public.bes_is_current_school_year(NEW.school_year) THEN
      RAISE EXCEPTION 'Historical roster is read-only' USING ERRCODE='42501';
    END IF;
    IF TG_OP='UPDATE' THEN
      IF NOT old_master OR NOT new_master OR
        (OLD.roster_key,OLD.class_name,OLD.school_year,OLD.created_by)
          IS DISTINCT FROM (NEW.roster_key,NEW.class_name,NEW.school_year,NEW.created_by) THEN
        RAISE EXCEPTION 'Canonical roster identity is immutable' USING ERRCODE='42501';
      END IF;
    END IF;
    IF NEW.updated_by IS DISTINCT FROM auth.uid() THEN
      RAISE EXCEPTION 'Roster actor does not match authenticated account' USING ERRCODE='42501';
    END IF;
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.bes_guard_master_roster_mutation_v2() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS bes_guard_master_roster_mutation_v2 ON public.bes_class_rosters;
CREATE TRIGGER bes_guard_master_roster_mutation_v2
BEFORE INSERT OR UPDATE OR DELETE ON public.bes_class_rosters
FOR EACH ROW EXECUTE FUNCTION public.bes_guard_master_roster_mutation_v2();
