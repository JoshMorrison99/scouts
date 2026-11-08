# 1st Kempenfelt Bay Scouting Group — Quartermaster Hub

A shared equipment inventory built with Next.js, Material UI, Supabase Postgres, and Supabase Google Auth. The frontend is a static Next.js export; authorization and all inventory mutations run in Postgres. No service-role key is used by the app.

## Current database

- Project: `scouts` (`krepfptkjasoqykwumqp`, US East).
- Migrated the 24 included equipment records, 4 active checkouts, repair notes, season/trip tags, and the existing activity history. The original counts are 17 available, 4 checked out, and 3 needing repair, with CAD $2,720 replacement value.
- Reserved the initial admin invitation for `scouterwayne@gmail.com`. On that account’s first verified Google sign-in, `qm_profile` activates admin access and consumes the invitation. This is not a first-user-wins mechanism. New users start as pending.
- Do not rerun the seed against operational inventory. `supabase/seed.sql` is an idempotent record of the originally requested migration; it does not overwrite changed equipment. Database migrations are tracked in `supabase/migrations/`.

## Run locally

```sh
npm ci
npm run dev
```

The connected project’s URL and **public publishable key** are intentionally tracked in `lib/supabase-config.json`. These are browser configuration, not credentials granting admin access. Optional build-time overrides:

```text
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLIC_PUBLISHABLE_KEY
```

Never put a Supabase secret/service-role key or Google OAuth client secret in the app, public files, or `NEXT_PUBLIC_` variables.

## Finish Google OAuth configuration

The Google provider is enabled in the connected scouts project. The production Google origins and Supabase redirect allowlist must match the values below. A real Google account still needs to complete the login flow after the updated source is deployed.

