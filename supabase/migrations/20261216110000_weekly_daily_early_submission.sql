begin;
alter table private.weekly_daily_attempts add column if not exists early_allowed boolean not null default false, add column if not exists early_tries integer not null default 0, add column if not exists early_window timestamptz;
create table if not exists private.weekly_early_config(id integer primary key check(id=1),password_hash text not null);
alter table private.weekly_early_config enable row level security;
revoke all on private.weekly_early_config from public,anon,authenticated;
-- Provision the salted password hash separately, never in the repository or client.
create or replace function public.weekly_daily_allow_early(p_token uuid,p_password text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a private.weekly_daily_attempts%rowtype; secret_hash text;
begin
 select * into a from private.weekly_daily_attempts where token=p_token for update;
 if not found or a.result_id is not null then return jsonb_build_object('allowed',false);end if;
 if not exists(select 1 from public.weekly_practice_items where id=a.practice_id and status='published' and collect_results and (opens_at is null or opens_at<=now()) and (closes_at is null or closes_at>=now())) then return jsonb_build_object('allowed',false);end if;
 if a.early_allowed then return jsonb_build_object('allowed',true);end if;
 if a.early_window is null or a.early_window<now()-interval '10 minutes' then
  update private.weekly_daily_attempts set early_window=now(),early_tries=0 where token=p_token returning * into a;
 end if;
 if a.early_tries>=5 then return jsonb_build_object('allowed',false,'limited',true);end if;
 update private.weekly_daily_attempts set early_tries=early_tries+1 where token=p_token;
 select password_hash into secret_hash from private.weekly_early_config where id=1;
 if secret_hash is null or p_password is null or length(p_password)>128 then return jsonb_build_object('allowed',false);end if;
 if extensions.crypt(p_password,secret_hash)<>secret_hash then return jsonb_build_object('allowed',false);end if;
 update private.weekly_daily_attempts set early_allowed=true where token=p_token;
 return jsonb_build_object('allowed',true);
end $$;
revoke all on function public.weekly_daily_allow_early(uuid,text) from public,anon,authenticated;
grant execute on function public.weekly_daily_allow_early(uuid,text) to anon,authenticated;
create or replace function public.weekly_daily_start(p_practice uuid,p_name text,p_class text,p_code text,p_device text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare exercise public.weekly_practice_items%rowtype; attempt private.weekly_daily_attempts%rowtype; matched text; identity_key text; tries_count integer;
begin
 if p_device is null or length(p_device) not between 8 and 128 or p_name is null or length(btrim(p_name)) not between 2 and 120 or length(coalesce(p_code,''))>80 or p_class is null or length(p_class)>10 then return null; end if;
 insert into private.weekly_daily_verify_limits(device,window_at,tries) values(p_device,now(),1)
 on conflict(device) do update set tries=case when private.weekly_daily_verify_limits.window_at<now()-interval '10 minutes' then 1 else private.weekly_daily_verify_limits.tries+1 end,window_at=case when private.weekly_daily_verify_limits.window_at<now()-interval '10 minutes' then now() else private.weekly_daily_verify_limits.window_at end returning tries into tries_count;
 if tries_count>25 then return null; end if;
 select * into exercise from public.weekly_practice_items where id=p_practice and day_index is not null and status='published' and collect_results and (opens_at is null or opens_at<=now()) and (closes_at is null or closes_at>=now());
 if not found or split_part(p_class,'.',1)<>exercise.grade or not (p_class ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$') then return null; end if;
 if coalesce(btrim(p_code),'')='' then
  matched:=regexp_replace(btrim(p_name),'[[:space:]]+',' ','g');
  if length(matched)<2 then return null;end if;
  identity_key:='guest:'||md5(jsonb_build_array(p_device,p_class,lower(matched))::text);
 else
 select min(s->>'fullName') into matched from public.bes_class_rosters r cross join lateral jsonb_array_elements(case when jsonb_typeof(r.students)='array' then r.students else '[]'::jsonb end) s
 where r.school_year=exercise.school_year and r.class_name=p_class and coalesce(s->>'active','true')='true' and coalesce(s->>'archivedAt','')='' and lower(btrim(s->>'code'))=lower(btrim(p_code)) and lower(regexp_replace(btrim(s->>'fullName'),'[[:space:]]+',' ','g'))=lower(regexp_replace(btrim(p_name),'[[:space:]]+',' ','g'));
 if matched is null then return null; end if;
 identity_key:=lower(btrim(p_code));
 end if;
 insert into private.weekly_daily_attempts(practice_id,student_name,class_code,student_code) values(p_practice,matched,p_class,identity_key)
 on conflict(practice_id,class_code,student_code) do update set student_name=excluded.student_name,last_beat=null
 returning * into attempt;
 return jsonb_build_object('token',attempt.token,'started_at',attempt.started_at,'active_seconds',attempt.active_seconds,'submitted',attempt.result_id is not null,'proof_code',attempt.proof_code,'progress',attempt.progress,'early_allowed',attempt.early_allowed);
end $$;
create or replace function public.weekly_practice_validate_result_v2() returns trigger
language plpgsql security invoker set search_path='' as $$
declare exercise public.weekly_practice_items%rowtype;
begin
 select * into exercise from public.weekly_practice_items where id=new.practice_id;
 if not found or exercise.status<>'published' or not exercise.collect_results then raise exception 'Bài chưa được mở nhận kết quả'; end if;
 if new.duration_seconds is null or new.duration_seconds<0 then raise exception 'Thời lượng không hợp lệ'; end if;
 if new.duration_seconds<1200 then
  if exercise.day_index is null or coalesce(new.metadata->>'early_submission','false')<>'true' then raise exception 'Chưa đủ 20 phút hoạt động'; end if;
  if not exists(select 1 from private.weekly_daily_attempts a where a.practice_id=new.practice_id and a.class_code=new.class_code and a.student_code=case when coalesce(new.student_code,'')='' then new.metadata->>'guest_key' else lower(btrim(new.student_code)) end and a.early_allowed and a.result_id is null and a.active_seconds=new.duration_seconds) then raise exception 'Chưa được phép nộp sớm'; end if;
 end if;
 if exercise.grade in ('10','11','12') and split_part(new.class_code,'.',1)<>exercise.grade then raise exception 'Lớp không đúng khối'; end if;
 if exercise.opens_at is not null and exercise.opens_at>now() then raise exception 'Bài chưa mở'; end if;
 if exercise.closes_at is not null and exercise.closes_at<now() then raise exception 'Bài đã hết hạn'; end if;
 new.daily_submission_key:=null;
 if exercise.day_index is not null then
  if coalesce(new.student_code,'')='' and coalesce(new.metadata->>'guest_key','') !~ '^guest:[0-9a-f]{32}$' then raise exception 'Phiên làm bài không hợp lệ'; end if;
  if exercise.result_mode='scored' and (new.score is null or new.max_score is null or new.max_score<=0 or new.max_score>1000000 or new.score<0 or new.score>new.max_score or new.question_count is null or new.question_count<1 or new.question_count>1000 or (exercise.question_count>0 and exercise.question_count<>new.question_count) or new.correct_count is null or new.correct_count<0 or new.correct_count>new.question_count or new.answers is null or jsonb_typeof(new.answers)<>'object' or (select count(*) from jsonb_object_keys(new.answers))<new.question_count) then raise exception 'Thiếu dữ liệu hoàn thành hợp lệ'; end if;
  new.daily_submission_key:=new.practice_id::text||':'||new.class_code||':'||case when coalesce(new.student_code,'')='' then new.metadata->>'guest_key' else lower(btrim(new.student_code)) end;
 end if;
 return new;
end $$;
create or replace function public.weekly_daily_finish(p_token uuid,p_result jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a private.weekly_daily_attempts%rowtype; exercise public.weekly_practice_items%rowtype; receipt public.weekly_practice_results%rowtype; path text; answers jsonb; meta jsonb;
begin
 select * into a from private.weekly_daily_attempts where token=p_token for update;
 if not found then raise exception 'Phiên làm bài không hợp lệ'; end if;
 if a.result_id is not null then select * into receipt from public.weekly_practice_results where id=a.result_id;return jsonb_build_object('id',receipt.id,'created_at',receipt.created_at); end if;
 if a.active_seconds<1200 and not a.early_allowed then raise exception 'Chưa đủ 20 phút hoạt động đã xác nhận'; end if;
 select * into exercise from public.weekly_practice_items where id=a.practice_id;
 if not found or exercise.day_index is null then raise exception 'Bài không hợp lệ'; end if;
 if p_result is null or jsonb_typeof(p_result)<>'object' or octet_length(p_result::text)>90000 then raise exception 'Kết quả không hợp lệ'; end if;
 path:=p_result->>'proof_path';
 if path is null or length(path)>500 or path not like a.practice_id::text||'/%' or not exists(select 1 from storage.objects o where o.bucket_id='weekly-practice-proofs' and o.name=path) then raise exception 'Không tìm thấy ảnh xác nhận'; end if;
 answers:=coalesce(p_result->'answers','{}'::jsonb);
 meta:=jsonb_build_object('score_source',case when exercise.result_mode='scored' then 'client_reported' else 'confirmation_only' end,'identity_source',case when a.student_code ~ '^guest:[0-9a-f]{32}$' then 'self_declared' else 'school_roster' end,'duration_source','server_heartbeat','receipt_version',2,'proofCode',a.proof_code,'early_submission',a.active_seconds<1200 and a.early_allowed);
 if a.student_code ~ '^guest:[0-9a-f]{32}$' then meta:=meta||jsonb_build_object('guest_key',a.student_code);end if;
 insert into public.weekly_practice_results(practice_id,device_id,student_name,class_code,student_code,duration_seconds,proof_path,score,max_score,correct_count,question_count,answers,metadata)
 values(a.practice_id,coalesce(nullif(left(p_result->>'device_id',128),''),'weekly-daily'),a.student_name,a.class_code,case when a.student_code ~ '^guest:[0-9a-f]{32}$' then '' else a.student_code end,a.active_seconds,path,
 case when exercise.result_mode='scored' then (p_result->>'score')::numeric end,case when exercise.result_mode='scored' then (p_result->>'max_score')::numeric end,
 case when exercise.result_mode='scored' then (p_result->>'correct_count')::integer end,case when exercise.result_mode='scored' then (p_result->>'question_count')::integer end,
 case when exercise.result_mode='scored' then answers else '{}'::jsonb end,meta)
 returning * into receipt;
 update private.weekly_daily_attempts set result_id=receipt.id where token=p_token;
 return jsonb_build_object('id',receipt.id,'created_at',receipt.created_at);
end $$;
commit;
