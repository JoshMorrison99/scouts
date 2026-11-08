-- Remove equipment from active inventory while keeping historical references.
alter table public.equipment add column deleted_at timestamptz, add column deleted_by uuid references auth.users(id) on delete set null;
create index equipment_deleted_by on public.equipment(deleted_by);
alter policy equipment_read on public.equipment using(deleted_at is null and (select private.current_role()) in ('admin','member'));

CREATE OR REPLACE FUNCTION private.mutate(p_action text, p_payload jsonb, p_request_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 actor public.profiles; item public.equipment; saved private.mutation_requests;
 entry jsonb; ids text[]; target text; verb text; comment text; person text; return_date date;
 new_role text; target_user uuid; old_role text; result jsonb; n integer:=0; local_day date := (now() at time zone 'America/Toronto')::date;
begin
 perform pg_advisory_xact_lock(hashtextextended('quartermaster:inventory',0));
 select * into actor from public.profiles where id=auth.uid();
 if actor.id is null or private.current_role() not in ('admin','member') or private.current_role() is null then
  raise exception 'Your account does not have access to this group.' using errcode='42501';
 end if;
 if p_request_id is null or p_payload is null or jsonb_typeof(p_payload)<>'object' then raise exception 'Invalid request.'; end if;
 if p_action in ('save_equipment','import_inventory','set_role','repair','delete_equipment') and actor.role<>'admin' then
  raise exception 'Administrator access is required.' using errcode='42501';
 end if;
 select * into saved from private.mutation_requests where actor_id=actor.id and id=p_request_id;
 if found then
  if saved.action<>p_action or saved.payload<>p_payload then raise exception 'This request ID was used for a different operation.'; end if;
  return saved.response;
 end if;
 if p_action='delete_equipment' then
  target:=p_payload->>'id';
  select * into item from public.equipment where id=target and deleted_at is null for update;
  if not found then raise exception 'This equipment has already been deleted or no longer exists.' using errcode='40001'; end if;
  if item.revision is distinct from (p_payload->>'expectedRevision')::bigint then raise exception 'This item changed in another session. Refresh and review it before deleting.' using errcode='40001'; end if;
  if item.status='Checked out' or exists(select 1 from public.checkouts where item_id=item.id and returned_at is null) then
   raise exception 'Check this equipment in before deleting it.';
  end if;
  update public.equipment set deleted_at=now(),deleted_by=actor.id,revision=revision+1,updated_at=now() where id=item.id;
  insert into public.activity(item_id,item,action,person,actor_id,details)
  values(item.id,item.name,'Equipment deleted',actor.name,actor.id,jsonb_build_object('inventoryNumber',item.id,'previousStatus',item.status));
  n:=1;
 elsif p_action in ('save_equipment','import_inventory') then
  if jsonb_typeof(p_payload->'items') is distinct from 'array' or jsonb_array_length(p_payload->'items') not between 1 and 1000 then raise exception 'Provide between 1 and 1000 equipment items.'; end if;
  if p_action='save_equipment' and jsonb_array_length(p_payload->'items')>100 then raise exception 'Add at most 100 items at once.'; end if;
  if p_action='import_inventory' and (p_payload->>'replace') is not null then raise exception 'Imports add items and cannot replace shared inventory.'; end if;
  for entry in select value from jsonb_array_elements(p_payload->'items') loop
   target:=upper(trim(entry->>'id'));
   if target !~ '^KB-[A-Z0-9-]+$' or target is null then raise exception 'Use a KB-prefixed inventory number.'; end if;
   if (entry->>'purchased')::date>local_day or nullif(entry->>'checked','')::date>local_day then raise exception 'Inventory dates cannot be in the future.'; end if;
   if p_action='save_equipment' and nullif(p_payload->>'editId','') is not null then
    if jsonb_array_length(p_payload->'items')<>1 or target<>p_payload->>'editId' then raise exception 'The inventory number cannot be changed.'; end if;
    select * into item from public.equipment where id=target and deleted_at is null for update;
    if not found then raise exception 'This equipment no longer exists.'; end if;
    if item.revision is distinct from (p_payload->>'expectedRevision')::bigint then raise exception 'This item changed in another session. Refresh and try again.' using errcode='40001'; end if;
    if (item.status='Checked out') is distinct from (entry->>'status'='Checked out') then raise exception 'Use the check-in or checkout form to change loan status.'; end if;
    update public.equipment set name=trim(entry->>'name'),description=coalesce(entry->>'description',''),category=entry->>'category',section=entry->>'section',status=entry->>'status',cost=(entry->>'cost')::numeric,purchased=(entry->>'purchased')::date,checked=nullif(entry->>'checked','')::date,tags=array(select jsonb_array_elements_text(entry->'tags')),notes=coalesce(entry->>'notes',''),revision=revision+1,updated_at=now() where id=target;
    verb:='Equipment updated';
   else
    if p_action='save_equipment' and entry->>'status'='Checked out' then raise exception 'Add the item first, then check it out.'; end if;
    insert into public.equipment(id,name,description,category,section,status,cost,purchased,checked,tags,notes,borrower,due)
    values(target,trim(entry->>'name'),coalesce(entry->>'description',''),entry->>'category',entry->>'section',entry->>'status',(entry->>'cost')::numeric,(entry->>'purchased')::date,nullif(entry->>'checked','')::date,array(select jsonb_array_elements_text(entry->'tags')),coalesce(entry->>'notes',''),nullif(entry->>'borrower',''),nullif(entry->>'due','')::date);
    if entry->>'status'='Checked out' then insert into public.checkouts(item_id,borrower,due,notes) values(target,entry->>'borrower',(entry->>'due')::date,'Migrated from previous inventory'); end if;
    verb:=case when p_action='import_inventory' then 'Equipment imported' else 'Equipment added' end;
   end if;
   insert into public.activity(item_id,item,action,person,actor_id) values(target,trim(entry->>'name'),verb,actor.name,actor.id);
   n:=n+1;
  end loop;
  if p_action='import_inventory' and p_payload ? 'aliases' then
   for target,comment in select key,value from jsonb_each_text(p_payload->'aliases') loop
    insert into public.equipment_aliases(alias,equipment_id) values(target,comment);
   end loop;
  end if;
 elsif p_action in ('checkout','checkin','comment','inventory_check','repair') then
  if jsonb_typeof(p_payload->'ids') is distinct from 'array' then raise exception 'Select equipment first.'; end if;
  ids:=array(select jsonb_array_elements_text(p_payload->'ids'));
  if cardinality(ids) not between 1 and 1000 or cardinality(ids)<>(select count(distinct x) from unnest(ids) x) then raise exception 'Select between 1 and 1000 distinct items.'; end if;
  if p_action<>'checkout' and cardinality(ids)<>1 then raise exception 'This action requires one item.'; end if;
  if (select count(*) from public.equipment where id=any(ids) and deleted_at is null)<>cardinality(ids) then raise exception 'One or more selected items no longer exist.'; end if;
  person:=trim(coalesce(p_payload->>'person',actor.name));
  comment:=trim(coalesce(p_payload->>'notes',''));
  if length(person) not between 1 and 100 or length(comment)>5000 then raise exception 'Enter a valid name and notes of at most 5000 characters.'; end if;
  if p_action='checkout' then
   return_date:=(p_payload->>'due')::date;
   if return_date is null or return_date<local_day then raise exception 'The return date must be today or later.'; end if;
   if exists(select 1 from public.equipment where id=any(ids) and status<>'Available') then raise exception 'A selected item is no longer available. Nothing was checked out.' using errcode='40001'; end if;
  end if;
  for item in select * from public.equipment where id=any(ids) order by id for update loop
   if p_action='checkout' then
    insert into public.checkouts(item_id,borrower,due,checked_out_by,notes) values(item.id,person,return_date,actor.id,comment);
    update public.equipment set status='Checked out',borrower=person,due=return_date where id=item.id;
    verb:='Checked out';
   elsif p_action='checkin' then
    if item.status<>'Checked out' then raise exception 'This item has already been returned.' using errcode='40001'; end if;
    if coalesce((p_payload->>'repair')::boolean,false) and comment='' then raise exception 'Describe the repair needed.'; end if;
    update public.checkouts set returned_at=now(),returned_by=actor.id where item_id=item.id and returned_at is null;
    update public.equipment set status=case when coalesce((p_payload->>'repair')::boolean,false) then 'Needs repair' else 'Available' end,borrower=null,due=null,checked=local_day where id=item.id;
    verb:=case when coalesce((p_payload->>'repair')::boolean,false) then 'Returned · repair needed' else 'Checked in' end;
   elsif p_action='repair' then
    if item.status<>'Needs repair' then raise exception 'This item is not awaiting repair.' using errcode='40001'; end if;
    update public.equipment set status='Available',checked=local_day where id=item.id;
    comment:='Repair completed.'; verb:='Repair completed';
   elsif p_action='inventory_check' then
    update public.equipment set checked=local_day where id=item.id;
    verb:='Inventory checked';
   else
    if comment='' then raise exception 'Enter a comment.'; end if;
    verb:='Comment added';
   end if;
   update public.equipment set notes=case when comment='' then notes else concat_ws(E'\n\n',nullif(notes,''),local_day::text||' · '||actor.name||': '||comment) end,revision=revision+1,updated_at=now() where id=item.id;
   insert into public.activity(item_id,item,action,person,actor_id,details) values(item.id,item.name,verb,person,actor.id,jsonb_build_object('notes',comment));
   n:=n+1;
  end loop;
 elsif p_action='set_role' then
  target_user:=(p_payload->>'userId')::uuid; new_role:=p_payload->>'role';
  if new_role not in ('pending','member','admin','disabled') or new_role is null then raise exception 'Invalid role.'; end if;
  select role into old_role from public.profiles where id=target_user for update;
  if not found then raise exception 'User not found.'; end if;
  if old_role='admin' and new_role<>'admin' and (select count(*) from public.profiles where role='admin')<=1 then raise exception 'The group must keep at least one administrator.'; end if;
  update public.profiles set role=new_role where id=target_user;
  insert into public.activity(item,action,person,actor_id,details) values('User access','Role updated',actor.name,actor.id,jsonb_build_object('userId',target_user,'role',new_role,'previousRole',old_role));
  n:=1;
 else raise exception 'Unknown action.';
 end if;
 result:=jsonb_build_object('count',n);
 insert into private.mutation_requests(id,actor_id,action,payload,response) values(p_request_id,actor.id,p_action,p_payload,result);
 return result;
end $function$
;

-- Deleted inventory numbers remain reserved and are included in the next number.
create function private.next_inventory_id() returns text language plpgsql stable security definer set search_path='' as $$
declare next_number numeric; number_text text;
begin
 if auth.uid() is null or private.current_role() is distinct from 'admin' then
  raise exception 'Administrator access is required.' using errcode='42501';
 end if;
 select coalesce(max(substring(id from '^KB-([0-9]+)$')::numeric),0)+1 into next_number from public.equipment;
 number_text:=next_number::text;
 return 'KB-'||lpad(number_text,greatest(4,length(number_text)),'0');
end $$;
create function public.qm_next_inventory_id() returns text language sql security invoker set search_path='' as $$ select private.next_inventory_id() $$;
revoke all on function private.next_inventory_id(),public.qm_next_inventory_id() from public,anon;
grant execute on function private.next_inventory_id(),public.qm_next_inventory_id() to authenticated;
notify pgrst,'reload schema';
