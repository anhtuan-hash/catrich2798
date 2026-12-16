begin;
-- Only the authorized server endpoint can execute this operation.
create or replace function public.weekly_practice_clear_published_item(p_item uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare item public.weekly_practice_items%rowtype;
begin
 select * into item from public.weekly_practice_items where id=p_item for update;
 if not found or item.status<>'published' then return jsonb_build_object('outcome','skipped'); end if;
 if exists(select 1 from public.weekly_practice_results where practice_id=p_item)
    or exists(select 1 from private.weekly_daily_attempts where practice_id=p_item) then
   update public.weekly_practice_items set status='archived' where id=p_item;
   return jsonb_build_object('outcome','archived');
 end if;
 delete from public.weekly_practice_items where id=p_item;
 return jsonb_build_object('outcome','deleted');
end $$;
revoke all on function public.weekly_practice_clear_published_item(uuid) from public,anon,authenticated;
-- The private attempts table was intentionally revoked from clients.
grant usage on schema private to service_role;
grant select on private.weekly_daily_attempts to service_role;
grant execute on function public.weekly_practice_clear_published_item(uuid) to service_role;
commit;
