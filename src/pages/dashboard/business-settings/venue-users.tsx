import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Activity,
  CalendarDays,
  Check,
  ChefHat,
  Clock3,
  Crown,
  Eye,
  EyeOff,
  Filter,
  HeartPulse,
  LayoutGrid,
  List,
  Loader2,
  Lock,
  Martini,
  Monitor,
  MoreHorizontal,
  Pencil,
  Plus,
  Power,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  UserRound,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Switch } from "@/components/ui/switch.tsx";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog.tsx";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select.tsx";
import { cn } from "@/lib/utils.ts";
import { supabase } from "@/lib/supabase.ts";
import { getDataCache, hashString, saveDataCache } from "@/lib/local-db.ts";
import { dashboardDateLocale } from "@/lib/dashboard-i18n.ts";
import { createStaff, deleteStaff, updateStaff } from "@/lib/supabase-pos/staff-ops.ts";
import {
  PRIMARY_STAFF_ROLES,
  ROLE_PERMISSION_TEMPLATES,
  STAFF_PERMISSION_KEYS,
  getRolePermissionOverrides,
  isFullAccessStaffRole,
  loadRolePermissionOverrides,
  permissionsForRole,
  rolePermissionOverridesCacheKey,
  setRolePermissionOverride,
  type StaffPermissionKey,
  type StaffPermissions,
} from "@/lib/staff-permissions.ts";
import type { StaffRole } from "@/pages/pos/_lib/types.ts";
import {
  STAFF_PIN_MAX_LEN,
  STAFF_PIN_MIN_LEN,
  isValidStaffPinLength,
  sanitizeStaffPinInput,
} from "@/pages/pos/_lib/staff-pin.ts";
import { useDashboardLocale } from "@/pages/dashboard/_components/dashboard-locale-context.tsx";

export type VenueStaffRow = {
  id: string;
  name: string;
  role: string;
  is_active: boolean | null;
  created_at?: string | null;
  permissions?: Partial<StaffPermissions> | Record<string, unknown> | null;
};

type StaffForm = {
  id?: string;
  name: string;
  role: string;
  pin: string;
  isActive: boolean;
  permissions: StaffPermissions;
};

function permissionsFromStaffRow(row: Pick<VenueStaffRow, "role" | "permissions">): StaffPermissions {
  const base = permissionsForRole(row.role);
  const raw = row.permissions;
  if (!raw || typeof raw !== "object") return base;
  const next = { ...base };
  for (const key of STAFF_PERMISSION_KEYS) {
    if (typeof raw[key] === "boolean") next[key] = raw[key] === true;
  }
  return next;
}

const ROLE_ORDER = ["admin", "manager", "cashier", "waiter", "kitchen", "inventory", "accountant", "auditor"] as const;

const ROLE_META: Record<string, { icon: LucideIcon; className: string }> = {
  admin: { icon: Crown, className: "bg-rose-50 text-[#ef2436]" },
  manager: { icon: Shield, className: "bg-violet-50 text-violet-600" },
  cashier: { icon: Monitor, className: "bg-sky-50 text-sky-600" },
  waiter: { icon: Martini, className: "bg-amber-50 text-amber-600" },
  kitchen: { icon: ChefHat, className: "bg-indigo-50 text-indigo-600" },
  inventory: { icon: Wallet, className: "bg-orange-50 text-orange-600" },
  accountant: { icon: Wallet, className: "bg-cyan-50 text-cyan-600" },
  auditor: { icon: Shield, className: "bg-pink-50 text-pink-600" },
};

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

function StatTile({ icon, value, label, tone }: { icon: ReactNode; value: number | string; label: string; tone: string }) {
  return (
    <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200/70 bg-white p-4">
      <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-2xl", tone)}>{icon}</span>
      <div className="min-w-0">
        <p className="text-[1.5rem] font-bold leading-tight text-slate-900">{value}</p>
        <p className="truncate text-[13px] text-slate-500">{label}</p>
      </div>
    </div>
  );
}

function StatusPill({
  active,
  pending,
  activeLabel,
  pendingLabel,
  inactiveLabel,
}: {
  active: boolean;
  pending: boolean;
  activeLabel: string;
  pendingLabel: string;
  inactiveLabel: string;
}) {
  if (pending) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-[12px] font-semibold text-amber-600">
        <Clock3 className="size-3.5" />
        {pendingLabel}
      </span>
    );
  }
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold",
        active ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-500",
      )}
    >
      <span className={cn("size-1.5 rounded-full", active ? "bg-emerald-500" : "bg-slate-400")} />
      {active ? activeLabel : inactiveLabel}
    </span>
  );
}

