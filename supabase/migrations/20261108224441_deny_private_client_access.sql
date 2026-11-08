-- These tables have no client grants; explicit denial also documents intent.
create policy admin_invites_no_clients on private.admin_invites for all to authenticated using(false) with check(false);
create policy mutation_requests_no_clients on private.mutation_requests for all to authenticated using(false) with check(false);
