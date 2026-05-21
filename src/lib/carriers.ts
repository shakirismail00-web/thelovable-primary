import { supabase } from "@/integrations/supabase/client";

export type CarrierStats = {
  carrier_id: string;
  total_loads: number;
  total_revenue: number;
  total_miles: number;
  avg_rpm: number;
  last_load_date: string | null;
  delivered_count: number;
  cancelled_count: number;
  on_time_pct: number;
  detention_total: number;
  monthly: { month: string; revenue: number; loads: number }[];
  top_lanes: { lane: string; count: number }[];
};

export async function fetchCarrierStats(carrierId: string): Promise<CarrierStats> {
  const { data: loads } = await supabase
    .from("loads")
    .select("id,status,gross_revenue,total_miles,detention,delivery_date,pickup_date,origin,destination,created_at")
    .eq("carrier_id", carrierId);

  const rows = loads ?? [];
  const delivered = rows.filter((r) => r.status === "delivered");
  const cancelled = rows.filter((r) => r.status === "cancelled");
  const total_revenue = rows.reduce((a, r) => a + Number(r.gross_revenue || 0), 0);
  const total_miles = rows.reduce((a, r) => a + Number(r.total_miles || 0), 0);
  const detention_total = rows.reduce((a, r) => a + Number(r.detention || 0), 0);
  const avg_rpm = total_miles ? total_revenue / total_miles : 0;
  const last = rows
    .map((r) => r.delivery_date || r.pickup_date || r.created_at)
    .filter(Boolean)
    .sort()
    .pop() as string | undefined;

  // Monthly revenue (last 12 months)
  const monthMap = new Map<string, { revenue: number; loads: number }>();
  for (let i = 11; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    const key = d.toISOString().slice(0, 7);
    monthMap.set(key, { revenue: 0, loads: 0 });
  }
  rows.forEach((r) => {
    const dt = (r.delivery_date || r.pickup_date || r.created_at || "").slice(0, 7);
    const m = monthMap.get(dt);
    if (m) {
      m.revenue += Number(r.gross_revenue || 0);
      m.loads += 1;
    }
  });

  // Top lanes
  const laneMap = new Map<string, number>();
  rows.forEach((r) => {
    if (r.origin && r.destination) {
      const k = `${r.origin} → ${r.destination}`;
      laneMap.set(k, (laneMap.get(k) ?? 0) + 1);
    }
  });
  const top_lanes = [...laneMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([lane, count]) => ({ lane, count }));

  return {
    carrier_id: carrierId,
    total_loads: rows.length,
    total_revenue,
    total_miles,
    avg_rpm,
    last_load_date: last ?? null,
    delivered_count: delivered.length,
    cancelled_count: cancelled.length,
    on_time_pct: delivered.length ? 1 : 0, // placeholder until on-time tracking exists
    detention_total,
    monthly: [...monthMap.entries()].map(([month, v]) => ({ month, ...v })),
    top_lanes,
  };
}

export async function fetchAllCarrierStats(): Promise<Map<string, { total_loads: number; total_revenue: number; last_used: string | null }>> {
  const { data } = await supabase
    .from("loads")
    .select("carrier_id,gross_revenue,delivery_date,pickup_date,created_at");
  const map = new Map<string, { total_loads: number; total_revenue: number; last_used: string | null }>();
  (data ?? []).forEach((r) => {
    if (!r.carrier_id) return;
    const e = map.get(r.carrier_id) ?? { total_loads: 0, total_revenue: 0, last_used: null };
    e.total_loads += 1;
    e.total_revenue += Number(r.gross_revenue || 0);
    const dt = r.delivery_date || r.pickup_date || r.created_at;
    if (dt && (!e.last_used || dt > e.last_used)) e.last_used = dt;
    map.set(r.carrier_id, e);
  });
  return map;
}

export function insuranceStatus(expiresAt?: string | null): "ok" | "expiring" | "expired" | "none" {
  if (!expiresAt) return "none";
  const days = Math.floor((new Date(expiresAt).getTime() - Date.now()) / 86400000);
  if (days < 0) return "expired";
  if (days < 30) return "expiring";
  return "ok";
}
