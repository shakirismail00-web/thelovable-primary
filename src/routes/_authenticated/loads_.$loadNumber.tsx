import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatusPill } from "@/components/StatusPill";
import { fmtUSD } from "@/lib/format";
import { computeFinancials } from "@/lib/finance";
import { daysBetween, regenerateAccountingForLoad } from "@/lib/invoices";
import { useFinanceRates } from "@/hooks/use-finance-settings";
import {
  ArrowLeft, MapPin, Truck, Building2, User, Package, DollarSign, FileText,
  Upload, Download, Trash2, Send, Edit, FilePlus, Receipt, ClipboardList,
  CheckCircle2, Circle, Clock, Plus, StickyNote, Wrench, RefreshCw,
} from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { generateRateCon, generateBOL, generateInvoice, generateInvoiceNumber } from "@/lib/pdf-docs";
import { SendToCarrierDialog } from "@/components/SendToCarrierDialog";

export const Route = createFileRoute("/_authenticated/loads_/$loadNumber")({
  component: LoadDetailPage,
});

const STATUSES = ["pending", "booked", "in_transit", "delivered", "tonu", "cancelled", "paid"] as const;
const STATUS_STAGES = ["booked", "ratecon_accepted", "dispatched", "pickup", "in_transit", "delivered"] as const;
const DOC_TYPES = [
  { key: "rate_confirmation", label: "Rate Confirmation" },
  { key: "bol", label: "BOL" },
  { key: "pod", label: "POD" },
  { key: "invoice", label: "Invoice" },
  { key: "insurance", label: "Insurance" },
  { key: "carrier_packet", label: "Carrier Packet" },
  { key: "other", label: "Other" },
] as const;

function statusTone(status: string): string {
  switch (status) {
    case "booked": return "bg-chart-1/20 text-chart-1 border-chart-1/30";
    case "pickup": return "bg-warning/15 text-warning border-warning/30";
    case "in_transit": return "bg-chart-3/20 text-chart-3 border-chart-3/30";
    case "delivered":
    case "paid": return "bg-success/15 text-success border-success/30";
    case "cancelled": return "bg-destructive/15 text-destructive border-destructive/30";
    default: return "bg-muted text-muted-foreground border-border";
  }
}

function stageIndex(status: string): number {
  if (status === "delivered" || status === "paid") return 5;
  if (status === "in_transit") return 4;
  if (status === "booked") return 2;
  if (status === "pending") return 0;
  return 0;
}

