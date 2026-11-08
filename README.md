# Scout Supply

A Scouts Canada equipment workspace built with Next.js, React, TypeScript, and Material UI.

## Run locally

```sh
npm install
npm run dev
```

Open the Local URL printed by Next.js. To create the static production export, run `npm run build`; the output is in `out/`.

## Included

- Dashboard with live equipment counts, availability, repairs, shared equipment, section totals, and replacement value in CAD.
- Equipment records with unique inventory numbers, descriptions, status, section ownership, purchase dates, inventory checks, repair comments, and season/trip tags.
- Check-out and check-in forms, borrower and return date tracking, and repair completion.
- Search and combined filters. Packing lists match **all** selected tags. Select individual equipment or print the complete filtered list.
- Locally generated QR labels linking to `/?item=INVENTORY-NUMBER`. Print an individual label or a sheet for selected or filtered items.
- Activity log, mobile navigation, and JSON backup and restore in Settings.

## Data storage

This initial version stores records in `localStorage` in the current browser. It starts with 24 clearly editable example equipment records. It does **not** provide a shared database, user accounts, permissions, or synchronization between devices. A QR link identifies a record; the scanning browser needs that record in its workspace (for example, after importing a backup).

Use **Settings → Download inventory backup** to save or move records. Restore validates the backup and asks before replacing existing data. If storage is blocked or saved data is invalid, an alert explains that changes are only in memory; exporting a backup still works.

Before operational use across leaders or devices, add a shared authenticated database and enforce record validation, unique inventory numbers, and atomic checkout transitions on the server.

## Verification

```sh
npm run typecheck
npm run build
npm run test:e2e
```

The browser tests require Google Chrome and a running local server at `http://localhost:3000`. Override the server URL with `TEST_BASE_URL`. Tests use isolated browser contexts and cover addition, checkout, return with a repair, repair completion, comments, reload persistence, QR deep links, packing-list filters, print layouts, and mobile navigation.

Scouts Canada is used as the requested organizational context. The Scout Supply mark and camp illustration are original interface artwork.
