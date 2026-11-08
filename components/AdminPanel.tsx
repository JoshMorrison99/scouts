"use client";
import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from "@mui/material";
import {
  getSupabase,
  friendlyError,
  type Profile,
  type MemberRole,
} from "@/lib/supabase";
import { parseInventorySnapshot } from "@/lib/legacy";
import { useWorkspace } from "./WorkspaceProvider";

function MemberRow({
  member,
  onSave,
  busy,
}: {
  member: Profile;
  onSave: (id: string, role: MemberRole) => Promise<void>;
  busy: boolean;
}) {
  const [role, setRole] = useState<MemberRole>(member.role);
  useEffect(() => setRole(member.role), [member.role]);
  return (
    <li className="admin-member">
      <div>
        <strong>{member.name}</strong>
        <small>{member.email}</small>
        <span className="count-chip">{member.role}</span>
      </div>
      <div className="admin-role">
        <FormControl size="small">
          <InputLabel id={`role-${member.id}`}>
            Role for {member.email}
          </InputLabel>
          <Select
            labelId={`role-${member.id}`}
            label={`Role for ${member.email}`}
            value={role}
            onChange={(e) => setRole(e.target.value as MemberRole)}
          >
            {(["pending", "member", "admin", "disabled"] as const).map((r) => (
              <MenuItem key={r} value={r}>
                {r}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <Button
          size="small"
          disabled={busy || role === member.role}
          onClick={() => void onSave(member.id, role)}
        >
          Save role
        </Button>
      </div>
    </li>
  );
}
export default function AdminPanel() {
  const { busy, mutate, equipment } = useWorkspace();
  const [members, setMembers] = useState<Profile[]>([]),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [candidate, setCandidate] = useState<ReturnType<
    typeof parseInventorySnapshot
  > | null>(null);
  const [hasLocal, setHasLocal] = useState(false),
    [loading, setLoading] = useState(true);
  const loadMembers = useCallback(async () => {
    setLoading(true);
    const { data, error } = await getSupabase()
      .from("profiles")
      .select("*")
      .order("created_at");
    if (error) setError(friendlyError(error));
    else setMembers(data as Profile[]);
    setLoading(false);
  }, []);
  useEffect(() => {
    void loadMembers();
    setHasLocal(!!localStorage.getItem("scout-supply-v1"));
  }, [loadMembers]);
  async function changeRole(id: string, role: MemberRole) {
    setError("");
    if (await mutate("set_role", { userId: id, role })) {
      setNotice("User access updated.");
      await loadMembers();
    }
  }
  function review(raw: string) {
    setError("");
    setNotice("");
    try {
      const data = parseInventorySnapshot(raw);
      setCandidate(data);
    } catch (e) {
      setError(friendlyError(e));
    }
  }
  const conflicts =
    candidate?.items.filter((item) =>
      equipment.some(
        (e) =>
          e.id === item.id || e.name.toLowerCase() === item.name.toLowerCase(),
      ),
    ) || [];
  return (
    <div className="admin-panel">
      <h3>Administration</h3>
      <p>
        New Google signups start as pending. Approve trusted leaders as members,
        or grant admin access to equipment managers. Disable an account to
        immediately block database access.
      </p>
      {error ? (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      ) : null}
      {notice ? (
        <Alert severity="success" sx={{ mb: 2 }}>
          {notice}
        </Alert>
      ) : null}
      <div className="admin-section-heading">
        <h4>Member access</h4>
        <Button
          size="small"
          disabled={loading}
          onClick={() => void loadMembers()}
        >
          Refresh members
        </Button>
      </div>
      {loading ? (
        <p>Loading accounts…</p>
      ) : !members.length ? (
        <p>No accounts have registered yet.</p>
      ) : (
        <ul className="admin-member-list">
          {members.map((m) => (
            <MemberRow key={m.id} member={m} busy={busy} onSave={changeRole} />
          ))}
        </ul>
      )}
      <div className="import-area">
        <h4>Import equipment</h4>
        <p>
          Imports add records to the shared database. Existing records are never
          overwritten. Use a snapshot from this hub; older SC numbers are
          converted to KB numbers.
        </p>
        <Button component="label" variant="outlined" disabled={busy}>
          Choose inventory file
          <input
            type="file"
            hidden
            accept="application/json"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              if (file.size > 5 * 1024 * 1024) {
                setError("Choose a file smaller than 5 MB.");
                return;
              }
              review(await file.text());
              e.target.value = "";
            }}
          />
        </Button>
        {hasLocal ? (
          <Button
            disabled={busy}
            onClick={() =>
              review(localStorage.getItem("scout-supply-v1") || "")
            }
          >
            Review this browser’s old inventory
          </Button>
        ) : null}
        {candidate ? (
          <div className="import-review">
            <strong>{candidate.items.length} items ready for review</strong>
            <p>
              {candidate.items
                .slice(0, 5)
                .map((e) => `${e.id}: ${e.name}`)
                .join(" · ")}
              {candidate.items.length > 5 ? " …" : ""}
            </p>
            {conflicts.length ? (
              <Alert severity="warning">
                {conflicts.length} items use an existing inventory number or
                name. No items will be imported. Resolve these duplicates in the
                file before importing.
              </Alert>
            ) : null}
            <Button
              variant="contained"
              disabled={busy || !candidate.items.length || conflicts.length > 0}
              onClick={async () => {
                if (await mutate("import_inventory", candidate)) {
                  setCandidate(null);
                  setNotice("Equipment imported into shared inventory.");
                }
              }}
            >
              Import {candidate.items.length} items
            </Button>
            <Button onClick={() => setCandidate(null)}>Cancel import</Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
