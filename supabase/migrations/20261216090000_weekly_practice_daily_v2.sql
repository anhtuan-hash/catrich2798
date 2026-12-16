-- Additive daily slots and server-verified attempt receipts. Historical rows unchanged.
begin;
alter table public.weekly_practice_items add column if not exists day_index smallint check(day_index is null or day_index between 1 and 5);
alter table public.weekly_practice_items add column if not exists result_mode text not null default 'confirmation' check(result_mode in ('confirmation','scored'));
alter table public.weekly_practice_items add constraint weekly_practice_daily_drive check(day_index is null or storage_bucket='google-drive');
create unique index if not exists weekly_practice_unique_daily_slot on public.weekly_practice_items(school_year,week_key,grade,day_index) where day_index is not null;
alter table public.weekly_practice_results add column if not exists daily_submission_key text;
create unique index if not exists weekly_practice_unique_daily_submission on public.weekly_practice_results(daily_submission_key) where daily_submission_key is not null;
create unique index if not exists weekly_practice_unique_daily_proof on public.weekly_practice_results(proof_path) where daily_submission_key is not null;
create table if not exists private.weekly_daily_attempts(
 token uuid primary key default gen_random_uuid(), practice_id uuid not null references public.weekly_practice_items(id) on delete cascade,
 student_name text not null,class_code text not null,student_code text not null, started_at timestamptz not null default now(),
 last_beat timestamptz, active_seconds integer not null default 0 check(active_seconds>=0),
 proof_code text not null default ('BES-'||upper(replace(gen_random_uuid()::text,'-',''))),
 progress jsonb not null default '{}'::jsonb check(jsonb_typeof(progress)='object' and octet_length(progress::text)<=60000),result_id bigint references public.weekly_practice_results(id) on delete set null,
 unique(practice_id,class_code,student_code)
);
alter table private.weekly_daily_attempts enable row level security;
revoke all on private.weekly_daily_attempts from public,anon,authenticated;
create table if not exists private.weekly_daily_verify_limits(device text primary key,window_at timestamptz not null,tries integer not null);
alter table private.weekly_daily_verify_limits enable row level security;
revoke all on private.weekly_daily_verify_limits from public,anon,authenticated;
create or replace function public.weekly_daily_start(p_practice uuid,p_name text,p_class text,p_code text,p_device text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare exercise public.weekly_practice_items%rowtype; attempt private.weekly_daily_attempts%rowtype; matched text; tries_count integer;
begin
 if p_device is null or length(p_device) not between 8 and 128 or p_name is null or length(btrim(p_name)) not between 2 and 120 or p_code is null or length(btrim(p_code)) not between 1 and 80 or p_class is null or length(p_class)>10 then return null; end if;
 insert into private.weekly_daily_verify_limits(device,window_at,tries) values(p_device,now(),1)
 on conflict(device) do update set tries=case when private.weekly_daily_verify_limits.window_at<now()-interval '10 minutes' then 1 else private.weekly_daily_verify_limits.tries+1 end,window_at=case when private.weekly_daily_verify_limits.window_at<now()-interval '10 minutes' then now() else private.weekly_daily_verify_limits.window_at end returning tries into tries_count;
 if tries_count>25 then return null; end if;
 select * into exercise from public.weekly_practice_items where id=p_practice and day_index is not null and status='published' and collect_results and (opens_at is null or opens_at<=now()) and (closes_at is null or closes_at>=now());
 if not found or split_part(p_class,'.',1)<>exercise.grade then return null; end if;
 select min(s->>'fullName') into matched from public.bes_class_rosters r cross join lateral jsonb_array_elements(case when jsonb_typeof(r.students)='array' then r.students else '[]'::jsonb end) s
 where r.school_year=exercise.school_year and r.class_name=p_class and coalesce(s->>'active','true')='true' and coalesce(s->>'archivedAt','')='' and lower(btrim(s->>'code'))=lower(btrim(p_code)) and lower(regexp_replace(btrim(s->>'fullName'),'[[:space:]]+',' ','g'))=lower(regexp_replace(btrim(p_name),'[[:space:]]+',' ','g'));
 if matched is null then return null; end if;
 insert into private.weekly_daily_attempts(practice_id,student_name,class_code,student_code) values(p_practice,matched,p_class,lower(btrim(p_code)))
 on conflict(practice_id,class_code,student_code) do update set student_name=excluded.student_name,last_beat=null
 returning * into attempt;
 return jsonb_build_object('token',attempt.token,'started_at',attempt.started_at,'active_seconds',attempt.active_seconds,'submitted',attempt.result_id is not null,'proof_code',attempt.proof_code,'progress',attempt.progress);
end $$;
create or replace function public.weekly_daily_heartbeat(p_token uuid,p_active boolean default true,p_progress jsonb default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a private.weekly_daily_attempts%rowtype; elapsed integer;
begin
 select * into a from private.weekly_daily_attempts where token=p_token for update;
 if not found then raise exception 'Phiên làm bài không hợp lệ'; end if;
 if a.result_id is not null then return jsonb_build_object('submitted',true,'id',a.result_id,'active_seconds',a.active_seconds); end if;
 if not exists(select 1 from public.weekly_practice_items where id=a.practice_id and status='published' and collect_results and (opens_at is null or opens_at<=now()) and (closes_at is null or closes_at>=now())) then raise exception 'Bài chưa mở hoặc đã hết hạn'; end if;
 if p_progress is not null then
  if jsonb_typeof(p_progress)<>'object' or octet_length(p_progress::text)>60000 then raise exception 'Bản nháp quá lớn hoặc không hợp lệ'; end if;
  update private.weekly_daily_attempts set progress=p_progress where token=p_token returning * into a;
 end if;
 if not coalesce(p_active,false) then update private.weekly_daily_attempts set last_beat=null where token=p_token;return jsonb_build_object('active_seconds',a.active_seconds,'submitted',false);end if;
 elapsed:=floor(extract(epoch from now()-a.last_beat));
 if a.last_beat is null or elapsed>65 then update private.weekly_daily_attempts set last_beat=now() where token=p_token returning * into a;
 elsif elapsed>=20 then update private.weekly_daily_attempts set last_beat=now(),active_seconds=active_seconds+least(elapsed,30) where token=p_token returning * into a; end if;
 return jsonb_build_object('active_seconds',a.active_seconds,'submitted',false);
end $$;
create or replace function public.weekly_practice_validate_result_v2() returns trigger
language plpgsql security invoker set search_path='' as $$
declare exercise public.weekly_practice_items%rowtype;
begin
 select * into exercise from public.weekly_practice_items where id=new.practice_id;
 if not found or exercise.status<>'published' or not exercise.collect_results then raise exception 'Bài chưa được mở nhận kết quả'; end if;
 if new.duration_seconds is null or new.duration_seconds<1200 then raise exception 'Chưa đủ 20 phút hoạt động'; end if;
 if exercise.grade in ('10','11','12') and split_part(new.class_code,'.',1)<>exercise.grade then raise exception 'Lớp không đúng khối'; end if;
 if exercise.opens_at is not null and exercise.opens_at>now() then raise exception 'Bài chưa mở'; end if;
 if exercise.closes_at is not null and exercise.closes_at<now() then raise exception 'Bài đã hết hạn'; end if;
 new.daily_submission_key:=null;
 if exercise.day_index is not null then
  if coalesce(new.student_code,'')='' then raise exception 'Thiếu mã học sinh'; end if;
  if exercise.result_mode='scored' and (new.score is null or new.max_score is null or new.max_score<=0 or new.max_score>1000000 or new.score<0 or new.score>new.max_score or new.question_count is null or new.question_count<1 or new.question_count>1000 or (exercise.question_count>0 and exercise.question_count<>new.question_count) or new.correct_count is null or new.correct_count<0 or new.correct_count>new.question_count or new.answers is null or jsonb_typeof(new.answers)<>'object' or (select count(*) from jsonb_object_keys(new.answers))<new.question_count) then raise exception 'Thiếu dữ liệu hoàn thành hợp lệ'; end if;
  new.daily_submission_key:=new.practice_id::text||':'||new.class_code||':'||lower(btrim(new.student_code));
 end if;
 return new;
end $$;
drop trigger if exists weekly_practice_validate_result_v2 on public.weekly_practice_results;
create trigger weekly_practice_validate_result_v2 before insert on public.weekly_practice_results for each row execute function public.weekly_practice_validate_result_v2();
-- Only the receipt RPC can write a new daily result as a guest. Old exercises retain existing RLS.
create policy weekly_daily_require_receipt on public.weekly_practice_results as restrictive for insert to anon,authenticated
 with check (exists(select 1 from public.weekly_practice_items i where i.id=practice_id and i.day_index is null));
create or replace function public.weekly_daily_finish(p_token uuid,p_result jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a private.weekly_daily_attempts%rowtype; exercise public.weekly_practice_items%rowtype; receipt public.weekly_practice_results%rowtype; path text; answers jsonb; meta jsonb;
begin
 select * into a from private.weekly_daily_attempts where token=p_token for update;
 if not found then raise exception 'Phiên làm bài không hợp lệ'; end if;
 if a.result_id is not null then select * into receipt from public.weekly_practice_results where id=a.result_id;return jsonb_build_object('id',receipt.id,'created_at',receipt.created_at); end if;
 if a.active_seconds<1200 then raise exception 'Chưa đủ 20 phút hoạt động đã xác nhận'; end if;
 select * into exercise from public.weekly_practice_items where id=a.practice_id;
 if not found or exercise.day_index is null then raise exception 'Bài không hợp lệ'; end if;
 if p_result is null or jsonb_typeof(p_result)<>'object' or octet_length(p_result::text)>90000 then raise exception 'Kết quả không hợp lệ'; end if;
 path:=p_result->>'proof_path';
 if path is null or length(path)>500 or path not like a.practice_id::text||'/%' or not exists(select 1 from storage.objects o where o.bucket_id='weekly-practice-proofs' and o.name=path) then raise exception 'Không tìm thấy ảnh xác nhận'; end if;
 answers:=coalesce(p_result->'answers','{}'::jsonb);
 meta:=jsonb_build_object('score_source',case when exercise.result_mode='scored' then 'client_reported' else 'confirmation_only' end,'identity_source','school_roster','duration_source','server_heartbeat','receipt_version',2,'proofCode',a.proof_code);
 insert into public.weekly_practice_results(practice_id,device_id,student_name,class_code,student_code,duration_seconds,proof_path,score,max_score,correct_count,question_count,answers,metadata)
 values(a.practice_id,coalesce(nullif(left(p_result->>'device_id',128),''),'weekly-daily'),a.student_name,a.class_code,a.student_code,a.active_seconds,path,
 case when exercise.result_mode='scored' then (p_result->>'score')::numeric end,case when exercise.result_mode='scored' then (p_result->>'max_score')::numeric end,
 case when exercise.result_mode='scored' then (p_result->>'correct_count')::integer end,case when exercise.result_mode='scored' then (p_result->>'question_count')::integer end,
 case when exercise.result_mode='scored' then answers else '{}'::jsonb end,meta)
 returning * into receipt;
 update private.weekly_daily_attempts set result_id=receipt.id where token=p_token;
 return jsonb_build_object('id',receipt.id,'created_at',receipt.created_at);
end $$;
create or replace function public.weekly_daily_week_status(p_token uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a private.weekly_daily_attempts%rowtype; item public.weekly_practice_items%rowtype;
begin
 select * into a from private.weekly_daily_attempts where token=p_token;
 if not found then return '[]'::jsonb;end if;
 select * into item from public.weekly_practice_items where id=a.practice_id;
 return coalesce((select jsonb_agg(jsonb_build_object('day_index',i.day_index,'started',s.token is not null,'submitted',s.result_id is not null) order by i.day_index)
 from public.weekly_practice_items i left join private.weekly_daily_attempts s on s.practice_id=i.id and s.student_code=a.student_code and s.class_code=a.class_code
 where i.school_year=item.school_year and i.grade=item.grade and i.week_key=item.week_key and i.day_index is not null and i.status='published'),'[]'::jsonb);
end $$;
create or replace function public.weekly_daily_admin_summary(p_grade text,p_year text,p_week text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 if not coalesce(public.can_publish_department(),false) then raise exception 'Không có quyền xem thống kê';end if;
 if p_grade not in ('10','11','12') or length(p_year)>16 or length(p_week)>32 then raise exception 'Bộ lọc không hợp lệ';end if;
 select count(distinct (r.class_name,lower(btrim(s->>'code')))) into n from public.bes_class_rosters r
 cross join lateral jsonb_array_elements(case when jsonb_typeof(r.students)='array' then r.students else '[]'::jsonb end) s
 where r.school_year=p_year and r.grade=p_grade and coalesce(s->>'active','true')='true' and coalesce(s->>'archivedAt','')='' and coalesce(btrim(s->>'code'),'')<>'';
 return coalesce((select jsonb_agg(jsonb_build_object('day_index',i.day_index,'roster_count',n,'started_count',(select count(*) from private.weekly_daily_attempts a where a.practice_id=i.id),'submitted_count',(select count(*) from public.weekly_practice_results r where r.practice_id=i.id),'scored_count',(select count(*) from public.weekly_practice_results r where r.practice_id=i.id and r.score is not null and r.max_score>0),'average_score_10',(select round(avg(r.score/nullif(r.max_score,0)*10),2) from public.weekly_practice_results r where r.practice_id=i.id and r.score is not null and r.max_score>0)) order by i.day_index)
 from public.weekly_practice_items i where i.grade=p_grade and i.school_year=p_year and i.week_key=p_week and i.day_index is not null),'[]'::jsonb);
end $$;
revoke all on function public.weekly_daily_start(uuid,text,text,text,text),public.weekly_daily_heartbeat(uuid,boolean,jsonb),public.weekly_daily_finish(uuid,jsonb),public.weekly_daily_week_status(uuid),public.weekly_daily_admin_summary(text,text,text) from public,anon,authenticated;
grant execute on function public.weekly_daily_start(uuid,text,text,text,text),public.weekly_daily_heartbeat(uuid,boolean,jsonb),public.weekly_daily_finish(uuid,jsonb),public.weekly_daily_week_status(uuid) to anon,authenticated;
grant execute on function public.weekly_daily_admin_summary(text,text,text) to authenticated;
revoke all on function public.weekly_practice_validate_result_v2() from public,anon,authenticated;
commit;