1. In [Google Auth Platform](https://console.cloud.google.com/auth/overview), configure branding and an External audience. During Testing, add the intended test accounts, including `scouterwayne@gmail.com`.
2. Create a Web application OAuth client. Add the deployed origin and `http://localhost:3000` as authorized JavaScript origins.
3. Add `https://krepfptkjasoqykwumqp.supabase.co/auth/v1/callback` as the authorized redirect URI.
4. In [Supabase Google provider settings](https://supabase.com/dashboard/project/krepfptkjasoqykwumqp/auth/providers), enable Google and enter the client ID and client secret there.
5. In [Supabase URL configuration](https://supabase.com/dashboard/project/krepfptkjasoqykwumqp/auth/url-configuration), set the Site URL to the actual production origin. Allow the production root URL with a trailing `/`, plus `http://localhost:3000/` for local testing.
6. The production origin is `https://scouts-topaz-three.vercel.app`. Set this as Google’s JavaScript origin and Supabase’s Site URL; add `https://scouts-topaz-three.vercel.app/` to the Supabase redirect allowlist. The optional owner-private Sites preview is `https://scout-supply-inventory.famouspixie34.chatgpt.site`. OAuth returns to `/`; the app preserves a scanned equipment link while signing in.
7. Before inviting the group, make the Google consent app available to the intended audience. If left in Testing, only configured test users can sign in.

See [Supabase’s Google Auth guide](https://supabase.com/docs/guides/auth/social-sign-in/auth-google). No email/password or anonymous signup flow is exposed by the app. Membership authorization additionally requires the trusted Google provider and a verified email.

## Roles and administration

| Role       | Permissions                                                                                                                     |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Signed out | Sign-in screen only; inventory tables and RPCs are inaccessible.                                                                |
| Pending    | View own approval status; no group inventory or mutation access.                                                                |
| Member     | View inventory and history; print packing lists and QR labels; check items in/out; add comments; record inventory checks.       |
| Admin      | All member permissions; create/edit/discard equipment; complete repairs; import equipment; approve, disable, and promote users. |
| Disabled   | No inventory reads or mutations, including with an existing access token.                                                       |

Admins use **Settings → Administration → Member access**. Role changes are explicit and audited. The database rejects removal of the last admin. If no admin can sign in, the database owner can recover access in Supabase SQL Editor after independently verifying the intended account:

```sql
-- For an account that has already signed in:
update public.profiles set role = 'admin'
where id = (select id from auth.users where lower(email) = 'VERIFIED_ADMIN_EMAIL');
-- To reserve a future first sign-in instead:
insert into private.admin_invites(email) values (lower('VERIFIED_ADMIN_EMAIL'))
on conflict do nothing;
```

Application users cannot execute these SQL statements through the Data API. Roles never come from user-editable profile metadata.

## Shared equipment and checkout behavior

- Each numbered physical item has its own unique KB inventory number, QR label, status, section, purchase/inventory dates, tags, replacement cost, and repair notes.
- Add an equipment name plus quantity to create multiple units with the **same name**. Inventory numbers distinguish physical units (for example, Coleman two-burner stove — KB-0027, KB-0028, KB-0029). Replacement cost is per physical unit. Names may repeat; inventory numbers must remain unique.
- Matching names appear as an expandable group in the equipment table. Open the dropdown to view, select, or inspect each unit by inventory number. Filters apply to individual units before grouping; pagination counts equipment types and keeps all matching units of a type together. Packing lists and QR labels continue to print individual units. Existing records and names are retained.
- Packing lists match all selected tags. Tick specific available items, including across pages, and select **Check out selected**. The database validates every item and commits all checkouts together, or none if any item is unavailable. One borrower, due date, and trip note apply to the selection. Print the selected list after checkout; each item can be returned individually.
- Unique active-loan constraints, a transaction lock, and mutation request IDs prevent double checkout and duplicate retries. Revision checks reject stale equipment edits.
- Only admins can **Discard equipment** from an individual unit’s detail record. A reason and confirmation are required, and checked-out units must be returned first. Discarding removes the unit from active inventory, dashboard totals, sections, and packing/checkout lists. Its inventory number stays reserved. The record, discard date/reason/administrator, QR access, and checkout/activity history remain available under **Discarded equipment** for approved members. Discarded records are read-only in the hub and cannot be checked out or edited.
- Equipment mutations and audit history are committed together. Clients have SELECT grants governed by RLS; writes go through narrowly authorized RPCs. Public RPC wrappers use security invoker; privileged implementations live in a non-exposed private schema, validate role, and have a fixed empty search path.
- Refresh loads the shared database. Visible tabs refresh every 30 seconds and when focused. Failed saves are shown and never treated as successful local-only changes. There is no offline editing queue.
- Old SC QR links resolve through shared aliases. New labels use KB numbers.

## Imports and exports

Admins can review this browser’s previous local inventory or choose a version-1 JSON snapshot in Settings. Imports add records and never overwrite existing shared equipment. Conflicting inventory numbers block the import; SC numbers are migrated before review. Imports are bounded to 1,000 items and 5 MB files.

**Download inventory snapshot** exports current equipment, discarded records in a separate `discardedEquipment` array, aliases, and the most recent 100 activity records. It is not a full database backup: complete checkout/audit history remains in Supabase. Configure and test database backup/restore through the Supabase project’s backup facilities according to the group’s retention needs. Existing local snapshots are left untouched.

## Deploy

```sh
npm ci
npm run build
```

Vercel is the intended production host. Import the repository and select the **Next.js** framework preset. Set Root Directory to `scout-supply` if your Git repository contains that subdirectory, or `.` if the app folder itself is the repository root. The checked-in `vercel.json` sets install command `npm ci`, build command `npm run build`, and security headers. In Vercel Build & Deployment settings, leave **Output Directory → Override disabled**. The Next.js adapter reads its build manifests from `.next` and detects the static export automatically; do not force Vercel’s Next.js output directory to `out`. The `out/` directory is for serving the export directly on a generic static host. Supabase hosts the database and Auth service independently; no privileged runtime environment variables are needed on Vercel.

The tracked configuration already points to scouts. You may explicitly set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` as Vercel Config variables for Production. If using another project for Preview/Development, override both together. Redeploy after changing these public build-time variables. Do not put the Google client secret in Vercel; Supabase owns the Google callback and secret.

The production URL is `https://scouts-topaz-three.vercel.app/`. Add `https://scouts-topaz-three.vercel.app` to Google’s authorized JavaScript origins and use it as the Supabase Site URL. Add `https://scouts-topaz-three.vercel.app/` to the Supabase redirect allowlist. Google’s authorized redirect URI remains `https://krepfptkjasoqykwumqp.supabase.co/auth/v1/callback`; it is not a Vercel `/auth/callback` route. Scope preview redirect URLs to deployments you control rather than allowing every `*.vercel.app` origin.

The current Sites preview retains its owner-private hosting audience. Supabase role approval is a separate layer. To let other leaders use a production deployment, its host must allow them to reach the sign-in page. This update does not change the existing Site’s hosting audience.

Changing hosting origin does not move database records; update the OAuth origins/redirect allowlist and print new QR labels if the old origin will no longer be reachable.

## Verification

```sh
npm run typecheck
npm run build
npm run test:e2e
npm run verify:public
```

Browser tests require Google Chrome and a running local server at `http://localhost:3000` (`TEST_BASE_URL` overrides it). They use isolated Supabase API fixtures, not real Google accounts, to test login initiation with PKCE, pending/disabled gates, admin/member controls, shared mutation payloads, bulk checkout, printing, errors, and mobile layouts.

`npm run verify:public` makes real anonymous requests to the configured Supabase project and confirms table/RPC denials, then checks Google provider configuration. It exits with code 2 while Google is disabled.

`supabase/tests/access-and-checkout.sql` runs real database role/access and transaction checks using temporary auth fixtures inside a rollback transaction. It covers anonymous/pending/disabled denial, approved member reads, direct-write denial, privilege escalation denial, atomic and idempotent bulk checkout, return/repair history, stale-edit rejection, and last-admin protection. Run as the database owner against a test copy with the included 24 records. No test users or inventory changes are retained.

A successful live Google login, the initial administrator activation, and a second member’s approval flow require actual Google accounts and must be checked after provider setup. Do not infer those flows are verified from browser mocks or a successful build.

`supabase/tests/discard-equipment.sql` checks admin-only discard, member/direct-write denial, required reasons, active-loan and revision guards, retained checkout/audit history, idempotency, and prevention of inventory-number reuse. All test data is rolled back.
