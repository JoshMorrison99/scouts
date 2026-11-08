-- Names describe equipment types; inventory IDs identify physical units.
-- The equipment primary key and active-loan constraints remain unchanged.
drop index if exists public.equipment_name_unique;
create index equipment_name_lookup on public.equipment(lower(btrim(name)));
