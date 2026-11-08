"use client";

import {
  Fragment,
  useId,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { Checkbox, IconButton } from "@mui/material";
import { ChevronDown, ChevronRight, Users } from "lucide-react";
import {
  sections,
  dateLabel,
  type Equipment,
  type EquipmentGroup,
} from "@/lib/inventory";
import { GearIcon, StatusBadge } from "./EquipmentVisuals";

type Props = {
  groups: EquipmentGroup[];
  selectableItems: Equipment[];
  selected: string[];
  setSelected: Dispatch<SetStateAction<string[]>>;
  view: string;
  onOpen: (id: string) => void;
};

function SectionLabel({ section }: { section: string }) {
  return (
    <span className={`section-label ${section === "Shared" ? "shared" : ""}`}>
      {section === "Shared" ? (
        <Users size={12} />
      ) : (
        <span
          className={`small-section-dot section-${sections.indexOf(section)}`}
        />
      )}{" "}
      {section === "Shared" ? "Shared" : section.replace(" Scouts", "")}
    </span>
  );
}

export default function EquipmentTable({
  groups,
  selectableItems,
  selected,
  setSelected,
  view,
  onOpen,
}: Props) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const id = useId();
  const canSelect = (item: Equipment) =>
    view !== "Packing lists" || item.status === "Available";
  function toggleItems(items: Equipment[], checked: boolean) {
    const ids = items.filter(canSelect).map((e) => e.id);
    setSelected((old) =>
      checked
        ? [...new Set([...old, ...ids])]
        : old.filter((key) => !ids.includes(key)),
    );
  }
  function unitRow(item: Equipment, nested = false) {
    return (
      <tr
        key={item.id}
        className={nested ? "equipment-unit-row" : ""}
        data-inventory-id={item.id}
      >
        <td className="checkbox-cell">
          <Checkbox
            size="small"
            inputProps={{ "aria-label": `Select ${item.id}` }}
            checked={selected.includes(item.id)}
            disabled={!canSelect(item)}
            onChange={(_, checked) => toggleItems([item], checked)}
          />
        </td>
        <td>
          <button
            className="equipment-name"
            aria-label={`View ${item.name} (${item.id})`}
            onClick={() => onOpen(item.id)}
          >
            {nested ? (
              <span className="unit-branch" aria-hidden="true" />
            ) : (
              <GearIcon category={item.category} />
            )}
            <span>
              <strong>{nested ? item.id : item.name}</strong>
              <small>
                {nested ? (
                  `${item.name} · ${item.category}`
                ) : (
                  <>
                    {item.id} <b>·</b> {item.category}
                  </>
                )}
              </small>
            </span>
          </button>
        </td>
        <td>
          <StatusBadge status={item.discarded_at ? "Discarded" : item.status} />
        </td>
        <td>
          <SectionLabel section={item.section} />
        </td>
        {view !== "Dashboard" ? (
          <td className="date-cell">
            {dateLabel(
              view === "Discarded equipment"
                ? item.discarded_at || ""
                : item.checked,
            )}
          </td>
        ) : null}
        <td className="row-action">
          <IconButton
            size="small"
            aria-label={`Open equipment ${item.id}`}
            onClick={() => onOpen(item.id)}
          >
            <ChevronRight size={17} />
          </IconButton>
        </td>
      </tr>
    );
  }
  return (
    <div className="table-scroll">
      <table className="equipment-table">
        <thead>
          <tr>
            <th className="checkbox-cell">
              <Checkbox
                size="small"
                checked={
                  selectableItems.length > 0 &&
                  selectableItems.every((e) => selected.includes(e.id))
                }
                indeterminate={
                  selectableItems.some((e) => selected.includes(e.id)) &&
                  !selectableItems.every((e) => selected.includes(e.id))
                }
                disabled={!selectableItems.length}
                inputProps={{
                  "aria-label":
                    view === "Packing lists"
                      ? "Select all available filtered equipment"
                      : "Select all filtered equipment",
                }}
                onChange={(_, checked) =>
                  setSelected(checked ? selectableItems.map((e) => e.id) : [])
                }
              />
            </th>
            <th>Equipment / inventory number</th>
            <th>Status</th>
            <th>Section</th>
            {view !== "Dashboard" ? (
              <th>
                {view === "Discarded equipment"
                  ? "Discarded on"
                  : "Last inventory check"}
              </th>
            ) : null}
            <th className="row-action" />
          </tr>
        </thead>
        {groups.map((group, index) => {
          if (group.items.length === 1)
            return <tbody key={group.key}>{unitRow(group.items[0])}</tbody>;
          const open = !!expanded[group.key],
            available = group.items.filter(
              (e) => e.status === "Available",
            ).length,
            eligible = group.items.filter(canSelect);
          const allSameStatus = group.items.every(
              (e) => e.status === group.items[0].status,
            ),
            allSameSection = group.items.every(
              (e) => e.section === group.items[0].section,
            );
          const panelId = `${id}-units-${index}`;
          return (
            <Fragment key={group.key}>
              <tbody>
                <tr className={`equipment-group-row ${open ? "expanded" : ""}`}>
                  <td className="checkbox-cell">
                    <Checkbox
                      size="small"
                      inputProps={{
                        "aria-label": `${view === "Packing lists" ? "Select available" : "Select all"} units of ${group.name}`,
                      }}
                      disabled={!eligible.length}
                      checked={
                        eligible.length > 0 &&
                        eligible.every((e) => selected.includes(e.id))
                      }
                      indeterminate={
                        eligible.some((e) => selected.includes(e.id)) &&
                        !eligible.every((e) => selected.includes(e.id))
                      }
                      onChange={(_, checked) =>
                        toggleItems(group.items, checked)
                      }
                    />
                  </td>
                  <td>
                    <button
                      className="equipment-name equipment-group-toggle"
                      aria-label={`${open ? "Hide" : "Show"} units for ${group.name}`}
                      aria-expanded={open}
                      aria-controls={panelId}
                      onClick={() =>
                        setExpanded((old) => ({ ...old, [group.key]: !open }))
                      }
                    >
                      <GearIcon category={group.items[0].category} />
                      <span>
                        <strong>
                          {group.name}{" "}
                          <span className="unit-count">
                            {group.items.length}
                          </span>
                        </strong>
                        <small>
                          {group.items.length} units ·{" "}
                          {open
                            ? "Choose by inventory number"
                            : "Expand to see inventory numbers"}
                        </small>
                      </span>
                      <ChevronDown
                        size={16}
                        className={open ? "expanded-chevron" : ""}
                      />
                    </button>
                  </td>
                  <td>
                    {view === "Discarded equipment" ? (
                      <StatusBadge status="Discarded" />
                    ) : allSameStatus ? (
                      <StatusBadge status={group.items[0].status} />
                    ) : (
                      <span className="group-status">
                        {available} of {group.items.length} available
                      </span>
                    )}
                  </td>
                  <td>
                    {allSameSection ? (
                      <SectionLabel section={group.items[0].section} />
                    ) : (
                      <span className="section-label">Multiple sections</span>
                    )}
                  </td>
                  {view !== "Dashboard" ? (
                    <td className="date-cell">See individual units</td>
                  ) : null}
                  <td className="row-action" />
                </tr>
              </tbody>
              <tbody
                id={panelId}
                hidden={!open}
                aria-label={`${group.name} inventory units`}
              >
                {group.items.map((item) => unitRow(item, true))}
              </tbody>
            </Fragment>
          );
        })}
      </table>
    </div>
  );
}
