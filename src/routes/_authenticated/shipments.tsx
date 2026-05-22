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
import { Package, CheckCircle2, Radio, XCircle, DollarSign, Download, Search, Plus, Inbox } from "lucide-react";

export const Route = createFileRoute("/_authenticated/shipments")({ component: ShipmentsPage });

const STATUS_COLOR: Record<string, string> = {
  open: "bg-primary/15 text-primary",
  posted: "bg-chart-3/20 text-chart-3",
  covered: "bg-success/15 text-success",
  cancelled: "bg-destructive/15 text-destructive",
  // legacy values (rows synced from loads before workflow change)
  pending: "bg-warning/15 text-warning",
  booked: "bg-primary/15 text-primary",
  in_transit: "bg-chart-3/20 text-chart-3",
  delivered: "bg-success/15 text-success",
};

const STATUSES = ["open", "posted", "covered", "cancelled"] as const;
const LEGACY_STATUSES = ["pending", "booked", "in_transit", "delivered"] as const;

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
        .select("*, shippers(name), loads(load_number)")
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
    let open = 0, posted = 0, covered = 0, cancelled = 0, revenue = 0;
    rows.forEach((r) => {
      const s = r.status as string;
      if (s === "open") open++;
      else if (s === "posted") posted++;
      else if (s === "covered" || s === "booked" || s === "in_transit" || s === "delivered") covered++;
      else if (s === "cancelled") cancelled++;
      revenue += Number((r as { customer_rate?: number }).customer_rate || 0);
    });
    return { open, posted, covered, cancelled, revenue, total: rows.length };
  }, [rows]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (status !== "all" && r.status !== status) return false;
      if (shipperFilter !== "all" && r.shipper_id !== shipperFilter) return false;
      if (!term) return true;
      const ship = (r as unknown as { shippers?: { name?: string } }).shippers?.name || "";
      const rr = r as unknown as { origin?: string; destination?: string; commodity?: string; customer_reference?: string };
      const hay = [r.shipment_number, ship, rr.origin, rr.destination, rr.commodity, rr.customer_reference].join(" ").toLowerCase();
      return hay.includes(term);
    });
  }, [rows, q, status, shipperFilter]);

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));

  const onExport = () => {
    exportCsv("shipments.csv", filtered.map((r) => {
      const rr = r as unknown as { origin?: string; destination?: string; pickup_time?: string; delivery_time?: string; commodity?: string; weight_lbs?: number; customer_rate?: number; customer_reference?: string };
      return {
        shipment_id: r.shipment_number,
        shipper: (r as unknown as { shippers?: { name?: string } }).shippers?.name ?? "",
        origin: rr.origin ?? "",
        destination: rr.destination ?? "",
        pickup_time: rr.pickup_time ?? "",
        delivery_time: rr.delivery_time ?? "",
        status: r.status,
        commodity: rr.commodity ?? "",
        weight_lbs: rr.weight_lbs ?? 0,
        customer_rate: rr.customer_rate ?? 0,
        customer_reference: rr.customer_reference ?? "",
        linked_load: (r as unknown as { loads?: { load_number?: string } }).loads?.load_number ?? "",
      };
    }));
  };

  return (
    <>
      <PageHeader
        title="Shipments"
        subtitle="Freight intake — capture loads before assigning a carrier"
        actions={
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={onExport}>
              <Download className="h-4 w-4 mr-1" /> Export
            </Button>
            <Button size="sm" asChild>
              <Link to="/shipments/new"><Plus className="h-4 w-4 mr-1" />New shipment</Link>
            </Button>
          </div>
        }
      />
      <PageBody>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          <KpiCard icon={Inbox} label="Total" value={fmtNum(kpis.total)} />
          <KpiCard icon={Package} label="Open" value={fmtNum(kpis.open)} tone="primary" />
          <KpiCard icon={Radio} label="Posted" value={fmtNum(kpis.posted)} tone="warning" />
          <KpiCard icon={CheckCircle2} label="Covered" value={fmtNum(kpis.covered)} tone="success" />
          <KpiCard icon={XCircle} label="Cancelled" value={fmtNum(kpis.cancelled)} tone="danger" />
          <KpiCard icon={DollarSign} label="Pipeline Value" value={fmtUSD(kpis.revenue)} tone="success" />
        </div>

        <Card className="p-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input className="pl-8" placeholder="Search shipment, shipper, lane, commodity, reference…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
            </div>
            <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1); }}>
              <SelectTrigger className="w-44"><SelectValue placeholder="All statuses" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                {LEGACY_STATUSES.map((s) => <SelectItem key={s} value={s}>{s.replace(/_/g, " ")} (legacy)</SelectItem>)}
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
                  <th className="text-left">Shipper</th>
                  <th className="text-left">Route</th>
                  <th className="text-left">Pickup</th>
                  <th className="text-left">Delivery</th>
                  <th className="text-left">Commodity</th>
                  <th className="text-right">Weight</th>
                  <th className="text-right">Rate</th>
                  <th className="text-left">Linked Load</th>
                  <th className="text-left">Status</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((r) => {
                  const rr = r as unknown as { origin?: string; destination?: string; pickup_time?: string; delivery_time?: string; commodity?: string; weight_lbs?: number; customer_rate?: number };
                  const linkedLoad = (r as unknown as { loads?: { load_number?: string } }).loads?.load_number;
                  return (
                    <tr key={r.id} className="border-t border-border hover:bg-muted/20 cursor-pointer" onClick={() => navigate({ to: "/shipments/$shipmentId", params: { shipmentId: r.id } })}>
                      <td className="px-4 py-3 font-medium">{r.shipment_number}</td>
                      <td>{(r as unknown as { shippers?: { name?: string } }).shippers?.name ?? "—"}</td>
                      <td className="text-muted-foreground text-xs">{rr.origin ?? "—"} → {rr.destination ?? "—"}</td>
                      <td className="text-xs">{rr.pickup_time ? new Date(rr.pickup_time).toLocaleString() : "—"}</td>
                      <td className="text-xs">{rr.delivery_time ? new Date(rr.delivery_time).toLocaleString() : "—"}</td>
                      <td className="text-muted-foreground">{rr.commodity ?? "—"}</td>
                      <td className="text-right text-muted-foreground">{rr.weight_lbs ? fmtNum(Number(rr.weight_lbs)) : "—"}</td>
                      <td className="text-right">{rr.customer_rate ? fmtUSD(Number(rr.customer_rate)) : "—"}</td>
                      <td className="text-xs text-primary">{linkedLoad ?? "—"}</td>
                      <td><ShipmentBadge status={r.status} /></td>
                    </tr>
                  );
                })}
                {paged.length === 0 && (
                  <tr><td colSpan={10} className="px-4 py-10 text-center text-muted-foreground">
                    {rows.length === 0 ? "No shipments yet — click \"New shipment\" to add one." : "No shipments match the current filters."}
                  </td></tr>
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