export function VenueUsersSection({
  venueId,
  licenseKey,
  staff,
  roleLabel,
  addTick = 0,
  pane = "users",
  onPaneChange,
  onChanged,
}: {
  venueId: string;
  licenseKey: string;
  staff: VenueStaffRow[] | null;
  roleLabel: (role: string) => string;
  addTick?: number;
  pane?: "users" | "permissions";
  onPaneChange?: (pane: "users" | "permissions") => void;
  onChanged: () => Promise<void> | void;
}) {
  const { t, lang } = useDashboardLocale();
  const locale = dashboardDateLocale(lang);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive" | "pending">("all");
  const [view, setView] = useState<"list" | "grid">("list");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [lastLogin, setLastLogin] = useState<Record<string, string>>({});
  const [form, setForm] = useState<StaffForm | null>(null);
  const [editTab, setEditTab] = useState<"account" | "role" | "security" | "activity">("account");
  const [showPin, setShowPin] = useState(false);
  const [activity, setActivity] = useState<Array<{ action: string; created_at: string }> | null>(null);
  const [deleting, setDeleting] = useState<VenueStaffRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [roleMatrix, setRoleMatrix] = useState<Record<StaffRole, StaffPermissions> | null>(null);
  const [roleMatrixDirty, setRoleMatrixDirty] = useState(false);
  const [savingPerms, setSavingPerms] = useState(false);
  const setPane = (next: "users" | "permissions") => onPaneChange?.(next);

  const buildRoleMatrix = (): Record<StaffRole, StaffPermissions> => {
    const next = {} as Record<StaffRole, StaffPermissions>;
    for (const role of PRIMARY_STAFF_ROLES) {
      next[role] = permissionsForRole(role);
    }
    return next;
  };

  const openCreate = () => {
    setEditTab("account");
    setShowPin(false);
    setActivity(null);
    setForm({
      name: "",
      role: "waiter",
      pin: "",
      isActive: true,
      permissions: permissionsForRole("waiter"),
    });
  };
  const openEdit = (row: VenueStaffRow, tab: typeof editTab = "account") => {
    setEditTab(tab);
    setShowPin(false);
    setActivity(null);
    setForm({
      id: row.id,
      name: row.name,
      role: row.role,
      pin: "",
      isActive: row.is_active !== false,
      permissions: permissionsFromStaffRow(row),
    });
  };

  const openPinEdit = (row: VenueStaffRow) => {
    openEdit(row, "security");
    toast.message(t("portal.vu_pin_hidden"));
  };

  useEffect(() => {
    if (addTick > 0) {
      setPane("users");
      openCreate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addTick]);

  useEffect(() => {
    let cancelled = false;
    void supabase
      .from("pos_audit_logs")
      .select("staff_id, created_at")
      .eq("restaurant_id", venueId)
      .eq("action", "login")
      .not("staff_id", "is", null)
      .order("created_at", { ascending: false })
      .limit(200)
      .then(({ data }) => {
        if (cancelled || !data) return;
        const map: Record<string, string> = {};
        for (const row of data) {
          const id = String(row.staff_id ?? "");
          if (id && !map[id]) map[id] = String(row.created_at);
        }
        setLastLogin(map);
      });
    return () => {
      cancelled = true;
    };
  }, [venueId, staff?.length]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const cached = await getDataCache<Partial<Record<StaffRole, Partial<StaffPermissions>>>>(
          rolePermissionOverridesCacheKey(licenseKey),
        );
        if (cancelled) return;
        loadRolePermissionOverrides(cached);
        setRoleMatrix(buildRoleMatrix());
        setRoleMatrixDirty(false);
      } catch {
        if (!cancelled) {
          setRoleMatrix(buildRoleMatrix());
          setRoleMatrixDirty(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [licenseKey]);

  useEffect(() => {
    if (!form?.id) {
      setActivity(null);
      return;
    }
    let cancelled = false;
    setActivity(null);
    void supabase
      .from("pos_audit_logs")
      .select("action, created_at")
      .eq("restaurant_id", venueId)
      .eq("staff_id", form.id)
      .order("created_at", { ascending: false })
      .limit(20)
      .then(({ data }) => {
        if (!cancelled) setActivity((data as Array<{ action: string; created_at: string }> | null) ?? []);
      });
    return () => {
      cancelled = true;
    };
  }, [form?.id, venueId]);

  const rows = useMemo(() => staff ?? [], [staff]);
  const activeCount = rows.filter((s) => s.is_active !== false).length;
  const inactiveCount = rows.length - activeCount;
  const pendingCount = rows.filter((s) => s.is_active !== false && !lastLogin[s.id]).length;

  const roleCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of rows) map.set(row.role, (map.get(row.role) ?? 0) + 1);
    return ROLE_ORDER.filter((role) => map.has(role)).map((role) => ({ role, count: map.get(role) ?? 0 }));
  }, [rows]);

  const needle = query.trim().toLowerCase();
  const visible = useMemo(
    () =>
      rows.filter((row) => {
        const active = row.is_active !== false;
        const pending = active && !lastLogin[row.id];
        if (roleFilter !== "all" && row.role !== roleFilter) return false;
        if (statusFilter === "active" && (!active || pending)) return false;
        if (statusFilter === "inactive" && active) return false;
        if (statusFilter === "pending" && !pending) return false;
        if (needle && !row.name.toLowerCase().includes(needle)) return false;
        return true;
      }),
    [rows, roleFilter, statusFilter, needle, lastLogin],
  );

  const allVisibleSelected = visible.length > 0 && visible.every((row) => selected.has(row.id));

  const formatLastLogin = (iso?: string) => {
    if (!iso) return t("portal.vu_never");
    const d = new Date(iso);
    if (!Number.isFinite(d.getTime())) return t("portal.vu_never");
    const now = new Date();
    const time = d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const diff = (today.getTime() - day.getTime()) / 86_400_000;
    if (diff === 0) return t("portal.vu_today_at", { time });
    if (diff === 1) return t("portal.vu_yesterday_at", { time });
    return d.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });
  };

  const saveForm = async () => {
    if (!form) return;
    const name = form.name.trim();
    if (!name) {
      toast.error(t("portal.vu_name_required"));
      return;
    }
    if (!form.id && !isValidStaffPinLength(form.pin.length)) {
      toast.error(t("portal.vu_pin_required", { min: STAFF_PIN_MIN_LEN, max: STAFF_PIN_MAX_LEN }));
      return;
    }
    if (form.pin.length > 0 && !isValidStaffPinLength(form.pin.length)) {
      toast.error(t("portal.vu_pin_required", { min: STAFF_PIN_MIN_LEN, max: STAFF_PIN_MAX_LEN }));
      return;
    }
    setBusy(true);
    try {
      if (form.id) {
        const pinHash = form.pin.length > 0 ? await hashString(form.pin) : undefined;
        await updateStaff({
          licenseKey,
          staffId: form.id,
          name,
          role: form.role,
          pinHash,
          isActive: form.isActive,
          permissions: form.permissions,
        });
        toast.success(t("portal.vu_updated"));
      } else {
        await createStaff({
          licenseKey,
          name,
          role: form.role,
          pinHash: await hashString(form.pin),
          permissions: form.permissions,
        });
        toast.success(t("portal.vu_created"));
      }
      setForm(null);
      await onChanged();
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : t("portal.vs_save_failed"));
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (row: VenueStaffRow) => {
    try {
      await updateStaff({
        licenseKey,
        staffId: row.id,
        name: row.name,
        role: row.role,
        isActive: row.is_active === false,
        permissions: permissionsFromStaffRow(row),
      });
      toast.success(row.is_active === false ? t("portal.vu_activated") : t("portal.vu_deactivated"));
      await onChanged();
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : t("portal.vs_save_failed"));
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteStaff({ licenseKey, staffId: deleting.id });
      toast.success(t("portal.vu_deleted"));
      setDeleting(null);
      setSelected((prev) => {
        const next = new Set(prev);
        next.delete(deleting.id);
        return next;
      });
      await onChanged();
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : t("portal.vs_save_failed"));
    } finally {
      setBusy(false);
    }
  };

  const roleChip = (role: string) => {
    const meta = ROLE_META[role] ?? ROLE_META.waiter;
    return (
      <span className={cn("inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[12px] font-semibold", meta.className)}>
        <meta.icon className="size-3.5" />
        {roleLabel(role)}
      </span>
    );
  };

  const filters = [{ id: "all", label: t("portal.vu_all"), count: rows.length, icon: Users }, ...roleCounts.map((r) => ({
    id: r.role,
    label: roleLabel(r.role),
    count: r.count,
    icon: ROLE_META[r.role]?.icon ?? UserRound,
  }))];

  const permLabel = (key: StaffPermissionKey) => t(`portal.vu_perm_${key}`);

  const toggleRolePerm = (role: StaffRole, key: StaffPermissionKey) => {
    if (isFullAccessStaffRole(role)) return;
    setRoleMatrix((prev) => {
      const base = prev ?? buildRoleMatrix();
      const current = base[role] ?? { ...ROLE_PERMISSION_TEMPLATES[role] };
      return {
        ...base,
        [role]: { ...current, [key]: !current[key] },
      };
    });
    setRoleMatrixDirty(true);
  };

  const discardRolePerms = () => {
    setRoleMatrix(buildRoleMatrix());
    setRoleMatrixDirty(false);
  };

  const saveRolePerms = async () => {
    if (!roleMatrix || !roleMatrixDirty || savingPerms) return;
    setSavingPerms(true);
    try {
      for (const role of PRIMARY_STAFF_ROLES) {
        if (isFullAccessStaffRole(role)) continue;
        setRolePermissionOverride(role, roleMatrix[role]);
      }
      const overrides = getRolePermissionOverrides();
      await saveDataCache(rolePermissionOverridesCacheKey(licenseKey), overrides);

      for (const role of PRIMARY_STAFF_ROLES) {
        if (isFullAccessStaffRole(role)) continue;
        const targets = rows.filter((row) => row.role === role);
        for (const row of targets) {
          await updateStaff({
            licenseKey,
            staffId: row.id,
            name: row.name,
            role: row.role,
            isActive: row.is_active !== false,
            permissions: roleMatrix[role],
          });
        }
      }

      setRoleMatrixDirty(false);
      await onChanged();
      toast.success(t("portal.vu_perm_saved"));
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : t("portal.vs_save_failed"));
    } finally {
      setSavingPerms(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="relative flex gap-1 border-b border-slate-200/80">
        <button
          type="button"
          onClick={() => setPane("users")}
          className={cn(
            "-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-1 pb-3 pr-5 text-[13.5px] font-semibold transition-colors",
            pane === "users" ? "border-[#ef2436] text-[#ef2436]" : "border-transparent text-slate-500 hover:text-slate-800",
          )}
        >
          <Users className="size-4" strokeWidth={1.8} />
          {t("portal.vu_tab_users", { count: rows.length })}
        </button>
        <button
          type="button"
          onClick={() => setPane("permissions")}
          className={cn(
            "-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-1 pb-3 pr-5 text-[13.5px] font-semibold transition-colors",
            pane === "permissions" ? "border-[#ef2436] text-[#ef2436]" : "border-transparent text-slate-500 hover:text-slate-800",
          )}
        >
          <ShieldCheck className="size-4" strokeWidth={1.8} />
          {t("portal.vu_tab_permissions")}
        </button>
      </div>

      {pane === "permissions" ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <p className="max-w-xl text-[13px] text-slate-500">{t("portal.vu_perm_edit_hint")}</p>
            {roleMatrixDirty ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={discardRolePerms}
                  disabled={savingPerms}
                  className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-[12.5px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  {t("portal.vp_cancel")}
                </button>
                <button
                  type="button"
                  onClick={() => void saveRolePerms()}
                  disabled={savingPerms}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#ef2436] px-3 text-[12.5px] font-semibold text-white hover:bg-[#d31028] disabled:opacity-50"
                >
                  {savingPerms ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" strokeWidth={2.4} />}
                  {t("portal.vu_save_changes")}
                </button>
              </div>
            ) : null}
          </div>
          {!roleMatrix ? (
            <Skeleton className="h-64 rounded-2xl" />
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200/70">
              <table className="w-full table-fixed text-left text-[12.5px]">
                <colgroup>
                  <col className="w-[38%]" />
                  {PRIMARY_STAFF_ROLES.map((role) => (
                    <col key={role} className="w-[12.4%]" />
                  ))}
                </colgroup>
                <thead className="bg-slate-50/80 text-[11.5px] font-semibold text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">{t("portal.vu_perm_col")}</th>
                    {PRIMARY_STAFF_ROLES.map((role) => (
                      <th key={role} className="px-1 py-2.5 text-center">
                        {roleLabel(role)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {STAFF_PERMISSION_KEYS.map((key) => (
                    <tr key={key}>
                      <td className="px-3 py-2 font-medium text-slate-800">{permLabel(key)}</td>
                      {PRIMARY_STAFF_ROLES.map((role) => {
                        const on = roleMatrix[role]?.[key] === true;
                        const locked = isFullAccessStaffRole(role);
                        return (
                          <td key={role} className="px-1 py-2 text-center">
                            <button
                              type="button"
                              disabled={locked || savingPerms}
                              onClick={() => toggleRolePerm(role, key)}
                              title={
                                locked
                                  ? t("portal.vu_perm_locked")
                                  : on
                                    ? t("portal.vu_perm_turn_off")
                                    : t("portal.vu_perm_turn_on")
                              }
                              className={cn(
                                "inline-flex size-7 items-center justify-center rounded-full transition-colors",
                                on ? "bg-emerald-50 text-emerald-600" : "bg-slate-50 text-slate-300",
                                locked
                                  ? "cursor-default opacity-80"
                                  : "hover:ring-2 hover:ring-[#ef2436]/20",
                              )}
                            >
                              {on ? <Check className="size-3.5" strokeWidth={2.4} /> : <X className="size-3.5" strokeWidth={2.2} />}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatTile icon={<Users className="size-5" strokeWidth={1.7} />} value={staff ? rows.length : "—"} label={t("portal.vu_total")} tone="bg-rose-50 text-[#ef2436]" />
        <StatTile icon={<UserRound className="size-5" strokeWidth={1.7} />} value={staff ? activeCount : "—"} label={t("portal.vu_active")} tone="bg-emerald-50 text-emerald-600" />
        <StatTile icon={<Clock3 className="size-5" strokeWidth={1.7} />} value={staff ? pendingCount : "—"} label={t("portal.vu_pending")} tone="bg-amber-50 text-amber-600" />
        <StatTile icon={<UserRound className="size-5 opacity-60" strokeWidth={1.7} />} value={staff ? inactiveCount : "—"} label={t("portal.vu_inactive")} tone="bg-slate-100 text-slate-500" />
      </div>

      <div className="flex flex-wrap gap-2">
        {filters.map((chip) => {
          const active = roleFilter === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => setRoleFilter(chip.id)}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[12.5px] font-semibold transition-colors",
                active
                  ? "border-[#ef2436] bg-[#ef2436] text-white shadow-sm shadow-rose-200"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
              )}
            >
              <chip.icon className="size-3.5" />
              {chip.label} ({chip.count})
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("portal.vu_search")}
            className="h-10 rounded-xl border-slate-200 pl-9 text-[13px]"
          />
        </label>
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
          <SelectTrigger className="h-10 w-full rounded-xl border-slate-200 text-[13px] sm:w-44">
            <span className="flex items-center gap-2">
              <Filter className="size-4 text-slate-500" />
              <SelectValue />
            </span>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("portal.vu_status_all")}</SelectItem>
            <SelectItem value="active">{t("portal.vu_active")}</SelectItem>
            <SelectItem value="pending">{t("portal.vu_pending")}</SelectItem>
            <SelectItem value="inactive">{t("portal.vu_inactive")}</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex rounded-xl border border-slate-200 p-0.5">
          <button
            type="button"
            onClick={() => setView("grid")}
            aria-label={t("portal.vn_grid")}
            className={cn("flex size-9 items-center justify-center rounded-[0.65rem]", view === "grid" ? "bg-[#ef2436] text-white" : "text-slate-500 hover:bg-slate-50")}
          >
            <LayoutGrid className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => setView("list")}
            aria-label={t("portal.vn_list")}
            className={cn("flex size-9 items-center justify-center rounded-[0.65rem]", view === "list" ? "bg-[#ef2436] text-white" : "text-slate-500 hover:bg-slate-50")}
          >
            <List className="size-4" />
          </button>
        </div>
      </div>

      {!staff ? (
        <Skeleton className="h-40 rounded-2xl" />
      ) : visible.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-10 text-center text-[13px] text-slate-500">
          {rows.length === 0 ? t("portal.vd_no_team") : t("portal.vu_no_match")}
        </p>
      ) : view === "list" ? (
        <div className="overflow-x-auto rounded-2xl border border-slate-200/70">
          <table className="w-full min-w-[760px] text-left text-[13px]">
            <thead className="bg-slate-50/80 text-[12.5px] font-semibold text-slate-600">
              <tr>
                <th className="w-12 px-4 py-3">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={(e) => {
                      setSelected((prev) => {
                        const next = new Set(prev);
                        for (const row of visible) {
                          if (e.target.checked) next.add(row.id);
                          else next.delete(row.id);
                        }
                        return next;
                      });
                    }}
                    aria-label={t("portal.vu_select_all")}
                    className="size-4 rounded border-slate-300"
                  />
                </th>
                <th className="px-4 py-3">{t("portal.vu_col_user")}</th>
                <th className="px-4 py-3">{t("portal.vp_col_role")}</th>
                <th className="px-4 py-3">{t("portal.vu_col_pin")}</th>
                <th className="px-4 py-3">{t("portal.dv_col_status")}</th>
                <th className="px-4 py-3">{t("portal.vu_col_last")}</th>
                <th className="px-4 py-3 text-center">{t("portal.dv_col_actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visible.map((row) => {
                const active = row.is_active !== false;
                const pending = active && !lastLogin[row.id];
                const editing = form?.id === row.id;
                return (
                  <tr
                    key={row.id}
                    onClick={() => openEdit(row)}
                    className={cn(
                      "cursor-pointer transition-colors hover:bg-slate-50/80",
                      editing && "bg-rose-50/70",
                    )}
                  >
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selected.has(row.id)}
                        onChange={(e) => {
                          setSelected((prev) => {
                            const next = new Set(prev);
                            if (e.target.checked) next.add(row.id);
                            else next.delete(row.id);
                            return next;
                          });
                        }}
                        aria-label={row.name}
                        className="size-4 rounded border-slate-300"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <span className="flex items-center gap-3">
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[12px] font-bold text-slate-600">
                          {initials(row.name)}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-slate-900">{row.name}</span>
                          <span className="block truncate text-[11.5px] text-slate-400">{roleLabel(row.role)}</span>
                        </span>
                      </span>
                    </td>
                    <td className="px-4 py-3">{roleChip(row.role)}</td>
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => openPinEdit(row)}
                        title={t("portal.vu_pin_reveal_hint")}
                        className="rounded-lg px-1.5 py-1 tracking-[0.25em] text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
                      >
                        ••••
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill
                        active={active}
                        pending={pending}
                        activeLabel={t("portal.vu_active")}
                        pendingLabel={t("portal.vu_pending")}
                        inactiveLabel={t("portal.vu_inactive")}
                      />
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarDays className="size-3.5 text-slate-400" />
                        {formatLastLogin(lastLogin[row.id])}
                      </span>
                    </td>
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <span className="flex justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(row)}
                          aria-label={t("portal.vu_edit")}
                          className="flex size-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                        >
                          <Pencil className="size-4" />
                        </button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              aria-label={t("portal.dv_col_actions")}
                              className="flex size-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                            >
                              <MoreHorizontal className="size-4" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48 rounded-xl">
                            <DropdownMenuItem onClick={() => void toggleActive(row)}>
                              <Power className="size-4" />
                              {active ? t("portal.vu_deactivate") : t("portal.vu_activate")}
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setDeleting(row)} className="text-[#ef2436] focus:text-[#ef2436]">
                              <Trash2 className="size-4" />
                              {t("portal.vu_delete")}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((row) => {
            const active = row.is_active !== false;
            const pending = active && !lastLogin[row.id];
            return (
              <div key={row.id} className="rounded-2xl border border-slate-200/70 p-4">
                <div className="flex items-start gap-3">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[13px] font-bold text-slate-600">
                    {initials(row.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-900">{row.name}</p>
                    <div className="mt-1.5">{roleChip(row.role)}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEdit(row)}
                    className="flex size-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-50"
                    aria-label={t("portal.vu_edit")}
                  >
                    <Pencil className="size-4" />
                  </button>
                </div>
                <div className="mt-4 flex items-center justify-between gap-2 text-[12px]">
                  <StatusPill
                    active={active}
                    pending={pending}
                    activeLabel={t("portal.vu_active")}
                    pendingLabel={t("portal.vu_pending")}
                    inactiveLabel={t("portal.vu_inactive")}
                  />
                  <span className="truncate text-slate-400">{formatLastLogin(lastLogin[row.id])}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-[12px] text-slate-500">{t("portal.vu_hint")}</p>
        </>
      )}

      <Sheet open={form !== null} onOpenChange={(open) => !open && setForm(null)}>
        <SheetContent
          side="right"
          className="w-full gap-0 border-l border-slate-200/80 bg-white p-0 sm:max-w-[42rem]"
        >
          <SheetHeader className="space-y-1 border-b border-slate-100 px-6 py-5 pr-12 text-left">
            <SheetTitle className="text-[1.15rem] font-semibold tracking-tight text-slate-900">
              {form?.id ? t("portal.vu_edit") : t("portal.vu_add")}
            </SheetTitle>
            <SheetDescription className="text-[13px] text-slate-500">
              {form?.id ? t("portal.vu_edit_desc") : t("portal.vu_add_desc")}
            </SheetDescription>
          </SheetHeader>

          {form ? (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <div className="flex items-start gap-3.5 border-b border-slate-100 px-6 py-4">
                <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[15px] font-bold text-slate-600">
                  {initials(form.name || "?")}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-[15px] font-semibold text-slate-900">
                      {form.name.trim() || t("portal.vu_name")}
                    </p>
                    {roleChip(form.role)}
                  </div>
                  <p className="mt-1.5 inline-flex items-center gap-1.5 text-[12.5px] text-slate-500">
                    <CalendarDays className="size-3.5 text-slate-400" />
                    {t("portal.vu_last_login_label", {
                      value: form.id ? formatLastLogin(lastLogin[form.id]) : t("portal.vu_never"),
                    })}
                  </p>
                </div>
                <StatusPill
                  active={form.isActive}
                  pending={false}
                  activeLabel={t("portal.vu_active")}
                  pendingLabel={t("portal.vu_pending")}
                  inactiveLabel={t("portal.vu_inactive")}
                />
              </div>

              <div className="relative grid grid-cols-4 border-b border-slate-200/80 px-2 sm:px-4">
                {(
                  [
                    { id: "account", label: t("portal.vu_tab_account"), icon: UserRound },
                    { id: "role", label: t("portal.vu_tab_role"), icon: ShieldCheck },
                    { id: "security", label: t("portal.vu_tab_security"), icon: Lock },
                    { id: "activity", label: t("portal.vu_tab_activity"), icon: Clock3 },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setEditTab(tab.id)}
                    className={cn(
                      "-mb-px flex min-w-0 flex-col items-center justify-center gap-1.5 border-b-2 px-1.5 py-3.5 text-center text-[12.5px] font-semibold leading-snug transition-colors",
                      editTab === tab.id
                        ? "border-[#ef2436] text-[#ef2436]"
                        : "border-transparent text-slate-500 hover:text-slate-800",
                    )}
                  >
                    <tab.icon className="size-4 shrink-0" strokeWidth={1.9} />
                    <span className="whitespace-normal text-balance">{tab.label}</span>
                  </button>
                ))}
              </div>

              <div className="modern-scrollbar flex-1 space-y-6 overflow-y-auto px-6 py-5">
                {editTab === "account" ? (
                  <>
                    <section className="space-y-3.5">
                      <div className="flex items-center gap-2 text-[13px] font-semibold text-slate-800">
                        <UserRound className="size-4 text-slate-500" strokeWidth={1.8} />
                        {t("portal.vu_basic_info")}
                      </div>
                      <label className="block">
                        <Label className="mb-1.5 block text-[12.5px] font-medium text-slate-700">
                          {t("portal.vu_name")} <span className="text-[#ef2436]">*</span>
                        </Label>
                        <div className="relative">
                          <UserRound className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                          <Input
                            value={form.name}
                            onChange={(e) => setForm({ ...form, name: e.target.value })}
                            className="h-11 rounded-xl border-slate-200 bg-white pl-9 text-[13px] shadow-none focus-visible:border-[#ef2436]/40 focus-visible:ring-[#ef2436]/10"
                            autoFocus
                          />
                        </div>
                      </label>
                      <div>
                        <Label className="mb-1.5 block text-[12.5px] font-medium text-slate-700">
                          {t("portal.vp_col_role")} <span className="text-[#ef2436]">*</span>
                        </Label>
                        <Select
                          value={form.role}
                          onValueChange={(role) =>
                            setForm({ ...form, role, permissions: permissionsForRole(role) })
                          }
                        >
                          <SelectTrigger className="h-11 w-full rounded-xl border-slate-200 bg-white text-[13px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {ROLE_ORDER.map((role) => (
                              <SelectItem key={role} value={role}>
                                {roleLabel(role)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <p className="text-[12px] text-slate-400">{t("portal.vu_no_contact_fields")}</p>
                    </section>

                    <section className="space-y-3.5 border-t border-slate-100 pt-5">
                      <div className="flex items-center gap-2 text-[13px] font-semibold text-slate-800">
                        <Monitor className="size-4 text-slate-500" strokeWidth={1.8} />
                        {t("portal.vu_pos_access")}
                      </div>
                      <label className="block">
                        <Label className="mb-1.5 block text-[12.5px] font-medium text-slate-700">
                          {t("portal.vu_col_pin")}{" "}
                          {!form.id ? <span className="text-[#ef2436]">*</span> : null}
                        </Label>
                        <div className="relative">
                          <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                          <Input
                            type={showPin ? "text" : "password"}
                            value={form.pin}
                            onChange={(e) => setForm({ ...form, pin: sanitizeStaffPinInput(e.target.value) })}
                            maxLength={STAFF_PIN_MAX_LEN}
                            className="h-11 rounded-xl border-slate-200 bg-white pl-9 pr-11 font-mono text-[13px] tracking-wider shadow-none focus-visible:border-[#ef2436]/40 focus-visible:ring-[#ef2436]/10"
                            placeholder={form.id ? "••••" : undefined}
                          />
                          <button
                            type="button"
                            tabIndex={-1}
                            onClick={() => setShowPin((v) => !v)}
                            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 hover:bg-slate-50 hover:text-slate-700"
                            aria-label={showPin ? t("portal.vu_pin_hide") : t("portal.vu_pin_show")}
                          >
                            {showPin ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                          </button>
                        </div>
                        {form.id ? (
                          <p className="mt-1.5 text-[11.5px] text-slate-400">{t("portal.vu_pin_optional")}</p>
                        ) : null}
                      </label>
                      <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-3">
                        <span className="text-[13px] font-medium text-slate-700">{t("portal.vu_login_access")}</span>
                        <Switch
                          checked={form.isActive}
                          onCheckedChange={(checked) => setForm({ ...form, isActive: checked })}
                          className="data-[state=checked]:border-[#ef2436] data-[state=checked]:bg-[#ef2436]"
                        />
                      </label>
                    </section>

                    <section className="space-y-3 border-t border-slate-100 pt-5">
                      <div className="flex items-center gap-2 text-[13px] font-semibold text-slate-800">
                        <HeartPulse className="size-4 text-slate-500" strokeWidth={1.8} />
                        {t("portal.dv_col_status")}
                      </div>
                      <Select
                        value={form.isActive ? "active" : "inactive"}
                        onValueChange={(v) => setForm({ ...form, isActive: v === "active" })}
                      >
                        <SelectTrigger
                          className={cn(
                            "h-auto min-h-14 w-full items-start rounded-xl border px-3.5 py-3 text-left [&>svg]:mt-1",
                            form.isActive
                              ? "border-emerald-200 bg-emerald-50/70"
                              : "border-slate-200 bg-slate-50",
                          )}
                        >
                          <span className="flex flex-col gap-0.5">
                            <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-slate-900">
                              <span
                                className={cn(
                                  "size-2 rounded-full",
                                  form.isActive ? "bg-emerald-500" : "bg-slate-400",
                                )}
                              />
                              {form.isActive ? t("portal.vu_active") : t("portal.vu_inactive")}
                            </span>
                            <span className="text-[12px] font-normal text-slate-500">
                              {form.isActive ? t("portal.vu_status_active_hint") : t("portal.vu_status_inactive_hint")}
                            </span>
                          </span>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="active">{t("portal.vu_active")}</SelectItem>
                          <SelectItem value="inactive">{t("portal.vu_inactive")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </section>
                  </>
                ) : null}

                {editTab === "role" ? (
                  <section className="space-y-4">
                    <div>
                      <Label className="mb-1.5 block text-[12.5px] font-medium text-slate-700">
                        {t("portal.vp_col_role")} <span className="text-[#ef2436]">*</span>
                      </Label>
                      <Select
                        value={form.role}
                        onValueChange={(role) =>
                          setForm({
                            ...form,
                            role,
                            permissions: permissionsForRole(role),
                          })
                        }
                      >
                        <SelectTrigger className="h-11 w-full rounded-xl border-slate-200 bg-white text-[13px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ROLE_ORDER.map((role) => (
                            <SelectItem key={role} value={role}>
                              {roleLabel(role)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <p className="text-[13px] text-slate-500">{t("portal.vu_member_perm_hint")}</p>
                    <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80">
                      {STAFF_PERMISSION_KEYS.map((key) => {
                        const on = form.permissions[key] === true;
                        const locked = isFullAccessStaffRole(form.role);
                        return (
                          <li key={key} className="flex items-center justify-between gap-3 px-4 py-3 text-[13px]">
                            <span className="text-slate-800">{permLabel(key)}</span>
                            <button
                              type="button"
                              disabled={locked || busy}
                              onClick={() =>
                                setForm({
                                  ...form,
                                  permissions: { ...form.permissions, [key]: !on },
                                })
                              }
                              title={
                                locked
                                  ? t("portal.vu_perm_locked")
                                  : on
                                    ? t("portal.vu_perm_turn_off")
                                    : t("portal.vu_perm_turn_on")
                              }
                              className={cn(
                                "inline-flex size-7 items-center justify-center rounded-full transition-colors",
                                on ? "bg-emerald-50 text-emerald-600" : "bg-slate-50 text-slate-300",
                                locked ? "cursor-default opacity-80" : "hover:ring-2 hover:ring-[#ef2436]/20",
                              )}
                            >
                              {on ? <Check className="size-3.5" strokeWidth={2.4} /> : <X className="size-3.5" strokeWidth={2.2} />}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ) : null}

                {editTab === "security" ? (
                  <section className="space-y-4">
                    <label className="block">
                      <Label className="mb-1.5 block text-[12.5px] font-medium text-slate-700">
                        {form.id ? t("portal.vu_pin_optional") : t("portal.vu_col_pin")}
                      </Label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                        <Input
                          type={showPin ? "text" : "password"}
                          value={form.pin}
                          onChange={(e) => setForm({ ...form, pin: sanitizeStaffPinInput(e.target.value) })}
                          maxLength={STAFF_PIN_MAX_LEN}
                          className="h-11 rounded-xl border-slate-200 bg-white pl-9 pr-11 font-mono text-[13px] tracking-wider"
                          placeholder={form.id ? "••••" : undefined}
                        />
                        <button
                          type="button"
                          tabIndex={-1}
                          onClick={() => setShowPin((v) => !v)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 hover:bg-slate-50"
                        >
                          {showPin ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                        </button>
                      </div>
                    </label>
                    <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-3">
                      <span className="text-[13px] font-medium text-slate-700">{t("portal.vu_login_access")}</span>
                      <Switch
                        checked={form.isActive}
                        onCheckedChange={(checked) => setForm({ ...form, isActive: checked })}
                        className="data-[state=checked]:border-[#ef2436] data-[state=checked]:bg-[#ef2436]"
                      />
                    </label>
                    <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-[12px] text-slate-500">{t("portal.vu_hint")}</p>
                  </section>
                ) : null}

                {editTab === "activity" ? (
                  <section className="space-y-3">
                    <div className="flex items-center gap-2 text-[13px] font-semibold text-slate-800">
                      <Activity className="size-4 text-slate-500" strokeWidth={1.8} />
                      {t("portal.vu_tab_activity")}
                    </div>
                    {!form.id ? (
                      <p className="text-[13px] text-slate-500">{t("portal.vu_activity_new")}</p>
                    ) : activity === null ? (
                      <Skeleton className="h-28 rounded-2xl" />
                    ) : activity.length === 0 ? (
                      <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-8 text-center text-[13px] text-slate-500">
                        {t("portal.vu_activity_empty")}
                      </p>
                    ) : (
                      <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80">
                        {activity.map((row, i) => (
                          <li key={`${row.created_at}-${i}`} className="flex items-center justify-between gap-3 px-4 py-3 text-[13px]">
                            <span className="font-medium text-slate-800">{row.action.replaceAll("_", " ")}</span>
                            <span className="shrink-0 text-slate-400">
                              {new Date(row.created_at).toLocaleString(locale, {
                                dateStyle: "medium",
                                timeStyle: "short",
                              })}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                ) : null}
              </div>
            </div>
          ) : null}

          <SheetFooter className="mt-auto flex-row justify-end gap-2 border-t border-slate-100 px-6 py-4 sm:flex-row sm:space-x-0">
            <button
              type="button"
              onClick={() => setForm(null)}
              className="h-10 rounded-xl border border-slate-200 bg-white px-4 text-[13px] font-semibold text-slate-700 hover:bg-slate-50"
            >
              {t("portal.vp_cancel")}
            </button>
            <button
              type="button"
              onClick={() => void saveForm()}
              disabled={busy}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#ef2436] px-4 text-[13px] font-semibold text-white hover:bg-[#d31028] disabled:opacity-50"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" strokeWidth={2.4} />}
              {t("portal.vu_save_changes")}
            </button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("portal.vu_delete_title", { name: deleting?.name ?? "" })}</AlertDialogTitle>
            <AlertDialogDescription>{t("portal.vu_delete_desc")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">{t("portal.vp_cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                void confirmDelete();
              }}
              disabled={busy}
              className="rounded-xl bg-[#ef2436] hover:bg-[#d31028]"
            >
              {t("portal.vu_delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    </div>
  );
}

export function VenueUsersAddButton({ onClick }: { onClick: () => void }) {
  const { t } = useDashboardLocale();
  return (
    <button
      type="button"
      onClick={onClick}
      className="ml-auto inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-[#ef2436] px-4 text-[13px] font-semibold text-white shadow-sm shadow-rose-200 transition-colors hover:bg-[#d31028]"
    >
      <Plus className="size-4" />
      {t("portal.vu_add")}
    </button>
  );
}
