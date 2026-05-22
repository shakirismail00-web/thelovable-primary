import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { PageHeader, PageBody } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SearchableCombobox } from "@/components/SearchableCombobox";
import { ArrowLeft, Save, PackageCheck } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/shipments_/new")({
  component: NewShipmentPage,
});

type FormState = {
  shipment_number: string;
  shipper_id: string;
  customer_reference: string;
  pickup_address: string;
  origin: string;
  delivery_address: string;
  destination: string;
  pickup_time: string;
  delivery_time: string;
  commodity: string;
  weight_lbs: string;
  pallet_count: string;
  piece_count: string;
  customer_rate: string;
  notes: string;
  internal_notes: string;
};

const initial = (): FormState => ({
  shipment_number: `SHP-${Date.now().toString().slice(-6)}`,
  shipper_id: "",
  customer_reference: "",
  pickup_address: "",
  origin: "",
  delivery_address: "",
  destination: "",
  pickup_time: "",
  delivery_time: "",
  commodity: "",
  weight_lbs: "",
  pallet_count: "",
  piece_count: "",
  customer_rate: "",
  notes: "",
  internal_notes: "",
});

function NewShipmentPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [form, setForm] = useState<FormState>(initial);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));

  const shippersQ = useQuery({
    queryKey: ["shippers-approved"],
    queryFn: async () => (await supabase.from("shippers").select("id,name,address,pickup_address,mc_number").eq("status", "approved").order("name")).data ?? [],
  });

  const handleShipperChange = (id: string) => {
    const s = shippersQ.data?.find((x) => x.id === id);
    setForm((f) => ({
      ...f,
      shipper_id: id,
      pickup_address: f.pickup_address || s?.pickup_address || s?.address || "",
    }));
  };

  const create = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Not authenticated");
      if (!form.shipper_id) throw new Error("Shipper is required");
      const payload = {
        shipment_number: form.shipment_number,
        status: "open" as const,
        assigned_dispatcher_id: user.id,
        created_by_user_id: user.id,
        shipper_id: form.shipper_id,
        customer_reference: form.customer_reference || null,
        pickup_address: form.pickup_address || null,
        origin: form.origin || null,
        delivery_address: form.delivery_address || null,
        destination: form.destination || null,
        pickup_time: form.pickup_time ? new Date(form.pickup_time).toISOString() : null,
        delivery_time: form.delivery_time ? new Date(form.delivery_time).toISOString() : null,
        commodity: form.commodity || null,
        weight_lbs: Number(form.weight_lbs) || null,
        pallet_count: Number(form.pallet_count) || null,
        piece_count: Number(form.piece_count) || null,
        customer_rate: Number(form.customer_rate) || null,
        notes: form.notes || null,
        internal_notes: form.internal_notes || null,
      };
      const { data, error } = await supabase.from("shipments").insert(payload).select("id").single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["shipments-list"] });
      toast.success("Shipment created");
      navigate({ to: "/shipments/$shipmentId", params: { shipmentId: data.id } });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <>
      <PageHeader
        title="New Shipment"
        subtitle="Capture freight before assigning a carrier"
        actions={
          <div className="flex gap-2">
            <Button size="sm" variant="outline" asChild>
              <Link to="/shipments"><ArrowLeft className="h-4 w-4 mr-1" />Cancel</Link>
            </Button>
            <Button size="sm" disabled={create.isPending} onClick={() => create.mutate()}>
              <Save className="h-4 w-4 mr-1" />{create.isPending ? "Saving…" : "Create Shipment"}
            </Button>
          </div>
        }
      />
      <PageBody>
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2"><PackageCheck className="h-4 w-4 text-primary" /> Freight Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <Grid>
              <F label="Shipment Number *"><Input value={form.shipment_number} onChange={(e) => set("shipment_number", e.target.value)} /></F>
              <F label="Customer Reference"><Input value={form.customer_reference} onChange={(e) => set("customer_reference", e.target.value)} placeholder="PO / BOL #" /></F>
              <F label="Shipper *" className="md:col-span-1">
                <SearchableCombobox
                  value={form.shipper_id}
                  onChange={handleShipperChange}
                  options={(shippersQ.data ?? []).map((s) => ({ value: s.id, label: s.name, hint: s.mc_number ? `MC ${s.mc_number}` : undefined }))}
                  placeholder="Search shippers…"
                />
              </F>
            </Grid>

            <Grid>
              <F label="Pickup Address" className="md:col-span-2"><Input value={form.pickup_address} onChange={(e) => set("pickup_address", e.target.value)} /></F>
              <F label="Origin (city, state)"><Input value={form.origin} onChange={(e) => set("origin", e.target.value)} placeholder="Chicago, IL" /></F>
              <F label="Delivery Address" className="md:col-span-2"><Input value={form.delivery_address} onChange={(e) => set("delivery_address", e.target.value)} /></F>
              <F label="Destination (city, state)"><Input value={form.destination} onChange={(e) => set("destination", e.target.value)} placeholder="Dallas, TX" /></F>
              <F label="Pickup Date & Time"><Input type="datetime-local" value={form.pickup_time} onChange={(e) => set("pickup_time", e.target.value)} /></F>
              <F label="Delivery Date & Time"><Input type="datetime-local" value={form.delivery_time} onChange={(e) => set("delivery_time", e.target.value)} /></F>
            </Grid>

            <Grid>
              <F label="Commodity"><Input value={form.commodity} onChange={(e) => set("commodity", e.target.value)} placeholder="e.g. General Freight" /></F>
              <F label="Weight (lbs)"><Input type="number" value={form.weight_lbs} onChange={(e) => set("weight_lbs", e.target.value)} /></F>
              <F label="Pallet Count"><Input type="number" value={form.pallet_count} onChange={(e) => set("pallet_count", e.target.value)} /></F>
              <F label="Piece Count"><Input type="number" value={form.piece_count} onChange={(e) => set("piece_count", e.target.value)} /></F>
              <F label="Customer Rate ($)"><Input type="number" value={form.customer_rate} onChange={(e) => set("customer_rate", e.target.value)} placeholder="Optional" /></F>
            </Grid>

            <Grid cols={1}>
              <F label="Notes"><Textarea rows={2} value={form.notes} onChange={(e) => set("notes", e.target.value)} /></F>
              <F label="Internal Notes"><Textarea rows={2} value={form.internal_notes} onChange={(e) => set("internal_notes", e.target.value)} /></F>
            </Grid>
          </CardContent>
        </Card>
      </PageBody>
    </>
  );
}

function Grid({ children, cols = 3 }: { children: React.ReactNode; cols?: 1 | 2 | 3 }) {
  const c = cols === 1 ? "grid-cols-1" : cols === 2 ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1 md:grid-cols-3";
  return <div className={`grid ${c} gap-4`}>{children}</div>;
}
function F({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return <div className={`space-y-1.5 ${className}`}><Label className="text-xs text-muted-foreground">{label}</Label>{children}</div>;
}
