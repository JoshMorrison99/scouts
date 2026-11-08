"use client";

import { useEffect, useState, useId, type FormEvent } from "react";
import {
  ThemeProvider,
  createTheme,
  CssBaseline,
  Button,
  IconButton,
  TextField,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Snackbar,
  Alert,
  Checkbox,
  Tooltip,
  Chip,
  Switch,
  FormControlLabel,
} from "@mui/material";
import {
  LayoutDashboard,
  Package,
  ArrowLeftRight,
  Wrench,
  Users,
  ClipboardList,
  Settings,
  HelpCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  ArrowRight,
  Plus,
  Search,
  Bell,
  SlidersHorizontal,
  Printer,
  QrCode,
  X,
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
  Check,
  CircleCheck,
  CircleAlert,
  Clock3,
  Download,
  Leaf,
  TreePine,
  LogOut,
  MapPin,
  CheckCheck,
  Menu,
  ExternalLink,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import {
  initialEquipment,
  initialActivity,
  sections,
  tags,
  money,
  dateLabel,
  today,
  kbInventoryId,
  resolveInventoryId,
  migrateInventoryNumbers,
  type Equipment,
  type Activity,
  type Status,
} from "@/lib/inventory";
import CampIllustration from "./CampIllustration";

const theme = createTheme({
  palette: {
    primary: { main: "#254c3d" },
    secondary: { main: "#bc6e40" },
    background: { default: "#f7f8f5", paper: "#ffffff" },
    text: { primary: "#263c32", secondary: "#7b857e" },
  },
  typography: {
    fontFamily: "Arial, Helvetica, sans-serif",
    button: { textTransform: "none", fontWeight: 600, fontSize: 13 },
  },
  shape: { borderRadius: 8 },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { padding: "9px 16px", borderRadius: 7 } },
    },
    MuiTextField: { defaultProps: { size: "small" } },
    MuiDialog: { styleOverrides: { paper: { borderRadius: 14 } } },
    MuiInputBase: { styleOverrides: { root: { fontSize: 14 } } },
  },
});
const categories = [
  "Shelter",
  "Cooking",
  "Packs & bags",
  "Safety",
  "Sleeping",
  "Lighting",
  "Water sports",
  "Navigation",
  "Furniture",
  "Winter gear",
];
const statusOptions: Status[] = [
  "Available",
  "Checked out",
  "Needs repair",
  "Not available",
];
const navItems = [
  { name: "Dashboard", icon: LayoutDashboard },
  { name: "All equipment", icon: Package },
  { name: "Check in / out", icon: ArrowLeftRight },
  { name: "Repairs & maintenance", icon: Wrench },
  { name: "Sections", icon: Users },
  { name: "Packing lists", icon: ClipboardList },
];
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
const storageKey = "scout-supply-v1";
type StoredData = {
  version: 1;
  equipment: Equipment[];
  activity: Activity[];
  idAliases?: Record<string, string>;
};
function isStoredData(value: unknown): value is StoredData {
  if (!value || typeof value !== "object") return false;
  const v = value as StoredData;
  return (
    v.version === 1 &&
    (v.idAliases === undefined ||
      (v.idAliases !== null &&
        typeof v.idAliases === "object" &&
        !Array.isArray(v.idAliases) &&
        Object.entries(v.idAliases).every(
          ([key, value]) => /^SC-/i.test(key) && typeof value === "string",
        ))) &&
    Array.isArray(v.equipment) &&
    Array.isArray(v.activity) &&
    v.equipment.every(
      (e) =>
        typeof e.id === "string" &&
        typeof e.name === "string" &&
        typeof e.section === "string" &&
        typeof e.category === "string" &&
        typeof e.description === "string" &&
        typeof e.notes === "string" &&
        typeof e.checked === "string" &&
        typeof e.purchased === "string" &&
        Number.isFinite(e.cost) &&
        statusOptions.includes(e.status) &&
        Array.isArray(e.tags) &&
        e.tags.every((t) => typeof t === "string"),
    ) &&
    new Set(v.equipment.map((e) => e.id)).size === v.equipment.length &&
    v.activity.every(
      (a) =>
        typeof a.id === "string" &&
        typeof a.item === "string" &&
        typeof a.action === "string" &&
        typeof a.person === "string" &&
        typeof a.date === "string",
    )
  );
}
function StatusBadge({ status }: { status: Status }) {
  return (
    <span
      className={`status-badge ${status.toLowerCase().replaceAll(" ", "-")}`}
    >
      <i />
      {status}
    </span>
  );
}
function GearIcon({ category }: { category: string }) {
  const Icon = categoryIcon[category] || Package;
  return (
    <div className={`gear-icon gear-${category.split(" ")[0].toLowerCase()}`}>
      <Icon size={25} strokeWidth={1.5} />
    </div>
  );
}
function FieldSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  const labelId = useId();
  return (
    <FormControl size="small" fullWidth>
      <InputLabel id={labelId}>{label}</InputLabel>
      <Select
        labelId={labelId}
        value={value}
        label={label}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((o) => (
          <MenuItem key={o} value={o}>
            {o}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}

export default function InventoryApp() {
  const [equipment, setEquipment] = useState<Equipment[]>(initialEquipment);
  const [idAliases, setIdAliases] = useState<Record<string, string>>({});
  const [activity, setActivity] = useState<Activity[]>(initialActivity);
  const [ready, setReady] = useState(false),
    [storageError, setStorageError] = useState(false);
  const [view, setView] = useState("Dashboard"),
    [mobileNav, setMobileNav] = useState(false);
  const [query, setQuery] = useState(""),
    [statusFilter, setStatusFilter] = useState("All statuses"),
    [sectionFilter, setSectionFilter] = useState("All sections"),
    [categoryFilter, setCategoryFilter] = useState("All categories"),
    [tagFilter, setTagFilter] = useState<string[]>([]),
    [showFilters, setShowFilters] = useState(false),
    [page, setPage] = useState(0),
    [selected, setSelected] = useState<string[]>([]);
  const [dialog, setDialog] = useState<
    | "equipment"
    | "checkout"
    | "checkin"
    | "lookup"
    | "help"
    | "settings"
    | "notifications"
    | "bulk-checkout"
    | null
  >(null);
  const [detailId, setDetailId] = useState<string | null>(null),
    [editId, setEditId] = useState<string | null>(null),
    [transactionId, setTransactionId] = useState(""),
    [scanValue, setScanValue] = useState(""),
    [note, setNote] = useState(""),
    [toast, setToast] = useState("");
  const [printMode, setPrintMode] = useState<"list" | "labels">("list");
  const [quantity, setQuantity] = useState(1);
  const [firstUnitNumber, setFirstUnitNumber] = useState(1);
  const [equipmentName, setEquipmentName] = useState("");
  const [formError, setFormError] = useState("");
  const [bulkIds, setBulkIds] = useState<string[]>([]);
  const detail = equipment.find(
    (e) => e.id === (detailId ? resolveInventoryId(detailId, idAliases) : null),
  );
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const data: unknown = JSON.parse(raw);
        if (!isStoredData(data)) throw new Error("Invalid saved data");
        const migrated = migrateInventoryNumbers(
          data.equipment,
          data.idAliases,
        );
        setEquipment(migrated.equipment);
        setIdAliases(migrated.aliases);
        setActivity(data.activity);
      }
    } catch {
      setStorageError(true);
    }
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready || storageError) return;
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ version: 1, equipment, activity, idAliases }),
      );
    } catch {
      setStorageError(true);
    }
  }, [equipment, activity, idAliases, ready, storageError]);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("item");
    if (id) setDetailId(id);
  }, []);
  const counts = {
    total: equipment.length,
    available: equipment.filter((e) => e.status === "Available").length,
    out: equipment.filter((e) => e.status === "Checked out").length,
    repair: equipment.filter((e) => e.status === "Needs repair").length,
    shared: equipment.filter((e) => e.section === "Shared").length,
  };
  const filtered = equipment.filter(
    (e) =>
      `${e.name} ${e.id} ${e.description} ${e.category}`
        .toLowerCase()
        .includes(query.toLowerCase()) &&
      (statusFilter === "All statuses" ||
        (statusFilter === "Not available (all)"
          ? e.status !== "Available"
          : e.status === statusFilter)) &&
      (sectionFilter === "All sections" || e.section === sectionFilter) &&
      (categoryFilter === "All categories" || e.category === categoryFilter) &&
      tagFilter.every((t) => e.tags.includes(t)) &&
      (view !== "Repairs & maintenance" || e.status === "Needs repair"),
  );
  const pageSize = view === "Dashboard" ? 5 : 8;
  const safePage = Math.min(
    page,
    Math.max(0, Math.ceil(filtered.length / pageSize) - 1),
  );
  const printItems = selected.length
    ? equipment.filter((e) => selected.includes(e.id))
    : filtered;
  const selectedItems = equipment.filter((e) => selected.includes(e.id));
  const selectedAvailable = selectedItems.filter(
    (e) => e.status === "Available",
  );
  const bulkItems = equipment.filter((e) => bulkIds.includes(e.id));
  const bulkBlocked = bulkItems.filter((e) => e.status !== "Available");
  const selectableItems =
    view === "Packing lists"
      ? filtered.filter((e) => e.status === "Available")
      : filtered;
  const replacementValue = equipment.reduce((sum, e) => sum + e.cost, 0);
  function navigate(next: string) {
    setView(next);
    setQuery("");
    setStatusFilter("All statuses");
    setSectionFilter("All sections");
    setCategoryFilter("All categories");
    setTagFilter([]);
    setSelected([]);
    setPage(0);
    setMobileNav(false);
  }
  function log(item: string, action: string, person = "Equipment team") {
    setActivity((a) =>
      [
        {
          id: crypto.randomUUID(),
          item,
          action,
          person,
          date: new Date().toISOString(),
        },
        ...a,
      ].slice(0, 100),
    );
  }
  function startTransaction(type: "checkout" | "checkin", id = "") {
    setTransactionId(id);
    setDialog(type);
    setDetailId(null);
  }
  function startBulkCheckout() {
    if (
      !selectedItems.length ||
      selectedAvailable.length !== selectedItems.length
    )
      return;
    setBulkIds(selectedItems.map((e) => e.id));
    setFormError("");
    setDialog("bulk-checkout");
  }
  function saveBulkCheckout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const person = String(form.get("person") || "").trim();
    const due = String(form.get("due") || "");
    const comment = String(form.get("notes") || "").trim();
    const items = equipment.filter((e) => bulkIds.includes(e.id));
    if (
      !items.length ||
      items.length !== bulkIds.length ||
      items.some((e) => e.status !== "Available")
    ) {
      setFormError(
        "One or more selected items are no longer available. Nothing was checked out. Close this form and review your selection.",
      );
      return;
    }
    if (!person || due < today()) {
      setFormError("Enter a borrower and a return date of today or later.");
      return;
    }
    const date = new Date().toISOString();
    const idSet = new Set(bulkIds);
    setEquipment((old) =>
      old.map((e) =>
        idSet.has(e.id)
          ? {
              ...e,
              status: "Checked out",
              borrower: person,
              due,
              notes: comment
                ? `${e.notes ? e.notes + "\n\n" : ""}${today()} · ${person}: ${comment}`
                : e.notes,
            }
          : e,
      ),
    );
    setActivity((old) =>
      [
        ...items.map((e) => ({
          id: crypto.randomUUID(),
          item: e.name,
          action: "Checked out",
          person,
          date,
        })),
        ...old,
      ].slice(0, 100),
    );
    setBulkIds([]);
    setDialog(null);
    setToast(`${items.length} items checked out to ${person}`);
  }
  function print(type: "list" | "labels") {
    setPrintMode(type);
    window.setTimeout(() => window.print(), 100);
  }
  function exportData() {
    const blob = new Blob(
      [JSON.stringify({ version: 1, equipment, activity, idAliases }, null, 2)],
      { type: "application/json" },
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `scout-supply-backup-${today()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    setToast("Inventory backup downloaded");
  }
  function saveEquipment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setFormError("");
    const existing = equipment.find((e) => e.id === editId);
    const id = kbInventoryId(String(form.get("id")));
    if (equipment.some((e) => e.id === id && e.id !== editId)) {
      setFormError("That inventory number is already in use.");
      return;
    }
    const item: Equipment = {
      id,
      name: String(form.get("name")).trim(),
      description: String(form.get("description")).trim(),
      category: String(form.get("category")),
      section: String(form.get("section")),
      status: (existing?.status === "Checked out"
        ? "Checked out"
        : String(form.get("status"))) as Status,
      cost: Number(form.get("cost")),
      purchased: String(form.get("purchased")),
      checked: String(form.get("checked")),
      tags: form.getAll("tags").map(String),
      notes: String(form.get("notes")).trim(),
      ...(existing?.borrower
        ? { borrower: existing.borrower, due: existing.due }
        : {}),
    };
    if (!item.name || !id || !Number.isFinite(item.cost) || item.cost < 0)
      return;
    const count = editId ? 1 : quantity;
    if (
      !Number.isInteger(count) ||
      count < 1 ||
      count > 100 ||
      (!editId &&
        count > 1 &&
        (!Number.isInteger(firstUnitNumber) || firstUnitNumber < 1))
    ) {
      setFormError(
        "Use a whole quantity from 1 to 100 and a positive first item number.",
      );
      return;
    }
    const idParts = id.match(/^(.*?)(\d+)$/);
    if (count > 1 && !idParts) {
      setFormError(
        "For multiple items, the first inventory number must end in digits (for example KB-0025).",
      );
      return;
    }
    const newItems = Array.from({ length: count }, (_, i): Equipment => ({
      ...item,
      id:
        count > 1 && idParts
          ? `${idParts[1]}${String(Number(idParts[2]) + i).padStart(idParts[2].length, "0")}`
          : id,
      name: count > 1 ? `${item.name} ${firstUnitNumber + i}` : item.name,
      tags: [...item.tags],
    }));
    const conflict = newItems.find((unit) =>
      equipment.some(
        (e) =>
          e.id !== editId &&
          (e.id.toUpperCase() === unit.id.toUpperCase() ||
            e.name.toLowerCase() === unit.name.toLowerCase()),
      ),
    );
    if (conflict) {
      setFormError(
        `“${conflict.name}” or inventory number ${conflict.id} is already in use. Choose a different name, first item number, or inventory number.`,
      );
      return;
    }
    setEquipment((old) =>
      editId
        ? old.map((e) => (e.id === editId ? item : e))
        : [...newItems, ...old],
    );
    if (editId) log(item.name, "Equipment updated");
    else
      setActivity((old) =>
        [
          ...newItems.map((e) => ({
            id: crypto.randomUUID(),
            item: e.name,
            action: "Equipment added",
            person: "Equipment team",
            date: new Date().toISOString(),
          })),
          ...old,
        ].slice(0, 100),
      );
    setDialog(null);
    setEditId(null);
    setToast(
      editId
        ? "Equipment updated"
        : `${count} ${count === 1 ? "item" : "items"} added to inventory`,
    );
  }
  function saveTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const id = String(form.get("item"));
    const item = equipment.find((e) => e.id === id);
    if (!item) return;
    const isOut = dialog === "checkout";
    if (
      (isOut && item.status !== "Available") ||
      (!isOut && item.status !== "Checked out")
    ) {
      setToast(
        "This equipment’s status has changed. Please select another item.",
      );
      return;
    }
    const repair = form.get("repair") === "on";
    const person = String(form.get("person")).trim();
    const comment = String(form.get("notes")).trim();
    if (repair && !comment) {
      setToast("Please describe the repair needed.");
      return;
    }
    setEquipment((old) =>
      old.map((e) =>
        e.id === id
          ? {
              ...e,
              status: isOut
                ? "Checked out"
                : repair
                  ? "Needs repair"
                  : "Available",
              borrower: isOut ? person : undefined,
              due: isOut ? String(form.get("due")) : undefined,
              checked: isOut ? e.checked : today(),
              notes: comment
                ? `${e.notes ? e.notes + "\n\n" : ""}${today()} · ${person}: ${comment}`
                : e.notes,
            }
          : e,
      ),
    );
    log(
      item.name,
      isOut
        ? "Checked out"
        : repair
          ? "Returned · repair needed"
          : "Checked in",
      person,
    );
    setDialog(null);
    setToast(`${item.name} ${isOut ? "checked out" : "checked in"}`);
  }
  const editing = equipment.find((e) => e.id === editId);
  const nextId = `KB-${String(Math.max(0, ...equipment.map((e) => Number(e.id.match(/^KB-(\d+)$/)?.[1]) || 0)) + 1).padStart(4, "0")}`;

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <div className="app-shell no-print">
        <aside className={`sidebar ${mobileNav ? "is-open" : ""}`}>
          <a
            className="brand"
            href="#"
            onClick={(e) => {
              e.preventDefault();
              navigate("Dashboard");
            }}
          >
            <div className="brand-symbol">
              <TreePine size={26} strokeWidth={1.8} />
            </div>
            <div>
              scout<span>supply</span>
              <small>READY FOR ADVENTURE</small>
            </div>
          </a>
          <div className="workspace-selector">
            <div className="workspace-icon">
              <Tent size={20} />
            </div>
            <div>
              <strong>Scouts Canada</strong>
              <small>Group equipment hub</small>
            </div>
            <ChevronDown size={15} />
          </div>
          <p className="nav-label">WORKSPACE</p>
          <nav>
            {navItems.map(({ name, icon: Icon }) => (
              <button
                key={name}
                className={`nav-item ${view === name ? "active" : ""}`}
                onClick={() => navigate(name)}
              >
                <Icon size={18} />
                <span>{name}</span>
                {name === "Repairs & maintenance" && counts.repair > 0 ? (
                  <b className="nav-count">{counts.repair}</b>
                ) : null}
              </button>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <div className="adventure-card">
              <span className="tiny-tree">
                <TreePine size={22} />
              </span>
              <strong>Good gear. Great adventures.</strong>
              <p>
                A little care today.
                <br />A lot more exploring tomorrow.
              </p>
              <span className="little-hills">
                <i />
                <i />
                <i />
              </span>
            </div>
            <button className="nav-item" onClick={() => setDialog("settings")}>
              <Settings size={18} />
              Settings
            </button>
            <button className="nav-item" onClick={() => setDialog("help")}>
              <HelpCircle size={18} />
              Help & resources
              <ArrowUpRight size={14} className="push-right" />
            </button>
            <div className="profile">
              <div className="avatar">SL</div>
              <div>
                <strong>Scout Leader</strong>
                <small>Equipment team</small>
              </div>
              <span className="online-dot" />
            </div>
          </div>
        </aside>
        <div className="main-shell">
          <header className="topbar">
            <div className="breadcrumb">
              <IconButton
                aria-label="Open navigation"
                className="mobile-menu"
                onClick={() => setMobileNav(!mobileNav)}
              >
                <Menu size={21} />
              </IconButton>
              <span>Workspace</span>
              <ChevronRight size={13} />
              <strong>{view}</strong>
            </div>
            <div className="topbar-right">
              <span className="local-status">
                <i /> Local workspace
              </span>
              <span className="topbar-divider" />
              <Tooltip title="Recent activity">
                <IconButton
                  aria-label="Recent activity"
                  onClick={() => setDialog("notifications")}
                >
                  <Bell size={19} />
                  <span className="bell-dot" />
                </IconButton>
              </Tooltip>
              <div className="avatar top-avatar">SL</div>
            </div>
          </header>
          <main>
            {storageError ? (
              <Alert severity="warning" sx={{ mb: 2 }}>
                Browser storage is unavailable or the saved data could not be
                read. Changes are currently in memory. Download a backup in
                Settings to keep your work.
              </Alert>
            ) : null}
            <div className="page-heading">
              <div>
                <div className="eyebrow">SCOUTS CANADA · EQUIPMENT HUB</div>
                <h1>
                  {view === "Dashboard"
                    ? "1st Kempenfelt Bay Scouting Group - Quartermaster Hub"
                    : view}
                </h1>
                <p>
                  {view === "Dashboard"
                    ? "Your gear, in order. Your next adventure, one step closer."
                    : view === "Packing lists"
                      ? "Choose your tags. Build a list. Head outside."
                      : view === "Repairs & maintenance"
                        ? "Give well-loved equipment the care it needs."
                        : view === "Check in / out"
                          ? "Keep track of what’s out, who has it, and when it’s coming back."
                          : view === "Sections"
                            ? "A clear view of the equipment each section calls its own."
                            : "Every piece of gear, ready for its next chapter."}
                </p>
              </div>
              <Button
                variant="contained"
                startIcon={<Plus size={17} />}
                onClick={() => {
                  setEditId(null);
                  setQuantity(1);
                  setFirstUnitNumber(1);
                  setEquipmentName("");
                  setFormError("");
                  setDialog("equipment");
                }}
              >
                Add equipment
              </Button>
            </div>
            {view === "Dashboard" ? (
              <>
                <section className="welcome-banner">
                  <div className="banner-copy">
                    <span className="banner-kicker">
                      <span /> ADVENTURE STARTS WITH READY GEAR
                    </span>
                    <h2>
                      Take care of the gear.
                      <br />
                      We’ll help with the details.
                    </h2>
                    <p>Track it. Share it. Get out there.</p>
                    <button onClick={() => navigate("Packing lists")}>
                      Build a packing list <ArrowRight size={15} />
                    </button>
                  </div>
                  <CampIllustration />
                  <span className="banner-caption">
                    <MapPin size={11} /> Ready for the great outdoors
                  </span>
                </section>
                <div className="section-heading">
                  <h2>Inventory at a glance</h2>
                  <span>
                    <span className="live-dot" /> Updated with your workspace
                  </span>
                </div>
                <section className="stats-grid">
                  {[
                    {
                      label: "Total equipment",
                      value: counts.total,
                      icon: Package,
                      sub: `${counts.shared} shared across sections`,
                      color: "green",
                      filter: "All statuses",
                    },
                    {
                      label: "Available",
                      value: counts.available,
                      icon: CircleCheck,
                      sub: "Ready for the next adventure",
                      color: "mint",
                      filter: "Available",
                    },
                    {
                      label: "Not available",
                      value: counts.total - counts.available,
                      icon: ArrowLeftRight,
                      sub: `${counts.out} checked out · ${counts.repair} need repair`,
                      color: "blue",
                      filter: "Not available (all)",
                    },
                    {
                      label: "Needs repair",
                      value: counts.repair,
                      icon: Wrench,
                      sub: "A little attention needed",
                      color: "orange",
                      filter: "Needs repair",
                    },
                  ].map(({ label, value, icon: Icon, sub, color, filter }) => (
                    <button
                      key={label}
                      className="stat-card"
                      onClick={() => {
                        navigate("All equipment");
                        setStatusFilter(filter);
                      }}
                    >
                      <div className="stat-top">
                        <span>{label}</span>
                        <span className={`stat-icon ${color}`}>
                          <Icon size={18} />
                        </span>
                      </div>
                      <div className="stat-value">
                        {value}
                        <ArrowUpRight size={17} />
                      </div>
                      <div className="stat-sub">{sub}</div>
                    </button>
                  ))}
                </section>
              </>
            ) : null}

            {view === "Check in / out" ? (
              <>
                <div className="transaction-grid">
                  <button
                    className="transaction-card"
                    onClick={() => startTransaction("checkout")}
                  >
                    <span className="stat-icon green">
                      <LogOut size={25} />
                    </span>
                    <div>
                      <h2>Ready to head out?</h2>
                      <p>Check out available equipment for your next trip.</p>
                      <strong>
                        Check out equipment <ArrowRight size={16} />
                      </strong>
                    </div>
                  </button>
                  <button
                    className="transaction-card"
                    onClick={() => startTransaction("checkin")}
                  >
                    <span className="stat-icon mint">
                      <CheckCheck size={25} />
                    </span>
                    <div>
                      <h2>Welcome back.</h2>
                      <p>Return equipment and tell us how it’s holding up.</p>
                      <strong>
                        Check in equipment <ArrowRight size={16} />
                      </strong>
                    </div>
                  </button>
                </div>
                <div className="panel checkout-panel">
                  <div className="panel-heading">
                    <h2>Currently checked out</h2>
                    <span className="count-chip">{counts.out} items</span>
                  </div>
                  {equipment
                    .filter((e) => e.status === "Checked out")
                    .map((e) => (
                      <div className="checkout-row" key={e.id}>
                        <GearIcon category={e.category} />
                        <button
                          className="text-link"
                          onClick={() => setDetailId(e.id)}
                        >
                          <strong>{e.name}</strong>
                          <small>
                            {e.id} · {e.borrower}
                          </small>
                        </button>
                        <span>Due {dateLabel(e.due || "")}</span>
                        <Button
                          variant="outlined"
                          onClick={() => startTransaction("checkin", e.id)}
                        >
                          Check in
                        </Button>
                      </div>
                    ))}
                  {!counts.out ? (
                    <div className="empty-state">
                      <CircleCheck />
                      <h3>Everything is back at base.</h3>
                      <p>No equipment is currently checked out.</p>
                    </div>
                  ) : null}
                </div>
              </>
            ) : null}

            {view === "Sections" ? (
              <div className="sections-grid">
                {sections.map((s, i) => {
                  const items = equipment.filter((e) => e.section === s);
                  return (
                    <button
                      key={s}
                      className="panel section-detail-card"
                      onClick={() => {
                        navigate("All equipment");
                        setSectionFilter(s);
                      }}
                    >
                      <span className={`section-dot section-${i}`}>
                        <Users size={22} />
                      </span>
                      <h2>{s}</h2>
                      <div className="section-big-number">
                        {items.length}
                        <small>items</small>
                      </div>
                      <p>
                        {items.filter((e) => e.status === "Available").length}{" "}
                        available ·{" "}
                        {
                          items.filter((e) => e.status === "Needs repair")
                            .length
                        }{" "}
                        need repair
                      </p>
                      <div className="section-card-footer">
                        {money(items.reduce((a, e) => a + e.cost, 0))}{" "}
                        replacement value <ArrowUpRight size={16} />
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : null}

            {[
              "Dashboard",
              "All equipment",
              "Repairs & maintenance",
              "Packing lists",
            ].includes(view) ? (
              <div
                className={`content-grid ${view === "Dashboard" ? "" : "full-width"}`}
              >
                <section className="panel inventory-panel">
                  <div className="panel-heading">
                    <div className="panel-title">
                      <h2>
                        {view === "Dashboard"
                          ? "Your equipment"
                          : view === "Packing lists"
                            ? "Build your packing list"
                            : view === "Repairs & maintenance"
                              ? "Equipment needing attention"
                              : "Equipment inventory"}
                      </h2>
                      <span className="count-chip">
                        {filtered.length} items
                      </span>
                    </div>
                    {view === "Dashboard" ? (
                      <button
                        className="inline-link"
                        onClick={() => navigate("All equipment")}
                      >
                        View all equipment <ArrowUpRight size={14} />
                      </button>
                    ) : (
                      <div className="table-actions">
                        <Tooltip title="Print QR labels">
                          <IconButton
                            aria-label="Print QR labels"
                            disabled={!printItems.length}
                            onClick={() => print("labels")}
                          >
                            <QrCode size={18} />
                          </IconButton>
                        </Tooltip>
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<Printer size={16} />}
                          disabled={!printItems.length}
                          onClick={() => print("list")}
                        >
                          Print list
                          {selected.length ? ` (${printItems.length})` : ""}
                        </Button>
                      </div>
                    )}
                  </div>
                  {view === "Packing lists" ? (
                    <div className="packing-tags">
                      <div className="label-row">
                        <strong>Pack for your adventure</strong>
                        <small>Items must match all selected tags</small>
                      </div>
                      <p className="packing-instructions">
                        Set your tags, tick the individual items you need, then
                        check them out together. Each numbered item has its own
                        inventory record and QR label.
                      </p>
                      <div className="tag-buttons">
                        {tags.map((t) => (
                          <button
                            className={tagFilter.includes(t) ? "selected" : ""}
                            key={t}
                            onClick={() => {
                              setTagFilter((old) =>
                                old.includes(t)
                                  ? old.filter((v) => v !== t)
                                  : [...old, t],
                              );
                              setSelected([]);
                              setPage(0);
                            }}
                          >
                            {tagFilter.includes(t) ? (
                              <Check size={13} />
                            ) : (
                              <Plus size={13} />
                            )}{" "}
                            {t}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                  {view === "Packing lists" ? (
                    <div className="packing-selection" aria-live="polite">
                      <div>
                        <strong>
                          {selectedItems.length}{" "}
                          {selectedItems.length === 1 ? "item" : "items"}{" "}
                          selected
                        </strong>
                        <small>
                          {selectedItems.length &&
                          selectedItems.every((e) => e.status === "Checked out")
                            ? "Checked out. Print your selected list, or clear the selection to start another."
                            : selectedItems.length
                              ? "One borrower and return date for the whole selection."
                              : "Choose available items below, such as Tent 1, Tent 2, and LED 1."}
                        </small>
                      </div>
                      <div className="packing-selection-actions">
                        {selectedItems.length ? (
                          <Button size="small" onClick={() => setSelected([])}>
                            Clear selection
                          </Button>
                        ) : null}
                        <Button
                          variant="contained"
                          startIcon={<LogOut size={16} />}
                          disabled={
                            !selectedItems.length ||
                            selectedAvailable.length !== selectedItems.length
                          }
                          onClick={startBulkCheckout}
                        >
                          Check out selected
                          {selectedItems.length
                            ? ` (${selectedItems.length})`
                            : ""}
                        </Button>
                      </div>
                    </div>
                  ) : null}
                  <div className="table-toolbar">
                    <div className="search-box">
                      <Search size={17} />
                      <input
                        aria-label="Search equipment"
                        placeholder="Search equipment or inventory no..."
                        value={query}
                        onChange={(e) => {
                          setQuery(e.target.value);
                          setPage(0);
                          setSelected([]);
                        }}
                      />
                      {query ? (
                        <button
                          aria-label="Clear search"
                          onClick={() => setQuery("")}
                        >
                          <X size={14} />
                        </button>
                      ) : null}
                    </div>
                    <Button
                      variant="outlined"
                      className={showFilters ? "filter-active" : ""}
                      startIcon={<SlidersHorizontal size={15} />}
                      onClick={() => setShowFilters(!showFilters)}
                    >
                      Filters
                      {[
                        statusFilter !== "All statuses",
                        sectionFilter !== "All sections",
                        categoryFilter !== "All categories",
                        tagFilter.length > 0,
                      ].filter(Boolean).length
                        ? ` (${[statusFilter !== "All statuses", sectionFilter !== "All sections", categoryFilter !== "All categories", tagFilter.length > 0].filter(Boolean).length})`
                        : ""}
                    </Button>
                    <Tooltip title="Look up an inventory number or scanned QR link">
                      <IconButton
                        className="lookup-button"
                        aria-label="Find equipment by QR or inventory number"
                        onClick={() => setDialog("lookup")}
                      >
                        <QrCode size={18} />
                      </IconButton>
                    </Tooltip>
                  </div>
                  {showFilters ? (
                    <div className="filters-panel">
                      <FieldSelect
                        label="Status"
                        value={statusFilter}
                        options={[
                          "All statuses",
                          "Not available (all)",
                          ...statusOptions,
                        ]}
                        onChange={(v) => {
                          setStatusFilter(v);
                          setPage(0);
                          setSelected([]);
                        }}
                      />
                      <FieldSelect
                        label="Section"
                        value={sectionFilter}
                        options={["All sections", ...sections]}
                        onChange={(v) => {
                          setSectionFilter(v);
                          setPage(0);
                          setSelected([]);
                        }}
                      />
                      <FieldSelect
                        label="Category"
                        value={categoryFilter}
                        options={["All categories", ...categories]}
                        onChange={(v) => {
                          setCategoryFilter(v);
                          setPage(0);
                          setSelected([]);
                        }}
                      />
                      {view !== "Packing lists" ? (
                        <div className="filter-tags">
                          {tags.map((t) => (
                            <Chip
                              key={t}
                              label={t}
                              size="small"
                              variant={
                                tagFilter.includes(t) ? "filled" : "outlined"
                              }
                              color={
                                tagFilter.includes(t) ? "primary" : "default"
                              }
                              onClick={() => {
                                setTagFilter((old) =>
                                  old.includes(t)
                                    ? old.filter((v) => v !== t)
                                    : [...old, t],
                                );
                                setPage(0);
                                setSelected([]);
                              }}
                            />
                          ))}
                        </div>
                      ) : null}
                      <button
                        className="inline-link"
                        onClick={() => {
                          setStatusFilter("All statuses");
                          setSectionFilter("All sections");
                          setCategoryFilter("All categories");
                          setTagFilter([]);
                          setPage(0);
                          setSelected([]);
                        }}
                      >
                        Clear filters
                      </button>
                    </div>
                  ) : null}
                  <div className="table-scroll">
                    <table className="equipment-table">
                      <thead>
                        <tr>
                          <th className="checkbox-cell">
                            <Checkbox
                              size="small"
                              checked={
                                selectableItems.length > 0 &&
                                selectableItems.every((e) =>
                                  selected.includes(e.id),
                                )
                              }
                              indeterminate={
                                selectableItems.some((e) =>
                                  selected.includes(e.id),
                                ) &&
                                !selectableItems.every((e) =>
                                  selected.includes(e.id),
                                )
                              }
                              onChange={(_, checked) =>
                                setSelected(
                                  checked
                                    ? selectableItems.map((e) => e.id)
                                    : [],
                                )
                              }
                              disabled={!selectableItems.length}
                              slotProps={{
                                input: {
                                  "aria-label":
                                    view === "Packing lists"
                                      ? "Select all available filtered equipment"
                                      : "Select all filtered equipment",
                                },
                              }}
                            />
                          </th>
                          <th>Equipment</th>
                          <th>Status</th>
                          <th>Section</th>
                          {view !== "Dashboard" ? (
                            <th>Last inventory check</th>
                          ) : null}
                          <th className="row-action" />
                        </tr>
                      </thead>
                      <tbody>
                        {filtered
                          .slice(safePage * pageSize, (safePage + 1) * pageSize)
                          .map((e) => (
                            <tr key={e.id}>
                              <td className="checkbox-cell">
                                <Checkbox
                                  size="small"
                                  inputProps={{
                                    "aria-label": `Select ${e.name}`,
                                  }}
                                  checked={selected.includes(e.id)}
                                  disabled={
                                    view === "Packing lists" &&
                                    e.status !== "Available"
                                  }
                                  onChange={(_, checked) =>
                                    setSelected((old) =>
                                      checked
                                        ? [...old, e.id]
                                        : old.filter((id) => id !== e.id),
                                    )
                                  }
                                />
                              </td>
                              <td>
                                <button
                                  className="equipment-name"
                                  onClick={() => setDetailId(e.id)}
                                >
                                  <GearIcon category={e.category} />
                                  <span>
                                    <strong>{e.name}</strong>
                                    <small>
                                      {e.id} <b>·</b> {e.category}
                                    </small>
                                  </span>
                                </button>
                              </td>
                              <td>
                                <StatusBadge status={e.status} />
                              </td>
                              <td>
                                <span
                                  className={`section-label ${e.section === "Shared" ? "shared" : ""}`}
                                >
                                  {e.section === "Shared" ? (
                                    <Users size={12} />
                                  ) : (
                                    <span
                                      className={`small-section-dot section-${sections.indexOf(e.section)}`}
                                    />
                                  )}{" "}
                                  {e.section === "Shared"
                                    ? "Shared"
                                    : e.section.replace(" Scouts", "")}
                                </span>
                              </td>
                              {view !== "Dashboard" ? (
                                <td className="date-cell">
                                  {dateLabel(e.checked)}
                                </td>
                              ) : null}
                              <td className="row-action">
                                <IconButton
                                  size="small"
                                  aria-label={`View ${e.name}`}
                                  onClick={() => setDetailId(e.id)}
                                >
                                  <ChevronRight size={17} />
                                </IconButton>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                  {!filtered.length ? (
                    <div className="empty-state">
                      <Search size={28} />
                      <h3>No equipment found</h3>
                      <p>Try a different search or clear your filters.</p>
                    </div>
                  ) : null}
                  <div className="table-footer">
                    <span>
                      {filtered.length
                        ? `${safePage * pageSize + 1}–${Math.min((safePage + 1) * pageSize, filtered.length)}`
                        : "0"}{" "}
                      of {filtered.length} items
                      {selected.length ? ` · ${selected.length} selected` : ""}
                    </span>
                    <div>
                      <IconButton
                        size="small"
                        aria-label="Previous page"
                        disabled={safePage === 0}
                        onClick={() => setPage(safePage - 1)}
                      >
                        <ChevronLeft size={16} />
                      </IconButton>
                      <span className="page-number">{safePage + 1}</span>
                      <IconButton
                        size="small"
                        aria-label="Next page"
                        disabled={(safePage + 1) * pageSize >= filtered.length}
                        onClick={() => setPage(safePage + 1)}
                      >
                        <ChevronRight size={16} />
                      </IconButton>
                    </div>
                  </div>
                </section>
                {view === "Dashboard" ? (
                  <aside className="right-column">
                    <section className="panel sections-panel">
                      <div className="panel-heading">
                        <h2>Equipment by section</h2>
                        <Users size={17} />
                      </div>
                      <div className="section-summary">
                        <strong>
                          {counts.shared}
                          <span>shared items</span>
                        </strong>
                        <span className="shared-icon">
                          <Users size={25} strokeWidth={1.4} />
                        </span>
                      </div>
                      <div className="section-bars">
                        {sections
                          .filter((s) => s !== "Shared")
                          .map((s, i) => {
                            const count = equipment.filter(
                              (e) => e.section === s,
                            ).length;
                            return (
                              <button
                                key={s}
                                onClick={() => {
                                  navigate("All equipment");
                                  setSectionFilter(s);
                                }}
                              >
                                <div>
                                  <span>
                                    <i className={`section-${i + 1}`} />
                                    {s}
                                  </span>
                                  <strong>{count}</strong>
                                </div>
                                <div className="bar-track">
                                  <span
                                    className={`section-${i + 1}`}
                                    style={{
                                      width: `${equipment.length ? (count / equipment.length) * 100 : 0}%`,
                                    }}
                                  />
                                </div>
                              </button>
                            );
                          })}
                      </div>
                      <button
                        className="panel-bottom-link"
                        onClick={() => navigate("Sections")}
                      >
                        Explore sections <ArrowRight size={14} />
                      </button>
                    </section>
                    <section className="replacement-card">
                      <span className="replacement-icon">
                        <Package size={19} />
                      </span>
                      <div>
                        <small>Total replacement value</small>
                        <strong>
                          {money(replacementValue)}
                          <span>CAD</span>
                        </strong>
                      </div>
                      <Tooltip title="Sum of replacement costs for every equipment item">
                        <CircleAlert size={15} />
                      </Tooltip>
                    </section>
                  </aside>
                ) : null}
              </div>
            ) : null}

            {view === "Dashboard" ? (
              <section className="panel activity-panel">
                <div className="panel-heading">
                  <h2>Recent activity</h2>
                  <button
                    className="inline-link"
                    onClick={() => setDialog("notifications")}
                  >
                    View activity <ArrowUpRight size={14} />
                  </button>
                </div>
                <div className="activity-grid">
                  {activity.slice(0, 3).map((a) => (
                    <div className="activity-item" key={a.id}>
                      <span
                        className={`activity-icon ${a.action.includes("repair") || a.action.includes("Repair") ? "orange" : a.action === "Checked out" ? "blue" : "mint"}`}
                      >
                        {a.action.includes("repair") ||
                        a.action.includes("Repair") ? (
                          <Wrench size={16} />
                        ) : a.action === "Checked out" ? (
                          <LogOut size={16} />
                        ) : (
                          <Check size={17} />
                        )}
                      </span>
                      <div>
                        <p>
                          <strong>{a.item}</strong>
                        </p>
                        <small>
                          {a.action} <b>·</b> {a.person}
                        </small>
                        <time>{dateLabel(a.date)}</time>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}
            <footer className="app-footer">
              <span>
                <TreePine size={13} /> Prepared for whatever’s out there.
              </span>
              <span>
                Scout Supply <i /> Scouts Canada equipment hub
              </span>
            </footer>
          </main>
        </div>
      </div>

      <Dialog
        open={dialog === "equipment"}
        onClose={() => setDialog(null)}
        fullWidth
        maxWidth="sm"
      >
        <form onSubmit={saveEquipment}>
          <DialogTitle>
            {editId ? "Edit equipment" : "Add equipment"}
            <IconButton
              aria-label="Close"
              onClick={() => setDialog(null)}
              className="dialog-close"
            >
              <X size={19} />
            </IconButton>
          </DialogTitle>
          <DialogContent>
            <p className="dialog-intro">
              {editId
                ? "Update this individual piece of equipment."
                : "Add one item, or create several numbered items of the same type. Every item gets its own inventory number, status, and QR code."}
            </p>
            {formError ? (
              <Alert severity="error" sx={{ mb: 2 }}>
                {formError}
              </Alert>
            ) : null}
            <div className="form-grid">
              <TextField
                name="name"
                label="Equipment name"
                required
                defaultValue={editing?.name || ""}
                onChange={(e) => setEquipmentName(e.target.value)}
                className="span-2"
                inputProps={{ maxLength: 120 }}
              />
              {!editId ? (
                <>
                  <TextField
                    label="Number of items"
                    type="number"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                    inputProps={{ min: 1, max: 100, step: 1 }}
                    helperText="Each physical item is tracked separately."
                  />
                  <TextField
                    label="First item number"
                    type="number"
                    required={quantity > 1}
                    disabled={quantity <= 1}
                    value={firstUnitNumber}
                    onChange={(e) => setFirstUnitNumber(Number(e.target.value))}
                    inputProps={{ min: 1, step: 1 }}
                    helperText="Continue numbering an existing collection."
                  />
                  {quantity > 1 ? (
                    <div className="unit-preview span-2">
                      <strong>Items to create</strong>
                      <p>
                        {equipmentName.trim() || "Tent"} {firstUnitNumber},{" "}
                        {equipmentName.trim() || "Tent"} {firstUnitNumber + 1}
                        {quantity > 2
                          ? `, … ${equipmentName.trim() || "Tent"} ${firstUnitNumber + quantity - 1}`
                          : ""}
                      </p>
                      <small>
                        Enter the base name above (for example LED or Tent).
                        Inventory numbers increase automatically from the first
                        number below.
                      </small>
                    </div>
                  ) : null}
                </>
              ) : null}
              <TextField
                name="id"
                label={
                  !editId && quantity > 1
                    ? "First inventory number"
                    : "Inventory number"
                }
                required
                defaultValue={editing?.id || nextId}
                slotProps={{ input: { readOnly: !!editId } }}
                inputProps={{ pattern: "[A-Za-z0-9-]+", maxLength: 30 }}
              />
              <FormControl fullWidth size="small">
                <InputLabel id="category-label">Category</InputLabel>
                <Select
                  labelId="category-label"
                  name="category"
                  label="Category"
                  defaultValue={editing?.category || "Shelter"}
                >
                  {categories.map((c) => (
                    <MenuItem value={c} key={c}>
                      {c}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <TextField
                name="description"
                label="Description"
                multiline
                rows={2}
                defaultValue={editing?.description || ""}
                className="span-2"
              />
              <FormControl size="small">
                <InputLabel id="section-label">Assigned section</InputLabel>
                <Select
                  labelId="section-label"
                  name="section"
                  label="Assigned section"
                  defaultValue={editing?.section || "Shared"}
                >
                  {sections.map((s) => (
                    <MenuItem value={s} key={s}>
                      {s}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl size="small">
                <InputLabel id="status-label">Status</InputLabel>
                <Select
                  labelId="status-label"
                  name="status"
                  label="Status"
                  defaultValue={editing?.status || "Available"}
                  disabled={editing?.status === "Checked out"}
                >
                  {statusOptions
                    .filter(
                      (s) =>
                        s !== "Checked out" ||
                        editing?.status === "Checked out",
                    )
                    .map((s) => (
                      <MenuItem value={s} key={s}>
                        {s}
                      </MenuItem>
                    ))}
                </Select>
              </FormControl>
              <TextField
                name="cost"
                label="Replacement cost (CAD)"
                helperText={
                  !editId && quantity > 1
                    ? "Cost per individual item"
                    : undefined
                }
                type="number"
                required
                defaultValue={editing?.cost ?? ""}
                inputProps={{ min: 0, step: "0.01" }}
              />
              <TextField
                name="purchased"
                label="Date purchased"
                type="date"
                required
                defaultValue={editing?.purchased || today()}
                slotProps={{ inputLabel: { shrink: true } }}
                inputProps={{ max: today() }}
              />
              <TextField
                name="checked"
                label="Last inventory check"
                type="date"
                defaultValue={editing?.checked || today()}
                slotProps={{ inputLabel: { shrink: true } }}
                inputProps={{ max: today() }}
              />
              <div className="span-2 form-tags">
                <label>Season & trip tags</label>
                <div>
                  {tags.map((t) => (
                    <label key={t}>
                      <Checkbox
                        size="small"
                        name="tags"
                        value={t}
                        defaultChecked={editing?.tags.includes(t)}
                      />
                      {t}
                    </label>
                  ))}
                </div>
              </div>
              <TextField
                name="notes"
                label="Repair notes & comments"
                multiline
                rows={3}
                defaultValue={editing?.notes || ""}
                className="span-2"
              />
            </div>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDialog(null)}>Cancel</Button>
            <Button type="submit" variant="contained">
              {editId
                ? "Save changes"
                : quantity > 1
                  ? `Add ${quantity} items`
                  : "Add equipment"}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <Dialog
        open={!!detail}
        onClose={() => {
          setDetailId(null);
          setNote("");
        }}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          Equipment details
          <IconButton
            className="dialog-close"
            aria-label="Close equipment details"
            onClick={() => setDetailId(null)}
          >
            <X size={19} />
          </IconButton>
        </DialogTitle>
        {detail ? (
          <>
            <DialogContent>
              <div className="detail-heading">
                <GearIcon category={detail.category} />
                <div>
                  <h2>{detail.name}</h2>
                  <p>
                    {detail.id} · {detail.category}
                  </p>
                </div>
              </div>
              <StatusBadge status={detail.status} />
              <p className="detail-description">{detail.description}</p>
              <div className="detail-grid">
                <div>
                  <small>Assigned to</small>
                  <strong>{detail.section}</strong>
                </div>
                <div>
                  <small>Replacement cost</small>
                  <strong>{money(detail.cost)} CAD</strong>
                </div>
                <div>
                  <small>Purchased</small>
                  <strong>{dateLabel(detail.purchased)}</strong>
                </div>
                <div>
                  <small>Last inventory check</small>
                  <strong>{dateLabel(detail.checked)}</strong>
                </div>
                {detail.borrower ? (
                  <>
                    <div>
                      <small>Checked out by</small>
                      <strong>{detail.borrower}</strong>
                    </div>
                    <div>
                      <small>Expected return</small>
                      <strong>{dateLabel(detail.due || "")}</strong>
                    </div>
                  </>
                ) : null}
              </div>
              <div className="detail-tags">
                {detail.tags.map((t) => (
                  <Chip size="small" key={t} label={t} variant="outlined" />
                ))}
              </div>
              <div className="qr-detail">
                <QRCodeSVG
                  value={`${typeof window !== "undefined" ? window.location.origin : ""}/?item=${encodeURIComponent(detail.id)}`}
                  size={105}
                  marginSize={2}
                />
                <div>
                  <strong>{detail.id}</strong>
                  <p>Scan to open this equipment record.</p>
                  <Button
                    size="small"
                    startIcon={<Printer size={14} />}
                    onClick={() => {
                      setSelected([detail.id]);
                      setQuery("");
                      setStatusFilter("All statuses");
                      setSectionFilter("All sections");
                      setCategoryFilter("All categories");
                      setTagFilter([]);
                      setView("All equipment");
                      print("labels");
                    }}
                  >
                    Print QR label
                  </Button>
                </div>
              </div>
              <div className="notes-box">
                <h3>
                  <Wrench size={16} /> Repair notes & comments
                </h3>
                <p>
                  {detail.notes ||
                    "No repairs or comments recorded. Ready for a fresh adventure."}
                </p>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!note.trim()) return;
                  setEquipment((old) =>
                    old.map((item) =>
                      item.id === detail.id
                        ? {
                            ...item,
                            notes: `${item.notes ? item.notes + "\n\n" : ""}${today()} · Equipment team: ${note.trim()}`,
                          }
                        : item,
                    ),
                  );
                  log(detail.name, "Comment added");
                  setNote("");
                  setToast("Comment saved");
                }}
              >
                <TextField
                  fullWidth
                  label="Add a comment"
                  multiline
                  minRows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
                <Button type="submit" size="small" disabled={!note.trim()}>
                  Save comment
                </Button>
              </form>
              <button
                className="inventory-check-button"
                onClick={() => {
                  setEquipment((old) =>
                    old.map((e) =>
                      e.id === detail.id ? { ...e, checked: today() } : e,
                    ),
                  );
                  log(detail.name, "Inventory checked");
                  setToast("Inventory check recorded for today");
                }}
              >
                <CheckCheck size={16} /> Mark inventory checked today
              </button>
            </DialogContent>
            <DialogActions className="detail-actions">
              <Button
                onClick={() => {
                  setEditId(detail.id);
                  setFormError("");
                  setDetailId(null);
                  setDialog("equipment");
                }}
              >
                Edit equipment
              </Button>
              {detail.status === "Needs repair" ? (
                <Button
                  variant="contained"
                  onClick={() => {
                    setEquipment((old) =>
                      old.map((e) =>
                        e.id === detail.id
                          ? {
                              ...e,
                              status: "Available",
                              checked: today(),
                              notes: `${e.notes}\n\n${today()} · Equipment team: Repair completed.`,
                            }
                          : e,
                      ),
                    );
                    log(detail.name, "Repair completed");
                    setToast("Repair completed. Equipment is available.");
                  }}
                  startIcon={<Check size={16} />}
                >
                  Mark repaired
                </Button>
              ) : detail.status === "Available" ? (
                <Button
                  variant="contained"
                  onClick={() => startTransaction("checkout", detail.id)}
                >
                  Check out
                </Button>
              ) : detail.status === "Checked out" ? (
                <Button
                  variant="contained"
                  onClick={() => startTransaction("checkin", detail.id)}
                >
                  Check in
                </Button>
              ) : null}
            </DialogActions>
          </>
        ) : null}
      </Dialog>

      <Dialog
        open={dialog === "bulk-checkout"}
        onClose={() => setDialog(null)}
        fullWidth
        maxWidth="sm"
      >
        <form onSubmit={saveBulkCheckout}>
          <DialogTitle>
            Check out {bulkItems.length} selected{" "}
            {bulkItems.length === 1 ? "item" : "items"}
            <IconButton
              className="dialog-close"
              aria-label="Close bulk checkout"
              onClick={() => setDialog(null)}
            >
              <X size={19} />
            </IconButton>
          </DialogTitle>
          <DialogContent>
            <p className="dialog-intro">
              Review the exact pieces going on this trip. The borrower, return
              date, and trip notes will be recorded on every item.
            </p>
            {formError ? (
              <Alert severity="error" sx={{ mb: 2 }}>
                {formError}
              </Alert>
            ) : null}
            {bulkBlocked.length ? (
              <Alert severity="error" sx={{ mb: 2 }}>
                Some selected equipment is unavailable. Nothing will be checked
                out until all selected items are available.
              </Alert>
            ) : null}
            <ul className="bulk-item-list" aria-label="Items to check out">
              {bulkItems.map((e) => (
                <li key={e.id}>
                  <GearIcon category={e.category} />
                  <div>
                    <strong>{e.name}</strong>
                    <small>
                      {e.id} · {e.section}
                    </small>
                  </div>
                  <StatusBadge status={e.status} />
                </li>
              ))}
            </ul>
            <div className="form-grid">
              <TextField
                name="person"
                label="Borrower / leader name"
                required
                className="span-2"
                inputProps={{ maxLength: 100 }}
              />
              <TextField
                name="due"
                label="Expected return date"
                type="date"
                required
                defaultValue={today()}
                inputProps={{ min: today() }}
                slotProps={{ inputLabel: { shrink: true } }}
                className="span-2"
              />
              <TextField
                name="notes"
                label="Trip / notes (optional)"
                multiline
                rows={2}
                className="span-2"
              />
            </div>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDialog(null)}>Cancel</Button>
            <Button
              variant="contained"
              type="submit"
              disabled={!bulkItems.length || bulkBlocked.length > 0}
            >
              Confirm check out {bulkItems.length}{" "}
              {bulkItems.length === 1 ? "item" : "items"}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <Dialog
        open={dialog === "checkout" || dialog === "checkin"}
        onClose={() => setDialog(null)}
        fullWidth
        maxWidth="sm"
      >
        <form onSubmit={saveTransaction}>
          <DialogTitle>
            {dialog === "checkout"
              ? "Check out equipment"
              : "Check in equipment"}
            <IconButton
              className="dialog-close"
              aria-label="Close"
              onClick={() => setDialog(null)}
            >
              <X size={19} />
            </IconButton>
          </DialogTitle>
          <DialogContent>
            <p className="dialog-intro">
              {dialog === "checkout"
                ? "Good adventures start with ready gear. Let’s record who’s taking it out."
                : "Welcome back! Check the condition before putting equipment away."}
            </p>
            <div className="form-grid">
              <FormControl fullWidth size="small" className="span-2" required>
                <InputLabel id="item-label">Equipment</InputLabel>
                <Select
                  labelId="item-label"
                  name="item"
                  value={transactionId}
                  label="Equipment"
                  onChange={(e) => setTransactionId(e.target.value)}
                >
                  {equipment
                    .filter(
                      (e) =>
                        e.status ===
                        (dialog === "checkout" ? "Available" : "Checked out"),
                    )
                    .map((e) => (
                      <MenuItem key={e.id} value={e.id}>
                        {e.id} · {e.name}
                      </MenuItem>
                    ))}
                </Select>
              </FormControl>
              {!equipment.some(
                (e) =>
                  e.status ===
                  (dialog === "checkout" ? "Available" : "Checked out"),
              ) ? (
                <Alert severity="info" className="span-2">
                  No equipment is eligible for this action.
                </Alert>
              ) : null}
              <TextField
                required
                name="person"
                label={
                  dialog === "checkout"
                    ? "Borrower / leader name"
                    : "Returned by"
                }
                className="span-2"
                inputProps={{ maxLength: 100 }}
              />
              {dialog === "checkout" ? (
                <TextField
                  required
                  name="due"
                  label="Expected return date"
                  type="date"
                  defaultValue={today()}
                  inputProps={{ min: today() }}
                  slotProps={{ inputLabel: { shrink: true } }}
                  className="span-2"
                />
              ) : (
                <FormControlLabel
                  className="span-2"
                  control={<Switch name="repair" color="warning" />}
                  label="This equipment needs repair"
                />
              )}
              <TextField
                name="notes"
                label={
                  dialog === "checkout"
                    ? "Trip / notes (optional)"
                    : "Condition / repair notes"
                }
                multiline
                rows={3}
                className="span-2"
              />
            </div>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDialog(null)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={!transactionId}>
              {dialog === "checkout" ? "Confirm check out" : "Confirm check in"}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <Dialog
        open={dialog === "lookup"}
        onClose={() => setDialog(null)}
        fullWidth
        maxWidth="xs"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            let id = scanValue.trim().toUpperCase();
            try {
              const u = new URL(scanValue);
              id = (u.searchParams.get("item") || "").toUpperCase();
            } catch {}
            const found = equipment.find(
              (item) => item.id === resolveInventoryId(id, idAliases),
            );
            if (found) {
              setDialog(null);
              setDetailId(found.id);
              setScanValue("");
            } else
              setToast(
                "No equipment matches that inventory number or QR link.",
              );
          }}
        >
          <DialogTitle>Find your equipment</DialogTitle>
          <DialogContent>
            <p className="dialog-intro">
              Enter an inventory number, or paste the link from a scanned QR
              label. You can also scan labels with your phone’s camera to open
              an item directly.
            </p>
            <TextField
              autoFocus
              required
              fullWidth
              label="Inventory number or QR link"
              placeholder="KB-0001"
              value={scanValue}
              onChange={(e) => setScanValue(e.target.value)}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDialog(null)}>Cancel</Button>
            <Button
              type="submit"
              variant="contained"
              startIcon={<Search size={15} />}
            >
              Find equipment
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <Dialog
        open={
          dialog === "help" ||
          dialog === "settings" ||
          dialog === "notifications"
        }
        onClose={() => setDialog(null)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          {dialog === "help"
            ? "A field guide to Scout Supply"
            : dialog === "settings"
              ? "Workspace settings"
              : "Recent activity"}
          <IconButton
            className="dialog-close"
            aria-label="Close"
            onClick={() => setDialog(null)}
          >
            <X size={19} />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          {dialog === "help" ? (
            <div className="help-content">
              <h3>Keep your gear adventure-ready</h3>
              <p>
                <strong>1. Add your equipment.</strong> Record a unique
                inventory number, description, section, replacement cost, and
                season or trip tags.
              </p>
              <p>
                <strong>2. Label it.</strong> Open an equipment record to print
                its QR label. Scan with your phone to return to its record.
              </p>
              <p>
                <strong>3. Track each trip.</strong> Use Check in / out to
                record borrowers and return dates. Flag repairs when gear comes
                home.
              </p>
              <p>
                <strong>4. Pack with purpose.</strong> Pick tags in Packing
                lists, select your equipment, and print a checklist or a sheet
                of QR labels.
              </p>
              <Alert severity="info">
                This workspace saves to this browser. Use Settings to download a
                backup or move your inventory to another browser.
              </Alert>
            </div>
          ) : dialog === "settings" ? (
            <div className="help-content">
              <h3>Scouts Canada · Equipment hub</h3>
              <p>
                Inventory currency: Canadian dollars (CAD)
                <br />
                Storage: this browser on this device
              </p>
              <Alert severity="info" sx={{ mb: 3 }}>
                This version is a local workspace. Inventory is not synchronized
                between devices or leaders.
              </Alert>
              <Button
                variant="outlined"
                startIcon={<Download size={16} />}
                onClick={exportData}
              >
                Download inventory backup
              </Button>
              <div className="import-area">
                <strong>Restore a backup</strong>
                <p>
                  Restoring replaces this browser’s equipment and activity with
                  the contents of your backup.
                </p>
                <Button component="label" variant="outlined">
                  Choose backup file
                  <input
                    type="file"
                    hidden
                    accept="application/json"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const data: unknown = JSON.parse(await file.text());
                        if (!isStoredData(data))
                          throw new Error("Invalid backup");
                        if (
                          !window.confirm(
                            `Replace this workspace with ${data.equipment.length} items from ${file.name}?`,
                          )
                        )
                          return;
                        const migrated = migrateInventoryNumbers(
                          data.equipment,
                          data.idAliases,
                        );
                        setEquipment(migrated.equipment);
                        setIdAliases(migrated.aliases);
                        setActivity(data.activity);
                        setStorageError(false);
                        setSelected([]);
                        setToast("Inventory restored successfully");
                      } catch {
                        setToast(
                          "This file is not a valid Scout Supply backup.",
                        );
                      }
                      e.target.value = "";
                    }}
                  />
                </Button>
              </div>
            </div>
          ) : (
            <div className="notification-list">
              {activity.map((a) => (
                <div className="notification-row" key={a.id}>
                  <span className="activity-icon mint">
                    <Clock3 size={16} />
                  </span>
                  <div>
                    <strong>{a.item}</strong>
                    <p>
                      {a.action} · {a.person}
                    </p>
                    <small>{dateLabel(a.date)}</small>
                  </div>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(null)}>Done</Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={!!toast}
        autoHideDuration={4500}
        onClose={() => setToast("")}
        message={toast}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        action={
          <IconButton
            color="inherit"
            aria-label="Dismiss notification"
            onClick={() => setToast("")}
          >
            <X size={16} />
          </IconButton>
        }
      />
      <div className="print-area">
        <div className="print-header">
          <div>
            <h1>Scout Supply</h1>
            <p>
              Scouts Canada ·{" "}
              {printMode === "labels"
                ? "Equipment labels"
                : "Equipment packing list"}
            </p>
          </div>
          <span>{dateLabel(today())}</span>
        </div>
        {printMode === "labels" ? (
          <div className="print-labels">
            {printItems.map((e) => (
              <div className="print-label" key={e.id}>
                <QRCodeSVG
                  value={`${typeof window !== "undefined" ? window.location.origin : ""}/?item=${encodeURIComponent(e.id)}`}
                  size={100}
                  marginSize={2}
                />
                <strong>{e.id}</strong>
                <span>{e.name}</span>
                <small>{e.section} · Scouts Canada</small>
              </div>
            ))}
          </div>
        ) : (
          <>
            <p>
              {printItems.length} items
              {tagFilter.length ? ` · Tags: ${tagFilter.join(", ")}` : ""}
              {sectionFilter !== "All sections" ? ` · ${sectionFilter}` : ""}
            </p>
            <table>
              <thead>
                <tr>
                  <th>Pack</th>
                  <th>Equipment / inventory no.</th>
                  <th>Status</th>
                  <th>Section</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {printItems.map((e) => (
                  <tr key={e.id}>
                    <td>□</td>
                    <td>
                      <strong>{e.name}</strong>
                      <br />
                      {e.id}
                    </td>
                    <td>{e.status}</td>
                    <td>{e.section}</td>
                    <td>{e.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="print-signoff">
              Prepared by: ____________________ &nbsp;&nbsp; Trip / date:
              ____________________
            </p>
          </>
        )}
      </div>
    </ThemeProvider>
  );
}
