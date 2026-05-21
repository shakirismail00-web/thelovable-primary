import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader, PageBody } from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { fmtUSD, fmtNum } from "@/lib/format";
import { ArrowLeft, FileText, MapPin, Package, DollarSign, Activity, Truck, CheckCircle2, Circle } from "lucide-react";

export const Route = createFileRoute("/_authenticated/shipments_/$shipmentId")({ component: ShipmentDetailPage });

const TIMELINE = [
  { key: "created", label: "Load Created" },
  { key: "carrier_assigned", label: "Carrier Assigned" },
  { key: "driver_assigned", label: "Driver Assigned" },
  { key: "picked_up", label: "Picked Up" },
  { key: "in_transit", label: "In Transit" },
  { key: "delivered", label: "Delivered" },
] as const;

function timelineIndex(s: string, hasCarrier: boolean, hasDriver: boolean) {
  if (s === "delivered") return 5;
  if (s === "in_transit" || s === "at_delivery") return 4;
  if (s === "picked_up") return 3;
  if (hasDriver) return 2;
  if (hasCarrier) return 1;
  return 0;
}

function ShipmentDetailPage() {
  const { shipmentId } = useParams({ from: "/_authenticated/shipments_/$shipmentId" });

  const shipQ = useQuery({
    queryKey: ["shipment", shipmentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("shipments")
        .select("*, loads(*), shippers(id,name), carriers(id,name), drivers(id,name)")
        .eq("id", shipmentId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const docsQ = useQuery({
    queryKey: ["shipment-docs", shipQ.data?.load_id],
    enabled: !!shipQ.data?.load_id,
    queryFn: async () => (await supabase.from("load_documents").select("*").eq("load_id", shipQ.data!.load_id as string).order("created_at", { ascending: false })).data ?? [],
  });

  const stopsQ = useQuery({
    queryKey: ["shipment-stops", shipQ.data?.load_id],
    enabled: !!shipQ.data?.load_id,
    queryFn: async () => (await supabase.from("load_stops").select("*").eq("load_id", shipQ.data!.load_id as string).order("sequence")).data ?? [],
  });

  const logsQ = useQuery({
    queryKey: ["shipment-logs", shipmentId],
    queryFn: async () => (await supabase.from("shipment_activity_logs").select("*").eq("shipment_id", shipmentId).order("created_at", { ascending: false })).data ?? [],
  });

  if (shipQ.isLoading) return <PageBody><div className="text-muted-foreground">Loading…</div></PageBody>;
  if (!shipQ.data) return <PageBody><div className="text-muted-foreground">Shipment not found.</div></PageBody>;

  const s = shipQ.data;
  const l = (s as unknown as { loads?: Record<string, unknown> }).loads as Record<string, unknown> | undefined;
  const shipper = (s as unknown as { shippers?: { id?: string; name?: string } }).shippers;
  const carrier = (s as unknown as { carriers?: { name?: string } }).carriers;
  const driver = (s as unknown as { drivers?: { name?: string } }).drivers;
  const tIdx = timelineIndex(s.status as string, !!s.carrier_id, !!s.driver_id);

  const grossRev = Number(l?.gross_revenue || 0);
  const carrierPay = Number(l?.carrier_pay || 0);
  const margin = grossRev - carrierPay;

  return (
    <>
      <PageHeader
        title={`Shipment ${s.shipment_number}`}
        subtitle={`Linked to load ${(l?.load_number as string) ?? "—"}`}
        actions={
          <Button size="sm" variant="outline" asChild>
            <Link to="/shipments"><ArrowLeft className="h-4 w-4 mr-1" /> All shipments</Link>
          </Button>
        }
      />
      <PageBody>
        {/* Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="p-5 lg:col-span-2">
            <div className="flex items-center gap-2 mb-3 text-sm font-medium"><Package className="h-4 w-4 text-primary" /> Shipment Summary</div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <Field label="Shipment ID" value={s.shipment_number} />
              <Field label="Load ID" value={(l?.load_number as string) ?? "—"} />
              <Field label="Shipper" value={shipper?.name ?? "—"} />
              <Field label="Commodity" value={(l?.commodity as string) ?? "—"} />
              <Field label="Weight" value={`${fmtNum(Number(l?.weight_lbs || 0))} lbs`} />
              <Field label="Miles" value={fmtNum(Number(l?.total_miles || 0))} />
              <Field label="Equipment" value={(l?.truck_type as string) ?? "—"} />
              <Field label="Rate" value={fmtUSD(grossRev)} />
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2 mb-3 text-sm font-medium"><Truck className="h-4 w-4 text-primary" /> Assignments</div>
            <div className="space-y-3 text-sm">
              <Field label="Carrier" value={carrier?.name ?? "—"} />
              <Field label="Driver" value={driver?.name ?? "—"} />
              <Field label="Status" value={(s.status as string).replace(/_/g, " ")} />
              <Field label="Last update" value={new Date(s.last_status_update).toLocaleString()} />
            </div>
          </Card>
        </div>

        {/* Timeline */}
        <Card className="p-5">
          <div className="flex items-center gap-2 mb-4 text-sm font-medium"><Activity className="h-4 w-4 text-primary" /> Status Timeline</div>
          <div className="flex items-center justify-between gap-2 overflow-x-auto">
            {TIMELINE.map((step, i) => {
              const active = i <= tIdx;
              return (
                <div key={step.key} className="flex-1 min-w-[110px] flex flex-col items-center text-center">
                  <div className={`h-8 w-8 rounded-full flex items-center justify-center ${active ? "bg-success text-success-foreground" : "bg-muted text-muted-foreground"}`}>
                    {active ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4" />}
                  </div>
                  <div className={`mt-2 text-xs ${active ? "text-foreground" : "text-muted-foreground"}`}>{step.label}</div>
                  {i < TIMELINE.length - 1 && (
                    <div className={`hidden sm:block h-0.5 w-full -mt-6 ${i < tIdx ? "bg-success" : "bg-border"}`} style={{ transform: "translate(50%, 20px)" }} />
                  )}
                </div>
              );
            })}
          </div>
        </Card>

        {/* Route */}
        <Card className="p-5">
          <div className="flex items-center gap-2 mb-3 text-sm font-medium"><MapPin className="h-4 w-4 text-primary" /> Route Information</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <div className="text-xs uppercase text-muted-foreground mb-1">Pickup</div>
              <div>{(l?.pickup_address as string) || (l?.origin as string) || "—"}</div>
              <div className="text-muted-foreground text-xs mt-1">{(l?.pickup_date as string) ?? ""} {(l?.pickup_time as string) ?? ""}</div>
            </div>
            <div>
              <div className="text-xs uppercase text-muted-foreground mb-1">Delivery</div>
              <div>{(l?.delivery_address as string) || (l?.destination as string) || "—"}</div>
              <div className="text-muted-foreground text-xs mt-1">{(l?.delivery_date as string) ?? ""} {(l?.delivery_time as string) ?? ""}</div>
            </div>
          </div>
          {(stopsQ.data ?? []).length > 0 && (
            <div className="mt-4">
              <div className="text-xs uppercase text-muted-foreground mb-2">Stops</div>
              <div className="space-y-2">
                {(stopsQ.data ?? []).map((st) => (
                  <div key={st.id} className="flex items-center gap-3 text-sm border border-border rounded-md px-3 py-2">
                    <span className="text-xs px-2 py-0.5 rounded-full bg-muted capitalize">{st.stop_type}</span>
                    <span className="flex-1">{st.facility_name || st.address || "—"}</span>
                    <span className="text-xs text-muted-foreground">{st.appointment_time ? new Date(st.appointment_time).toLocaleString() : ""}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="mt-4 h-32 rounded-md border border-dashed border-border flex items-center justify-center text-xs text-muted-foreground">
            Route map preview
          </div>
        </Card>

        {/* Financial */}
        <Card className="p-5">
          <div className="flex items-center gap-2 mb-3 text-sm font-medium"><DollarSign className="h-4 w-4 text-primary" /> Financial Information</div>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-sm">
            <Field label="Customer Rate" value={fmtUSD(grossRev)} />
            <Field label="Carrier Pay" value={fmtUSD(carrierPay)} />
            <Field label="Gross Margin" value={fmtUSD(margin)} valueClassName="text-success" />
            <Field label="Invoice" value={(l?.invoice_status as string) ?? "—"} />
            <Field label="Payment" value={(l?.payment_status as string) ?? "—"} />
          </div>
        </Card>

        {/* Documents */}
        <Card className="p-5">
          <div className="flex items-center gap-2 mb-3 text-sm font-medium"><FileText className="h-4 w-4 text-primary" /> Documents</div>
          {(docsQ.data ?? []).length === 0 ? (
            <div className="text-sm text-muted-foreground">No documents yet. Upload from the load detail page.</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {(docsQ.data ?? []).map((d) => (
                <div key={d.id} className="flex items-center justify-between border border-border rounded-md px-3 py-2 text-sm">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="h-4 w-4 text-muted-foreground" />
                    <span className="truncate">{d.file_name || d.file_path}</span>
                    <span className="text-xs px-1.5 py-0.5 rounded bg-muted text-muted-foreground uppercase">{d.type}</span>
                  </div>
                  <Button size="sm" variant="outline" onClick={async () => {
                    const { data } = await supabase.storage.from("load-documents").createSignedUrl(d.file_path, 300);
                    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
                  }}>Open</Button>
                </div>
              ))}
            </div>
          )}
          {Boolean(l?.id) && (
            <div className="mt-3">
              <Button size="sm" variant="outline" asChild>
                <Link to="/loads/$loadNumber" params={{ loadNumber: (l?.load_number as string) ?? "" }}>Open load to upload documents</Link>
              </Button>
            </div>
          )}
        </Card>

        {/* Activity */}
        <Card className="p-5">
          <div className="flex items-center gap-2 mb-3 text-sm font-medium"><Activity className="h-4 w-4 text-primary" /> Activity</div>
          <div className="space-y-2">
            {(logsQ.data ?? []).length === 0 && <div className="text-sm text-muted-foreground">No activity yet.</div>}
            {(logsQ.data ?? []).map((log) => (
              <div key={log.id} className="flex items-start gap-3 text-sm border-l-2 border-primary/40 pl-3 py-1">
                <div className="flex-1">
                  <div className="capitalize">{log.action.replace(/_/g, " ")}</div>
                  {log.details && <div className="text-xs text-muted-foreground">{JSON.stringify(log.details)}</div>}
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
