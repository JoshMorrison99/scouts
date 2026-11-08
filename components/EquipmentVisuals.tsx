import {
  Tent,
  Flame,
  Backpack,
  ShieldPlus,
  BedDouble,
  Lightbulb,
  Compass,
  Armchair,
  Waves,
  Snowflake,
  Package,
} from "lucide-react";
import type { Status } from "@/lib/inventory";
const categoryIcon: Record<string, typeof Tent> = {
  Shelter: Tent,
  Cooking: Flame,
  "Packs & bags": Backpack,
  Safety: ShieldPlus,
  Sleeping: BedDouble,
  Lighting: Lightbulb,
  "Water sports": Waves,
  Navigation: Compass,
  Furniture: Armchair,
  "Winter gear": Snowflake,
};
export function StatusBadge({ status }: { status: Status | "Discarded" }) {
  return (
    <span
      className={`status-badge ${status.toLowerCase().replaceAll(" ", "-")}`}
    >
      <i />
      {status}
    </span>
  );
}
export function GearIcon({ category }: { category: string }) {
  const Icon = categoryIcon[category] || Package;
  return (
    <div className={`gear-icon gear-${category.split(" ")[0].toLowerCase()}`}>
      <Icon size={25} strokeWidth={1.5} />
    </div>
  );
}
