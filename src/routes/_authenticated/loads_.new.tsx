import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { getDispatcherCommission } from "@/lib/profile.functions";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SearchableCombobox } from "@/components/SearchableCombobox";
import { fmtUSD } from "@/lib/format";
import { computeFinancials } from "@/lib/finance";
import { useFinanceRates } from "@/hooks/use-finance-settings";
import { ArrowLeft, Save, X, Truck, Package, Building2, User, DollarSign, Wrench, MapPin } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/loads_/new")({
  validateSearch: (search: Record<string, unknown>) => ({
    shipment: typeof search.shipment === "string" ? search.shipment : undefined,
  }),
  component: NewLoadPage,
});

const STATUSES = ["pending", "booked", "in_transit", "delivered", "tonu", "cancelled", "paid"] as const;
const TRUCK_TYPES = ["dry_van", "reefer", "flatbed", "step_deck", "power_only", "hotshot", "box_truck"] as const;
const APPT_TYPES = ["FCFS", "Appointment", "Drop & Hook", "Live Load"] as const;

type FormState = {
  load_number: string;
  status: typeof STATUSES[number];
  pickup_time: string;
  delivery_time: string;
  total_miles: string;
  weight_lbs: string;
  commodity: string;
  truck_type: typeof TRUCK_TYPES[number] | "";
  equipment_notes: string;
  notes: string;
  internal_notes: string;
  driver_instructions: string;
  customer_name: string;
  // Shipper
  shipper_id: string;
  pickup_address: string;
  pickup_instructions: string;
  pickup_appointment_type: string;
  origin: string;
  // Receiver
  receiver_company: string;
  receiver_contact: string;
  receiver_phone: string;
  delivery_address: string;
  delivery_instructions: string;
  delivery_appointment_type: string;
  destination: string;
  // Carrier / Driver
  carrier_id: string;
  driver_id: string;
  // Equipment
  temperature_controlled: boolean;
  hazmat: boolean;
  hazmat_class: string;
  piece_count: string;
  pallet_count: string;
  load_value: string;
  dimensions: string;
  freight_class: string;
  special_handling: string;
  // Financial
  gross_revenue: string;
  carrier_pay: string;
  dispatcher_commission: string;
  factoring_fee: string;
  lumper_fee: string;
  detention: string;
  layover: string;
  other_expenses: string;
  quick_pay: boolean;
  quick_pay_fee: string;
  factoring_enabled: boolean;
  payment_status: string;
  invoice_status: string;
  booked_by_user_id: string;
};

const initial = (): FormState => ({
  load_number: `LD-${Date.now().toString().slice(-6)}`,
  status: "pending",
  pickup_time: "", delivery_time: "",
  total_miles: "", weight_lbs: "", commodity: "", truck_type: "",
  equipment_notes: "", notes: "", internal_notes: "", driver_instructions: "",
  customer_name: "",
  shipper_id: "", pickup_address: "", pickup_instructions: "", pickup_appointment_type: "", origin: "",
  receiver_company: "", receiver_contact: "", receiver_phone: "",
  delivery_address: "", delivery_instructions: "", delivery_appointment_type: "", destination: "",
  carrier_id: "", driver_id: "",
  temperature_controlled: false, hazmat: false, hazmat_class: "",
  piece_count: "", pallet_count: "", load_value: "",
  dimensions: "", freight_class: "", special_handling: "",
  gross_revenue: "", carrier_pay: "", dispatcher_commission: "",
  factoring_fee: "", lumper_fee: "", detention: "", layover: "", other_expenses: "",
  quick_pay: false, quick_pay_fee: "", factoring_enabled: true,
  payment_status: "unpaid", invoice_status: "not_invoiced",
  booked_by_user_id: "",
});

const DRAFT_KEY = "stellarship.newload.draft";

