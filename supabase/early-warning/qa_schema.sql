-- Isolated PostgreSQL CI database only. Never run this fixture on the live project.
create role anon nologin;
create role authenticated nologin;
create schema auth;
create schema private;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth,private to authenticated;
grant execute on function auth.uid() to authenticated;
create table public.profiles(id uuid primary key,role text,approved boolean,permissions jsonb);
create table public.department_teacher_sync(department_head_id uuid,teacher_id uuid,department_id text,primary key(department_head_id,department_id,teacher_id));
alter table public.profiles enable row level security;
alter table public.department_teacher_sync enable row level security;
grant select on public.profiles,public.department_teacher_sync to authenticated;
create policy self_profile on public.profiles for select to authenticated using(id=auth.uid());
create policy my_assignments on public.department_teacher_sync for select to authenticated using(department_head_id=auth.uid() or teacher_id=auth.uid());
insert into public.profiles values
('00000000-0000-4000-8000-000000000001','teacher',true,'{"mode":"all"}'),
('00000000-0000-4000-8000-000000000002','teacher',true,'{"mode":"all"}'),
('00000000-0000-4000-8000-000000000003','admin',true,'{"mode":"custom","allowed":[]}'),
('00000000-0000-4000-8000-000000000004','teacher',false,'{"mode":"all"}'),
('00000000-0000-4000-8000-000000000005','department_head',true,'{"mode":"custom","allowed":["route:early-warning"]}'),
('00000000-0000-4000-8000-000000000006','department_head',true,'{"mode":"all"}'),
('00000000-0000-4000-8000-000000000007','teacher',true,'{"mode":"custom","allowed":[]}'),
('00000000-0000-4000-8000-000000000008','student',true,'{"mode":"all"}');
insert into public.department_teacher_sync values
('00000000-0000-4000-8000-000000000005','00000000-0000-4000-8000-000000000001','English'),
('00000000-0000-4000-8000-000000000006','00000000-0000-4000-8000-000000000002','Other');
