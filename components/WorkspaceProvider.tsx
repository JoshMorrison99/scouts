"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Session } from "@supabase/supabase-js";
import {
  Alert,
  Button,
  CircularProgress,
  IconButton,
  Tooltip,
} from "@mui/material";
import { TreePine, LogOut, RefreshCw, ShieldCheck, Users } from "lucide-react";
import { getSupabase, friendlyError, type Profile } from "@/lib/supabase";
import type { Equipment, Activity } from "@/lib/inventory";

type Workspace = {
  profile: Profile;
  equipment: Equipment[];
  discardedEquipment: Equipment[];
  nextInventoryId: string | null;
  activity: Activity[];
  idAliases: Record<string, string>;
  busy: boolean;
  error: string;
  refresh: () => Promise<void>;
  mutate: (
    action: string,
    payload: Record<string, unknown>,
  ) => Promise<boolean>;
  signOut: () => Promise<void>;
};
const Context = createContext<Workspace | null>(null);
export function useWorkspace() {
  const context = useContext(Context);
  if (!context) throw new Error("Workspace provider is required");
  return context;
}

async function readAll(table: string) {
  const rows: Record<string, unknown>[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await getSupabase()
      .from(table)
      .select("*")
      .order(table === "equipment_aliases" ? "alias" : "id")
      .range(offset, offset + 999);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

export default function WorkspaceProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [profile, setProfile] = useState<Profile | null>(null),
    [equipment, setEquipment] = useState<Equipment[]>([]),
    [discardedEquipment, setDiscardedEquipment] = useState<Equipment[]>([]),
    [nextInventoryId, setNextInventoryId] = useState<string | null>(null),
    [activity, setActivity] = useState<Activity[]>([]),
    [idAliases, setIdAliases] = useState<Record<string, string>>({});
  const refreshing = useRef(false),
    mutationLock = useRef(false),
    generation = useRef(0);
  const retryRequest = useRef<{
    action: string;
    serialized: string;
    id: string;
  } | null>(null);
  useEffect(() => {
    const supabase = getSupabase();
    let active = true;
    const params = new URLSearchParams(window.location.search);
    if (params.has("error_description"))
      setError(
        params.get("error_description") || "Google sign-in was not completed.",
      );
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, next) => {
      if (active) {
        generation.current++;
        setSession(next);
        setAuthReady(true);
        if (!next) {
          setProfile(null);
          setEquipment([]);
          setDiscardedEquipment([]);
          setNextInventoryId(null);
          setActivity([]);
          setIdAliases({});
        }
      }
    });
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setError(friendlyError(error));
      setSession(data.session);
      setAuthReady(true);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const refresh = useCallback(async () => {
    if (!session || refreshing.current) return;
    refreshing.current = true;
    const current = generation.current;
    try {
      const { data, error } = await getSupabase().rpc("qm_profile");
      if (error) throw error;
      if (current !== generation.current) return;
      const p = data as Profile;
      setProfile(p);
      if (p.role !== "admin" && p.role !== "member") {
        setEquipment([]);
        setDiscardedEquipment([]);
        setNextInventoryId(null);
        setActivity([]);
        setIdAliases({});
        setError("");
        return;
      }
      const [items, aliases, history, inventoryNumber] = await Promise.all([
        readAll("equipment"),
        readAll("equipment_aliases"),
        getSupabase()
          .from("activity")
          .select("*")
          .order("date", { ascending: false })
          .limit(100),
        p.role === "admin"
          ? getSupabase().rpc("qm_next_inventory_id")
          : Promise.resolve({ data: null, error: null }),
      ]);
      if (history.error) throw history.error;
      if (inventoryNumber.error) throw inventoryNumber.error;
      if (current !== generation.current) return;
      const records = items.map((e) => ({
        ...e,
        cost: Number(e.cost),
        checked: e.checked || "",
      })) as Equipment[];
      setEquipment(records.filter((e) => !e.discarded_at));
      setDiscardedEquipment(records.filter((e) => !!e.discarded_at));
      setNextInventoryId(inventoryNumber.data as string | null);
      setActivity(history.data as Activity[]);
      setIdAliases(
        Object.fromEntries(
          aliases.map((a) => [String(a.alias), String(a.equipment_id)]),
        ),
      );
      setError("");
    } catch (e) {
      if (current === generation.current) setError(friendlyError(e));
    } finally {
      refreshing.current = false;
      if (current === generation.current) setLoading(false);
    }
  }, [session]);
  useEffect(() => {
    if (session) {
      setLoading(true);
      void refresh();
    } else if (authReady) setLoading(false);
  }, [session, authReady, refresh]);
  useEffect(() => {
    if (!session) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 30000);
    const focus = () => void refresh();
    window.addEventListener("focus", focus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", focus);
    };
  }, [session, refresh]);
  const mutate = useCallback(
    async (action: string, payload: Record<string, unknown>) => {
      if (mutationLock.current) return false;
      mutationLock.current = true;
      setBusy(true);
      setError("");
      const serialized = JSON.stringify(payload);
      const previous = retryRequest.current;
      const id =
        previous?.action === action && previous.serialized === serialized
          ? previous.id
          : crypto.randomUUID();
      retryRequest.current = { action, serialized, id };
      try {
        const { error } = await getSupabase().rpc("qm_mutate", {
          p_action: action,
          p_payload: payload,
          p_request_id: id,
        });
        if (error) throw error;
        retryRequest.current = null;
        await refresh();
        return true;
      } catch (e) {
        setError(friendlyError(e));
        await refresh();
        setError(friendlyError(e));
        return false;
      } finally {
        mutationLock.current = false;
        setBusy(false);
      }
    },
    [refresh],
  );
  const signOut = async () => {
    const { error } = await getSupabase().auth.signOut();
    if (error) setError(friendlyError(error));
  };
  async function signIn() {
    setBusy(true);
    setError("");
    try {
      const item = new URLSearchParams(window.location.search).get("item");
      if (item) sessionStorage.setItem("qm-return-item", item);
      const { error } = await getSupabase().auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: window.location.origin + "/",
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) throw error;
    } catch (e) {
      setError(friendlyError(e));
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!session || !profile) return;
    const url = new URL(window.location.href);
    const item = sessionStorage.getItem("qm-return-item");
    if (item) {
      url.searchParams.set("item", item);
      sessionStorage.removeItem("qm-return-item");
    }
    url.searchParams.delete("code");
    url.searchParams.delete("error");
    url.searchParams.delete("error_description");
    window.history.replaceState(null, "", url.pathname + url.search);
  }, [session, profile]);
  if (!authReady || loading)
    return (
      <div className="auth-shell">
        <CircularProgress size={28} />
        <p>Opening the Quartermaster Hub…</p>
      </div>
    );
  if (!session || !profile || !["admin", "member"].includes(profile.role))
    return (
      <div className="auth-shell">
        <section className="auth-card">
          <div className="auth-brand">
            <TreePine size={28} />
            <span>1st Kempenfelt Bay</span>
          </div>
          <span className="eyebrow">SCOUTING GROUP</span>
          <h1>Quartermaster Hub</h1>
          <p>
            {!session
              ? "Your group’s gear, ready for the next adventure. Sign in or create your account with Google."
              : profile?.role === "disabled"
                ? "Your access to this group has been disabled. Contact a group administrator."
                : profile?.role === "pending"
                  ? "Your account is ready. A group administrator needs to approve access before you can view inventory."
                  : "Your account could not be loaded. Try refreshing or sign out and sign in again."}
          </p>
          {error ? (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          ) : null}
          {!session ? (
            <Button
              fullWidth
              variant="contained"
              disabled={busy}
              onClick={() => void signIn()}
              sx={{ background: "#254c3d", py: 1.4, textTransform: "none" }}
            >
              Continue with Google
            </Button>
          ) : (
            <>
              <p className="auth-email">{session.user.email}</p>
              <Button
                startIcon={<RefreshCw size={16} />}
                onClick={() => void refresh()}
                disabled={busy}
              >
                Check access again
              </Button>
              <Button onClick={() => void signOut()}>Sign out</Button>
            </>
          )}
          <div className="auth-note">
            <ShieldCheck size={16} />
            <span>Group inventory is available to approved members only.</span>
          </div>
        </section>
      </div>
    );
  return (
    <Context.Provider
      value={{
        profile,
        equipment,
        discardedEquipment,
        nextInventoryId,
        activity,
        idAliases,
        busy,
        error,
        refresh,
        mutate,
        signOut,
      }}
    >
      {children}
    </Context.Provider>
  );
}
