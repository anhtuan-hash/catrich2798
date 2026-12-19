-- REVIEW ONLY; not applied. Install after verified assignment RPC and roster
-- mutation trigger have passed isolated authenticated tests. Previous policy
-- let the original creator read/update a canonical roster even after class
-- assignment was revoked. Keep approved owner-only historical/private reads.
-- Do not introduce any new SECURITY DEFINER endpoint.
CREATE OR REPLACE FUNCTION public.bes_can_access_class_roster_v3(p_roster_key text,p_created_by uuid,p_class_name text,p_school_year text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $function$
 SELECT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.approved=true)
 AND CASE
   WHEN p_roster_key='class:'||p_school_year||'||'||p_class_name
     AND p_class_name ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$'
     THEN CASE WHEN public.bes_is_current_school_year(p_school_year)
       THEN public.bes_has_any_class_assignment(p_class_name)
       ELSE p_created_by=auth.uid() END
   WHEN p_roster_key LIKE 'owner:%' THEN p_created_by=auth.uid()
   ELSE false
 END;
$function$;
REVOKE ALL ON FUNCTION public.bes_can_access_class_roster_v3(text,uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.bes_can_access_class_roster_v3(text,uuid,text,text) TO authenticated;

-- Restrict direct INSERT and UPDATE to the same approved management scope.
-- Old per-owner workspaces remain editable by their approved owner. The
-- existing trigger also prevents changing the canonical row identity and
-- permission bypass through privileged RPCs. No delete permission is added.
DROP POLICY IF EXISTS bes_class_rosters_insert ON public.bes_class_rosters;
CREATE POLICY bes_class_rosters_insert ON public.bes_class_rosters FOR INSERT TO authenticated
WITH CHECK (
 created_by=(SELECT auth.uid())
 AND EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=(SELECT auth.uid()) AND p.approved=true)
 AND (
  roster_key LIKE 'owner:%'
  OR (
   roster_key='class:'||school_year||'||'||class_name
   AND class_name ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$'
   AND public.bes_is_current_school_year(school_year)
   AND (public.is_admin() OR (
     public.can_manage_brian_team() AND EXISTS(
       SELECT 1 FROM public.school_class_registries r
       CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(r.payload->'classes')='array' THEN r.payload->'classes' ELSE '[]'::jsonb END)c
       WHERE r.owner_id=(SELECT auth.uid())
         AND coalesce(nullif(r.payload->>'schoolYear',''),public.bes_current_school_year())=bes_class_rosters.school_year
         AND c->>'className'=bes_class_rosters.class_name
         AND coalesce(nullif(c->>'schoolYear',''),public.bes_current_school_year())=bes_class_rosters.school_year
     )
   ))
  )
 )
);
DROP POLICY IF EXISTS bes_class_rosters_update ON public.bes_class_rosters;
CREATE POLICY bes_class_rosters_update ON public.bes_class_rosters FOR UPDATE TO authenticated
USING (
 public.bes_can_access_class_roster_v3(roster_key,created_by,class_name,school_year)
 AND (
  roster_key LIKE 'owner:%' OR
  (roster_key='class:'||school_year||'||'||class_name
   AND public.bes_is_current_school_year(school_year)
   AND (public.is_admin() OR (
      public.can_manage_brian_team() AND EXISTS(
       SELECT 1 FROM public.school_class_registries r
       CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(r.payload->'classes')='array' THEN r.payload->'classes' ELSE '[]'::jsonb END)c
       WHERE r.owner_id=(SELECT auth.uid())
         AND coalesce(nullif(r.payload->>'schoolYear',''),public.bes_current_school_year())=bes_class_rosters.school_year
         AND c->>'className'=bes_class_rosters.class_name
         AND coalesce(nullif(c->>'schoolYear',''),public.bes_current_school_year())=bes_class_rosters.school_year
      )
   )))
 )
)
WITH CHECK (
 public.bes_can_access_class_roster_v3(roster_key,created_by,class_name,school_year)
 AND (
  roster_key LIKE 'owner:%' OR
  (roster_key='class:'||school_year||'||'||class_name
   AND public.bes_is_current_school_year(school_year)
   AND (public.is_admin() OR (
      public.can_manage_brian_team() AND EXISTS(
       SELECT 1 FROM public.school_class_registries r
       CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(r.payload->'classes')='array' THEN r.payload->'classes' ELSE '[]'::jsonb END)c
       WHERE r.owner_id=(SELECT auth.uid())
         AND coalesce(nullif(r.payload->>'schoolYear',''),public.bes_current_school_year())=bes_class_rosters.school_year
         AND c->>'className'=bes_class_rosters.class_name
         AND coalesce(nullif(c->>'schoolYear',''),public.bes_current_school_year())=bes_class_rosters.school_year
      )
   )))
 )
);
