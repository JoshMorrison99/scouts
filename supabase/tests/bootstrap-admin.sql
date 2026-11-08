-- Run as database owner; this does not create a persistent account or invitation.
begin;
insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
values(gen_random_uuid(),'qm-bootstrap-test@example.invalid',now(),
  '{"provider":"google","providers":["google"]}',
  '{"full_name":"Bootstrap Test","role":"admin"}');
insert into private.admin_invites(email) values('qm-bootstrap-test@example.invalid');
select set_config('request.jwt.claims',jsonb_build_object(
  'sub',(select id from auth.users where email='qm-bootstrap-test@example.invalid'),
  'role','authenticated')::text,true);
set local role authenticated;
do $$ begin
 if public.qm_profile()->>'role'<>'admin' then raise exception 'Admin bootstrap failed'; end if;
end $$;
reset role;
do $$ begin
 if exists(select 1 from private.admin_invites where email='qm-bootstrap-test@example.invalid') then
  raise exception 'Invitation was not consumed';
 end if;
end $$;
update public.profiles set role='member' where email='qm-bootstrap-test@example.invalid';
set local role authenticated;
do $$ begin
 if public.qm_profile()->>'role'<>'member' then
  raise exception 'Consumed invitation or user-editable metadata re-promoted the account';
 end if;
end $$;
reset role;
rollback;
select 'PASS: verified invitation activates admin once; later calls cannot restore admin using user metadata' as verification;
