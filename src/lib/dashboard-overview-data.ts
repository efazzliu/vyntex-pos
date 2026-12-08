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
  restaurantId: string;
};

function idList(restaurantIds: string | string[]) {
  return Array.isArray(restaurantIds) ? restaurantIds : [restaurantIds];
}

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
  address: string | null;
  deviceCount: number;
  staffCount: number;
  productCount: number;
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
  restaurantIds: string | string[],
): Promise<DashboardVenueSummary> {
  const ids = idList(restaurantIds);
  const [products, staff, tables, printers] = await Promise.all([
    supabase
      .from("menu_items")
      .select("id", { count: "exact", head: true })
      .in("restaurant_id", ids),
    supabase
      .from("staff")
      .select("id", { count: "exact", head: true })
      .in("restaurant_id", ids),
    supabase
      .from("pos_floor_tables")
      .select("id", { count: "exact", head: true })
      .in("restaurant_id", ids),
    supabase
      .from("pos_printers")
      .select("id", { count: "exact", head: true })
      .in("restaurant_id", ids),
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
    address?: string | null;
  }>,
): Promise<DashboardAccountOverview> {
  const mapped: DashboardAccountVenue[] = venues.map((v) => ({
    id: v.id,
    name: v.name,
    active: (v.license_status ?? "").toLowerCase() === "active",
    address: v.address?.trim() || null,
    deviceCount: parseRegisteredDeviceIds(v.registered_devices, v.device_id).length,
    staffCount: 0,
    productCount: 0,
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

  const [staff, products, staffRows, productCounts] = await Promise.all([
    supabase
      .from("staff")
      .select("id", { count: "exact", head: true })
      .in("restaurant_id", ids),
    supabase
      .from("menu_items")
      .select("id", { count: "exact", head: true })
      .in("restaurant_id", ids),
    supabase.from("staff").select("restaurant_id").in("restaurant_id", ids),
    Promise.all(
      ids.map((id) =>
        supabase
          .from("menu_items")
          .select("id", { count: "exact", head: true })
          .eq("restaurant_id", id)
          .then((res) => [id, res.count ?? 0] as const),
      ),
    ),
  ]);
  const productsByVenue = new Map(productCounts);

  const staffByVenue = new Map<string, number>();
  for (const row of staffRows.data ?? []) {
    const id = String(row.restaurant_id ?? "");
    if (!id) continue;
    staffByVenue.set(id, (staffByVenue.get(id) ?? 0) + 1);
  }
  for (const venue of mapped) {
    venue.staffCount = staffByVenue.get(venue.id) ?? 0;
    venue.productCount = productsByVenue.get(venue.id) ?? 0;
  }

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
  restaurantIds: string | string[],
  limit = 5,
): Promise<DashboardActivityItem[]> {
  const { data, error } = await supabase
    .from("pos_audit_logs")
    .select("id, action, details, created_at, restaurant_id")
    .in("restaurant_id", idList(restaurantIds))
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error || !data?.length) return [];

  return data.map((row) => ({
    id: String(row.id),
    action: String(row.action ?? "event"),
    details: row.details != null ? String(row.details) : null,
    createdAt: String(row.created_at),
    restaurantId: String(row.restaurant_id),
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

export type DashboardSalesRange = "today" | "week";

export type DashboardSalesOverview = {
  /** Revenue per bucket: 24 hours for today, 7 days for the week. */
  points: number[];
  bucketStarts: string[];
  revenue: number;
  orders: number;
  tableOrders: number;
  counterOrders: number;
  cancelledOrders: number;
  /** Paid revenue and order count per restaurant id. */
  byRestaurant: Record<string, { revenue: number; orders: number }>;
};

export async function fetchDashboardSalesOverview(
  restaurantIds: string | string[],
  range: DashboardSalesRange,
): Promise<DashboardSalesOverview> {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (range === "week") start.setDate(start.getDate() - 6);
  const bucketCount = range === "today" ? 24 : 7;
  const bucketStarts = Array.from({ length: bucketCount }, (_, i) => {
    const d = new Date(start);
    if (range === "today") d.setHours(i);
    else d.setDate(d.getDate() + i);
    return d.toISOString();
  });
  const empty: DashboardSalesOverview = {
    points: Array(bucketCount).fill(0),
    bucketStarts,
    revenue: 0,
    orders: 0,
    tableOrders: 0,
    counterOrders: 0,
    cancelledOrders: 0,
    byRestaurant: {},
  };

  const { data, error } = await supabase
    .from("sales")
    .select("total, status, created_at, table_id, table_ref, restaurant_id")
    .in("restaurant_id", idList(restaurantIds))
    .in("status", ["paid", "cancelled"])
    .gte("created_at", start.toISOString());
  if (error || !data) return empty;

  const result = { ...empty, points: [...empty.points], byRestaurant: {} as DashboardSalesOverview["byRestaurant"] };
  for (const row of data) {
    if (row.status === "cancelled") {
      result.cancelledOrders += 1;
      continue;
    }
    const total = Number(row.total ?? 0);
    const created = new Date(String(row.created_at));
    const index =
      range === "today"
        ? created.getHours()
        : Math.floor((created.getTime() - start.getTime()) / 86_400_000);
    if (index >= 0 && index < bucketCount) result.points[index] += total;
    result.revenue += total;
    result.orders += 1;
    const venue = (result.byRestaurant[String(row.restaurant_id)] ??= { revenue: 0, orders: 0 });
    venue.revenue += total;
    venue.orders += 1;
    if (row.table_id || String(row.table_ref ?? "").trim()) result.tableOrders += 1;
    else result.counterOrders += 1;
  }
  result.revenue = Math.round(result.revenue * 100) / 100;
  return result;
}

export function effectiveMaxTerminals(
  plan: string,
  storedMax: number | null | undefined,
): number {
  return maxEffectiveTerminalsForLicense(plan, storedMax);
}
