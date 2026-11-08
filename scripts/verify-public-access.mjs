import { readFile } from "node:fs/promises";
const config = JSON.parse(
  await readFile(
    new URL("../lib/supabase-config.json", import.meta.url),
    "utf8",
  ),
);
const headers = {
  apikey: config.publishableKey,
  "Content-Type": "application/json",
};
const [inventory, profile, mutation, settings] = await Promise.all([
  fetch(config.url + "/rest/v1/equipment?select=id", { headers }),
  fetch(config.url + "/rest/v1/rpc/qm_profile", {
    method: "POST",
    headers,
    body: "{}",
  }),
  fetch(config.url + "/rest/v1/rpc/qm_mutate", {
    method: "POST",
    headers,
    body: JSON.stringify({
      p_action: "checkout",
      p_payload: { ids: ["KB-0001"], person: "Anonymous", due: "2099-01-01" },
      p_request_id: crypto.randomUUID(),
    }),
  }),
  fetch(config.url + "/auth/v1/settings", { headers }),
]);
for (const [name, response] of [
  ["Inventory read", inventory],
  ["Profile RPC", profile],
  ["Mutation RPC", mutation],
]) {
  if (![401, 403].includes(response.status))
    throw new Error(
      `${name}: expected anonymous access denial, got HTTP ${response.status}`,
    );
  console.log(`${name}: anonymous access denied (${response.status})`);
}
if (!settings.ok)
  throw new Error(`Auth settings returned HTTP ${settings.status}`);
const auth = await settings.json();
console.log(
  `Google OAuth: ${auth.external?.google ? "enabled" : "NOT ENABLED — complete provider setup in the Supabase dashboard"}`,
);
if (!auth.external?.google) process.exitCode = 2;
