import {
  migrateInventoryNumbers,
  type Equipment,
  type Activity,
} from "./inventory";
export type InventorySnapshot = {
  version: 1;
  equipment: Equipment[];
  activity: Activity[];
  idAliases?: Record<string, string>;
};
export function parseInventorySnapshot(raw: string) {
  const v: unknown = JSON.parse(raw);
  if (!v || typeof v !== "object") throw new Error("Invalid inventory file.");
  const data = v as InventorySnapshot;
  if (
    data.version !== 1 ||
    !Array.isArray(data.equipment) ||
    data.equipment.length > 1000 ||
    !Array.isArray(data.activity) ||
    !data.equipment.every(
      (e) =>
        e &&
        typeof e.id === "string" &&
        typeof e.name === "string" &&
        typeof e.category === "string" &&
        typeof e.section === "string" &&
        typeof e.status === "string" &&
        typeof e.description === "string" &&
        typeof e.notes === "string" &&
        typeof e.purchased === "string" &&
        typeof e.checked === "string" &&
        Number.isFinite(e.cost) &&
        e.cost >= 0 &&
        Array.isArray(e.tags) &&
        e.tags.every((t) => typeof t === "string"),
    ) ||
    new Set(data.equipment.map((e) => e.id)).size !== data.equipment.length
  )
    throw new Error(
      "This is not a valid inventory snapshot (maximum 1,000 items).",
    );
  if (
    data.idAliases !== undefined &&
    (!data.idAliases ||
      typeof data.idAliases !== "object" ||
      Array.isArray(data.idAliases) ||
      !Object.entries(data.idAliases).every(
        ([key, value]) => /^SC-/i.test(key) && typeof value === "string",
      ))
  )
    throw new Error("Invalid inventory aliases.");
  const migrated = migrateInventoryNumbers(data.equipment, data.idAliases);
  return { items: migrated.equipment, aliases: migrated.aliases };
}
