import { supabase } from "@/integrations/supabase/client";

export type ShipperStats = {
  shipper_id: string;
  total_loads: number;
  active_loads: number;
  total_revenue: number;
  total_margin: number;
  avg_margin_pct: number;
  total_miles: number;
  avg_rpm: number;
  last_load_date: string | null;
  delivered_count: number;
  cancelled_count: number;
  on_time_pct: number;
  monthly: { month: string; revenue: number; margin: number; loads: number }[];
  top_lanes: { lane: string; count: number; revenue: number }[];
  top_carriers: { carrier_id: string; count: number; revenue: number }[];
};

type LoadRow = {
  id: string;
  status: string | null;
  gross_revenue: number | null;
  carrier_pay: number | null;
  other_expenses: number | null;
  total_miles: number | null;
  pickup_date: string | null;
  delivery_date: string | null;
  origin: string | null;
  destination: string | null;
  carrier_id: string | null;
  created_at: string;
};

function marginOf(r: LoadRow) {
  return Number(r.gross_revenue || 0) - Number(r.carrier_pay || 0) - Number(r.other_expenses || 0);
}

export async function fetchShipperStats(shipperId: string): Promise<ShipperStats> {
  const { data } = await supabase
    .from("loads")
    .select("id,status,gross_revenue,carrier_pay,other_expenses,total_miles,pickup_date,delivery_date,origin,destination,carrier_id,created_at")
    .eq("shipper_id", shipperId);

  const rows = (data ?? []) as LoadRow[];
  const delivered = rows.filter((r) => r.status === "delivered");
  const cancelled = rows.filter((r) => r.status === "cancelled");
  const active = rows.filter((r) => r.status && !["delivered", "cancelled"].includes(r.status));

  const total_revenue = rows.reduce((a, r) => a + Number(r.gross_revenue || 0), 0);
  const total_margin = rows.reduce((a, r) => a + marginOf(r), 0);
  const total_miles = rows.reduce((a, r) => a + Number(r.total_miles || 0), 0);
  const avg_rpm = total_miles ? total_revenue / total_miles : 0;
  const avg_margin_pct = total_revenue ? total_margin / total_revenue : 0;

  const last = rows
    .map((r) => r.delivery_date || r.pickup_date || r.created_at)
    .filter(Boolean)
    .sort()
    .pop() as string | undefined;

  const monthMap = new Map<string, { revenue: number; margin: number; loads: number }>();
  for (let i = 11; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    monthMap.set(d.toISOString().slice(0, 7), { revenue: 0, margin: 0, loads: 0 });
  }
  rows.forEach((r) => {
    const k = (r.delivery_date || r.pickup_date || r.created_at || "").slice(0, 7);
    const m = monthMap.get(k);
    if (m) {
      m.revenue += Number(r.gross_revenue || 0);
      m.margin += marginOf(r);
      m.loads += 1;
    }
  });

  const laneMap = new Map<string, { count: number; revenue: number }>();
  rows.forEach((r) => {
    if (!r.origin || !r.destination) return;
    const k = `${r.origin} → ${r.destination}`;
    const e = laneMap.get(k) ?? { count: 0, revenue: 0 };
    e.count += 1;
    e.revenue += Number(r.gross_revenue || 0);
    laneMap.set(k, e);
  });

  const carrierMap = new Map<string, { count: number; revenue: number }>();
  rows.forEach((r) => {
    if (!r.carrier_id) return;
    const e = carrierMap.get(r.carrier_id) ?? { count: 0, revenue: 0 };
    e.count += 1;
    e.revenue += Number(r.gross_revenue || 0);
    carrierMap.set(r.carrier_id, e);
  });

  return {
    shipper_id: shipperId,
    total_loads: rows.length,
    active_loads: active.length,
    total_revenue,
    total_margin,
    avg_margin_pct,
    total_miles,
    avg_rpm,
    last_load_date: last ?? null,
    delivered_count: delivered.length,
    cancelled_count: cancelled.length,
    on_time_pct: delivered.length ? 1 : 0,
    monthly: [...monthMap.entries()].map(([month, v]) => ({ month, ...v })),
    top_lanes: [...laneMap.entries()].sort((a, b) => b[1].count - a[1].count).slice(0, 5).map(([lane, v]) => ({ lane, ...v })),
    top_carriers: [...carrierMap.entries()].sort((a, b) => b[1].revenue - a[1].revenue).slice(0, 5).map(([carrier_id, v]) => ({ carrier_id, ...v })),
  };
}

export async function fetchAllShipperStats(): Promise<Map<string, {
  total_loads: number; active_loads: number; total_revenue: number; total_margin: number; last_load: string | null;
}>> {
  const { data } = await supabase
    .from("loads")
    .select("shipper_id,status,gross_revenue,carrier_pay,other_expenses,delivery_date,pickup_date,created_at");
  const map = new Map<string, { total_loads: number; active_loads: number; total_revenue: number; total_margin: number; last_load: string | null }>();
  (data ?? []).forEach((r) => {
    if (!r.shipper_id) return;
    const e = map.get(r.shipper_id) ?? { total_loads: 0, active_loads: 0, total_revenue: 0, total_margin: 0, last_load: null };
    e.total_loads += 1;
    if (r.status && !["delivered", "cancelled"].includes(r.status)) e.active_loads += 1;
    e.total_revenue += Number(r.gross_revenue || 0);
    e.total_margin += Number(r.gross_revenue || 0) - Number(r.carrier_pay || 0) - Number(r.other_expenses || 0);
    const dt = r.delivery_date || r.pickup_date || r.created_at;
    if (dt && (!e.last_load || dt > e.last_load)) e.last_load = dt;
    map.set(r.shipper_id, e);
  });
  return map;
}
