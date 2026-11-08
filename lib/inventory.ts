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
  id: string;
  item: string;
  action: string;
  person: string;
  date: string;
};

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
const names = [
  [
    "4-person dome tent",
    "Shelter",
    "Shared",
    329,
    ["Spring", "Summer", "Fall", "Weekend"],
    "Weatherproof fly, footprint and poles. Green storage bag.",
  ],
  [
    "Coleman two-burner stove",
    "Cooking",
    "Scouts",
    149,
    ["Spring", "Summer", "Fall", "Weekend", "Weeklong"],
    "Propane camp stove with wind guards.",
  ],
  [
    "65L expedition backpack",
    "Packs & bags",
    "Venturer Scouts",
    219,
    ["Summer", "Fall", "Weeklong"],
    "Adjustable frame with rain cover.",
  ],
  [
    "First aid kit — large",
    "Safety",
    "Shared",
    85,
    ["Spring", "Summer", "Fall", "Winter", "Weekend", "Weeklong"],
    "Group first aid kit in a waterproof red case.",
  ],
  [
    "3-season sleeping bag",
    "Sleeping",
    "Cub Scouts",
    119,
    ["Spring", "Summer", "Fall", "Weekend"],
    "Synthetic fill, rated to −5°C.",
  ],
  [
    "LED camp lantern",
    "Lighting",
    "Shared",
    45,
    ["Spring", "Summer", "Fall", "Winter", "Weekend"],
    "Rechargeable lantern with USB cable.",
  ],
  [
    "10 × 12 utility tarp",
    "Shelter",
    "Beaver Scouts",
    59,
    ["Spring", "Summer", "Fall", "Weekend"],
    "Reinforced tarp with guy lines.",
  ],
  [
    "Canoe paddle — 54 inch",
    "Water sports",
    "Scouts",
    69,
    ["Summer", "Weeklong"],
    "Varnished wood paddle.",
  ],
  [
    "Winter sleeping bag",
    "Sleeping",
    "Venturer Scouts",
    249,
    ["Winter", "Weekend", "Weeklong"],
    "Cold-weather mummy sleeping bag, −20°C.",
  ],
  [
    "Patrol cooking set",
    "Cooking",
    "Cub Scouts",
    99,
    ["Spring", "Summer", "Fall", "Weeklong"],
    "Nested pots, fry pan and lid.",
  ],
  [
    "Orienteering compass",
    "Navigation",
    "Scouts",
    35,
    ["Spring", "Summer", "Fall", "Weekend"],
    "Baseplate compass with lanyard.",
  ],
  [
    "Folding camp table",
    "Furniture",
    "Shared",
    89,
    ["Summer", "Fall", "Weekend"],
    "Aluminium roll-top table in carry bag.",
  ],
  [
    "6-person cabin tent",
    "Shelter",
    "Shared",
    449,
    ["Summer", "Weeklong"],
    "Large group tent with divider and vestibule.",
  ],
  [
    "Snowshoes — youth",
    "Winter gear",
    "Cub Scouts",
    119,
    ["Winter", "Weekend"],
    "Lightweight snowshoes with adjustable bindings.",
  ],
  [
    "Climbing helmet",
    "Safety",
    "Venturer Scouts",
    79,
    ["Spring", "Summer", "Fall", "Weekend"],
    "Adjustable climbing helmet.",
  ],
  [
    "20L water container",
    "Cooking",
    "Shared",
    39,
    ["Spring", "Summer", "Fall", "Weekend", "Weeklong"],
    "Food-safe water jug with tap.",
  ],
  [
    "Dry bag — 30L",
    "Packs & bags",
    "Rover Scouts",
    49,
    ["Summer", "Weeklong"],
    "Roll-top waterproof river bag.",
  ],
  [
    "Folding camp chair",
    "Furniture",
    "Beaver Scouts",
    35,
    ["Summer", "Fall", "Weekend"],
    "Compact chair with carry sleeve.",
  ],
  [
    "LED headlamp",
    "Lighting",
    "Scouts",
    39,
    ["Spring", "Summer", "Fall", "Winter", "Weekend"],
    "Headlamp with spare batteries.",
  ],
  [
    "Rescue throw bag",
    "Safety",
    "Shared",
    59,
    ["Summer", "Weeklong"],
    "Floating rescue rope in high visibility bag.",
  ],
  [
    "Hiking poles — pair",
    "Navigation",
    "Rover Scouts",
    79,
    ["Spring", "Summer", "Fall", "Weeklong"],
    "Telescopic poles with wrist straps.",
  ],
  [
    "Insulated cooler — 50L",
    "Cooking",
    "Shared",
    159,
    ["Summer", "Weekend"],
    "Hard shell cooler with drain plug.",
  ],
  [
    "Ground mat",
    "Sleeping",
    "Beaver Scouts",
    39,
    ["Spring", "Summer", "Fall", "Weekend"],
    "Closed-cell foam sleeping mat.",
  ],
  [
    "Fire safety blanket",
    "Safety",
    "Shared",
    29,
    ["Spring", "Summer", "Fall", "Winter", "Weekend"],
    "Fire blanket in quick-release case.",
  ],
] as const;
export const initialEquipment: Equipment[] = names.map((n, i) => ({
  id: `KB-${String(i + 1).padStart(4, "0")}`,
  name: n[0],
  category: n[1],
  section: n[2],
  cost: n[3],
  tags: [...n[4]],
  description: n[5],
  status: [1, 7, 12, 16].includes(i)
    ? "Checked out"
    : [4, 8, 14].includes(i)
      ? "Needs repair"
      : "Available",
  purchased: `202${2 + (i % 4)}-0${1 + (i % 9)}-15`,
  checked: "2026-10-24",
  notes:
    i === 4
      ? "Small tear near the foot box. Patch before next use."
      : i === 8
        ? "Zipper catches at the bottom. Needs a replacement slider."
        : i === 14
          ? "Inspect cracked adjustment buckle and replace."
          : "",
  ...([1, 7, 12, 16].includes(i)
    ? {
        borrower: i === 16 ? "Alex Morgan" : "Jordan Taylor",
        due: "2026-11-15",
      }
    : {}),
}));
export const initialActivity: Activity[] = [
  {
    id: "a1",
    item: "Coleman two-burner stove",
    action: "Checked out",
    person: "Jordan Taylor",
    date: "2026-11-08T10:15:00",
  },
  {
    id: "a2",
    item: "3-season sleeping bag",
    action: "Repair reported",
    person: "Sam Chen",
    date: "2026-11-07T14:30:00",
  },
  {
    id: "a3",
    item: "LED camp lantern",
    action: "Checked in",
    person: "Alex Morgan",
    date: "2026-11-06T09:00:00",
  },
];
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