function LoadDetailPage() {
  const { loadNumber } = Route.useParams();
  const { user } = useAuth();
  const rates = useFinanceRates();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const loadQ = useQuery({
    queryKey: ["load-detail", loadNumber],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("loads")
        .select("*, carriers(name, mc_number, contact_phone), shippers(name, mc_number), drivers(name, phone, truck_number, trailer_number)")
        .eq("load_number", loadNumber)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const load = loadQ.data;
  const loadId = load?.id;

  const stopsQ = useQuery({
    queryKey: ["load-stops", loadId],
    queryFn: async () => (await supabase.from("load_stops").select("*").eq("load_id", loadId!).order("sequence")).data ?? [],
    enabled: !!loadId,
  });
  const docsQ = useQuery({
    queryKey: ["load-docs", loadId],
    queryFn: async () => (await supabase.from("load_documents").select("*").eq("load_id", loadId!).order("created_at", { ascending: false })).data ?? [],
    enabled: !!loadId,
  });
  const notesQ = useQuery({
    queryKey: ["load-notes", loadId],
    queryFn: async () => (await supabase.from("load_notes").select("*").eq("load_id", loadId!).order("created_at", { ascending: false })).data ?? [],
    enabled: !!loadId,
  });
  const rateconSigQ = useQuery({
    queryKey: ["load-ratecon-sig", loadId],
    queryFn: async () => (await supabase.from("ratecon_signatures").select("signed_at").eq("load_id", loadId!).not("signed_at", "is", null).order("signed_at", { ascending: false }).limit(1)).data ?? [],
    enabled: !!loadId,
  });
  const historyQ = useQuery({
    queryKey: ["load-status-history", loadId],
    queryFn: async () => (await supabase.from("load_status_history").select("*").eq("load_id", loadId!).order("created_at", { ascending: false })).data ?? [],
    enabled: !!loadId,
  });
  const activityQ = useQuery({
    queryKey: ["load-activity-log", loadId],
    queryFn: async () => (await supabase.from("load_activity_log").select("*").eq("load_id", loadId!).order("created_at", { ascending: false })).data ?? [],
    enabled: !!loadId,
  });
  const profilesQ = useQuery({
    queryKey: ["profiles-min"],
    queryFn: async () => (await supabase.from("profiles").select("id,full_name,email")).data ?? [],
  });
  const customerInvoiceQ = useQuery({
    queryKey: ["load-customer-invoice", loadId],
    queryFn: async () => (await supabase.from("customer_invoices").select("id, invoice_number, status, amount, paid_amount, balance, due_date").eq("load_id", loadId!).maybeSingle()).data,
    enabled: !!loadId,
  });
  const carrierPaymentQ = useQuery({
    queryKey: ["load-carrier-payment", loadId],
    queryFn: async () => (await supabase.from("carrier_payments").select("id, carrier_invoice_number, status, amount, paid_amount, balance, due_date, invoice_received_date, delivery_date").eq("load_id", loadId!).maybeSingle()).data,
    enabled: !!loadId,
  });
  const profileMap = new Map((profilesQ.data ?? []).map((p) => [p.id, p.full_name || p.email || ""]));

  const factoringEnabled = load ? (load as { factoring_enabled?: boolean }).factoring_enabled !== false : true;
  const effectiveRates = factoringEnabled ? rates : { ...rates, standardFactoringRate: 0 };
  const fin = load ? computeFinancials({
    grossRevenue: Number(load.gross_revenue) + Number(load.detention || 0) + Number(load.layover || 0),
    carrierPay: Number(load.carrier_pay),
    otherExpenses: Number(load.dispatcher_commission || 0) + Number(load.lumper_fee || 0) + Number(load.other_expenses || 0),
    quickPay: !!load.quick_pay,
    miles: Number(load.total_miles || 0),
  }, effectiveRates) : null;

  const updateStatus = useMutation({
    mutationFn: async (status: string) => {
      const { error } = await supabase.from("loads").update({ status: status as "pending" }).eq("id", loadId!);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["load-detail", loadNumber] });
      qc.invalidateQueries({ queryKey: ["load-customer-invoice", loadId] });
      qc.invalidateQueries({ queryKey: ["load-carrier-payment", loadId] });
      qc.invalidateQueries({ queryKey: ["load-status-history", loadId] });
      qc.invalidateQueries({ queryKey: ["load-activity-log", loadId] });
      qc.invalidateQueries({ queryKey: ["loads"] });
      toast.success("Status updated");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const regenerateFinancials = useMutation({
    mutationFn: async () => regenerateAccountingForLoad(loadId!),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["load-customer-invoice", loadId] });
      qc.invalidateQueries({ queryKey: ["load-carrier-payment", loadId] });
      qc.invalidateQueries({ queryKey: ["load-detail", loadNumber] });
      toast.success("Financials synced from load");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const [noteBody, setNoteBody] = useState("");
  const addNote = useMutation({
    mutationFn: async () => {
      if (!noteBody.trim() || !load) return;
      const { error } = await supabase.from("load_notes").insert({
        load_id: load.id,
        assigned_dispatcher_id: load.assigned_dispatcher_id,
        author_user_id: user?.id,
        body: noteBody.trim(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setNoteBody("");
      qc.invalidateQueries({ queryKey: ["load-notes", loadId] });
      toast.success("Note added");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // Stops
  const [newStop, setNewStop] = useState({ stop_type: "pickup", facility_name: "", address: "", appointment_time: "", contact_name: "", contact_phone: "", instructions: "" });
  const addStop = useMutation({
    mutationFn: async () => {
      if (!load) return;
      const { error } = await supabase.from("load_stops").insert({
        load_id: load.id,
        assigned_dispatcher_id: load.assigned_dispatcher_id,
        stop_type: newStop.stop_type,
        sequence: (stopsQ.data?.length ?? 0) + 1,
        facility_name: newStop.facility_name || null,
        address: newStop.address || null,
        appointment_time: newStop.appointment_time ? new Date(newStop.appointment_time).toISOString() : null,
        contact_name: newStop.contact_name || null,
        contact_phone: newStop.contact_phone || null,
        instructions: newStop.instructions || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setNewStop({ stop_type: "pickup", facility_name: "", address: "", appointment_time: "", contact_name: "", contact_phone: "", instructions: "" });
      qc.invalidateQueries({ queryKey: ["load-stops", loadId] });
      toast.success("Stop added");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const deleteStop = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("load_stops").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["load-stops", loadId] }),
  });

  // Documents
  const fileRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [docType, setDocType] = useState<string>("rate_confirmation");
  const [sendDialogOpen, setSendDialogOpen] = useState(false);

  const uploadDoc = useMutation({
    mutationFn: async (file: File) => {
      if (!load || !user) throw new Error("Not ready");
      const path = `${user.id}/${load.id}/${Date.now()}-${file.name}`;
      const { error: upErr } = await supabase.storage.from("load-documents").upload(path, file);
      if (upErr) throw upErr;
      const { error: insErr } = await supabase.from("load_documents").insert({
        load_id: load.id,
        assigned_dispatcher_id: load.assigned_dispatcher_id,
        type: docType as "other",
        file_name: file.name,
        file_path: path,
        uploaded_by: user.id,
      });
      if (insErr) throw insErr;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["load-docs", loadId] });
      qc.invalidateQueries({ queryKey: ["load-carrier-payment", loadId] });
      toast.success("Document uploaded");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteDoc = useMutation({
    mutationFn: async (doc: { id: string; file_path: string }) => {
      await supabase.storage.from("load-documents").remove([doc.file_path]);
      const { error } = await supabase.from("load_documents").delete().eq("id", doc.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["load-docs", loadId] });
      toast.success("Document removed");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const openDoc = async (path: string, download = false) => {
    const { data, error } = await supabase.storage.from("load-documents").createSignedUrl(path, 60 * 10, { download });
    if (error) return toast.error(error.message);
    window.open(data.signedUrl, "_blank");
  };

  const handleFiles = (files: FileList | null) => {
    if (!files) return;
    Array.from(files).forEach((f) => uploadDoc.mutate(f));
  };

  // ── Generated PDF docs (RateCon / BOL / Invoice) ──
  const generateDoc = useMutation({
    mutationFn: async (kind: "rate_confirmation" | "bol" | "invoice") => {
      if (!load || !user) throw new Error("Not ready");
      const dispatcherName = profileMap.get(load.assigned_dispatcher_id) || "—";
      let doc;
      let prefix: string;
      if (kind === "rate_confirmation") {
        doc = generateRateCon(load, dispatcherName);
        prefix = "RateCon";
      } else if (kind === "bol") {
        doc = generateBOL(load);
        prefix = "BOL";
      } else {
        const invNum = generateInvoiceNumber(load.load_number);
        const invDate = new Date();
        const terms = "Net 30";
        const dueDate = new Date(invDate.getTime() + 30 * 24 * 60 * 60 * 1000);
        doc = generateInvoice(load, { invoiceNumber: invNum, invoiceDate: invDate, dueDate, paymentTerms: terms });
        prefix = `Invoice-${invNum}`;
      }
      const blob = doc.output("blob");
      const fileName = `${prefix}-${load.load_number}-${Date.now()}.pdf`;
      const path = `${user.id}/${load.id}/${fileName}`;
      const { error: upErr } = await supabase.storage
        .from("load-documents")
        .upload(path, blob, { contentType: "application/pdf", upsert: false });
      if (upErr) throw upErr;
      // Remove older generated docs of same kind (replace versions)
      const existing = (docsQ.data ?? []).filter((d) => d.type === kind);
      for (const old of existing) {
        await supabase.storage.from("load-documents").remove([old.file_path]);
        await supabase.from("load_documents").delete().eq("id", old.id);
      }
      const { error: insErr } = await supabase.from("load_documents").insert({
        load_id: load.id,
        assigned_dispatcher_id: load.assigned_dispatcher_id,
        type: kind as "other",
        file_name: fileName,
        file_path: path,
        uploaded_by: user.id,
      });
      if (insErr) throw insErr;
      // Open preview in a new tab immediately
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank");
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      return kind;
    },
    onSuccess: (kind) => {
      qc.invalidateQueries({ queryKey: ["load-docs", loadId] });
      qc.invalidateQueries({ queryKey: ["load-detail", loadNumber] });
      qc.invalidateQueries({ queryKey: ["invoices"] });
      const label = kind === "rate_confirmation" ? "Rate Confirmation" : kind === "bol" ? "BOL" : "Invoice";
      toast.success(`${label} generated`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // ── Loading / not found ──
  if (loadQ.isLoading) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-24 w-full" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Skeleton className="h-64" /><Skeleton className="h-64" /><Skeleton className="h-64" />
        </div>
      </div>
    );
  }
  if (!load) {
    return (
      <div className="p-10 text-center">
        <p className="text-muted-foreground">Load <span className="font-mono">{loadNumber}</span> not found.</p>
        <Button asChild variant="outline" className="mt-4"><Link to="/loads">Back to loads</Link></Button>
      </div>
    );
  }

  const carrierName = load.carriers?.name || "—";
  const shipperName = load.shippers?.name || load.customer_name || "—";
  const dispatcherName = profileMap.get(load.assigned_dispatcher_id) || "—";
  const bookedByName = load.booked_by_user_id ? profileMap.get(load.booked_by_user_id) || "—" : "—";
  const rateconSigned = (rateconSigQ.data?.length ?? 0) > 0;
  const baseStage = stageIndex(load.status);
  const currentStage = rateconSigned ? Math.max(baseStage, 1) : baseStage;
  const ar = customerInvoiceQ.data;
  const ap = carrierPaymentQ.data;
  const apAging = ap?.invoice_received_date || ap?.delivery_date ? daysBetween(ap.invoice_received_date || ap.delivery_date) : 0;

  return (
    <div className="flex flex-col">
      {/* Sticky header */}
      <div className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur">
        <div className="px-6 py-4 flex flex-wrap items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/loads"><ArrowLeft className="h-4 w-4" /></Link>
          </Button>
          <div className="min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-lg font-semibold font-mono">{load.load_number}</h1>
              <span className={cn("inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize", statusTone(load.status))}>
                {load.status.replace("_", " ")}
              </span>
            </div>
            <div className="text-xs text-muted-foreground mt-0.5 truncate">
              {shipperName} · {carrierName} · Dispatcher: {dispatcherName}
            </div>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-4 text-xs">
            <HeaderStat label="Revenue" value={fmtUSD(Number(load.gross_revenue))} />
            <HeaderStat label="Profit" value={fmtUSD(fin?.netProfit ?? 0)} tone={(fin?.netProfit ?? 0) >= 0 ? "good" : "bad"} />
            <HeaderStat label="Pickup" value={load.pickup_time ? new Date(load.pickup_time).toLocaleDateString() : (load.pickup_date ? new Date(load.pickup_date).toLocaleDateString() : "—")} />
            <HeaderStat label="Delivery" value={load.delivery_time ? new Date(load.delivery_time).toLocaleDateString() : (load.delivery_date ? new Date(load.delivery_date).toLocaleDateString() : "—")} />
          </div>
        </div>
      </div>

      <div className="p-6 space-y-6 max-w-7xl mx-auto w-full">
        {/* Action bar */}
        <div className="flex flex-wrap gap-2">
          <Select value={load.status} onValueChange={(v) => updateStatus.mutate(v)}>
            <SelectTrigger className="h-9 w-44"><SelectValue /></SelectTrigger>
            <SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>)}</SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={() => generateDoc.mutate("rate_confirmation")} disabled={generateDoc.isPending}>
            <FilePlus className="h-4 w-4 mr-1" />Generate Rate Con
          </Button>
          <Button variant="outline" size="sm" onClick={() => generateDoc.mutate("bol")} disabled={generateDoc.isPending}>
            <ClipboardList className="h-4 w-4 mr-1" />Generate BOL
          </Button>
          <Button variant="outline" size="sm" onClick={() => generateDoc.mutate("invoice")} disabled={generateDoc.isPending}>
            <Receipt className="h-4 w-4 mr-1" />Preview Invoice
          </Button>
          <Button variant="outline" size="sm" onClick={() => setSendDialogOpen(true)} disabled={!load.carrier_id}>
            <Send className="h-4 w-4 mr-1" />Send to Carrier
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate({ to: "/loads/new" })}>
            <Edit className="h-4 w-4 mr-1" />Edit Load
          </Button>
        </div>

        {/* Progress tracker */}
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-sm">Shipment Progress</CardTitle></CardHeader>
          <CardContent>
            <div className="flex items-center justify-between gap-2">
              {STATUS_STAGES.map((stage, i) => {
                const reached = i <= currentStage;
                const active = i === currentStage;
                return (
                  <div key={stage} className="flex items-center flex-1 last:flex-initial">
                    <div className="flex flex-col items-center gap-1">
                      <div className={cn(
                        "h-9 w-9 rounded-full flex items-center justify-center border-2 transition-colors",
                        reached ? "bg-primary/15 border-primary text-primary" : "bg-muted border-border text-muted-foreground",
                        active && "ring-2 ring-primary/30",
                      )}>
                        {reached ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4" />}
                      </div>
                      <span className={cn("text-[10px] uppercase tracking-wider", reached ? "text-foreground" : "text-muted-foreground")}>
                        {stage.replace(/_/g, " ")}
                      </span>
                    </div>
                    {i < STATUS_STAGES.length - 1 && (
                      <div className={cn("flex-1 h-0.5 mx-2", i < currentStage ? "bg-primary" : "bg-border")} />
                    )}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Load Summary */}
          <Card className="lg:col-span-2">
            <CardHeader className="pb-3"><CardTitle className="text-sm flex items-center gap-2"><Package className="h-4 w-4" />Load Summary</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 md:grid-cols-3 gap-x-6 gap-y-3 text-sm">
              <Field icon={Building2} label="Customer" value={load.customer_name} />
              <Field icon={User} label="Booked By" value={bookedByName} />
              <Field icon={Truck} label="Carrier" value={carrierName} />
              <Field icon={Package} label="Commodity" value={load.commodity} />
              <Field icon={Wrench} label="Equipment" value={load.truck_type?.replace("_", " ")} />
              <Field label="Weight" value={load.weight_lbs ? `${Number(load.weight_lbs).toLocaleString()} lbs` : null} />
              <Field label="Miles" value={load.total_miles ? `${Number(load.total_miles).toLocaleString()}` : null} />
              <Field label="Pieces" value={load.piece_count} />
              <Field label="Pallets" value={load.pallet_count} />
              <Field label="Reference #" value={load.load_number} />
              <Field label="Hazmat" value={load.hazmat ? (load.hazmat_class || "Yes") : "No"} />
              <Field label="Temp Controlled" value={load.temperature_controlled ? "Yes" : "No"} />
              {load.notes && (
                <div className="col-span-full pt-2 border-t border-border">
                  <div className="text-xs uppercase tracking-wider text-muted-foreground mb-1">Notes</div>
                  <div className="text-sm text-foreground/90">{load.notes}</div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Financials */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-3">
                <CardTitle className="text-sm flex items-center gap-2"><DollarSign className="h-4 w-4" />Financials</CardTitle>
                <Button variant="ghost" size="sm" onClick={() => regenerateFinancials.mutate()} disabled={regenerateFinancials.isPending}>
                  <RefreshCw className={cn("h-3.5 w-3.5 mr-1", regenerateFinancials.isPending && "animate-spin")} />Sync
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="rounded-md border border-border p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">Customer side</div>
                  {ar?.status ? <StatusPill status={ar.status} /> : null}
                </div>
                <FinRow label="Invoice #" value={ar?.invoice_number || "Auto-sync pending"} />
                <FinRow label="Invoice amount" value={fmtUSD(Number(ar?.amount ?? load.gross_revenue ?? 0))} />
                <FinRow label="Paid" value={fmtUSD(Number(ar?.paid_amount ?? 0))} />
                <FinRow label="Balance" value={fmtUSD(Number(ar?.balance ?? ar?.amount ?? load.gross_revenue ?? 0))} bold />
                <FinRow label="Due date" value={ar?.due_date ? new Date(ar.due_date).toLocaleDateString() : "—"} />
              </div>

              <div className="rounded-md border border-border p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">Carrier side</div>
                  {ap?.status ? <StatusPill status={ap.status} /> : null}
                </div>
                <FinRow label="Bill #" value={ap?.carrier_invoice_number || "Auto-sync pending"} />
                <FinRow label="Amount owed" value={fmtUSD(Number(ap?.amount ?? load.carrier_pay ?? 0))} />
                <FinRow label="Paid" value={fmtUSD(Number(ap?.paid_amount ?? 0))} />
                <FinRow label="Balance" value={fmtUSD(Number(ap?.balance ?? ap?.amount ?? load.carrier_pay ?? 0))} bold />
                <FinRow label="Aging" value={ap?.status === "paid" ? "—" : `${apAging}d`} />
                <FinRow label="Due date" value={ap?.due_date ? new Date(ap.due_date).toLocaleDateString() : "—"} />
              </div>

              <div className="border-t border-border my-2" />
              <FinRow label="Revenue" value={fmtUSD(Number(load.gross_revenue))} />
              <FinRow label="Carrier Cost" value={fmtUSD(Number(load.carrier_pay))} />
              <FinRow label="Factoring" value={fmtUSD(fin?.standardFactoringFee ?? 0)} muted />
              {fin?.quickPayApplied && <FinRow label="Quick Pay" value={fmtUSD(fin.quickPayDeduction)} muted />}
              <div className="border-t border-border my-2" />
              <FinRow label="Gross Profit" value={fmtUSD(fin?.netProfit ?? 0)} tone={(fin?.netProfit ?? 0) >= 0 ? "good" : "bad"} bold />
              <FinRow label="Margin" value={`${(fin?.marginPct ?? 0).toFixed(1)}%`} />
              <FinRow label="RPM" value={`$${(fin?.rpm ?? 0).toFixed(2)}`} />
              <div className="border-t border-border my-2" />
              <FinRow label="Payment" value={load.payment_status || "—"} capitalize />
              <FinRow label="Invoice" value={(load.invoice_status || "—").replace("_", " ")} capitalize />
              <FinRow label="Factoring Status" value={load.quick_pay ? "Quick Pay" : "Standard"} />
            </CardContent>
          </Card>
        </div>

        {/* Route & Stops */}
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-sm flex items-center gap-2"><MapPin className="h-4 w-4" />Route & Stops</CardTitle></CardHeader>
          <CardContent>
            <div className="relative pl-6 space-y-5">
              <div className="absolute left-[11px] top-2 bottom-2 w-px bg-border" />
              <Stop
                color="bg-warning"
                title={`Pickup — ${load.shippers?.name || load.customer_name || "Origin"}`}
                address={load.pickup_address || load.origin}
                time={load.pickup_time ? new Date(load.pickup_time).toLocaleString() : (load.pickup_date ?? null)}
                contact={null}
                phone={null}
                instructions={load.pickup_instructions}
                badge={load.pickup_appointment_type}
              />
              {(stopsQ.data ?? []).map((s) => (
                <Stop
                  key={s.id}
                  color={s.stop_type === "pickup" ? "bg-warning" : "bg-success"}
                  title={`${s.stop_type === "pickup" ? "Pickup" : "Delivery"} — ${s.facility_name || "Stop"}`}
                  address={s.address}
                  time={s.appointment_time ? new Date(s.appointment_time).toLocaleString() : null}
                  contact={s.contact_name}
                  phone={s.contact_phone}
                  instructions={s.instructions}
                  onDelete={() => deleteStop.mutate(s.id)}
                />
              ))}
              <Stop
                color="bg-success"
                title={`Delivery — ${load.receiver_company || "Destination"}`}
                address={load.delivery_address || load.destination}
                time={load.delivery_time ? new Date(load.delivery_time).toLocaleString() : (load.delivery_date ?? null)}
                contact={load.receiver_contact}
                phone={load.receiver_phone}
                instructions={load.delivery_instructions}
                badge={load.delivery_appointment_type}
              />
            </div>

            {/* Add stop */}
            <div className="mt-6 pt-4 border-t border-border">
              <div className="text-xs uppercase tracking-wider text-muted-foreground mb-3">Add Stop</div>
              <div className="grid grid-cols-1 md:grid-cols-6 gap-2">
                <Select value={newStop.stop_type} onValueChange={(v) => setNewStop({ ...newStop, stop_type: v })}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="pickup">Pickup</SelectItem><SelectItem value="delivery">Delivery</SelectItem></SelectContent>
                </Select>
                <Input placeholder="Facility" value={newStop.facility_name} onChange={(e) => setNewStop({ ...newStop, facility_name: e.target.value })} />
                <Input placeholder="Address" className="md:col-span-2" value={newStop.address} onChange={(e) => setNewStop({ ...newStop, address: e.target.value })} />
                <Input type="datetime-local" value={newStop.appointment_time} onChange={(e) => setNewStop({ ...newStop, appointment_time: e.target.value })} />
                <Input placeholder="Contact" value={newStop.contact_name} onChange={(e) => setNewStop({ ...newStop, contact_name: e.target.value })} />
                <Input placeholder="Phone" value={newStop.contact_phone} onChange={(e) => setNewStop({ ...newStop, contact_phone: e.target.value })} />
                <Input placeholder="Instructions" className="md:col-span-4" value={newStop.instructions} onChange={(e) => setNewStop({ ...newStop, instructions: e.target.value })} />
                <Button size="sm" onClick={() => addStop.mutate()} disabled={addStop.isPending}><Plus className="h-4 w-4 mr-1" />Add</Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Documents */}
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-sm flex items-center gap-2"><FileText className="h-4 w-4" />Documents</CardTitle></CardHeader>
          <CardContent>
            <div className="flex flex-wrap items-center gap-3 mb-4">
              <Select value={docType} onValueChange={setDocType}>
                <SelectTrigger className="h-9 w-48"><SelectValue /></SelectTrigger>
                <SelectContent>{DOC_TYPES.map((d) => <SelectItem key={d.key} value={d.key}>{d.label}</SelectItem>)}</SelectContent>
              </Select>
              <input ref={fileRef} type="file" hidden onChange={(e) => handleFiles(e.target.files)} multiple />
              <Button size="sm" onClick={() => fileRef.current?.click()}><Upload className="h-4 w-4 mr-1" />Upload</Button>
            </div>

            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFiles(e.dataTransfer.files); }}
              className={cn(
                "border-2 border-dashed rounded-lg p-6 text-center transition-colors cursor-pointer",
                dragOver ? "border-primary bg-primary/5" : "border-border hover:border-primary/40",
              )}
              onClick={() => fileRef.current?.click()}
            >
              <Upload className="h-6 w-6 mx-auto mb-2 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Drag & drop files here, or click to browse</p>
              <p className="text-xs text-muted-foreground mt-1">Selected type: {DOC_TYPES.find((d) => d.key === docType)?.label}</p>
            </div>

            <div className="mt-4 space-y-2">
              {(docsQ.data ?? []).map((d) => (
                <div key={d.id} className="flex items-center justify-between gap-3 p-3 rounded-md border border-border hover:bg-muted/30">
                  <div className="flex items-center gap-3 min-w-0">
                    <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{d.file_name || d.file_path.split("/").pop()}</div>
                      <div className="text-xs text-muted-foreground capitalize">{d.type.replace("_", " ")} · {new Date(d.created_at).toLocaleString()}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" onClick={() => openDoc(d.file_path)} title="View"><FileText className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" onClick={() => openDoc(d.file_path, true)} title="Download"><Download className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" onClick={() => deleteDoc.mutate({ id: d.id, file_path: d.file_path })} title="Delete"><Trash2 className="h-4 w-4 text-destructive" /></Button>
                  </div>
                </div>
              ))}
              {(docsQ.data ?? []).length === 0 && (
                <div className="text-center text-sm text-muted-foreground py-6">No documents yet.</div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Activity & Notes */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-sm flex items-center gap-2"><Clock className="h-4 w-4" />Activity</CardTitle></CardHeader>
            <CardContent>
              <div className="relative pl-6 space-y-4">
                <div className="absolute left-[11px] top-2 bottom-2 w-px bg-border" />
                {(historyQ.data ?? []).map((h) => (
                  <div key={h.id} className="relative">
                    <div className="absolute -left-[18px] top-1 h-2.5 w-2.5 rounded-full bg-primary ring-4 ring-background" />
                    <div className="text-sm">
                      Status: <span className="capitalize text-muted-foreground">{h.from_status?.replace("_", " ") || "new"}</span>
                      <span className="mx-1">→</span>
                      <span className="capitalize font-medium">{h.to_status.replace("_", " ")}</span>
                    </div>
                    <div className="text-xs text-muted-foreground">{new Date(h.created_at).toLocaleString()} · {h.actor_user_id ? profileMap.get(h.actor_user_id) || "system" : "system"}</div>
                  </div>
                ))}
                {(historyQ.data ?? []).length === 0 && <div className="text-sm text-muted-foreground">No activity yet.</div>}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-sm flex items-center gap-2"><StickyNote className="h-4 w-4" />Internal Notes</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-2">
                <Textarea rows={2} placeholder="Add an internal note…" value={noteBody} onChange={(e) => setNoteBody(e.target.value)} />
                <Button size="sm" onClick={() => addNote.mutate()} disabled={!noteBody.trim() || addNote.isPending}>Post</Button>
              </div>
              <div className="space-y-2">
                {(notesQ.data ?? []).map((n) => (
                  <div key={n.id} className="p-3 rounded-md border border-border bg-muted/20">
                    <div className="text-sm whitespace-pre-wrap">{n.body}</div>
                    <div className="text-xs text-muted-foreground mt-1">
                      {n.author_user_id ? profileMap.get(n.author_user_id) || "—" : "—"} · {new Date(n.created_at).toLocaleString()}
                    </div>
                  </div>
                ))}
                {(notesQ.data ?? []).length === 0 && <div className="text-sm text-muted-foreground text-center py-4">No notes yet.</div>}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Change Log */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <ClipboardList className="h-4 w-4" />Change Log
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="relative pl-6 space-y-4">
              <div className="absolute left-[11px] top-2 bottom-2 w-px bg-border" />
              {(activityQ.data ?? []).map((a) => {
                const ts = new Date(a.created_at);
                const actor = a.actor_user_id ? profileMap.get(a.actor_user_id) || "system" : "system";
                const action = a.action.replace(/_/g, " ");
                return (
                  <div key={a.id} className="relative">
                    <div className="absolute -left-[18px] top-1 h-2.5 w-2.5 rounded-full bg-chart-3 ring-4 ring-background" />
                    <div className="text-sm">
                      <span className="font-medium capitalize">{action}</span>
                      {a.field_changed && (
                        <span className="text-muted-foreground">
                          {" "}— <span className="font-mono">{a.field_changed}</span>:{" "}
                          <span className="capitalize">{a.old_value?.replace(/_/g, " ") || "—"}</span>
                          <span className="mx-1">→</span>
                          <span className="capitalize text-foreground">{a.new_value?.replace(/_/g, " ") || "—"}</span>
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {ts.toLocaleDateString()} {ts.toLocaleTimeString()} · {actor}
                    </div>
                  </div>
                );
              })}
              {(activityQ.data ?? []).length === 0 && (
                <div className="text-sm text-muted-foreground">No changes recorded yet.</div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {user && (
        <SendToCarrierDialog
          open={sendDialogOpen}
          onOpenChange={setSendDialogOpen}
          load={load}
          dispatcherName={dispatcherName}
          userId={user.id}
          onSent={() => {
            qc.invalidateQueries({ queryKey: ["load-docs", loadId] });
            qc.invalidateQueries({ queryKey: ["load-activity", loadId] });
          }}
        />
      )}
    </div>
  );
}

function HeaderStat({ label, value, tone }: { label: string; value: string; tone?: "good" | "bad" }) {
  return (
    <div className="text-right">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={cn("font-semibold tabular-nums", tone === "good" && "text-success", tone === "bad" && "text-destructive")}>{value}</div>
    </div>
  );
}

function Field({ icon: Icon, label, value }: { icon?: React.ComponentType<{ className?: string }>; label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground flex items-center gap-1">
        {Icon && <Icon className="h-3 w-3" />}{label}
      </div>
      <div className="text-sm mt-0.5 capitalize">{value || "—"}</div>
    </div>
  );
}

function FinRow({ label, value, tone, bold, muted, capitalize }: { label: string; value: string; tone?: "good" | "bad"; bold?: boolean; muted?: boolean; capitalize?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className={cn("text-xs", muted ? "text-muted-foreground" : "text-foreground/80")}>{label}</span>
      <span className={cn("tabular-nums", bold && "font-semibold", capitalize && "capitalize", tone === "good" && "text-success", tone === "bad" && "text-destructive")}>{value}</span>
    </div>
  );
}

function Stop({ color, title, address, time, contact, phone, instructions, badge, onDelete }: {
  color: string; title: string; address?: string | null; time?: string | null;
  contact?: string | null; phone?: string | null; instructions?: string | null;
  badge?: string | null; onDelete?: () => void;
}) {
  return (
    <div className="relative">
      <div className={cn("absolute -left-[19px] top-1 h-3 w-3 rounded-full ring-4 ring-background", color)} />
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-medium flex items-center gap-2">
            {title}
            {badge && <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-muted text-muted-foreground">{badge}</span>}
          </div>
          {address && <div className="text-xs text-muted-foreground mt-0.5">{address}</div>}
          {time && <div className="text-xs text-muted-foreground mt-0.5">📅 {time}</div>}
          {(contact || phone) && <div className="text-xs text-muted-foreground mt-0.5">👤 {contact || "—"}{phone ? ` · ${phone}` : ""}</div>}
          {instructions && <div className="text-xs text-muted-foreground mt-1 italic">"{instructions}"</div>}
        </div>
        {onDelete && (
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onDelete}>
            <Trash2 className="h-3.5 w-3.5 text-destructive" />
          </Button>
        )}
      </div>
    </div>
  );
}
