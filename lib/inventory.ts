export const sections = [
  "Shared",
  "Beaver Scouts",
  "Cub Scouts",
  "Scouts",
  "Venturer Scouts",
  "Rover Scouts",
];
export const tags = [
  "Spring",
  "Summer",
  "Fall",
  "Winter",
  "Weekend",
  "Weeklong",
];
export type Status =
  "Available" | "Checked out" | "Needs repair" | "Not available";
export type Equipment = {
  discarded_at?: string | null;
  discarded_by?: string | null;
  discarded_by_name?: string | null;
  discard_reason?: string;
  revision?: number;
  id: string;
  name: string;
  description: string;
  category: string;
  section: string;
  status: Status;
  cost: number;
  purchased: string;
  checked: string;
  tags: string[];
  notes: string;
  borrower?: string;
  due?: string;
};
export type Activity = {
  item_id?: string | null;
  id: string;
  item: string;
  action: string;
  person: string;
  date: string;
};

export type EquipmentGroup = { key: string; name: string; items: Equipment[] };
export function groupEquipment(equipment: Equipment[]): EquipmentGroup[] {
  const groups = new Map<string, EquipmentGroup>();
  for (const item of equipment) {
    const key = item.name.trim().replace(/\s+/g, " ").toLowerCase();
    const group = groups.get(key);
    if (group) group.items.push(item);
    else groups.set(key, { key, name: item.name.trim(), items: [item] });
  }
  for (const group of groups.values()) {
    group.items.sort((a, b) =>
      a.id.localeCompare(b.id, "en", { numeric: true }),
    );
  }
  return [...groups.values()];
}

export const kbInventoryId = (id: string) =>
  id.trim().toUpperCase().replace(/^SC-/, "KB-");

export function resolveInventoryId(
  id: string,
  aliases: Record<string, string>,
) {
  const key = id.trim().toUpperCase();
  return aliases[key] || kbInventoryId(key);
}

// Keep every physical item when an older SC number meets an existing KB number.
// Aliases retain the destination of QR labels printed before the migration.
export function migrateInventoryNumbers(
  equipment: Equipment[],
  previousAliases: Record<string, string> = {},
) {
  const aliases = { ...previousAliases };
  const reserved = new Set(equipment.map((e) => kbInventoryId(e.id)));
  const claimed = new Set(
    equipment.filter((e) => !/^SC-/i.test(e.id)).map((e) => e.id.toUpperCase()),
  );
  let next =
    Math.max(
      0,
      ...equipment.map((e) => {
        const digits = kbInventoryId(e.id).match(/^KB-(\d+)$/)?.[1];
        return digits && Number.isSafeInteger(Number(digits))
          ? Number(digits)
          : 0;
      }),
    ) + 1;
  const migrated = equipment.map((e) => {
    if (!/^SC-/i.test(e.id)) return e;
    let id = kbInventoryId(e.id);
    if (claimed.has(id)) {
      do {
        id = `KB-${String(next++).padStart(4, "0")}`;
      } while (reserved.has(id) || claimed.has(id));
    }
    claimed.add(id);
    aliases[e.id.toUpperCase()] = id;
    return { ...e, id };
  });
  return { equipment: migrated, aliases };
}
export const money = (n: number) =>
  new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
    maximumFractionDigits: 0,
  }).format(n);
export const dateLabel = (s: string) =>
  s
    ? new Date(`${s.slice(0, 10)}T12:00:00`).toLocaleDateString("en-CA", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "Not recorded";
export const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
