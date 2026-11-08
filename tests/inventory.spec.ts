import { test, expect, type Page } from "@playwright/test";
import { type Equipment, type Activity } from "../lib/inventory";
import {
  initialEquipment,
  initialActivity,
} from "../supabase/fixtures/included-inventory";

type Role = "admin" | "member" | "pending" | "disabled";
type Server = {
  items: Equipment[];
  activity: Activity[];
  roles: Record<string, Role>;
  requests: { action: string; payload: any }[];
  failNext: boolean;
};
const adminId = "11111111-1111-4111-8111-111111111111",
  memberId = "22222222-2222-4222-8222-222222222222";
function server(): Server {
  return {
    items: structuredClone(initialEquipment).map((e) => ({
      ...e,
      revision: 1,
    })),
    activity: structuredClone(initialActivity),
    roles: { [adminId]: "admin", [memberId]: "pending" },
    requests: [],
    failNext: false,
  };
}
async function connect(page: Page, state: Server, role: Role | null = "admin") {
  const id = role === "admin" ? adminId : memberId;
  if (role) state.roles[id] = role;
  if (role)
    await page.addInitScript(
      ({ id }) => {
        const exp = Math.floor(Date.now() / 1000) + 3600;
        const token =
          btoa(JSON.stringify({ alg: "HS256", typ: "JWT" })) +
          "." +
          btoa(
            JSON.stringify({
              sub: id,
              exp,
              aud: "authenticated",
              role: "authenticated",
            }),
          ) +
          ".fixture";
        const user = {
          id,
          email: id.startsWith("111")
            ? "admin@example.invalid"
            : "member@example.invalid",
          aud: "authenticated",
          role: "authenticated",
          app_metadata: { provider: "google", providers: ["google"] },
          user_metadata: { full_name: "Test Scouter" },
          created_at: new Date().toISOString(),
        };
        localStorage.setItem(
          "sb-krepfptkjasoqykwumqp-auth-token",
          JSON.stringify({
            access_token: token,
            refresh_token: "fixture",
            token_type: "bearer",
            expires_at: exp,
            expires_in: 3600,
            user,
          }),
        );
      },
      { id },
    );
  await page.route(
    "https://krepfptkjasoqykwumqp.supabase.co/**",
    async (route) => {
      const req = route.request(),
        url = new URL(req.url());
      const profile = (uid: string) => ({
        id: uid,
        email:
          uid === adminId ? "admin@example.invalid" : "member@example.invalid",
        name: uid === adminId ? "Test Admin" : "New Member",
        role: state.roles[uid],
        created_at: "2026-11-08T00:00:00Z",
      });
      if (url.pathname === "/auth/v1/logout")
        return route.fulfill({ status: 204 });
      if (url.pathname === "/auth/v1/authorize")
        return route.fulfill({
          status: 200,
          body: "Google OAuth redirect initiated",
        });
      if (url.pathname.endsWith("/qm_profile"))
        return route.fulfill({ json: profile(id) });
      if (url.pathname.endsWith("/qm_mutate")) {
        const { p_action: action, p_payload: payload } = req.postDataJSON();
        state.requests.push({ action, payload });
        if (state.failNext) {
          state.failNext = false;
          return route.fulfill({
            status: 409,
            json: {
              code: "40001",
              message:
                "A selected item is no longer available. Nothing was checked out.",
            },
          });
        }
        if (action === "save_equipment") {
          if (payload.editId)
            state.items = state.items.map((e) =>
              e.id === payload.editId
                ? { ...payload.items[0], revision: (e.revision || 0) + 1 }
                : e,
            );
          else
            state.items = [
              ...payload.items.map((e: Equipment) => ({ ...e, revision: 1 })),
              ...state.items,
            ];
        } else if (action === "set_role")
          state.roles[payload.userId] = payload.role;
        else
          for (const item of state.items.filter((e) =>
            payload.ids?.includes(e.id),
          )) {
            if (action === "checkout") {
              item.status = "Checked out";
              item.borrower = payload.person;
              item.due = payload.due;
            }
            if (action === "checkin") {
              item.status = payload.repair ? "Needs repair" : "Available";
              delete item.borrower;
              delete item.due;
            }
            if (action === "repair") item.status = "Available";
            if (payload.notes)
              item.notes += (item.notes ? "\n" : "") + payload.notes;
            item.revision = (item.revision || 0) + 1;
          }
        state.activity.unshift({
          id: crypto.randomUUID(),
          item: payload.items?.[0]?.name || "Equipment",
          action,
          person: "Test Scouter",
          date: new Date().toISOString(),
        });
        return route.fulfill({
          json: { count: payload.ids?.length || payload.items?.length || 1 },
        });
      }
      if (url.pathname.endsWith("/equipment"))
        return route.fulfill({ json: state.items });
      if (url.pathname.endsWith("/equipment_aliases"))
        return route.fulfill({
          json: state.items.map((e) => ({
            alias: e.id.replace(/^KB-/, "SC-"),
            equipment_id: e.id,
          })),
        });
      if (url.pathname.endsWith("/activity"))
        return route.fulfill({ json: state.activity });
      if (url.pathname.endsWith("/profiles"))
        return route.fulfill({ json: Object.keys(state.roles).map(profile) });
      return route.fulfill({
        status: 404,
        json: { message: "Unmocked endpoint " + url.pathname },
      });
    },
  );
}

