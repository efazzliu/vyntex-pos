import { supabase } from "@/lib/supabase.ts";
import {
  maxEffectiveTerminalsForLicense,
} from "@/pages/pos/_lib/plan-features.ts";

export function parseRegisteredDeviceIds(
  registeredDevices: unknown,
  legacyDeviceId: string | null | undefined,
): string[] {
  if (Array.isArray(registeredDevices)) {
    const ids = registeredDevices.filter(
      (x): x is string => typeof x === "string" && x.length > 0,
    );
    if (ids.length > 0) return ids;
  }
  if (legacyDeviceId?.trim()) return [legacyDeviceId.trim()];
  return [];
}

export type DashboardSetupStep = {
  id: string;
  done: boolean;
};

export type DashboardSetupProgress = {
  steps: DashboardSetupStep[];
  percent: number;
};

export type DashboardActivityItem = {
  id: string;
  action: string;
  details: string | null;
  createdAt: string;
};

export type DashboardMonthlyOverview = {
  sales: number;
  orders: number;
  averageOrder: number;
  points: number[];
};

export type DashboardVenueSummary = {
  products: number;
  staff: number;
  tables: number;
  printers: number;
};

export type DashboardAccountVenue = {
  id: string;
  name: string;
  active: boolean;
};

export type DashboardAccountOverview = {
  venues: DashboardAccountVenue[];
  venueCount: number;
  activeVenueCount: number;
  deviceCount: number;
  maxDevices: number;
  staffCount: number;
  productCount: number;
};

export async function fetchDashboardVenueSummary(
  restaurantId: string,
): Promise<DashboardVenueSummary> {
  const [products, staff, tables, printers] = await Promise.all([
    supabase
      .from("menu_items")
      .select("id", { count: "exact", head: true })
      .eq("restaurant_id", restaurantId),
    supabase
      .from("staff")
      .select("id", { count: "exact", head: true })
      .eq("restaurant_id", restaurantId),
    supabase
      .from("pos_floor_tables")
      .select("id", { count: "exact", head: true })
      .eq("restaurant_id", restaurantId),
    supabase
      .from("pos_printers")
      .select("id", { count: "exact", head: true })
      .eq("restaurant_id", restaurantId),
  ]);

  return {
    products: products.count ?? 0,
    staff: staff.count ?? 0,
    tables: tables.count ?? 0,
    printers: printers.count ?? 0,
  };
}

export async function fetchDashboardAccountOverview(
  venues: Array<{
    id: string;
    name: string;
    license_status: string | null;
    device_id: string | null;
    registered_devices: unknown;
    max_terminals: number | null;
    plan: string | null;
  }>,
): Promise<DashboardAccountOverview> {
  const mapped: DashboardAccountVenue[] = venues.map((v) => ({
    id: v.id,
    name: v.name,
    active: (v.license_status ?? "").toLowerCase() === "active",
  }));

  let deviceCount = 0;
  let maxDevices = 0;
  for (const v of venues) {
    deviceCount += parseRegisteredDeviceIds(v.registered_devices, v.device_id).length;
    maxDevices += maxEffectiveTerminalsForLicense(v.plan ?? "starter", v.max_terminals);
  }

  const ids = venues.map((v) => v.id).filter(Boolean);
  if (ids.length === 0) {
    return {
      venues: mapped,
      venueCount: 0,
      activeVenueCount: 0,
      deviceCount: 0,
      maxDevices: 0,
      staffCount: 0,
      productCount: 0,
    };
  }

  const [staff, products] = await Promise.all([
    supabase
      .from("staff")
      .select("id", { count: "exact", head: true })
      .in("restaurant_id", ids),
    supabase
      .from("menu_items")
      .select("id", { count: "exact", head: true })
      .in("restaurant_id", ids),
  ]);

  return {
    venues: mapped,
    venueCount: mapped.length,
    activeVenueCount: mapped.filter((v) => v.active).length,
    deviceCount,
    maxDevices,
    staffCount: staff.count ?? 0,
    productCount: products.count ?? 0,
  };
}

export async function fetchDashboardSetupProgress(
  restaurantId: string,
  opts: {
    licenseActive: boolean;
    hasRegisteredDevice: boolean;
  },
): Promise<DashboardSetupProgress> {
  const [printers, tables, items] = await Promise.all([
    supabase
      .from("pos_printers")
      .select("id", { count: "exact", head: true })
      .eq("restaurant_id", restaurantId),
    supabase
      .from("pos_floor_tables")
      .select("id", { count: "exact", head: true })
      .eq("restaurant_id", restaurantId),
    supabase
      .from("menu_items")
      .select("id", { count: "exact", head: true })
      .eq("restaurant_id", restaurantId),
  ]);

  const steps: DashboardSetupStep[] = [
    { id: "install", done: true },
    {
      id: "activate",
      done: opts.licenseActive && opts.hasRegisteredDevice,
    },
    { id: "printer", done: (printers.count ?? 0) > 0 },
    { id: "tables", done: (tables.count ?? 0) > 0 },
    { id: "products", done: (items.count ?? 0) > 0 },
  ];

  const doneCount = steps.filter((s) => s.done).length;
  const percent = Math.round((doneCount / steps.length) * 100);

  return { steps, percent };
}

export async function fetchDashboardRecentActivity(
  restaurantId: string,
  limit = 5,
): Promise<DashboardActivityItem[]> {
  const { data, error } = await supabase
    .from("pos_audit_logs")
    .select("id, action, details, created_at")
    .eq("restaurant_id", restaurantId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error || !data?.length) return [];

  return data.map((row) => ({
    id: String(row.id),
    action: String(row.action ?? "event"),
    details: row.details != null ? String(row.details) : null,
    createdAt: String(row.created_at),
  }));
}

export async function fetchDashboardMonthlyOverview(
  restaurantId: string,
): Promise<DashboardMonthlyOverview> {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const { data, error } = await supabase
    .from("sales")
    .select("total, created_at, status")
    .eq("restaurant_id", restaurantId)
    .eq("status", "paid")
    .gte("created_at", monthStart.toISOString());

  if (error || !data) {
    return { sales: 0, orders: 0, averageOrder: 0, points: Array(daysInMonth).fill(0) };
  }

  const points = Array<number>(daysInMonth).fill(0);
  let sales = 0;
  for (const row of data) {
    const total = Number(row.total ?? 0);
    sales += total;
    const day = new Date(String(row.created_at)).getDate();
    if (day >= 1 && day <= daysInMonth) points[day - 1] += total;
  }

  return {
    sales: Math.round(sales * 100) / 100,
    orders: data.length,
    averageOrder: data.length > 0 ? Math.round((sales / data.length) * 100) / 100 : 0,
    points,
  };
}

export function effectiveMaxTerminals(
  plan: string,
  storedMax: number | null | undefined,
): number {
  return maxEffectiveTerminalsForLicense(plan, storedMax);
}