function NewLoadPage() {
  const { user, isSuperAdmin } = useAuth();
  const rates = useFinanceRates();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const search = Route.useSearch();
  const shipmentIdParam = search.shipment;
  const [tab, setTab] = useState("details");
  const [form, setForm] = useState<FormState>(initial);
  const [shipmentLinkId, setShipmentLinkId] = useState<string | null>(null);

  // Restore + autosave draft (skip restore when converting a shipment so prefill wins)
  useEffect(() => {
    if (shipmentIdParam) return;
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) setForm({ ...initial(), ...JSON.parse(raw) });
    } catch { /* noop */ }
  }, [shipmentIdParam]);
  useEffect(() => {
    if (shipmentIdParam) return;
    const t = setTimeout(() => localStorage.setItem(DRAFT_KEY, JSON.stringify(form)), 400);
    return () => clearTimeout(t);
  }, [form, shipmentIdParam]);

  // Pre-fill from shipment when ?shipment=<id> is present
  const shipmentQ = useQuery({
    queryKey: ["shipment-prefill", shipmentIdParam],
    enabled: !!shipmentIdParam,
    queryFn: async () => {
      const { data, error } = await supabase.from("shipments").select("*").eq("id", shipmentIdParam!).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  useEffect(() => {
    const sh = shipmentQ.data as unknown as {
      id: string; shipment_number: string; shipper_id: string | null;
      pickup_address: string | null; delivery_address: string | null;
      origin: string | null; destination: string | null;
      pickup_time: string | null; delivery_time: string | null;
      commodity: string | null; weight_lbs: number | null;
      pallet_count: number | null; piece_count: number | null;
      customer_rate: number | null; notes: string | null; internal_notes: string | null;
    } | null | undefined;
    if (!sh) return;
    setShipmentLinkId(sh.id);
    const toLocal = (iso: string | null) => iso ? new Date(iso).toISOString().slice(0, 16) : "";
    setForm((f) => ({
      ...f,
      load_number: f.load_number || `LD-${sh.shipment_number.replace(/^SHP-/i, "")}`,
      shipper_id: sh.shipper_id || f.shipper_id,
      pickup_address: sh.pickup_address || f.pickup_address,
      delivery_address: sh.delivery_address || f.delivery_address,
      origin: sh.origin || f.origin,
      destination: sh.destination || f.destination,
      pickup_time: toLocal(sh.pickup_time) || f.pickup_time,
      delivery_time: toLocal(sh.delivery_time) || f.delivery_time,
      commodity: sh.commodity || f.commodity,
      weight_lbs: sh.weight_lbs != null ? String(sh.weight_lbs) : f.weight_lbs,
      pallet_count: sh.pallet_count != null ? String(sh.pallet_count) : f.pallet_count,
      piece_count: sh.piece_count != null ? String(sh.piece_count) : f.piece_count,
      gross_revenue: sh.customer_rate != null ? String(sh.customer_rate) : f.gross_revenue,
      notes: sh.notes || f.notes,
      internal_notes: sh.internal_notes || f.internal_notes,
    }));
  }, [shipmentQ.data]);


  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));

  // Reference data
  const shippersQ = useQuery({
    queryKey: ["shippers-approved"],
    queryFn: async () => (await supabase.from("shippers").select("*").eq("status", "approved").order("name")).data ?? [],
  });
  const carriersQ = useQuery({
    queryKey: ["carriers-approved"],
    queryFn: async () => (await supabase.from("carriers").select("*").eq("status", "approved").order("name")).data ?? [],
  });
  const driversQ = useQuery({
    queryKey: ["drivers-all"],
    queryFn: async () => (await supabase.from("drivers").select("*").order("name")).data ?? [],
  });
  const dispatchersQ = useQuery({
    queryKey: ["dispatchers-all"],
    queryFn: async () => (await supabase.from("profiles").select("id,full_name,email").order("full_name")).data ?? [],
  });

  const selectedShipper = shippersQ.data?.find((s) => s.id === form.shipper_id);
  const selectedCarrier = carriersQ.data?.find((c) => c.id === form.carrier_id);
  const selectedDriver = driversQ.data?.find((d) => d.id === form.driver_id);

  // Auto-fill from shipper selection
  const handleShipperChange = (id: string) => {
    const s = shippersQ.data?.find((x) => x.id === id);
    setForm((f) => ({
      ...f,
      shipper_id: id,
      customer_name: f.customer_name || s?.name || "",
      pickup_address: f.pickup_address || s?.pickup_address || s?.address || "",
      pickup_appointment_type: f.pickup_appointment_type || s?.appointment_type || "",
    }));
  };

  // Commission for the booked-by user is fetched server-side (visible only to
  // the user themselves or a super admin) to avoid exposing other users' rates.
  const bookedById = form.booked_by_user_id || user?.id || null;
  const fetchCommission = useServerFn(getDispatcherCommission);
  const commissionQ = useQuery({
    queryKey: ["dispatcher-commission", bookedById],
    queryFn: () => fetchCommission({ data: { user_id: bookedById! } }),
    enabled: !!bookedById,
  });
  const userCommissionPct = Number(commissionQ.data?.commission_pct ?? 0);

  const fin = useMemo(() => {
    const num = (v: string) => Number(v) || 0;
    const totalGross = num(form.gross_revenue) + num(form.detention) + num(form.layover);
    const otherExpenses =
      num(form.dispatcher_commission) +
      num(form.lumper_fee) +
      num(form.other_expenses);
    const effectiveRates = form.factoring_enabled ? rates : { ...rates, standardFactoringRate: 0 };
    return computeFinancials({
      grossRevenue: totalGross,
      carrierPay: num(form.carrier_pay),
      otherExpenses,
      quickPay: form.quick_pay,
      miles: num(form.total_miles),
    }, effectiveRates);
  }, [form, rates]);

  const userCommission = (Number(form.dispatcher_commission) || 0) * (userCommissionPct / 100);

  const create = useMutation({
    mutationFn: async () => {
      if (!form.load_number) throw new Error("Load # is required");
      if (!user) throw new Error("Not authenticated");
      const payload = {
        load_number: form.load_number,
        status: form.status,
        assigned_dispatcher_id: user.id,
        booked_by_user_id: form.booked_by_user_id || user.id,
        customer_name: form.customer_name || null,
        origin: form.origin || form.pickup_address || null,
        destination: form.destination || form.delivery_address || null,
        pickup_time: form.pickup_time ? new Date(form.pickup_time).toISOString() : null,
        delivery_time: form.delivery_time ? new Date(form.delivery_time).toISOString() : null,
        total_miles: Number(form.total_miles) || 0,
        weight_lbs: Number(form.weight_lbs) || 0,
        commodity: form.commodity || null,
        truck_type: (form.truck_type || null) as typeof TRUCK_TYPES[number] | null,
        equipment_notes: form.equipment_notes || null,
        notes: form.notes || null,
        internal_notes: form.internal_notes || null,
        driver_instructions: form.driver_instructions || null,
        shipper_id: form.shipper_id || null,
        pickup_address: form.pickup_address || null,
        pickup_instructions: form.pickup_instructions || null,
        pickup_appointment_type: form.pickup_appointment_type || null,
        receiver_company: form.receiver_company || null,
        receiver_contact: form.receiver_contact || null,
        receiver_phone: form.receiver_phone || null,
        delivery_address: form.delivery_address || null,
        delivery_instructions: form.delivery_instructions || null,
        delivery_appointment_type: form.delivery_appointment_type || null,
        carrier_id: form.carrier_id || null,
        driver_id: form.driver_id || null,
        temperature_controlled: form.temperature_controlled,
        hazmat: form.hazmat,
        hazmat_class: form.hazmat_class || null,
        piece_count: Number(form.piece_count) || 0,
        pallet_count: Number(form.pallet_count) || 0,
        load_value: Number(form.load_value) || 0,
        dimensions: form.dimensions || null,
        freight_class: form.freight_class || null,
        special_handling: form.special_handling || null,
        gross_revenue: Number(form.gross_revenue) || 0,
        carrier_pay: Number(form.carrier_pay) || 0,
        dispatcher_commission: Number(form.dispatcher_commission) || 0,
        factoring_fee: Number(form.factoring_fee) || 0,
        lumper_fee: Number(form.lumper_fee) || 0,
        detention: Number(form.detention) || 0,
        layover: Number(form.layover) || 0,
        other_expenses: Number(form.other_expenses) || 0,
        quick_pay: form.quick_pay,
        quick_pay_fee: Number(form.quick_pay_fee) || 0,
        factoring_enabled: form.factoring_enabled,
        payment_status: form.payment_status,
        invoice_status: form.invoice_status,
        shipment_id: shipmentLinkId,
      };
      const { data, error } = await supabase.from("loads").insert(payload).select("id").single();
      if (error) throw error;
      return data;
    },

    onSuccess: () => {
      localStorage.removeItem(DRAFT_KEY);
      qc.invalidateQueries({ queryKey: ["loads"] });
      toast.success("Load created");
      navigate({ to: "/loads" });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const tabs = [
    { id: "details", label: "Load Details", icon: Package },
    { id: "shipper", label: "Shipper", icon: Building2 },
    { id: "receiver", label: "Receiver", icon: MapPin },
    { id: "carrier", label: "Carrier", icon: Truck },
    { id: "driver", label: "Driver", icon: User },
    { id: "equipment", label: "Equipment", icon: Wrench },
    { id: "financial", label: "Financial", icon: DollarSign },
  ];

  return (
    <div className="flex flex-col h-screen">
      {/* Sticky header */}
      <div className="sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur">
        <div className="px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Button variant="ghost" size="icon" asChild>
              <Link to="/loads"><ArrowLeft className="h-4 w-4" /></Link>
            </Button>
            <div className="min-w-0">
              <div className="text-xs uppercase tracking-wider text-muted-foreground">New Load</div>
              <div className="font-semibold truncate">{form.load_number || "Load #"}</div>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden md:flex items-center gap-4 text-xs">
              <Stat label="Gross" value={fmtUSD(fin.grossRevenue)} />
              <Stat label="Net" value={fmtUSD(fin.netProfit)} tone={fin.netProfit >= 0 ? "good" : "bad"} />
              <Stat label="Margin" value={`${fin.marginPct.toFixed(1)}%`} tone={fin.marginPct >= 15 ? "good" : fin.marginPct >= 0 ? "neutral" : "bad"} />
              <Stat label="RPM" value={`$${fin.rpm.toFixed(2)}`} />
            </div>
            <Button variant="ghost" size="sm" onClick={() => { localStorage.removeItem(DRAFT_KEY); setForm(initial()); toast.success("Draft cleared"); }}>
              <X className="h-4 w-4 mr-1" />Clear
            </Button>
            <Button size="sm" disabled={create.isPending || !form.load_number} onClick={() => create.mutate()}>
              <Save className="h-4 w-4 mr-1" />{create.isPending ? "Saving…" : "Create Load"}
            </Button>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-6xl mx-auto p-6">
          <Tabs value={tab} onValueChange={setTab} className="w-full">
            <TabsList className="grid grid-cols-7 mb-6 w-full h-auto">
              {tabs.map(({ id, label, icon: Icon }) => (
                <TabsTrigger key={id} value={id} className="flex flex-col gap-1 py-2 px-1 text-[11px] leading-tight">
                  <Icon className="h-4 w-4" />
                  <span className="hidden sm:inline">{label}</span>
                </TabsTrigger>
              ))}
            </TabsList>

            {/* DETAILS */}
            <TabsContent value="details">
              <Section title="Load Details">
                <Grid>
                  <F label="Load Number *"><Input value={form.load_number} onChange={(e) => set("load_number", e.target.value)} /></F>
                  <F label="Status">
                    <Select value={form.status} onValueChange={(v) => set("status", v as FormState["status"])}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>)}</SelectContent>
                    </Select>
                  </F>
                  <F label="Dispatcher Assigned">
                    <Input disabled value={isSuperAdmin ? "Super Admin (you)" : (user?.email ?? "")} />
                  </F>
                  <F label="Booked By">
                    {isSuperAdmin ? (
                      <Select value={form.booked_by_user_id || user?.id || ""} onValueChange={(v) => set("booked_by_user_id", v)}>
                        <SelectTrigger><SelectValue placeholder="Select user" /></SelectTrigger>
                        <SelectContent>
                          {(dispatchersQ.data ?? []).map((d) => (
                            <SelectItem key={d.id} value={d.id}>{d.full_name || d.email}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input disabled value={user?.email ?? ""} />
                    )}
                  </F>
                  <F label="Customer (display)"><Input value={form.customer_name} onChange={(e) => set("customer_name", e.target.value)} /></F>
                  <F label="Commodity"><Input value={form.commodity} onChange={(e) => set("commodity", e.target.value)} placeholder="e.g. General Freight" /></F>
                  <F label="Pickup Date & Time"><Input type="datetime-local" value={form.pickup_time} onChange={(e) => set("pickup_time", e.target.value)} /></F>
                  <F label="Delivery Date & Time"><Input type="datetime-local" value={form.delivery_time} onChange={(e) => set("delivery_time", e.target.value)} /></F>
                  <F label="Total Miles"><Input type="number" value={form.total_miles} onChange={(e) => set("total_miles", e.target.value)} /></F>
                  <F label="Weight (lbs)"><Input type="number" value={form.weight_lbs} onChange={(e) => set("weight_lbs", e.target.value)} /></F>
                  <F label="Truck Type">
                    <Select value={form.truck_type} onValueChange={(v) => set("truck_type", v as FormState["truck_type"])}>
                      <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                      <SelectContent>{TRUCK_TYPES.map((t) => <SelectItem key={t} value={t}>{t.replace("_", " ")}</SelectItem>)}</SelectContent>
                    </Select>
                  </F>
                </Grid>
                <Grid cols={1}>
                  <F label="Equipment Notes"><Textarea rows={2} value={form.equipment_notes} onChange={(e) => set("equipment_notes", e.target.value)} /></F>
                  <F label="Load Notes (external)"><Textarea rows={2} value={form.notes} onChange={(e) => set("notes", e.target.value)} /></F>
                  <F label="Internal Notes"><Textarea rows={2} value={form.internal_notes} onChange={(e) => set("internal_notes", e.target.value)} /></F>
                  <F label="Driver Instructions"><Textarea rows={2} value={form.driver_instructions} onChange={(e) => set("driver_instructions", e.target.value)} /></F>
                </Grid>
              </Section>
            </TabsContent>

            {/* SHIPPER */}
            <TabsContent value="shipper">
              <Section title="Shipper / Customer">
                <p className="text-xs text-muted-foreground mb-4">Shippers are centrally managed by Super Admin. Only approved records appear below.</p>
                <Grid>
                  <F label="Shipper Company *" className="md:col-span-2">
                    <SearchableCombobox
                      value={form.shipper_id}
                      onChange={handleShipperChange}
                      options={(shippersQ.data ?? []).map((s) => ({ value: s.id, label: s.name, hint: s.mc_number ? `MC ${s.mc_number}` : undefined }))}
                      placeholder="Search shippers…"
                    />
                  </F>
                  <F label="Contact Name"><Input disabled value={selectedShipper?.contact_name ?? ""} /></F>
                  <F label="Phone"><Input disabled value={selectedShipper?.contact_phone ?? ""} /></F>
                  <F label="Email"><Input disabled value={selectedShipper?.contact_email ?? ""} /></F>
                  <F label="MC Number"><Input disabled value={selectedShipper?.mc_number ?? ""} /></F>
                  <F label="Billing Address" className="md:col-span-2"><Input disabled value={selectedShipper?.billing_address ?? ""} /></F>
                  <F label="Payment Terms"><Input disabled value={selectedShipper?.payment_terms ?? ""} /></F>
                  <F label="Credit Score"><Input disabled value={selectedShipper?.credit_score ?? ""} /></F>
                </Grid>
                <Grid>
                  <F label="Pickup Address" className="md:col-span-2"><Input value={form.pickup_address} onChange={(e) => set("pickup_address", e.target.value)} /></F>
                  <F label="Origin (city, state)"><Input value={form.origin} onChange={(e) => set("origin", e.target.value)} placeholder="Chicago, IL" /></F>
                  <F label="Appointment Type">
                    <Select value={form.pickup_appointment_type} onValueChange={(v) => set("pickup_appointment_type", v)}>
                      <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                      <SelectContent>{APPT_TYPES.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent>
                    </Select>
                  </F>
                </Grid>
                <Grid cols={1}>
                  <F label="Pickup Instructions"><Textarea rows={2} value={form.pickup_instructions} onChange={(e) => set("pickup_instructions", e.target.value)} /></F>
                </Grid>
              </Section>
            </TabsContent>

            {/* RECEIVER */}
            <TabsContent value="receiver">
              <Section title="Receiver / Consignee">
                <Grid>
                  <F label="Receiver Company"><Input value={form.receiver_company} onChange={(e) => set("receiver_company", e.target.value)} /></F>
                  <F label="Contact Person"><Input value={form.receiver_contact} onChange={(e) => set("receiver_contact", e.target.value)} /></F>
                  <F label="Phone"><Input value={form.receiver_phone} onChange={(e) => set("receiver_phone", e.target.value)} /></F>
                  <F label="Destination (city, state)"><Input value={form.destination} onChange={(e) => set("destination", e.target.value)} placeholder="Dallas, TX" /></F>
                  <F label="Delivery Address" className="md:col-span-2"><Input value={form.delivery_address} onChange={(e) => set("delivery_address", e.target.value)} /></F>
                  <F label="Delivery Appointment Type">
                    <Select value={form.delivery_appointment_type} onValueChange={(v) => set("delivery_appointment_type", v)}>
                      <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                      <SelectContent>{APPT_TYPES.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent>
                    </Select>
                  </F>
                </Grid>
                <Grid cols={1}>
                  <F label="Delivery Instructions"><Textarea rows={2} value={form.delivery_instructions} onChange={(e) => set("delivery_instructions", e.target.value)} /></F>
                </Grid>
              </Section>
            </TabsContent>

            {/* CARRIER */}
            <TabsContent value="carrier">
              <Section title="Carrier">
                <p className="text-xs text-muted-foreground mb-4">Carriers are centrally managed by Super Admin. Only approved records appear below.</p>
                <Grid>
                  <F label="Carrier *" className="md:col-span-2">
                    <SearchableCombobox
                      value={form.carrier_id}
                      onChange={(v) => set("carrier_id", v)}
                      options={(carriersQ.data ?? []).map((c) => ({ value: c.id, label: c.name, hint: c.mc_number ? `MC ${c.mc_number}` : undefined }))}
                      placeholder="Search carriers…"
                    />
                  </F>
                  <F label="MC Number"><Input disabled value={selectedCarrier?.mc_number ?? ""} /></F>
                  <F label="DOT Number"><Input disabled value={selectedCarrier?.dot_number ?? ""} /></F>
                  <F label="Contact"><Input disabled value={selectedCarrier?.contact_name ?? ""} /></F>
                  <F label="Phone"><Input disabled value={selectedCarrier?.contact_phone ?? selectedCarrier?.carrier_phone ?? ""} /></F>
                  <F label="Insurance Expiry"><Input disabled value={selectedCarrier?.insurance_expiry ?? ""} /></F>
                  <F label="Compliance Status"><Input disabled value={selectedCarrier?.compliance_status ?? ""} /></F>
                  <F label="Carrier Notes" className="md:col-span-2"><Textarea disabled rows={2} value={selectedCarrier?.notes ?? ""} /></F>
                </Grid>
              </Section>
            </TabsContent>

            {/* DRIVER */}
            <TabsContent value="driver">
              <Section title="Driver">
                <Grid>
                  <F label="Driver" className="md:col-span-2">
                    <SearchableCombobox
                      value={form.driver_id}
                      onChange={(v) => set("driver_id", v)}
                      options={(driversQ.data ?? []).map((d) => ({ value: d.id, label: d.name, hint: d.phone || undefined }))}
                      placeholder="Search drivers…"
                    />
                  </F>
                  <F label="Truck Number"><Input disabled value={selectedDriver?.truck_number ?? ""} /></F>
                  <F label="Trailer Number"><Input disabled value={selectedDriver?.trailer_number ?? ""} /></F>
                  <F label="Phone"><Input disabled value={selectedDriver?.phone ?? ""} /></F>
                  <F label="Current Location"><Input disabled value={selectedDriver?.current_location ?? ""} /></F>
                  <F label="Status"><Input disabled value={selectedDriver?.status ?? ""} /></F>
                </Grid>
              </Section>
            </TabsContent>

            {/* EQUIPMENT */}
            <TabsContent value="equipment">
              <Section title="Equipment & Freight Details">
                <Grid>
                  <F label="Trailer Type">
                    <Select value={form.truck_type} onValueChange={(v) => set("truck_type", v as FormState["truck_type"])}>
                      <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                      <SelectContent>{TRUCK_TYPES.map((t) => <SelectItem key={t} value={t}>{t.replace("_", " ")}</SelectItem>)}</SelectContent>
                    </Select>
                  </F>
                  <F label="Freight Class"><Input value={form.freight_class} onChange={(e) => set("freight_class", e.target.value)} placeholder="e.g. 70" /></F>
                  <F label="Piece Count"><Input type="number" value={form.piece_count} onChange={(e) => set("piece_count", e.target.value)} /></F>
                  <F label="Pallet Count"><Input type="number" value={form.pallet_count} onChange={(e) => set("pallet_count", e.target.value)} /></F>
                  <F label="Load Value ($)"><Input type="number" value={form.load_value} onChange={(e) => set("load_value", e.target.value)} /></F>
                  <F label="Dimensions"><Input value={form.dimensions} onChange={(e) => set("dimensions", e.target.value)} placeholder="48x40x60" /></F>
                  <F label="Temperature Controlled">
                    <div className="flex items-center h-9"><Switch checked={form.temperature_controlled} onCheckedChange={(v) => set("temperature_controlled", v)} /></div>
                  </F>
                  <F label="Hazmat">
                    <div className="flex items-center h-9"><Switch checked={form.hazmat} onCheckedChange={(v) => set("hazmat", v)} /></div>
                  </F>
                  {form.hazmat && (
                    <F label="Hazmat Class"><Input value={form.hazmat_class} onChange={(e) => set("hazmat_class", e.target.value)} /></F>
                  )}
                </Grid>
                <Grid cols={1}>
                  <F label="Special Handling Instructions"><Textarea rows={2} value={form.special_handling} onChange={(e) => set("special_handling", e.target.value)} /></F>
                </Grid>
              </Section>
            </TabsContent>

            {/* FINANCIAL */}
            <TabsContent value="financial">
              <Section title="Financial">
                <Grid>
                  <F label="Gross Revenue ($)"><Input type="number" value={form.gross_revenue} onChange={(e) => set("gross_revenue", e.target.value)} /></F>
                  <F label="Carrier Pay ($)"><Input type="number" value={form.carrier_pay} onChange={(e) => set("carrier_pay", e.target.value)} /></F>
                  <F label="Dispatcher Commission ($)">
                    <Input
                      type="number"
                      value={form.dispatcher_commission}
                      disabled={!isSuperAdmin}
                      onChange={(e) => set("dispatcher_commission", e.target.value)}
                    />
                  </F>
                  <F label="Lumper Fee ($)"><Input type="number" value={form.lumper_fee} onChange={(e) => set("lumper_fee", e.target.value)} /></F>
                  <F label="Detention ($)"><Input type="number" value={form.detention} onChange={(e) => set("detention", e.target.value)} /></F>
                  <F label="Layover ($)"><Input type="number" value={form.layover} onChange={(e) => set("layover", e.target.value)} /></F>
                  <F label="Other Expenses ($)"><Input type="number" value={form.other_expenses} onChange={(e) => set("other_expenses", e.target.value)} /></F>
                  <F label={`Factoring (${(rates.standardFactoringRate * 100).toFixed(2)}%)`}>
                    <div className="flex items-center h-9 gap-2">
                      <Switch checked={form.factoring_enabled} onCheckedChange={(v) => set("factoring_enabled", v)} />
                      <span className="text-xs text-muted-foreground">{form.factoring_enabled ? "On — fee applied" : "Off — no factoring fee"}</span>
                    </div>
                  </F>
                  <F label="Quick Pay">
                    <div className="flex items-center h-9"><Switch checked={form.quick_pay} onCheckedChange={(v) => set("quick_pay", v)} /></div>
                  </F>
                  <F label="Payment Status">
                    <Select value={form.payment_status} onValueChange={(v) => set("payment_status", v)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="unpaid">Unpaid</SelectItem>
                        <SelectItem value="partial">Partial</SelectItem>
                        <SelectItem value="paid">Paid</SelectItem>
                      </SelectContent>
                    </Select>
                  </F>
                  <F label="Invoice Status">
                    <Select value={form.invoice_status} onValueChange={(v) => set("invoice_status", v)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="not_invoiced">Not invoiced</SelectItem>
                        <SelectItem value="invoiced">Invoiced</SelectItem>
                        <SelectItem value="paid">Paid</SelectItem>
                      </SelectContent>
                    </Select>
                  </F>
                </Grid>

                <Card className="mt-6 bg-muted/20">
                  <CardHeader className="pb-2"><CardTitle className="text-sm">Live Calculation</CardTitle></CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                      <Calc label="Gross Revenue" value={fmtUSD(fin.grossRevenue)} />
                      <Calc label="Carrier Pay" value={fmtUSD(fin.carrierPay)} />
                      <Calc label="Gross Margin" value={fmtUSD(fin.grossMargin)} />
                      {form.factoring_enabled
                        ? <Calc label={`Standard Factoring (${(rates.standardFactoringRate * 100).toFixed(2)}%)`} value={`− ${fmtUSD(fin.standardFactoringFee)}`} tone="bad" />
                        : <Calc label="Standard Factoring" value="Off" />}
                      {fin.quickPayApplied && (
                        <>
                          <Calc label={`Quick Pay (${(rates.quickPayRate * 100).toFixed(2)}%)`} value={`− ${fmtUSD(fin.quickPayDeduction)}`} tone="bad" />
                          {isSuperAdmin && (
                            <>
                              <Calc label={`QP Factoring Share (${(rates.quickPayFactoringShare * 100).toFixed(2)}%)`} value={fmtUSD(fin.quickPayFactoringShare)} />
                              <Calc label={`Company QP Profit (${(rates.quickPayCompanyShare * 100).toFixed(2)}%)`} value={`+ ${fmtUSD(fin.quickPayCompanyShare)}`} tone="good" />
                            </>
                          )}
                          <Calc label="Final Carrier Pay" value={fmtUSD(fin.finalCarrierPay)} />
                        </>
                      )}
                      <Calc label="Other Expenses" value={`− ${fmtUSD(fin.otherExpenses)}`} />
                      <Calc
                        label={`User Commission (${userCommissionPct.toFixed(2)}% of Dispatcher)`}
                        value={fmtUSD(userCommission)}
                      />
                      <Calc label="Net Profit" value={fmtUSD(fin.netProfit)} tone={fin.netProfit >= 0 ? "good" : "bad"} />
                      <Calc label="Margin %" value={`${fin.marginPct.toFixed(1)}%`} tone={fin.marginPct >= 15 ? "good" : fin.marginPct >= 0 ? "neutral" : "bad"} />
                      <Calc label="RPM" value={`$${fin.rpm.toFixed(2)}`} />
                    </div>
                  </CardContent>
                </Card>
              </Section>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader><CardTitle className="text-base">{title}</CardTitle></CardHeader>
      <CardContent className="space-y-6">{children}</CardContent>
    </Card>
  );
}
function Grid({ children, cols = 3 }: { children: React.ReactNode; cols?: 1 | 2 | 3 }) {
  const c = cols === 1 ? "grid-cols-1" : cols === 2 ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1 md:grid-cols-3";
  return <div className={`grid ${c} gap-4`}>{children}</div>;
}
function F({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return <div className={`space-y-1.5 ${className}`}><Label className="text-xs text-muted-foreground">{label}</Label>{children}</div>;
}
function Stat({ label, value, tone = "neutral" }: { label: string; value: string; tone?: "good" | "bad" | "neutral" }) {
  const colour = tone === "good" ? "text-success" : tone === "bad" ? "text-destructive" : "text-foreground";
  return (
    <div className="text-right">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={`font-semibold ${colour}`}>{value}</div>
    </div>
  );
}
function Calc({ label, value, tone = "neutral" }: { label: string; value: string; tone?: "good" | "bad" | "neutral" }) {
  const colour = tone === "good" ? "text-success" : tone === "bad" ? "text-destructive" : "text-foreground";
  return (
    <div>
      <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={`text-lg font-semibold ${colour}`}>{value}</div>
    </div>
  );
}
