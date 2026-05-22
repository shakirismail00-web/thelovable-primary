import { createFileRoute, Link, useParams, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader, PageBody } from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { fmtUSD, fmtNum } from "@/lib/format";
import { ArrowLeft, MapPin, Package, DollarSign, Activity, Truck, Radio, XCircle, Wand2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/shipments_/$shipmentId")({ component: ShipmentDetailPage });

const STATUS_COLOR: Record<string, string> = {
  open: "bg-primary/15 text-primary",
  posted: "bg-chart-3/20 text-chart-3",
  covered: "bg-success/15 text-success",
  cancelled: "bg-destructive/15 text-destructive",
  pending: "bg-warning/15 text-warning",
  booked: "bg-primary/15 text-primary",
  in_transit: "bg-chart-3/20 text-chart-3",
  delivered: "bg-success/15 text-success",
};

function ShipmentDetailPage() {
  const { shipmentId } = useParams({ from: "/_authenticated/shipments_/$shipmentId" });
  const navigate = useNavigate();
  const qc = useQueryClient();

  const shipQ = useQuery({
    queryKey: ["shipment", shipmentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("shipments")
        .select("*, shippers(id,name), loads(id,load_number,status,carrier_id,driver_id,gross_revenue,carrier_pay)")
        .eq("id", shipmentId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const logsQ = useQuery({
    queryKey: ["shipment-logs", shipmentId],
    queryFn: async () => (await supabase.from("shipment_activity_logs").select("*").eq("shipment_id", shipmentId).order("created_at", { ascending: false })).data ?? [],
  });

  const updateStatus = useMutation({
    mutationFn: async (status: "open" | "posted" | "cancelled") => {
      const { error } = await supabase.from("shipments").update({ status, last_status_update: new Date().toISOString() }).eq("id", shipmentId);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["shipment", shipmentId] });
      qc.invalidateQueries({ queryKey: ["shipments-list"] });
      toast.success("Shipment updated");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (shipQ.isLoading) return <PageBody><div className="text-muted-foreground">Loading…</div></PageBody>;
  if (!shipQ.data) return <PageBody><div className="text-muted-foreground">Shipment not found.</div></PageBody>;

  const s = shipQ.data as unknown as {
    id: string;
    shipment_number: string;
    status: string;
    shipper_id: string | null;
    customer_reference: string | null;
    pickup_address: string | null;
    delivery_address: string | null;
    origin: string | null;
    destination: string | null;
    pickup_time: string | null;
    delivery_time: string | null;
    commodity: string | null;
    weight_lbs: number | null;
    pallet_count: number | null;
    piece_count: number | null;
    customer_rate: number | null;
    notes: string | null;
    internal_notes: string | null;
    last_status_update: string;
    created_at: string;
    shippers?: { id?: string; name?: string };
    loads?: { id?: string; load_number?: string; status?: string; carrier_id?: string | null; driver_id?: string | null; gross_revenue?: number; carrier_pay?: number };
  };

  const shipper = s.shippers;
  const load = s.loads;
  const isCoverable = s.status === "open" || s.status === "posted";
  const isCovered = !!load?.id || s.status === "covered";

  return (
    <>
      <PageHeader
        title={`Shipment ${s.shipment_number}`}
        subtitle={shipper?.name ? `${shipper.name} • ${s.origin ?? "—"} → ${s.destination ?? "—"}` : "Freight intake"}
        actions={
          <div className="flex gap-2">
            <Button size="sm" variant="outline" asChild>
              <Link to="/shipments"><ArrowLeft className="h-4 w-4 mr-1" /> All shipments</Link>
            </Button>
            {isCoverable && (
              <>
                {s.status === "open" && (
                  <Button size="sm" variant="outline" onClick={() => updateStatus.mutate("posted")}>
                    <Radio className="h-4 w-4 mr-1" /> Mark posted
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={() => updateStatus.mutate("cancelled")}>
                  <XCircle className="h-4 w-4 mr-1" /> Cancel
                </Button>
                <Button size="sm" onClick={() => navigate({ to: "/loads/new", search: { shipment: s.id } as never })}>
                  <Wand2 className="h-4 w-4 mr-1" /> Cover &amp; Convert to Load
                </Button>
              </>
            )}
          </div>
        }
      />
      <PageBody>
        {/* Status banner */}
        <Card className="p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium capitalize ${STATUS_COLOR[s.status] ?? "bg-muted text-muted-foreground"}`}>
              {s.status.replace(/_/g, " ")}
            </span>
            <span className="text-xs text-muted-foreground">Updated {new Date(s.last_status_update).toLocaleString()}</span>
          </div>
          {isCovered && load?.load_number && (
            <Button size="sm" variant="outline" asChild>
              <Link to="/loads/$loadNumber" params={{ loadNumber: load.load_number }}>
                <Truck className="h-4 w-4 mr-1" /> Open linked load {load.load_number}
              </Link>
            </Button>
          )}
        </Card>

        {/* Freight summary */}
        <Card className="p-5">
          <div className="flex items-center gap-2 mb-3 text-sm font-medium"><Package className="h-4 w-4 text-primary" /> Freight Details</div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <Field label="Shipment #" value={s.shipment_number} />
            <Field label="Customer Reference" value={s.customer_reference ?? "—"} />
            <Field label="Shipper" value={shipper?.name ?? "—"} />
            <Field label="Commodity" value={s.commodity ?? "—"} />
            <Field label="Weight" value={s.weight_lbs ? `${fmtNum(Number(s.weight_lbs))} lbs` : "—"} />
            <Field label="Pallets" value={s.pallet_count ?? "—"} />
            <Field label="Pieces" value={s.piece_count ?? "—"} />
            <Field label="Customer Rate" value={s.customer_rate ? fmtUSD(Number(s.customer_rate)) : "—"} />
          </div>
        </Card>

        {/* Route */}
        <Card className="p-5">
          <div className="flex items-center gap-2 mb-3 text-sm font-medium"><MapPin className="h-4 w-4 text-primary" /> Route</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <div className="text-xs uppercase text-muted-foreground mb-1">Pickup</div>
              <div className="font-medium">{s.origin ?? "—"}</div>
              <div className="text-muted-foreground text-xs mt-0.5">{s.pickup_address ?? ""}</div>
              <div className="text-muted-foreground text-xs mt-1">{s.pickup_time ? new Date(s.pickup_time).toLocaleString() : "No appointment"}</div>
            </div>
            <div>
              <div className="text-xs uppercase text-muted-foreground mb-1">Delivery</div>
              <div className="font-medium">{s.destination ?? "—"}</div>
              <div className="text-muted-foreground text-xs mt-0.5">{s.delivery_address ?? ""}</div>
              <div className="text-muted-foreground text-xs mt-1">{s.delivery_time ? new Date(s.delivery_time).toLocaleString() : "No appointment"}</div>
            </div>
          </div>
        </Card>

        {/* Notes */}
        {(s.notes || s.internal_notes) && (
          <Card className="p-5">
            <div className="flex items-center gap-2 mb-3 text-sm font-medium"><Activity className="h-4 w-4 text-primary" /> Notes</div>
            {s.notes && <div className="text-sm mb-3"><div className="text-xs uppercase text-muted-foreground mb-1">Notes</div>{s.notes}</div>}
            {s.internal_notes && <div className="text-sm"><div className="text-xs uppercase text-muted-foreground mb-1">Internal</div>{s.internal_notes}</div>}
          </Card>
        )}

        {/* Linked load financials */}
        {load?.id && (
          <Card className="p-5">
            <div className="flex items-center gap-2 mb-3 text-sm font-medium"><DollarSign className="h-4 w-4 text-primary" /> Execution (from linked load)</div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <Field label="Load #" value={load.load_number ?? "—"} />
              <Field label="Status" value={(load.status ?? "—").replace(/_/g, " ")} />
              <Field label="Gross Revenue" value={fmtUSD(Number(load.gross_revenue || 0))} />
              <Field label="Carrier Pay" value={fmtUSD(Number(load.carrier_pay || 0))} />
            </div>
          </Card>
        )}

        {/* Activity */}
        <Card className="p-5">
          <div className="flex items-center gap-2 mb-3 text-sm font-medium"><Activity className="h-4 w-4 text-primary" /> Activity</div>
          <div className="space-y-2">
            {(logsQ.data ?? []).length === 0 && <div className="text-sm text-muted-foreground">No activity yet.</div>}
            {(logsQ.data ?? []).map((log) => (
              <div key={log.id} className="flex items-start gap-3 text-sm border-l-2 border-primary/40 pl-3 py-1">
                <div className="flex-1">
                  <div className="capitalize">{log.action.replace(/_/g, " ")}</div>
                  {log.details ? <div className="text-xs text-muted-foreground">{JSON.stringify(log.details)}</div> : null}
                </div>
                <div className="text-xs text-muted-foreground whitespace-nowrap">{new Date(log.created_at).toLocaleString()}</div>
              </div>
            ))}
          </div>
        </Card>
      </PageBody>
    </>
  );
}

function Field({ label, value, valueClassName }: { label: string; value: React.ReactNode; valueClassName?: string }) {
  return (
    <div>
      <div className="text-xs uppercase text-muted-foreground">{label}</div>
      <div className={`mt-0.5 font-medium ${valueClassName ?? ""}`}>{value}</div>
    </div>
  );
}
