import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader, PageBody } from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fmtUSD, fmtNum, exportCsv } from "@/lib/format";
import { Package, Truck, CheckCircle2, Clock, AlertTriangle, DollarSign, Download, Search } from "lucide-react";

export const Route = createFileRoute("/_authenticated/shipments")({ component: ShipmentsPage });

const STATUS_COLOR: Record<string, string> = {
  pending: "bg-warning/15 text-warning",
  booked: "bg-primary/15 text-primary",
  assigned: "bg-primary/15 text-primary",
  picked_up: "bg-chart-3/20 text-chart-3",
  in_transit: "bg-chart-3/20 text-chart-3",
  at_delivery: "bg-chart-3/20 text-chart-3",
  delivered: "bg-success/15 text-success",
  cancelled: "bg-destructive/15 text-destructive",
  delayed: "bg-destructive/15 text-destructive",
};

const STATUSES = ["pending","booked","assigned","picked_up","in_transit","at_delivery","delivered","cancelled","delayed"] as const;

function ShipmentBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STATUS_COLOR[status] ?? "bg-muted text-muted-foreground"}`}>
      {status.replace(/_/g, " ")}
    </span>
  );
}

function KpiCard({ icon: Icon, label, value, tone = "default" }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string | number; tone?: "default" | "success" | "warning" | "danger" | "primary" }) {
  const tones: Record<string, string> = {
    default: "text-foreground",
    success: "text-success",
    warning: "text-warning",
    danger: "text-destructive",
    primary: "text-primary",
  };
  return (
    <Card className="p-4 hover:shadow-md transition-all hover:-translate-y-0.5">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs text-muted-foreground uppercase tracking-wider">{label}</div>
          <div className={`text-2xl font-semibold mt-1 ${tones[tone]}`}>{value}</div>
        </div>
        <div className={`h-9 w-9 rounded-md bg-muted/50 flex items-center justify-center ${tones[tone]}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
    </Card>
  );
}

