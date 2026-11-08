import { test, expect } from "@playwright/test";
import { initialEquipment, initialActivity } from "../lib/inventory";

test("equipment survives a complete checkout, repair, QR, and packing-list lifecycle", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      name: "1st Kempenfelt Bay Scouting Group - Quartermaster Hub",
    }),
  ).toBeVisible();
  await page.screenshot({ path: "/tmp/scout-dashboard.png", fullPage: true });
  await page
    .getByRole("button", { name: "Add equipment", exact: true })
    .click();
  const form = page.getByRole("dialog");
  await form
    .getByRole("textbox", { name: "Equipment name" })
    .fill("Test expedition tent");
  await form
    .getByRole("textbox", { name: "Description", exact: true })
    .fill("A six-person test tent with complete pole set.");
  await form
    .getByRole("spinbutton", { name: "Replacement cost (CAD)" })
    .fill("450");
  await form.getByRole("checkbox", { name: "Summer", exact: true }).check();
  await form.getByRole("checkbox", { name: "Weeklong", exact: true }).check();
  await form
    .getByRole("button", { name: "Add equipment", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: /Test expedition tent/ }).first(),
  ).toBeVisible();
  await page.reload();
  await page
    .getByRole("button", { name: /Test expedition tent/ })
    .first()
    .click();
  await expect(
    page.getByRole("dialog").getByText("KB-0025", { exact: true }).first(),
  ).toBeVisible();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Check out", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("textbox", { name: "Borrower / leader name" })
    .fill("Taylor Scout");
  await page
    .getByRole("dialog")
    .getByRole("textbox", { name: "Trip / notes (optional)" })
    .fill("Summer expedition");
  await page.getByRole("button", { name: "Confirm check out" }).click();
  await page
    .getByRole("button", { name: "Check in / out", exact: true })
    .click();
  const row = page
    .locator(".checkout-row")
    .filter({ hasText: "Test expedition tent" });
  await expect(row).toContainText("Taylor Scout");
  await row.getByRole("button", { name: "Check in", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("textbox", { name: "Returned by" })
    .fill("Taylor Scout");
  await page
    .getByRole("dialog")
    .getByRole("switch", { name: "This equipment needs repair" })
    .check();
  await page
    .getByRole("dialog")
    .getByRole("textbox", { name: "Condition / repair notes" })
    .fill("Replace a bent pole.");
  await page.getByRole("button", { name: "Confirm check in" }).click();
  await page.getByRole("button", { name: /Repairs & maintenance/ }).click();
  await page
    .getByRole("button", { name: /Test expedition tent/ })
    .first()
    .click();
  await expect(
    page.getByRole("dialog").getByText("Needs repair", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toContainText("Replace a bent pole.");
  await page.getByRole("button", { name: "Mark repaired" }).click();
  await expect(
    page.getByRole("dialog").getByText("Available", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Add a comment" })
    .fill("New pole fitted and inspected.");
  await page.getByRole("button", { name: "Save comment" }).click();
  await page.getByRole("button", { name: "Close equipment details" }).click();
  await page
    .getByRole("button", { name: "Packing lists", exact: true })
    .click();
  await page.getByRole("button", { name: "Summer", exact: true }).click();
  await page.getByRole("button", { name: "Weeklong", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Search equipment" })
    .fill("Test expedition");
  await expect(page.locator(".equipment-table tbody tr")).toHaveCount(1);
  await page.evaluate(() => {
    window.print = () => {
      document.body.dataset.printed = "yes";
    };
  });
  await page.getByRole("button", { name: "Print list", exact: true }).click();
  await expect(page.locator("body")).toHaveAttribute("data-printed", "yes");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".print-area")).toBeVisible();
  await expect(page.locator(".print-area tbody tr")).toHaveCount(1);
  await expect(page.locator(".print-area")).toContainText("KB-0025");
  await page.emulateMedia({ media: "screen" });
  await page
    .getByRole("button", { name: "Print QR labels", exact: true })
    .click();
  await expect(page.locator(".print-label svg")).toHaveCount(1);
  await page
    .getByRole("button", { name: "Find equipment by QR or inventory number" })
    .click();
  await page
    .getByRole("textbox", { name: "Inventory number or QR link" })
    .fill("http://localhost:3000/?item=KB-0025");
  await page
    .getByRole("button", { name: "Find equipment", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText(
    "New pole fitted and inspected.",
  );
  await page.goto("/?item=KB-0025");
  await expect(page.getByRole("dialog")).toContainText("Test expedition tent");
  await expect(page.getByRole("dialog")).toContainText("Repair completed.");
  expect(errors).toEqual([]);
});

test("mobile navigation, inventory filtering, and viewport remain usable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      name: "1st Kempenfelt Bay Scouting Group - Quartermaster Hub",
    }),
  ).toBeVisible();
  await page.screenshot({ path: "/tmp/scout-mobile.png", fullPage: true });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page
    .getByRole("button", { name: "All equipment", exact: true })
    .click();
  await page.getByRole("textbox", { name: "Search equipment" }).fill("lantern");
  await expect(page.locator(".equipment-table tbody tr")).toHaveCount(1);
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await page.getByRole("combobox", { name: "Status", exact: true }).click();
  await page.getByRole("option", { name: "Available", exact: true }).click();
  await expect(page.locator(".equipment-table tbody tr")).toHaveCount(1);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page
    .getByRole("button", { name: "Packing lists", exact: true })
    .click();
  await page
    .getByRole("checkbox", { name: "Select all available filtered equipment" })
    .check();
  await expect(
    page.getByRole("button", { name: "Check out selected (17)" }),
  ).toBeEnabled();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Check out selected (17)" }).click();
  await expect(
    page.getByRole("dialog").locator(".bulk-item-list li"),
  ).toHaveCount(17);
  await expect(
    page
      .getByRole("dialog")
      .getByRole("textbox", { name: "Borrower / leader name" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close bulk checkout" }).click();
});

test("numbered units can be selected across pages and checked out together without affecting other copies", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Add equipment", exact: true })
    .click();
  const form = page.getByRole("dialog");
  await form.getByRole("textbox", { name: "Equipment name" }).fill("Trip tent");
  await form.getByRole("spinbutton", { name: "Number of items" }).fill("10");
  await form
    .getByRole("spinbutton", { name: "Replacement cost (CAD)" })
    .fill("300");
  await form.getByRole("checkbox", { name: "Summer", exact: true }).check();
  await form.getByRole("checkbox", { name: "Weekend", exact: true }).check();
  await form.getByRole("button", { name: "Add 10 items" }).click();
  await page
    .getByRole("button", { name: "Packing lists", exact: true })
    .click();
  await page.getByRole("button", { name: "Summer", exact: true }).click();
  await page.getByRole("button", { name: "Weekend", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Search equipment" })
    .fill("Trip tent");
  await expect(page.locator(".count-chip")).toContainText("10 items");
  await page
    .getByRole("checkbox", { name: "Select Trip tent 1", exact: true })
    .check();
  await page
    .getByRole("checkbox", { name: "Select Trip tent 2", exact: true })
    .check();
  await page.getByRole("button", { name: "Next page" }).click();
  await page
    .getByRole("checkbox", { name: "Select Trip tent 9", exact: true })
    .check();
  await page.screenshot({
    path: "/tmp/scout-packing-selection.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Check out selected (3)" }).click();
  const checkout = page.getByRole("dialog");
  await expect(checkout.locator(".bulk-item-list li")).toHaveCount(3);
  await expect(checkout.locator(".bulk-item-list")).toContainText(
    "Trip tent 1",
  );
  await expect(checkout.locator(".bulk-item-list")).toContainText(
    "Trip tent 2",
  );
  await expect(checkout.locator(".bulk-item-list")).toContainText(
    "Trip tent 9",
  );
  await expect(checkout.locator(".bulk-item-list")).not.toContainText(
    "Trip tent 3",
  );
  await checkout.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(
    page
      .locator(".equipment-table tbody tr")
      .filter({ hasText: "Trip tent 9" }),
  ).toContainText("Available");
  await page.getByRole("button", { name: "Check out selected (3)" }).click();
  await checkout
    .getByRole("textbox", { name: "Borrower / leader name" })
    .fill("Patrol Leader");
  await checkout
    .getByRole("textbox", { name: "Trip / notes (optional)" })
    .fill("Fall weekend camp");
  await checkout
    .getByRole("button", { name: "Confirm check out 3 items" })
    .click();
  await expect(page.locator(".packing-selection")).toContainText(
    "Checked out.",
  );
  await expect(
    page.getByRole("button", { name: "Check out selected (3)" }),
  ).toBeDisabled();
  await expect(
    page.getByRole("checkbox", { name: "Select Trip tent 9", exact: true }),
  ).toBeDisabled();
  await page.evaluate(() => {
    window.print = () => {};
  });
  await page
    .getByRole("button", { name: "Print list (3)", exact: true })
    .click();
  await expect(page.locator(".print-area tbody tr")).toHaveCount(3);
  await page
    .getByRole("button", { name: "Check in / out", exact: true })
    .click();
  const rows = page.locator(".checkout-row").filter({ hasText: "Trip tent" });
  await expect(rows).toHaveCount(3);
  for (const row of await rows.all())
    await expect(row).toContainText("Patrol Leader");
  await rows
    .filter({ hasText: "Trip tent 1" })
    .getByRole("button", { name: "Check in", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("textbox", { name: "Returned by" })
    .fill("Patrol Leader");
  await page.getByRole("button", { name: "Confirm check in" }).click();
  await expect(rows).toHaveCount(2);
  await page.reload();
  await page
    .getByRole("button", { name: "Packing lists", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Search equipment" })
    .fill("Trip tent");
  await page
    .getByRole("checkbox", { name: "Select all available filtered equipment" })
    .check();
  await expect(
    page.getByRole("button", { name: "Check out selected (8)" }),
  ).toBeEnabled();
  await expect(
    page.getByRole("checkbox", { name: "Select Trip tent 2", exact: true }),
  ).toBeDisabled();
  const saved = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("scout-supply-v1")!).equipment as {
        id: string;
        name: string;
        status: string;
        borrower?: string;
        notes: string;
        cost: number;
      }[],
  );
  const units = saved.filter((e) => e.name.startsWith("Trip tent "));
  expect(units).toHaveLength(10);
  expect(new Set(units.map((e) => e.id)).size).toBe(10);
  expect(
    units
      .filter((e) => e.status === "Checked out")
      .map((e) => e.name)
      .sort(),
  ).toEqual(["Trip tent 2", "Trip tent 9"]);
  expect(units.find((e) => e.name === "Trip tent 3")?.status).toBe("Available");
  expect(units.find((e) => e.name === "Trip tent 9")?.notes).toContain(
    "Fall weekend camp",
  );
  expect(units.every((e) => e.cost === 300)).toBe(true);
});

test("a conflicting numbered batch creates no partial inventory", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Add equipment", exact: true })
    .click();
  const form = page.getByRole("dialog");
  await form.getByRole("textbox", { name: "Equipment name" }).fill("LED");
  await form.getByRole("spinbutton", { name: "Number of items" }).fill("3");
  await form
    .getByRole("textbox", { name: "First inventory number" })
    .fill("KB-0023");
  await form
    .getByRole("spinbutton", { name: "Replacement cost (CAD)" })
    .fill("45");
  await form.getByRole("button", { name: "Add 3 items" }).click();
  await expect(form.getByRole("alert")).toContainText("already in use");
  await form
    .getByRole("textbox", { name: "First inventory number" })
    .fill("KB-0025");
  await form.getByRole("button", { name: "Add 3 items" }).click();
  await page
    .getByRole("button", { name: "Add equipment", exact: true })
    .click();
  await form.getByRole("textbox", { name: "Equipment name" }).fill("LED");
  await form.getByRole("spinbutton", { name: "Number of items" }).fill("3");
  await form.getByRole("spinbutton", { name: "First item number" }).fill("3");
  await form
    .getByRole("spinbutton", { name: "Replacement cost (CAD)" })
    .fill("45");
  await form.getByRole("button", { name: "Add 3 items" }).click();
  await expect(form.getByRole("alert")).toContainText("LED 3");
  await form.getByRole("spinbutton", { name: "First item number" }).fill("4");
  await form.getByRole("button", { name: "Add 3 items" }).click();
  const units = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("scout-supply-v1")!)
      .equipment.filter((e: { name: string }) => e.name.startsWith("LED "))
      .map((e: { name: string }) => e.name),
  );
  expect(units.filter((n: string) => /^LED \d+$/.test(n)).sort()).toEqual([
    "LED 1",
    "LED 2",
    "LED 3",
    "LED 4",
    "LED 5",
    "LED 6",
  ]);
});

test("saved SC inventory migrates to KB without losing records or older QR links", async ({
  page,
}) => {
  const legacy = initialEquipment.map((e) => ({
    ...e,
    id: e.id.replace(/^KB-/, "SC-"),
  }));
  legacy[0] = {
    ...legacy[0],
    name: "Legacy tent",
    status: "Checked out",
    borrower: "Original Leader",
    due: "2026-12-01",
    notes: "Keep this repair history.",
  };
  // Existing KB-0001 must remain distinct from the older SC-0001 record.
  const existingKB = { ...initialEquipment[0], name: "Existing KB tent" };
  const data = {
    version: 1,
    equipment: [...legacy, existingKB],
    activity: initialActivity,
  };
  await page.addInitScript((data) => {
    if (!localStorage.getItem("scout-supply-v1"))
      localStorage.setItem("scout-supply-v1", JSON.stringify(data));
  }, data);
  await page.goto("/?item=SC-0001");
  const detail = page.getByRole("dialog");
  await expect(detail).toContainText("Legacy tent");
  await expect(detail).toContainText("KB-0025");
  await expect(detail).toContainText("Original Leader");
  await expect(detail).toContainText("Keep this repair history.");
  await expect(detail.locator(".qr-detail > svg")).toBeVisible();
  await page.reload();
  await expect(detail).toContainText("Legacy tent");
  await page.goto("/?item=KB-0001");
  await expect(detail).toContainText("Existing KB tent");
  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("scout-supply-v1")!),
  );
  expect(stored.equipment).toHaveLength(25);
  expect(
    stored.equipment.every((e: { id: string }) => !e.id.startsWith("SC-")),
  ).toBe(true);
  expect(new Set(stored.equipment.map((e: { id: string }) => e.id)).size).toBe(
    25,
  );
  expect(stored.idAliases["SC-0001"]).toBe("KB-0025");
  expect(stored.activity).toEqual(initialActivity);
  await page.getByRole("button", { name: "Close equipment details" }).click();
  await page
    .getByRole("button", { name: "Add equipment", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Inventory number", exact: true }),
  ).toHaveValue("KB-0026");
});

test("restoring an older backup migrates IDs and accepts an older scanned QR link", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const legacy = {
    version: 1,
    equipment: [
      {
        ...initialEquipment[0],
        id: "SC-0007",
        name: "Backup lantern",
        notes: "Original notes",
      },
    ],
    activity: initialActivity,
  };
  page.once("dialog", (dialog) => dialog.accept());
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "old-backup.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(legacy)),
    });
  await expect(page.getByRole("alert")).toHaveCount(1);
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page
    .getByRole("button", { name: "Find equipment by QR or inventory number" })
    .click();
  await page
    .getByRole("textbox", { name: "Inventory number or QR link" })
    .fill("https://example.com/?item=SC-0007");
  await page
    .getByRole("button", { name: "Find equipment", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText("Backup lantern");
  await expect(page.getByRole("dialog")).toContainText("KB-0007");
  await expect(page.getByRole("dialog")).toContainText("Original notes");
});
