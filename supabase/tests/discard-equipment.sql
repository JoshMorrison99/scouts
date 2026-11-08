-- All fixture users, loans, discards and audit records are rolled back.
begin;
insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
select gen_random_uuid(),email,now(),'{"provider":"google","providers":["google"]}'::jsonb,jsonb_build_object('full_name',name)
from (values('qm-discard-admin@example.invalid','Discard Test Admin'),('qm-discard-member@example.invalid','Discard Test Member')) v(email,name);
insert into public.profiles(id,email,name,role)
select id,email,raw_user_meta_data->>'full_name',case when email like '%-admin@%' then 'admin' else 'member' end from auth.users where email like 'qm-discard-%@example.invalid';
select set_config('request.jwt.claims',jsonb_build_object('sub',(select id from auth.users where email='qm-discard-admin@example.invalid'),'role','authenticated')::text,true);
set local role authenticated;
do $$ declare item jsonb; first_id text; second_id text; blocked boolean:=false;
begin
 select to_jsonb(e) into item from public.equipment e where discarded_at is null order by id limit 1;
 first_id:=public.qm_next_inventory_id();
 item:=item||jsonb_build_object('id',first_id,'name','Discard test equipment','status','Available','borrower',null,'due',null);
 perform public.qm_mutate('save_equipment',jsonb_build_object('items',jsonb_build_array(item)),gen_random_uuid());
 second_id:=public.qm_next_inventory_id();
 perform public.qm_mutate('save_equipment',jsonb_build_object('items',jsonb_build_array(item||jsonb_build_object('id',second_id))),gen_random_uuid());
 perform set_config('qm.first_unit',first_id,true); perform set_config('qm.discard_unit',second_id,true);
 perform public.qm_mutate('checkout',jsonb_build_object('ids',jsonb_build_array(second_id),'person','Test Borrower','due','2099-01-01'),gen_random_uuid());
 begin perform public.qm_mutate('discard_equipment',jsonb_build_object('id',second_id,'expectedRevision',2,'reason','Damaged'),gen_random_uuid()); exception when others then blocked:=sqlerrm like '%Check this equipment in%'; end;
 if not blocked then raise exception 'FAIL: checked-out item discarded'; end if;
 perform public.qm_mutate('checkin',jsonb_build_object('ids',jsonb_build_array(second_id),'person','Test Return','notes','Returned for inspection'),gen_random_uuid());
end $$;
reset role;
select set_config('request.jwt.claims',jsonb_build_object('sub',(select id from auth.users where email='qm-discard-member@example.invalid'),'role','authenticated')::text,true);
set local role authenticated;
do $$ declare blocked boolean:=false; begin
 begin perform public.qm_mutate('discard_equipment',jsonb_build_object('id',current_setting('qm.discard_unit'),'expectedRevision',3,'reason','Forged member request'),gen_random_uuid()); exception when insufficient_privilege then blocked:=true; end;
 if not blocked then raise exception 'FAIL: member discarded equipment'; end if;
 blocked:=false;
 begin delete from public.equipment where id=current_setting('qm.discard_unit'); exception when insufficient_privilege then blocked:=true; end;
 if not blocked then raise exception 'FAIL: member directly deleted equipment'; end if;
 blocked:=false;
 begin update public.equipment set discarded_at=now() where id=current_setting('qm.discard_unit'); exception when insufficient_privilege then blocked:=true; end;
 if not blocked then raise exception 'FAIL: member directly discarded equipment'; end if;
end $$;
reset role;
select set_config('request.jwt.claims',jsonb_build_object('sub',(select id from auth.users where email='qm-discard-admin@example.invalid'),'role','authenticated')::text,true);
set local role authenticated;
do $$ declare target text:=current_setting('qm.discard_unit'); other_id text:=current_setting('qm.first_unit'); req uuid:=gen_random_uuid(); blocked boolean:=false; payload jsonb;
begin
 begin perform public.qm_mutate('discard_equipment',jsonb_build_object('id',target,'expectedRevision',0,'reason','Stale edit'),gen_random_uuid()); exception when serialization_failure then blocked:=true; end;
 if not blocked then raise exception 'FAIL: stale discard accepted'; end if;
 blocked:=false;
 begin perform public.qm_mutate('discard_equipment',jsonb_build_object('id',target,'expectedRevision',3,'reason','   '),gen_random_uuid()); exception when others then blocked:=sqlerrm like '%Enter a reason%'; end;
 if not blocked then raise exception 'FAIL: blank reason accepted'; end if;
 payload:=jsonb_build_object('id',target,'expectedRevision',3,'reason','Beyond economical repair');
 perform public.qm_mutate('discard_equipment',payload,req);
 perform public.qm_mutate('discard_equipment',payload,req);
 if not exists(select 1 from public.equipment where id=target and discarded_at is not null and discard_reason='Beyond economical repair' and discarded_by=auth.uid() and discarded_by_name='Discard Test Admin') then raise exception 'FAIL: discarded record or metadata missing'; end if;
 if not exists(select 1 from public.equipment where id=other_id and discarded_at is null and status='Available') then raise exception 'FAIL: other copy affected'; end if;
 if (select count(*) from public.activity where item_id=target and action='Equipment discarded')<>1 then raise exception 'FAIL: duplicate or missing discard audit'; end if;
 if not exists(select 1 from public.checkouts where item_id=target and returned_at is not null) then raise exception 'FAIL: loan history lost'; end if;
 if substring(public.qm_next_inventory_id() from 4)::numeric<=substring(target from 4)::numeric then raise exception 'FAIL: discarded number reused'; end if;
 blocked:=false;
 begin perform public.qm_mutate('checkout',jsonb_build_object('ids',jsonb_build_array(target),'person','Test Borrower','due','2099-01-01'),gen_random_uuid()); exception when others then blocked:=sqlerrm like '%no longer exist%'; end;
 if not blocked then raise exception 'FAIL: discarded equipment checked out'; end if;
 blocked:=false;
 begin perform public.qm_mutate('comment',jsonb_build_object('ids',jsonb_build_array(target),'notes','Modify discarded record'),gen_random_uuid()); exception when others then blocked:=sqlerrm like '%no longer exist%'; end;
 if not blocked then raise exception 'FAIL: discarded record modified'; end if;
end $$;
reset role;
rollback;
select 'PASS: admin-only discard, reason/date/actor retention, loan/audit history, idempotency, stale and active-loan guards, reserved inventory numbers, and blocked future checkout; fixtures rolled back' as verification;
