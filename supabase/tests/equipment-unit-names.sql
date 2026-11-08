-- Exercise the real admin RPC, then roll back all test data.
begin;
insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
values(gen_random_uuid(),'qm-unit-test@example.invalid',now(),'{"provider":"google","providers":["google"]}','{"full_name":"Unit Test Admin"}');
insert into public.profiles(id,email,name,role)
select id,email,'Unit Test Admin','admin' from auth.users where email='qm-unit-test@example.invalid';
select set_config('request.jwt.claims',jsonb_build_object('sub',(select id from auth.users where email='qm-unit-test@example.invalid'),'role','authenticated')::text,true);
set local role authenticated;
do $$
declare source_item jsonb; first_item jsonb; second_item jsonb; blocked boolean:=false; original_status text;
begin
 select to_jsonb(e),status into source_item,original_status from public.equipment e where id='KB-0002';
 first_item:=source_item||jsonb_build_object('id','KB-TEST-UNIT-A','name','Coleman two-burner stove','status','Available','borrower',null,'due',null);
 second_item:=first_item||jsonb_build_object('id','KB-TEST-UNIT-B');
 perform public.qm_mutate('save_equipment',jsonb_build_object('items',jsonb_build_array(first_item,second_item)),gen_random_uuid());
 if (select count(*) from public.equipment where id in ('KB-TEST-UNIT-A','KB-TEST-UNIT-B') and name='Coleman two-burner stove')<>2 then raise exception 'FAIL: repeated equipment names rejected'; end if;
 begin
  perform public.qm_mutate('save_equipment',jsonb_build_object('items',jsonb_build_array(first_item)),gen_random_uuid());
 exception when unique_violation then blocked:=true;
 end;
 if not blocked then raise exception 'FAIL: duplicate inventory number accepted'; end if;
 perform public.qm_mutate('checkout','{"ids":["KB-TEST-UNIT-A"],"person":"Test Leader","due":"2099-01-01"}',gen_random_uuid());
 if (select status from public.equipment where id='KB-TEST-UNIT-A')<>'Checked out' then raise exception 'FAIL: selected unit not checked out'; end if;
 if (select status from public.equipment where id='KB-TEST-UNIT-B')<>'Available' then raise exception 'FAIL: checkout affected a different copy'; end if;
 if (select status from public.equipment where id='KB-0002')<>original_status then raise exception 'FAIL: original stove changed'; end if;
 if not exists(select 1 from public.checkouts where item_id='KB-TEST-UNIT-A' and returned_at is null) then raise exception 'FAIL: checkout not linked to inventory number'; end if;
 perform public.qm_mutate('import_inventory',jsonb_build_object('items',jsonb_build_array(first_item||jsonb_build_object('id','KB-TEST-UNIT-C')),'aliases','{}'::jsonb),gen_random_uuid());
 if not exists(select 1 from public.equipment where id='KB-TEST-UNIT-C' and name='Coleman two-burner stove') then raise exception 'FAIL: same-name import rejected'; end if;
end $$;
reset role;
rollback;
select 'PASS: same-name creation/import, unique inventory numbers, independent checkout and history; all test changes rolled back' as verification;
