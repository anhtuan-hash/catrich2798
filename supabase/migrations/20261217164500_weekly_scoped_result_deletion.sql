-- Bulk deletion of result records only, preserving assignments, open events and original files.
-- No data is deleted by applying this migration.
grant delete on public.weekly_practice_csv_imports to authenticated;
create policy weekly_csv_delete_by_publisher on public.weekly_practice_csv_imports
  for delete to authenticated
  using (auth.uid() is not null and coalesce(public.can_publish_department(),false));

create or replace function public.bes_weekly_clear_submission_scope(
  p_ids uuid[],
  p_class text default '',
  p_start date default null,
  p_end date default null,
  p_source text default 'csv',
  p_token text default null
) returns jsonb
language plpgsql
security invoker
set search_path to ''
as $function$
declare
  v_csv integer;
  v_direct integer;
  v_token text;
  v_start timestamptz;
  v_end timestamptz;
begin
  if auth.uid() is null or not coalesce(public.can_publish_department(),false) then
    raise exception 'Insufficient permissions' using errcode='42501';
  end if;
  if coalesce(cardinality(p_ids),0) not between 1 and 3000
      or array_position(p_ids,null::uuid) is not null
      or p_source is null or p_source not in ('csv','all')
      or (p_start is not null and p_end is not null and p_start>p_end)
      or (p_token is not null and p_token !~ '^[0-9a-f]{32}$') then
    raise exception 'Invalid deletion scope' using errcode='22023';
  end if;
  v_start := p_start::timestamp at time zone 'Asia/Ho_Chi_Minh';
  v_end := (p_end+1)::timestamp at time zone 'Asia/Ho_Chi_Minh';

  if p_token is null then
    with candidates as (
      select 'csv:'||a.id::text as row_key, 'csv'::text as source
      from public.weekly_practice_csv_imports a
      join public.weekly_practice_items i on i.id=a.practice_id
      where a.practice_id=any(p_ids)
        and (coalesce(p_class,'')='' or a.class_code=p_class)
        and (v_start is null or a.submitted_at>=v_start)
        and (v_end is null or a.submitted_at<v_end)
      union all
      select 'direct:'||r.id::text,'direct'
      from public.weekly_practice_results r
      join public.weekly_practice_items i on i.id=r.practice_id
      where p_source='all' and r.practice_id=any(p_ids)
        and (coalesce(p_class,'')='' or r.class_code=p_class)
        and (v_start is null or r.created_at>=v_start)
        and (v_end is null or r.created_at<v_end)
    )
    select count(*) filter(where source='csv')::integer,
           count(*) filter(where source='direct')::integer,
           md5(coalesce(string_agg(row_key,',' order by row_key),''))
    into v_csv,v_direct,v_token from candidates;
  else
    -- Both deletes and the fingerprint check are in the same transaction.
    -- A changed selection raises an exception and rolls back both deletes.
    with deleted_csv as (
      delete from public.weekly_practice_csv_imports a
      using public.weekly_practice_items i
      where i.id=a.practice_id and a.practice_id=any(p_ids)
        and (coalesce(p_class,'')='' or a.class_code=p_class)
        and (v_start is null or a.submitted_at>=v_start)
        and (v_end is null or a.submitted_at<v_end)
      returning 'csv:'||a.id::text as row_key
    ), deleted_direct as (
      delete from public.weekly_practice_results r
      using public.weekly_practice_items i
      where p_source='all' and i.id=r.practice_id and r.practice_id=any(p_ids)
        and (coalesce(p_class,'')='' or r.class_code=p_class)
        and (v_start is null or r.created_at>=v_start)
        and (v_end is null or r.created_at<v_end)
      returning 'direct:'||r.id::text as row_key
    ), deleted as (
      select row_key,'csv'::text as source from deleted_csv
      union all
      select row_key,'direct' from deleted_direct
    )
    select count(*) filter(where source='csv')::integer,
           count(*) filter(where source='direct')::integer,
           md5(coalesce(string_agg(row_key,',' order by row_key),''))
    into v_csv,v_direct,v_token from deleted;
    if v_token is distinct from p_token then
      raise exception 'Dữ liệu đã thay đổi sau khi xem trước. Vui lòng tải lại và xác nhận lại.' using errcode='40001';
    end if;
  end if;
  return jsonb_build_object('csv',v_csv,'direct',v_direct,'total',v_csv+v_direct,'token',v_token);
end;
$function$;

revoke all on function public.bes_weekly_clear_submission_scope(uuid[],text,date,date,text,text) from public,anon;
grant execute on function public.bes_weekly_clear_submission_scope(uuid[],text,date,date,text,text) to authenticated;
