-- Additive daily slots; preserve existing exercises and result rows.
begin;
alter table public.weekly_practice_items add column if not exists day_index smallint check(day_index is null or day_index between 1 and 5);
alter table public.weekly_practice_items add constraint weekly_practice_daily_drive check(day_index is null or storage_bucket='google-drive');
create unique index if not exists weekly_practice_unique_daily_slot on public.weekly_practice_items(school_year,week_key,grade,day_index) where day_index is not null;
alter table public.weekly_practice_results add column if not exists daily_submission_key text;
create unique index if not exists weekly_practice_unique_daily_submission on public.weekly_practice_results(daily_submission_key) where daily_submission_key is not null;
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
  if new.score is null or new.max_score is null or new.max_score<=0 or new.score<0 or new.score>new.max_score or new.question_count is null or new.question_count<1 or new.correct_count is null or new.correct_count<0 or new.correct_count>new.question_count or new.answers is null or jsonb_typeof(new.answers)<>'object' or (select count(*) from jsonb_object_keys(new.answers))<new.question_count then raise exception 'Thiếu dữ liệu hoàn thành hợp lệ'; end if;
  new.daily_submission_key:=new.practice_id::text||':'||new.class_code||':'||lower(regexp_replace(btrim(new.student_name),'[[:space:]]+',' ','g'));
 end if;
 return new;
end $$;
drop trigger if exists weekly_practice_validate_result_v2 on public.weekly_practice_results;
create trigger weekly_practice_validate_result_v2 before insert on public.weekly_practice_results for each row execute function public.weekly_practice_validate_result_v2();
commit;
