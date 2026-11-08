-- Run as the database owner. Fixtures and inventory changes are rolled back.
begin;
insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
select gen_random_uuid(),email,now(),'{"provider":"google","providers":["google"]}'::jsonb,jsonb_build_object('full_name',name)
from (values('qm-test-admin@example.invalid','Test Admin'),('qm-test-member@example.invalid','Test Member'),('qm-test-pending@example.invalid','Test Pending')) v(email,name);
insert into public.profiles(id,email,name,role)
select id,email,raw_user_meta_data->>'full_name',case when email like '%-admin@%' then 'admin' when email like '%-member@%' then 'member' else 'pending' end
from auth.users where email like 'qm-test-%@example.invalid';

set local role anon;
do $$ declare blocked boolean:=false; begin
 begin perform 1 from public.equipment; exception when insufficient_privilege then blocked:=true; end;
 if not blocked then raise exception 'FAIL: anonymous inventory access'; end if;
 blocked:=false;
 begin perform public.qm_profile(); exception when insufficient_privilege then blocked:=true; end;
 if not blocked then raise exception 'FAIL: anonymous RPC access'; end if;
end $$;
reset role;
select set_config('request.jwt.claims',jsonb_build_object('sub',(select id from auth.users where email='qm-test-pending@example.invalid'),'role','authenticated')::text,true);
set local role authenticated;
do $$ declare blocked boolean:=false; begin
 if (select count(*) from public.equipment)<>0 then raise exception 'FAIL: pending inventory access'; end if;
 begin perform public.qm_mutate('checkout','{"ids":["KB-0001"],"person":"Test","due":"2099-01-01"}',gen_random_uuid()); exception when insufficient_privilege then blocked:=true; end;
 if not blocked then raise exception 'FAIL: pending mutation'; end if;
end $$;
reset role;
select set_config('request.jwt.claims',jsonb_build_object('sub',(select id from auth.users where email='qm-test-member@example.invalid'),'role','authenticated')::text,true);
set local role authenticated;
do $$ declare blocked boolean:=false; req uuid:=gen_random_uuid(); before_count bigint; result jsonb; begin
 if (select count(*) from public.equipment)<>24 then raise exception 'FAIL: member inventory read'; end if;
 begin update public.equipment set cost=0 where id='KB-0001'; exception when insufficient_privilege then blocked:=true; end;
 if not blocked then raise exception 'FAIL: direct write accepted'; end if;
 blocked:=false;
 begin perform public.qm_mutate('set_role',jsonb_build_object('userId',auth.uid(),'role','admin'),gen_random_uuid()); exception when insufficient_privilege then blocked:=true; end;
 if not blocked then raise exception 'FAIL: member escalated privileges'; end if;
 blocked:=false;
 begin perform public.qm_mutate('save_equipment','{"items":[]}',gen_random_uuid()); exception when insufficient_privilege then blocked:=true; end;
 if not blocked then raise exception 'FAIL: member changed equipment'; end if;
 select count(*) into before_count from public.activity;
 result:=public.qm_mutate('checkout','{"ids":["KB-0001","KB-0006"],"person":"Test Borrower","due":"2099-01-01","notes":"Database verification"}',req);
 if result->>'count'<>'2' then raise exception 'FAIL: bulk checkout'; end if;
 perform public.qm_mutate('checkout','{"ids":["KB-0001","KB-0006"],"person":"Test Borrower","due":"2099-01-01","notes":"Database verification"}',req);
 if (select count(*) from public.activity)<>before_count+2 then raise exception 'FAIL: duplicate request created extra activity'; end if;
 if (select count(*) from public.checkouts where item_id in ('KB-0001','KB-0006') and returned_at is null)<>2 then raise exception 'FAIL: checkout history'; end if;
 blocked:=false;
 begin perform public.qm_mutate('checkout','{"ids":["KB-0001","KB-0003"],"person":"Other Borrower","due":"2099-01-01"}',gen_random_uuid()); exception when serialization_failure then blocked:=true; end;
 if not blocked or (select status from public.equipment where id='KB-0003')<>'Available' then raise exception 'FAIL: unavailable selection partially checked out'; end if;
 perform public.qm_mutate('checkin','{"ids":["KB-0001"],"person":"Test Return","repair":true,"notes":"Repair needed"}',gen_random_uuid());
 if (select status from public.equipment where id='KB-0001')<>'Needs repair' then raise exception 'FAIL: return repair status'; end if;
 if exists(select 1 from public.checkouts where item_id='KB-0001' and returned_at is null) then raise exception 'FAIL: returned loan still active'; end if;
end $$;
reset role;
select set_config('request.jwt.claims',jsonb_build_object('sub',(select id from auth.users where email='qm-test-admin@example.invalid'),'role','authenticated')::text,true);
set local role authenticated;
do $$ declare blocked boolean:=false; before_count integer; begin
 perform public.qm_mutate('repair','{"ids":["KB-0001"]}',gen_random_uuid());
 if (select status from public.equipment where id='KB-0001')<>'Available' then raise exception 'FAIL: admin repair'; end if;
 if (select count(*) from public.profiles where role='admin')=1 then
  begin perform public.qm_mutate('set_role',jsonb_build_object('userId',auth.uid(),'role','member'),gen_random_uuid()); exception when others then blocked:=sqlerrm like '%at least one administrator%'; end;
  if not blocked then raise exception 'FAIL: last admin removed'; end if;
 end if;
 blocked:=false;
 select count(*) into before_count from public.equipment;
 begin perform public.qm_mutate('save_equipment',jsonb_build_object('editId','KB-0001','expectedRevision',0,'items',jsonb_build_array((select to_jsonb(e) from public.equipment e where id='KB-0001'))),gen_random_uuid()); exception when serialization_failure then blocked:=true; end;
 if not blocked then raise exception 'FAIL: stale edit accepted'; end if;
end $$;
reset role;
update public.profiles set role='disabled' where email='qm-test-member@example.invalid';
select set_config('request.jwt.claims',jsonb_build_object('sub',(select id from auth.users where email='qm-test-member@example.invalid'),'role','authenticated')::text,true);
set local role authenticated;
do $$ begin
 if (select count(*) from public.equipment)<>0 then raise exception 'FAIL: disabled member retained data access'; end if;
end $$;
reset role;
rollback;
select 'PASS: anonymous, pending, member, admin, disabled, atomic checkout, idempotency, repair, stale edit, and last-admin checks; all fixtures rolled back' as verification;
