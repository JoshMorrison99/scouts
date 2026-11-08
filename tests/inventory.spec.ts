import { test, expect } from "@playwright/test";

test("equipment survives a complete checkout, repair, QR, and packing-list lifecycle", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      name: "A little preparation. A lot of adventure.",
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
    page.getByRole("dialog").getByText("SC-0025", { exact: true }).first(),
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
  await expect(page.locator(".print-area")).toContainText("SC-0025");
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
    .fill("http://localhost:3000/?item=SC-0025");
  await page
    .getByRole("button", { name: "Find equipment", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText(
    "New pole fitted and inspected.",
  );
  await page.goto("/?item=SC-0025");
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
      name: "A little preparation. A lot of adventure.",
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
});