function ShipmentsPage() {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<string>("all");
  const [shipperFilter, setShipperFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const pageSize = 25;

  const shipmentsQ = useQuery({
    queryKey: ["shipments-list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("shipments")
        .select("*, loads(load_number,origin,destination,pickup_date,delivery_date,gross_revenue,carrier_pay,weight_lbs,commodity,total_miles), shippers(name), carriers(name), drivers(name)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const shippersQ = useQuery({
    queryKey: ["shippers-min"],
    queryFn: async () => (await supabase.from("shippers").select("id,name").order("name")).data ?? [],
  });

  const rows = shipmentsQ.data ?? [];

  const kpis = useMemo(() => {
    let total = 0, active = 0, delivered = 0, inTransit = 0, delayed = 0, revenue = 0;
    rows.forEach((r) => {
      total++;
      const s = r.status as string;
      if (s === "delivered") delivered++;
      else if (s === "cancelled") {} else active++;
      if (s === "in_transit" || s === "picked_up" || s === "at_delivery") inTransit++;
      if (s === "delayed") delayed++;
      const l = (r as unknown as { loads?: { gross_revenue?: number } }).loads;
      revenue += Number(l?.gross_revenue || 0);
    });
    return { total, active, delivered, inTransit, delayed, revenue };
  }, [rows]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (status !== "all" && r.status !== status) return false;
      if (shipperFilter !== "all" && r.shipper_id !== shipperFilter) return false;
      if (!term) return true;
      const l = (r as unknown as { loads?: { load_number?: string; origin?: string; destination?: string; commodity?: string } }).loads;
      const ship = (r as unknown as { shippers?: { name?: string } }).shippers?.name || "";
      const hay = [r.shipment_number, l?.load_number, l?.origin, l?.destination, l?.commodity, ship].join(" ").toLowerCase();
      return hay.includes(term);
    });
  }, [rows, q, status, shipperFilter]);

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));

  const onExport = () => {
    exportCsv("shipments.csv", filtered.map((r) => {
      const l = (r as unknown as { loads?: Record<string, unknown> }).loads || {};
      return {
        shipment_id: r.shipment_number,
        load_id: (l as { load_number?: string }).load_number ?? "",
        shipper: (r as unknown as { shippers?: { name?: string } }).shippers?.name ?? "",
        origin: (l as { origin?: string }).origin ?? "",
        destination: (l as { destination?: string }).destination ?? "",
        pickup_date: (l as { pickup_date?: string }).pickup_date ?? "",
        delivery_date: (l as { delivery_date?: string }).delivery_date ?? "",
        status: r.status,
        carrier: (r as unknown as { carriers?: { name?: string } }).carriers?.name ?? "",
        driver: (r as unknown as { drivers?: { name?: string } }).drivers?.name ?? "",
        revenue: (l as { gross_revenue?: number }).gross_revenue ?? 0,
        weight_lbs: (l as { weight_lbs?: number }).weight_lbs ?? 0,
        commodity: (l as { commodity?: string }).commodity ?? "",
      };
    }));
  };

  return (
    <>
      <PageHeader
        title="Shipments"
        subtitle="Customer shipment records, automatically synced from loads"
        actions={
          <Button size="sm" variant="outline" onClick={onExport}>
            <Download className="h-4 w-4 mr-1" /> Export CSV
          </Button>
        }
      />
      <PageBody>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          <KpiCard icon={Package} label="Total" value={fmtNum(kpis.total)} />
          <KpiCard icon={Truck} label="Active" value={fmtNum(kpis.active)} tone="primary" />
          <KpiCard icon={CheckCircle2} label="Delivered" value={fmtNum(kpis.delivered)} tone="success" />
          <KpiCard icon={Clock} label="In Transit" value={fmtNum(kpis.inTransit)} tone="primary" />
          <KpiCard icon={AlertTriangle} label="Delayed" value={fmtNum(kpis.delayed)} tone="danger" />
          <KpiCard icon={DollarSign} label="Revenue" value={fmtUSD(kpis.revenue)} tone="success" />
        </div>

        <Card className="p-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input className="pl-8" placeholder="Search shipment, load, shipper, lane…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
            </div>
            <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1); }}>
              <SelectTrigger className="w-44"><SelectValue placeholder="All statuses" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {STATUSES.map((s) => <SelectItem key={s} value={s}>{s.replace(/_/g, " ")}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={shipperFilter} onValueChange={(v) => { setShipperFilter(v); setPage(1); }}>
              <SelectTrigger className="w-52"><SelectValue placeholder="All shippers" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All shippers</SelectItem>
                {(shippersQ.data ?? []).map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/30 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="text-left px-4 py-3">Shipment</th>
                  <th className="text-left">Load</th>
                  <th className="text-left">Shipper</th>
                  <th className="text-left">Route</th>
                  <th className="text-left">Pickup</th>
                  <th className="text-left">Delivery</th>
                  <th className="text-left">Carrier</th>
                  <th className="text-left">Driver</th>
                  <th className="text-right">Value</th>
                  <th className="text-right">Weight</th>
                  <th className="text-left">Commodity</th>
                  <th className="text-left">Status</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((r) => {
                  const l = (r as unknown as { loads?: { load_number?: string; origin?: string; destination?: string; pickup_date?: string; delivery_date?: string; gross_revenue?: number; weight_lbs?: number; commodity?: string } }).loads;
                  return (
                    <tr key={r.id} className="border-t border-border hover:bg-muted/20 cursor-pointer" onClick={() => navigate({ to: "/shipments/$shipmentId", params: { shipmentId: r.id } })}>
                      <td className="px-4 py-3 font-medium">{r.shipment_number}</td>
                      <td className="text-muted-foreground">{l?.load_number ?? "—"}</td>
                      <td>{(r as unknown as { shippers?: { name?: string } }).shippers?.name ?? "—"}</td>
                      <td className="text-muted-foreground text-xs">{l?.origin} → {l?.destination}</td>
                      <td className="text-xs">{l?.pickup_date ?? "—"}</td>
                      <td className="text-xs">{l?.delivery_date ?? "—"}</td>
                      <td>{(r as unknown as { carriers?: { name?: string } }).carriers?.name ?? "—"}</td>
                      <td>{(r as unknown as { drivers?: { name?: string } }).drivers?.name ?? "—"}</td>
                      <td className="text-right">{fmtUSD(Number(l?.gross_revenue || 0))}</td>
                      <td className="text-right text-muted-foreground">{fmtNum(Number(l?.weight_lbs || 0))}</td>
                      <td className="text-muted-foreground">{l?.commodity ?? "—"}</td>
                      <td><ShipmentBadge status={r.status} /></td>
                    </tr>
                  );
                })}
                {paged.length === 0 && (
                  <tr><td colSpan={12} className="px-4 py-10 text-center text-muted-foreground">No shipments match the current filters.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          {filtered.length > pageSize && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-border text-sm">
              <span className="text-muted-foreground">Page {page} of {pageCount} • {filtered.length} shipments</span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
                <Button size="sm" variant="outline" disabled={page >= pageCount} onClick={() => setPage((p) => p + 1)}>Next</Button>
              </div>
            </div>
          )}
        </Card>
      </PageBody>
    </>
  );
}

void Link;
