-- REVIEW ONLY. Apply after the reviewed get_my_assigned_school_classes RPC.
-- Preserve existing signature. No owner payload is returned and no data is
-- mutated. Ambiguous assignment or multiple live workspaces returns no row.
-- A returning GVCN gets a new unused workspace ID instead of reviving archives.
CREATE OR REPLACE FUNCTION public.bes_get_my_assigned_homeroom()
RETURNS TABLE(workspace_id text,class_name text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
 WITH eligible AS (
   SELECT a.class_name AS name
   FROM public.get_my_assigned_school_classes() a
   WHERE auth.uid() IS NOT NULL AND a.assignment_type='homeroom'
     AND a.class_payload->>'schoolYear'=public.bes_current_school_year()
     AND a.class_payload->>'masterRosterVerified'='true'
 ), single_assignment AS (
   SELECT min(name) AS name FROM eligible HAVING count(*)=1
 ), existing AS (
   SELECT w.workspace_id FROM public.bes_homeroom_workspaces w
   JOIN single_assignment s ON s.name=w.class_name
   WHERE w.owner_id=auth.uid() AND w.school_year=public.bes_current_school_year()
     AND w.status<>'archived'
 ), base AS (
   SELECT s.name,'school-'||regexp_replace(lower(s.name||'-'||public.bes_current_school_year()),'[^a-z0-9]+','-','g') AS base_id
   FROM single_assignment s
 ), choices AS (
   SELECT b.name,CASE WHEN n=0 THEN b.base_id ELSE b.base_id||'-reassigned-'||n::text END AS id,n
   FROM base b CROSS JOIN generate_series(0,100)n
 ), available AS (
   SELECT c.id,c.name FROM choices c
   WHERE NOT EXISTS(SELECT 1 FROM public.bes_homeroom_workspaces w WHERE w.owner_id=auth.uid() AND w.workspace_id=c.id)
   ORDER BY c.n LIMIT 1
 )
 SELECT e.workspace_id,b.name FROM existing e CROSS JOIN base b WHERE (SELECT count(*) FROM existing)=1
 UNION ALL
 SELECT a.id,a.name FROM available a WHERE NOT EXISTS(SELECT 1 FROM existing);
$$;
REVOKE ALL ON FUNCTION public.bes_get_my_assigned_homeroom() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.bes_get_my_assigned_homeroom() TO authenticated;
