begin;
insert into auth.users(id,email) values
 ('11111111-1111-4111-8111-111111110001','obsqa-leader@example.invalid'),
 ('11111111-1111-4111-8111-111111110002','obsqa-teacher@example.invalid'),
 ('11111111-1111-4111-8111-111111110003','obsqa-peer@example.invalid'),
 ('11111111-1111-4111-8111-111111110004','obsqa-colleague@example.invalid'),
 ('11111111-1111-4111-8111-111111110005','obsqa-outsider@example.invalid');
insert into public.observe_preview_members(user_id,department,display_name,member_role) values
 ('11111111-1111-4111-8111-111111110001','qa-team','Leader QA','leader'),
 ('11111111-1111-4111-8111-111111110002','qa-team','Teacher QA','teacher'),
 ('11111111-1111-4111-8111-111111110003','qa-team','Peer QA','teacher'),
 ('11111111-1111-4111-8111-111111110004','qa-team','Colleague QA','teacher'),
 ('11111111-1111-4111-8111-111111110005','qa-other','Other QA','leader');
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111110002',true);
insert into public.observe_preview_registrations(id,department,owner_id,title,class_name,lesson_date,shift,period,purpose)
values('22222222-2222-4222-8222-222222220001','qa-team','11111111-1111-4111-8111-111111110002','QA lesson','12.6','2027-01-10','morning',2,'QA purpose');
do $$begin
 begin update public.observe_preview_registrations set status='approved' where id='22222222-2222-4222-8222-222222220001';raise exception 'teacher approved own request';exception when insufficient_privilege then null;end;
 begin update public.observe_preview_members set member_role='leader' where user_id=auth.uid();raise exception 'teacher promoted self';exception when insufficient_privilege then null;end;
 begin insert into public.observe_preview_registrations(department,owner_id,title,class_name,lesson_date,shift,period,purpose) values('qa-team',auth.uid(),'Duplicate','12.6','2027-01-10','morning',2,'QA');raise exception 'duplicate permitted';exception when unique_violation then null;end;
end$$;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111110003',true);
do $$begin if exists(select 1 from public.observe_preview_registrations where id='22222222-2222-4222-8222-222222220001') then raise exception 'pending leaked';end if;end$$;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111110001',true);
update public.observe_preview_registrations set status='needs_changes',review_note='QA revise' where id='22222222-2222-4222-8222-222222220001';
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111110002',true);
update public.observe_preview_registrations set title='QA revised',status='pending' where id='22222222-2222-4222-8222-222222220001';
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111110001',true);
update public.observe_preview_registrations set status='approved',review_note='' where id='22222222-2222-4222-8222-222222220001';
do $$begin if not exists(select 1 from public.observe_preview_registrations where id='22222222-2222-4222-8222-222222220001' and status='approved' and approved_at is not null and reviewed_by=auth.uid()) then raise exception 'approval failed';end if;end$$;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111110003',true);
insert into public.observe_preview_attendance(registration_id,participant_id,kind,status) values('22222222-2222-4222-8222-222222220001',auth.uid(),'self','confirmed');
do $$begin
 begin insert into public.observe_preview_attendance(registration_id,participant_id,kind,status) values('22222222-2222-4222-8222-222222220001','11111111-1111-4111-8111-111111110004','assigned','confirmed');raise exception 'peer assigned others';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111110002',true);
do $$begin
 begin update public.observe_preview_registrations set period=3 where id='22222222-2222-4222-8222-222222220001';raise exception 'teacher changed approved slot';exception when insufficient_privilege then null;end;
end$$;
insert into public.observe_preview_attendance(registration_id,participant_id,kind,status) values('22222222-2222-4222-8222-222222220001','11111111-1111-4111-8111-111111110004','invite','invited');
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111110004',true);
update public.observe_preview_attendance set status='confirmed' where registration_id='22222222-2222-4222-8222-222222220001' and participant_id=auth.uid();
do $$begin if (select count(*) from public.observe_preview_attendance where registration_id='22222222-2222-4222-8222-222222220001')<>1 then raise exception 'participant privacy failed';end if;end$$;
update public.observe_preview_attendance set status='withdrawn' where registration_id='22222222-2222-4222-8222-222222220001' and participant_id=auth.uid();
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111110001',true);
update public.observe_preview_attendance set kind='assigned',status='confirmed' where registration_id='22222222-2222-4222-8222-222222220001' and participant_id='11111111-1111-4111-8111-111111110004';
do $$begin if (select count(*) from public.observe_preview_attendance where registration_id='22222222-2222-4222-8222-222222220001' and status='confirmed')<>2 then raise exception 'enrollment or assignment failed';end if;end$$;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111110005',true);
do $$begin if exists(select 1 from public.observe_preview_registrations where id='22222222-2222-4222-8222-222222220001') or exists(select 1 from public.observe_preview_members where department='qa-team') then raise exception 'cross-team leak';end if;end$$;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111110001',true);
update public.observe_preview_registrations set status='cancelled' where id='22222222-2222-4222-8222-222222220001';
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111110003',true);
do $$begin if not exists(select 1 from public.observe_preview_registrations where id='22222222-2222-4222-8222-222222220001' and status='cancelled') then raise exception 'cancelled lesson invisible';end if;end$$;
reset role;
set local role anon;
do $$begin begin perform 1 from public.observe_preview_registrations;raise exception 'anonymous access';exception when insufficient_privilege then null;end;end$$;
reset role;
select 'PASS: registration, self-promotion denial, same-slot duplicate, pending privacy, return/resubmit/approve, join, invite, accept, assign, cancellation, other department and anon denial' as result;
rollback;
