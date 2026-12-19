-- REVIEW ONLY. Depends on the reviewed get_my_assigned_school_classes RPC
-- from wave 4. Apply this revised file AFTER homeroom revocation guard. Current-year school workspaces require verified current class
-- assignment AND unique active master identity, even when owned by the actor.
-- Retain workspace-local ID for historical records; canonical name/code read only.
-- Owned historical and private workspaces stay accessible to approved owner/admin.
-- New members without a corresponding Homeroom workspace require synchronization;
-- do not invent a student/workspace ID or promise that history exists.
CREATE OR REPLACE FUNCTION public.bes_search_student_support_students(p_query text DEFAULT ''::text, p_limit integer DEFAULT 30)
 RETURNS TABLE(student_ref text, code text, full_name text, workspace_id text, class_name text, school_year text, grade text, homeroom_owner_id uuid)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
declare
  v_query text := lower(trim(coalesce(p_query, '')));
  v_limit integer := greatest(1, least(50, coalesce(p_limit, 30)));
begin
  if auth.uid() is null or not exists(select 1 from public.profiles p where p.id=auth.uid() and p.approved=true) then
    return;
  end if;

  return query
  with live_students as (
    select
      w.owner_id,
      w.workspace_id,
      w.class_name,
      w.school_year,
      w.updated_at,
      coalesce(w.payload->'classProfile'->>'classType','') AS class_type,
      coalesce(nullif(master.student->>'rosterStudentId',''),nullif(master.student->>'id','')) AS master_id,
      s.student,
      coalesce(
        nullif(trim(s.student ->> 'id'), ''),
        case
          when trim(coalesce(s.student ->> 'code', '')) <> ''
            then 'code:' || trim(s.student ->> 'code')
          else null
        end
      ) as normalized_student_ref,
      trim(coalesce(master.student->>'code',s.student ->> 'code', '')) as normalized_code,
      trim(coalesce(master.student->>'fullName',s.student ->> 'fullName', '')) as normalized_name,
      coalesce(w.payload -> 'classProfile' ->> 'grade', '') as normalized_grade
    from public.bes_homeroom_workspaces w
    cross join lateral jsonb_array_elements(
      case
        when jsonb_typeof(w.payload -> 'students') = 'array' then w.payload -> 'students'
        else '[]'::jsonb
      end
    ) as s(student)
    LEFT JOIN LATERAL (
      SELECT (jsonb_agg(m.value)->0) AS student
      FROM public.bes_class_rosters r CROSS JOIN LATERAL jsonb_array_elements(
        CASE WHEN jsonb_typeof(r.students)='array' THEN r.students ELSE '[]'::jsonb END) m(value)
      WHERE r.roster_key='class:'||w.school_year||'||'||w.class_name
        AND r.school_year=w.school_year AND r.class_name=w.class_name
        AND r.updated_at IS NOT NULL
        AND coalesce(m.value->>'active','true')='true'
        AND coalesce(m.value->>'archivedAt','')='' AND coalesce(m.value->>'deletedAt','')=''
        AND coalesce(m.value->>'lifecycleStatus','active') NOT IN ('archived','deleted','transferred')
        AND (
          coalesce(nullif(trim(m.value->>'rosterStudentId'),''),nullif(trim(m.value->>'id'),''))=
             coalesce(nullif(trim(s.student->>'rosterStudentId'),''),nullif(trim(s.student->>'id'),''))
          OR (nullif(trim(s.student->>'rosterStudentId'),'') IS NULL
              AND nullif(trim(s.student->>'code'),'') IS NOT NULL
              AND lower(trim(m.value->>'code'))=lower(trim(s.student->>'code'))
              AND lower(normalize(trim(m.value->>'fullName'),NFC))=lower(normalize(trim(s.student->>'fullName'),NFC)))
        )
      HAVING count(*)=1
    ) master ON (w.school_year=public.bes_current_school_year() AND w.class_name ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$')
    where w.archived_at is null
      and brian_homeroom_guard.owner_active(w.owner_id,w.workspace_id,w.class_name,w.school_year,w.status,w.payload)
      and coalesce(s.student ->> 'deletedAt', '') = ''
      and lower(coalesce(s.student ->> 'active', 'true')) <> 'false'
      and lower(coalesce(s.student ->> 'lifecycleStatus', 'active')) <> 'archived'
      and (
      ((w.school_year=public.bes_current_school_year() AND w.class_name ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$') AND master.student IS NOT NULL AND (w.owner_id=auth.uid() OR public.is_admin() OR (public.can_manage_brian_team() AND EXISTS(SELECT 1 FROM public.get_my_assigned_school_classes() g WHERE g.registry_owner_id=auth.uid() AND g.class_name=w.class_name AND g.class_payload->>'masterRosterVerified'='true'))) AND EXISTS (
        SELECT 1 FROM public.get_my_assigned_school_classes() a
        WHERE a.class_name=w.class_name AND a.class_payload->>'schoolYear'=w.school_year
          AND a.class_payload->>'masterRosterVerified'='true'
      ))
      OR (NOT brian_homeroom_guard.is_school(w.workspace_id,w.class_name,w.payload) AND (public.is_admin() OR w.owner_id=auth.uid()))
    )
  ), ranked as (
    select
      live_students.*,
      row_number() over (
        partition by live_students.school_year,live_students.class_name,coalesce(live_students.master_id,live_students.workspace_id||'|'||live_students.normalized_student_ref)
        order by (live_students.class_type='homeroom') desc,(live_students.owner_id = auth.uid()) desc, live_students.updated_at desc nulls last
      ) as rn
    from live_students
    where live_students.normalized_student_ref is not null
      and (
        v_query = ''
        or lower(live_students.normalized_name) like '%' || v_query || '%'
        or lower(live_students.normalized_code) like '%' || v_query || '%'
        or lower(coalesce(live_students.class_name, '')) like '%' || v_query || '%'
      )
  )
  select
    ranked.normalized_student_ref,
    ranked.normalized_code,
    ranked.normalized_name,
    ranked.workspace_id,
    coalesce(ranked.class_name, ''),
    coalesce(ranked.school_year, ''),
    coalesce(ranked.normalized_grade, ''),
    ranked.owner_id
  from ranked
  where ranked.rn = 1
  order by lower(coalesce(ranked.class_name, '')), lower(ranked.normalized_name), lower(ranked.normalized_code)
  limit v_limit;
end;
$function$;

CREATE OR REPLACE FUNCTION public.bes_get_student_support_student_360(p_student_ref text, p_workspace_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
declare
  v_owner_id uuid;
  v_workspace_id text;
  v_class_name text;
  v_school_year text;
  v_payload jsonb;
  v_student jsonb;
  v_student_id text;
  v_student_ref text;
  v_code text;
  v_attendance jsonb := '[]'::jsonb;
  v_grades jsonb := '[]'::jsonb;
  v_conduct_records jsonb := '[]'::jsonb;
  v_gradebook_payload jsonb;
begin
  if auth.uid() is null
     or not exists(select 1 from public.profiles p where p.id=auth.uid() and p.approved=true)
     or trim(coalesce(p_student_ref, '')) = ''
     or trim(coalesce(p_workspace_id, '')) = '' then
    return null;
  end if;

  select
    w.owner_id,
    w.workspace_id,
    coalesce(w.class_name, ''),
    coalesce(w.school_year, ''),
    w.payload,
    s.student || CASE WHEN master.student IS NOT NULL THEN jsonb_build_object(
      'master_student_id',coalesce(nullif(master.student->>'rosterStudentId',''),master.student->>'id'),
      'fullName',master.student->>'fullName','code',coalesce(master.student->>'code','')) ELSE '{}'::jsonb END
  into
    v_owner_id,
    v_workspace_id,
    v_class_name,
    v_school_year,
    v_payload,
    v_student
  from public.bes_homeroom_workspaces w
  cross join lateral jsonb_array_elements(
    case
      when jsonb_typeof(w.payload -> 'students') = 'array' then w.payload -> 'students'
      else '[]'::jsonb
    end
  ) as s(student)
    LEFT JOIN LATERAL (
      SELECT (jsonb_agg(m.value)->0) AS student
      FROM public.bes_class_rosters r CROSS JOIN LATERAL jsonb_array_elements(
        CASE WHEN jsonb_typeof(r.students)='array' THEN r.students ELSE '[]'::jsonb END) m(value)
      WHERE r.roster_key='class:'||w.school_year||'||'||w.class_name
        AND r.school_year=w.school_year AND r.class_name=w.class_name
        AND r.updated_at IS NOT NULL
        AND coalesce(m.value->>'active','true')='true'
        AND coalesce(m.value->>'archivedAt','')='' AND coalesce(m.value->>'deletedAt','')=''
        AND coalesce(m.value->>'lifecycleStatus','active') NOT IN ('archived','deleted','transferred')
        AND (
          coalesce(nullif(trim(m.value->>'rosterStudentId'),''),nullif(trim(m.value->>'id'),''))=
             coalesce(nullif(trim(s.student->>'rosterStudentId'),''),nullif(trim(s.student->>'id'),''))
          OR (nullif(trim(s.student->>'rosterStudentId'),'') IS NULL
              AND nullif(trim(s.student->>'code'),'') IS NOT NULL
              AND lower(trim(m.value->>'code'))=lower(trim(s.student->>'code'))
              AND lower(normalize(trim(m.value->>'fullName'),NFC))=lower(normalize(trim(s.student->>'fullName'),NFC)))
        )
      HAVING count(*)=1
    ) master ON (w.school_year=public.bes_current_school_year() AND w.class_name ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$')
  where w.archived_at is null
      and brian_homeroom_guard.owner_active(w.owner_id,w.workspace_id,w.class_name,w.school_year,w.status,w.payload)
    and w.workspace_id = trim(p_workspace_id)
    and coalesce(s.student ->> 'deletedAt', '') = ''
    and lower(coalesce(s.student ->> 'active', 'true')) <> 'false'
    and lower(coalesce(s.student ->> 'lifecycleStatus', 'active')) <> 'archived'
    and (
      ((w.school_year=public.bes_current_school_year() AND w.class_name ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$') AND master.student IS NOT NULL AND (w.owner_id=auth.uid() OR public.is_admin() OR (public.can_manage_brian_team() AND EXISTS(SELECT 1 FROM public.get_my_assigned_school_classes() g WHERE g.registry_owner_id=auth.uid() AND g.class_name=w.class_name AND g.class_payload->>'masterRosterVerified'='true'))) AND EXISTS (
        SELECT 1 FROM public.get_my_assigned_school_classes() a
        WHERE a.class_name=w.class_name AND a.class_payload->>'schoolYear'=w.school_year
          AND a.class_payload->>'masterRosterVerified'='true'
      ))
      OR (NOT brian_homeroom_guard.is_school(w.workspace_id,w.class_name,w.payload) AND (public.is_admin() OR w.owner_id=auth.uid()))
    )
    and (
      trim(coalesce(s.student ->> 'id', '')) = trim(p_student_ref)
      or (
        trim(coalesce(s.student ->> 'code', '')) <> ''
        and 'code:' || trim(s.student ->> 'code') = trim(p_student_ref)
      )
    )
  order by (w.owner_id = auth.uid()) desc, w.updated_at desc nulls last
  limit 1;

  if v_student is null then
    return null;
  end if;

  v_student_id := trim(coalesce(v_student ->> 'id', ''));
  v_code := trim(coalesce(v_student ->> 'code', ''));
  v_student_ref := coalesce(
    nullif(v_student_id, ''),
    case when v_code <> '' then 'code:' || v_code else null end
  );

  if v_student_id <> '' then
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'date', split_part(session_entry.key, '::', 1),
          'session_name', split_part(session_entry.key, '::', 2),
          'period_no', nullif(split_part(session_entry.key, '::', 3), ''),
          'status', coalesce(session_entry.value -> v_student_id ->> 'status', ''),
          'note', coalesce(session_entry.value -> v_student_id ->> 'note', ''),
          'reason', coalesce(session_entry.value -> v_student_id ->> 'reason', ''),
          'marked_at', coalesce(session_entry.value -> v_student_id ->> 'markedAt', ''),
          'source', 'homeroom'
        )
        order by session_entry.key desc
      ),
      '[]'::jsonb
    )
    into v_attendance
    from jsonb_each(
      case
        when jsonb_typeof(v_payload -> 'attendance') = 'object' then v_payload -> 'attendance'
        else '{}'::jsonb
      end
    ) as session_entry(key, value)
    where jsonb_typeof(session_entry.value) = 'object'
      and session_entry.value ? v_student_id;

    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', coalesce(record_entry.record ->> 'id', ''),
          'date', coalesce(record_entry.record ->> 'date', ''),
          'title', coalesce(record_entry.record ->> 'title', ''),
          'category', coalesce(record_entry.record ->> 'category', ''),
          'code', coalesce(record_entry.record ->> 'code', ''),
          'deduction', coalesce(record_entry.record -> 'deduction', '0'::jsonb),
          'severity', coalesce(record_entry.record ->> 'severity', 'normal'),
          'status', coalesce(record_entry.record ->> 'status', 'confirmed'),
          'note', coalesce(record_entry.record ->> 'note', ''),
          'source', coalesce(record_entry.record ->> 'source', 'homeroom-conduct')
        )
        order by coalesce(record_entry.record ->> 'date', '') desc,
                 coalesce(record_entry.record ->> 'createdAt', '') desc
      ),
      '[]'::jsonb
    )
    into v_conduct_records
    from jsonb_array_elements(
      case
        when jsonb_typeof(v_payload -> 'conductRecords') = 'array' then v_payload -> 'conductRecords'
        else '[]'::jsonb
      end
    ) as record_entry(record)
    where trim(coalesce(record_entry.record ->> 'studentId', '')) = v_student_id
      and lower(coalesce(record_entry.record ->> 'entryType', 'violation')) = 'violation'
      and lower(coalesce(record_entry.record ->> 'status', 'confirmed')) <> 'cancelled';
  end if;

  select g.payload
  into v_gradebook_payload
  from public.bes_gradebook_workspaces g
  where g.archived_at is null
    and g.owner_id = v_owner_id
    and g.workspace_id = v_workspace_id
    and g.class_name=v_class_name AND g.school_year=v_school_year
  order by g.updated_at desc nulls last
  limit 1;

  if v_gradebook_payload is not null and v_student_id <> '' then
    with subjects as (
      select subject_entry.key as subject_key, subject_entry.value as subject_value
      from jsonb_each(
        case when jsonb_typeof(v_gradebook_payload -> 'learningGradebook' -> 'subjects') = 'object'
          then v_gradebook_payload -> 'learningGradebook' -> 'subjects' else '{}'::jsonb end
      ) as subject_entry(key, value)
    ), semesters as (
      select subjects.subject_key, subjects.subject_value, semester_entry.key as semester_key, semester_entry.value as semester_value
      from subjects
      cross join lateral jsonb_each(
        case when jsonb_typeof(subjects.subject_value -> 'semesters') = 'object'
          then subjects.subject_value -> 'semesters' else '{}'::jsonb end
      ) as semester_entry(key, value)
    ), regular_blocks as (
      select semesters.subject_key, semesters.subject_value, semesters.semester_key,
        block_entry.value as block_value, block_entry.ordinality as block_no
      from semesters
      cross join lateral jsonb_array_elements(
        case when jsonb_typeof(semesters.semester_value -> 'regular') = 'array'
          then semesters.semester_value -> 'regular' else '[]'::jsonb end
      ) with ordinality as block_entry(value, ordinality)
    ), score_cells as (
      select regular_blocks.subject_key,
        coalesce(nullif(regular_blocks.subject_value ->> 'name', ''), regular_blocks.subject_key) as subject_name,
        regular_blocks.semester_key, regular_blocks.block_no,
        column_entry.ordinality as column_no,
        coalesce(nullif(column_entry.value ->> 'label', ''), column_entry.value ->> 'id', '') as column_label,
        regular_blocks.block_value -> 'scores' -> v_student_id -> (column_entry.value ->> 'id') as score_value
      from regular_blocks
      cross join lateral jsonb_array_elements(
        case when jsonb_typeof(regular_blocks.block_value -> 'columns') = 'array'
          then regular_blocks.block_value -> 'columns' else '[]'::jsonb end
      ) with ordinality as column_entry(value, ordinality)
    )
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'date', coalesce(v_gradebook_payload ->> 'updatedAt', ''),
          'score', replace(score_cells.score_value #>> '{}', ',', '.')::numeric,
          'subject', score_cells.subject_name,
          'period', concat_ws(' · ', score_cells.semester_key, score_cells.column_label),
          'assessment_type', 'regular',
          'source', 'gradebook'
        )
        order by score_cells.subject_key, score_cells.semester_key, score_cells.block_no, score_cells.column_no
      ) filter (
        where score_cells.score_value is not null
          and (score_cells.score_value #>> '{}') ~ '^[-+]?[0-9]+([.,][0-9]+)?$'
      ), '[]'::jsonb
    ) into v_grades from score_cells;
  end if;

  return jsonb_build_object(
    'student', jsonb_build_object(
      'student_ref', v_student_ref,
      'master_student_id', coalesce(v_student->>'master_student_id',''),
      'code', v_code,
      'full_name', coalesce(v_student ->> 'fullName', ''),
      'class_name', v_class_name,
      'workspace_id', v_workspace_id,
      'school_year', v_school_year,
      'grade', coalesce(v_payload -> 'classProfile' ->> 'grade', ''),
      'lifecycle_status', coalesce(v_student ->> 'lifecycleStatus', 'active')
    ),
    'attendance', coalesce(v_attendance, '[]'::jsonb),
    'grades', coalesce(v_grades, '[]'::jsonb),
    'conduct_records', coalesce(v_conduct_records, '[]'::jsonb)
  );
end;
$function$;

REVOKE ALL ON FUNCTION public.bes_search_student_support_students(text,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.bes_search_student_support_students(text,integer) TO authenticated;
REVOKE ALL ON FUNCTION public.bes_get_student_support_student_360(text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.bes_get_student_support_student_360(text,text) TO authenticated;
