begin;
-- Bind receipts to the existing active department Drive owner. No student can read/write this configuration.
create table if not exists private.weekly_daily_drive_owner(singleton boolean primary key default true check(singleton), owner_user_id uuid not null);
insert into private.weekly_daily_drive_owner(singleton,owner_user_id)
select true,owner_user_id from public.resource_drive_connections where is_active order by updated_at desc limit 1
on conflict(singleton) do nothing;
create table if not exists private.weekly_daily_drive_proofs(
 attempt_token uuid not null references private.weekly_daily_attempts(token) on delete cascade,
 kind text not null check(kind in ('score','viewing','partial','confirmation')),
 primary key(attempt_token,kind),
 file_id text unique not null check(file_id ~ '^[A-Za-z0-9_-]{10,150}$'),
 ready boolean not null default false,
 created_at timestamptz not null default now()
);
alter table private.weekly_daily_drive_owner enable row level security;
alter table private.weekly_daily_drive_proofs enable row level security;
revoke all on private.weekly_daily_drive_owner,private.weekly_daily_drive_proofs from public,anon,authenticated;
-- Only Vercel's service role can reserve/confirm a Drive ID; the session is bound to its actual lesson.
create or replace function public.weekly_daily_drive_proof(p_token uuid,p_practice uuid,p_kind text,p_candidate text default null,p_ready boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a private.weekly_daily_attempts%rowtype; i public.weekly_practice_items%rowtype; d private.weekly_daily_drive_proofs%rowtype; owner_id uuid;
begin
 select * into a from private.weekly_daily_attempts where token=p_token and practice_id=p_practice for update;
 if not found then raise exception 'Phiên làm bài không hợp lệ';end if;
 select * into i from public.weekly_practice_items where id=a.practice_id;
 if not found or i.day_index is null then raise exception 'Bài không hợp lệ';end if;
 select owner_user_id into owner_id from private.weekly_daily_drive_owner where singleton;
 if owner_id is null then raise exception 'Chưa cấu hình Google Drive TTCM';end if;
 if p_kind is null or p_kind not in ('score','viewing','partial','confirmation') or (p_kind='score' and i.result_mode<>'scored') or (p_kind='confirmation' and i.result_mode='scored') or (p_kind='partial' and (i.result_mode<>'scored' or not a.early_allowed)) or (p_kind='viewing' and not coalesce(jsonb_typeof(a.progress->'viewed')='array' and (a.progress->'viewed') @> '[1,2,3,4,5,6,7,8,9,10]'::jsonb,false)) then raise exception 'Loại minh chứng không hợp lệ';end if;
 select * into d from private.weekly_daily_drive_proofs where attempt_token=a.token and kind=p_kind;
 if not coalesce(d.ready,false) then
  if a.result_id is not null or i.status<>'published' or not i.collect_results or (i.opens_at is not null and i.opens_at>now()) or (i.closes_at is not null and i.closes_at<now()) or (a.active_seconds<1200 and not a.early_allowed) then raise exception 'Chưa đủ điều kiện gửi ảnh';end if;
  if p_ready then
   if d.file_id is null or d.file_id is distinct from p_candidate then raise exception 'Mã ảnh không hợp lệ';end if;
   update private.weekly_daily_drive_proofs set ready=true where attempt_token=a.token and kind=p_kind returning * into d;
  elsif p_candidate is not null and d.file_id is null then
   insert into private.weekly_daily_drive_proofs(attempt_token,kind,file_id) values(a.token,p_kind,p_candidate) returning * into d;
  end if;
 end if;
 return jsonb_build_object('file_id',d.file_id,'ready',coalesce(d.ready,false),'owner_user_id',owner_id,'school_year',i.school_year,'grade',i.grade,'week_key',i.week_key,'day_index',i.day_index,'class_code',a.class_code,'student_name',a.student_name,'proof_code',a.proof_code);
end $$;
revoke all on function public.weekly_daily_drive_proof(uuid,uuid,text,text,boolean) from public,anon,authenticated;
grant execute on function public.weekly_daily_drive_proof(uuid,uuid,text,text,boolean) to service_role;
create or replace function public.weekly_daily_finish(p_token uuid,p_result jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a private.weekly_daily_attempts%rowtype; exercise public.weekly_practice_items%rowtype; receipt public.weekly_practice_results%rowtype; path text; answers jsonb; meta jsonb; partial boolean; viewing boolean;
begin
 select * into a from private.weekly_daily_attempts where token=p_token for update;
 if not found then raise exception 'Phiên làm bài không hợp lệ'; end if;
 if a.result_id is not null then select * into receipt from public.weekly_practice_results where id=a.result_id;return jsonb_build_object('id',receipt.id,'created_at',receipt.created_at); end if;
 if a.active_seconds<1200 and not a.early_allowed then raise exception 'Chưa đủ 20 phút hoạt động đã xác nhận'; end if;
 select * into exercise from public.weekly_practice_items where id=a.practice_id;
 if not found or exercise.day_index is null then raise exception 'Bài không hợp lệ'; end if;
 if p_result is null or jsonb_typeof(p_result)<>'object' or octet_length(p_result::text)>90000 then raise exception 'Kết quả không hợp lệ'; end if;
 path:=p_result->>'proof_path';
 if path is null or length(path)>500 or path not like a.practice_id::text||'/%' then raise exception 'Không tìm thấy ảnh xác nhận'; end if;
 if path like a.practice_id::text||'/drive/%' then
  if not exists(select 1 from private.weekly_daily_drive_proofs d where d.attempt_token=a.token and d.ready and path=a.practice_id::text||'/drive/'||d.file_id) then raise exception 'Ảnh xác nhận Drive chưa được máy chủ kiểm tra';end if;
 elsif not exists(select 1 from storage.objects o where o.bucket_id='weekly-practice-proofs' and o.name=path) then raise exception 'Không tìm thấy ảnh xác nhận';end if;
 viewing:=coalesce(p_result->'metadata'->>'recognition_mode','')='viewing';
 if viewing and not coalesce(jsonb_typeof(a.progress->'viewed')='array' and (a.progress->'viewed') @> '[1,2,3,4,5,6,7,8,9,10]'::jsonb,false) then raise exception 'Chưa theo dõi đủ 10 hoạt động';end if;
 partial:=not viewing and exercise.result_mode='scored' and coalesce(p_result->'metadata'->>'partial_submission','false')='true';
 if partial and not a.early_allowed then raise exception 'Chưa được phép nộp bài chưa hoàn thành';end if;
 if path like a.practice_id::text||'/drive/%' and not exists(select 1 from private.weekly_daily_drive_proofs d where d.attempt_token=a.token and d.ready and path=a.practice_id::text||'/drive/'||d.file_id and d.kind=case when viewing then 'viewing' when partial then 'partial' when exercise.result_mode='scored' then 'score' else 'confirmation' end) then raise exception 'Minh chứng không khớp hình thức ghi nhận';end if;
 answers:=coalesce(p_result->'answers','{}'::jsonb);
 if jsonb_typeof(answers)<>'object' then raise exception 'Dữ liệu câu trả lời không hợp lệ';end if;
 meta:=jsonb_build_object('score_source',case when viewing then 'viewing_only' when partial then 'partial_ungraded' when exercise.result_mode='scored' then 'client_reported' else 'confirmation_only' end,'identity_source',case when a.student_code ~ '^guest:[0-9a-f]{32}$' then 'self_declared' else 'school_roster' end,'duration_source','server_heartbeat','receipt_version',2,'proofCode',a.proof_code,'early_submission',a.early_allowed and (a.active_seconds<1200 or partial),'partial_submission',partial,'recognition_mode',case when viewing then 'viewing' when partial then 'partial' when exercise.result_mode='scored' then 'score' else 'confirmation' end);
 if viewing then meta:=meta||jsonb_build_object('viewed_activities','[1,2,3,4,5,6,7,8,9,10]'::jsonb,'viewing_source','client_viewport_coverage');end if;
 if a.student_code ~ '^guest:[0-9a-f]{32}$' then meta:=meta||jsonb_build_object('guest_key',a.student_code);end if;
 insert into public.weekly_practice_results(practice_id,device_id,student_name,class_code,student_code,duration_seconds,proof_path,score,max_score,correct_count,question_count,answers,metadata)
 values(a.practice_id,coalesce(nullif(left(p_result->>'device_id',128),''),'weekly-daily'),a.student_name,a.class_code,case when a.student_code ~ '^guest:[0-9a-f]{32}$' then '' else a.student_code end,a.active_seconds,path,
 case when exercise.result_mode='scored' and not partial and not viewing then (p_result->>'score')::numeric end,case when exercise.result_mode='scored' and not partial and not viewing then (p_result->>'max_score')::numeric end,
 case when exercise.result_mode='scored' and not partial and not viewing then (p_result->>'correct_count')::integer end,case when exercise.result_mode='scored' and not partial and not viewing then (p_result->>'question_count')::integer end,
 case when exercise.result_mode='scored' and not viewing then answers else '{}'::jsonb end,meta)
 returning * into receipt;
 update private.weekly_daily_attempts set result_id=receipt.id where token=p_token;
 return jsonb_build_object('id',receipt.id,'created_at',receipt.created_at);
end $$;

commit;