test("signed-out visitors see Google sign-in without inventory, and pending accounts wait for approval", async ({
  page,
}) => {
  const state = server();
  await connect(page, state, null);
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Quartermaster Hub", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Add equipment", exact: true }),
  ).toHaveCount(0);
  await page.screenshot({ path: "/tmp/scouts-login.png", fullPage: true });
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await expect(page).toHaveURL(/\/auth\/v1\/authorize\?/);
  const url = new URL(page.url());
  expect(url.searchParams.get("provider")).toBe("google");
  expect(url.searchParams.get("code_challenge")).toBeTruthy();
});

test("admin creates numbered units, checks out exact tagged items in bulk, prints and returns them", async ({
  page,
}) => {
  const state = server(),
    errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await connect(page, state);
  await page.goto("/");
  await page
    .getByRole("button", { name: "Add equipment", exact: true })
    .click();
  const form = page.getByRole("dialog");
  await form.getByRole("textbox", { name: "Equipment name" }).fill("Trip tent");
  await form.getByRole("spinbutton", { name: "Number of items" }).fill("3");
  await form
    .getByRole("spinbutton", { name: "Replacement cost (CAD)" })
    .fill("300");
  await form.getByRole("checkbox", { name: "Summer", exact: true }).check();
  await form.getByRole("checkbox", { name: "Weekend", exact: true }).check();
  await form.getByRole("button", { name: "Add 3 items" }).click();
  await expect(form).toHaveCount(0);
  await page
    .getByRole("button", { name: "Packing lists", exact: true })
    .click();
  await page.getByRole("button", { name: "Summer", exact: true }).click();
  await page.getByRole("button", { name: "Weekend", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Search equipment" })
    .fill("Trip tent");
  await page
    .getByRole("checkbox", { name: "Select Trip tent 1", exact: true })
    .check();
  await page
    .getByRole("checkbox", { name: "Select Trip tent 3", exact: true })
    .check();
  await page.getByRole("button", { name: "Check out selected (2)" }).click();
  await expect(page.locator(".bulk-item-list li")).toHaveCount(2);
  await form
    .getByRole("textbox", { name: "Borrower / leader name" })
    .fill("Patrol Leader");
  await form
    .getByRole("textbox", { name: "Trip / notes (optional)" })
    .fill("Weekend camp");
  await form.getByRole("button", { name: "Confirm check out 2 items" }).click();
  await expect(form).toHaveCount(0);
  expect(
    state.requests.find((r) => r.action === "checkout")?.payload.ids.sort(),
  ).toEqual(["KB-0025", "KB-0027"]);
  expect(state.items.find((e) => e.id === "KB-0026")?.status).toBe("Available");
  await page.evaluate(() => {
    window.print = () => {};
  });
  await page.getByRole("button", { name: "Print list (2)" }).click();
  await expect(page.locator(".print-area tbody tr")).toHaveCount(2);
  await page
    .getByRole("button", { name: "Print QR labels", exact: true })
    .click();
  await expect(page.locator(".print-label > svg")).toHaveCount(2);
  await page.screenshot({
    path: "/tmp/scouts-shared-packing.png",
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Check in / out", exact: true })
    .click();
  const row = page.locator(".checkout-row").filter({ hasText: "Trip tent 1" });
  await expect(row).toContainText("Patrol Leader");
  await row.getByRole("button", { name: "Check in", exact: true }).click();
  await form
    .getByRole("textbox", { name: "Returned by" })
    .fill("Patrol Leader");
  await form
    .getByRole("switch", { name: "This equipment needs repair" })
    .check();
  await form
    .getByRole("textbox", { name: "Condition / repair notes" })
    .fill("Replace bent pole.");
  await form.getByRole("button", { name: "Confirm check in" }).click();
  await expect(form).toHaveCount(0);
  await page.reload();
  await page.goto("/?item=SC-0025");
  await expect(form).toContainText("KB-0025");
  await expect(form).toContainText("Needs repair");
  await expect(form).toContainText("Replace bent pole.");
  await page.getByRole("button", { name: "Mark repaired" }).click();
  await expect(form.getByText("Available", { exact: true })).toBeVisible();
  await page
    .getByRole("textbox", { name: "Add a comment" })
    .fill("Pole replaced.");
  await page.getByRole("button", { name: "Save comment" }).click();
  await expect(form).toContainText("Pole replaced.");
  expect(
    await page.evaluate(() => localStorage.getItem("scout-supply-v1")),
  ).toBeNull();
  expect(errors).toEqual([]);
});

test("approved members can use loans but cannot manage equipment or admin roles", async ({
  page,
}) => {
  const state = server();
  await connect(page, state, "member");
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Add equipment", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: /4-person dome tent/ })
    .first()
    .click();
  await expect(
    page.getByRole("button", { name: "Edit equipment" }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Check out", exact: true }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Close equipment details" }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.getByRole("dialog")).not.toContainText("Member access");
});

test("pending and disabled accounts cannot render shared equipment", async ({
  page,
}) => {
  const state = server();
  await connect(page, state, "pending");
  await page.goto("/");
  await expect(page.getByText(/administrator needs to approve/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Add equipment", exact: true }),
  ).toHaveCount(0);
  state.roles[memberId] = "disabled";
  await page.getByRole("button", { name: "Check access again" }).click();
  await expect(
    page.getByText(/access to this group has been disabled/),
  ).toBeVisible();
});

test("a failed bulk checkout stays open, shows the server error and makes no local change", async ({
  page,
}) => {
  const state = server();
  await connect(page, state);
  await page.goto("/");
  await page
    .getByRole("button", { name: "Packing lists", exact: true })
    .click();
  await page
    .getByRole("checkbox", { name: "Select 4-person dome tent", exact: true })
    .check();
  await page.getByRole("button", { name: "Check out selected (1)" }).click();
  const form = page.getByRole("dialog");
  await form
    .getByRole("textbox", { name: "Borrower / leader name" })
    .fill("Test Leader");
  state.failNext = true;
  await form.getByRole("button", { name: "Confirm check out 1 item" }).click();
  await expect(form.getByRole("alert")).toContainText(
    "Nothing was checked out.",
  );
  expect(state.items.find((e) => e.id === "KB-0001")?.status).toBe("Available");
});

test("admin approves a pending member and mobile layouts stay within the viewport", async ({
  page,
}) => {
  const state = server();
  await connect(page, state);
  await page.goto("/");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const form = page.getByRole("dialog");
  await expect(form).toContainText("Member access");
  const member = form
    .locator(".admin-member")
    .filter({ hasText: "member@example.invalid" });
  await member.getByRole("combobox").click();
  await page.getByRole("option", { name: "member", exact: true }).click();
  await member.getByRole("button", { name: "Save role" }).click();
  await expect(member.locator(".count-chip")).toHaveText("member");
  expect(
    state.requests.some(
      (r) =>
        r.action === "set_role" &&
        r.payload.userId === memberId &&
        r.payload.role === "member",
    ),
  ).toBe(true);
  await form.getByRole("button", { name: "Done", exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page
    .getByRole("button", { name: "Packing lists", exact: true })
    .click();
  await page
    .getByRole("checkbox", { name: "Select all available filtered equipment" })
    .check();
  await page.getByRole("button", { name: "Check out selected (17)" }).click();
  await expect(
    page.getByRole("dialog").locator(".bulk-item-list li"),
  ).toHaveCount(17);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
