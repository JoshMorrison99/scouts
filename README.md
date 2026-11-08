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
- Inventory numbers use **KB-**. Existing SC-prefixed records and older backups migrate automatically, preserving the numeric suffix whenever possible. If a KB number already exists, the older item receives a new unused KB number. Saved aliases keep old SC QR links pointing to the correct item; new labels use KB numbers.
- Check-out and check-in forms, borrower and return date tracking, and repair completion.
- Add multiple physical items at once: a base name, quantity, and first item number create labels such as **LED 1, LED 2, LED 3**, each with a separate inventory number and QR code. Replacement cost is per item. Continue an existing collection by changing the first item number. Existing records and backups remain compatible.
- In Packing lists, choose tags, tick exact available units across pages, and use **Check out selected**. Review the full selection, then enter one borrower, return date, and optional trip note. Every selected item is checked out together and logged separately; unselected copies retain their status. Unavailable items cannot be selected. The selection stays after checkout for printing, and each item can be returned individually.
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
