import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { PageHeader, PageBody } from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { StatusPill } from "@/components/StatusPill";
import { fmtUSD } from "@/lib/format";
import { toast } from "sonner";
import { ArrowLeft, Mail, Upload } from "lucide-react";
import {
  fetchInvoiceDetail, fetchPaymentHistory, fetchInvoiceNotes,
  fetchInvoiceDocuments, fetchInvoiceAudit, fetchReminders,
  recordPayment, addInvoiceNote, addReminder, uploadInvoiceDoc, daysBetween,
} from "@/lib/invoices";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/_authenticated/invoices_/customer/$invoiceId")({
  component: CustomerInvoiceDetail,
});

function CustomerInvoiceDetail() {
  const { invoiceId } = Route.useParams();
  const { isSuperAdmin } = useAuth();
  const qc = useQueryClient();

  const invQ = useQuery({ queryKey: ["inv-detail","customer",invoiceId], queryFn: () => fetchInvoiceDetail("customer", invoiceId) });
  const histQ = useQuery({ queryKey: ["inv-hist","customer",invoiceId], queryFn: () => fetchPaymentHistory("customer", invoiceId) });
  const notesQ = useQuery({ queryKey: ["inv-notes","customer",invoiceId], queryFn: () => fetchInvoiceNotes("customer", invoiceId) });
  const docsQ = useQuery({ queryKey: ["inv-docs","customer",invoiceId], queryFn: () => fetchInvoiceDocuments("customer", invoiceId) });
  const auditQ = useQuery({ queryKey: ["inv-audit","customer",invoiceId], queryFn: () => fetchInvoiceAudit("customer", invoiceId) });
  const remQ = useQuery({ queryKey: ["inv-rem","customer",invoiceId], queryFn: () => fetchReminders("customer", invoiceId) });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["inv-detail","customer",invoiceId] });
    qc.invalidateQueries({ queryKey: ["inv-hist","customer",invoiceId] });
    qc.invalidateQueries({ queryKey: ["finance-kpis"] });
    qc.invalidateQueries({ queryKey: ["ar-invoices"] });
  };

  const inv = invQ.data as
    | (Record<string, unknown> & { id: string; invoice_number: string; amount: number; paid_amount: number; balance: number; status: string; invoice_date: string; due_date: string | null; notes: string | null; internal_notes: string | null; shippers?: { name?: string; contact_email?: string; contact_phone?: string }; loads?: Record<string, unknown> })
    | null
    | undefined;

  if (invQ.isLoading) return <PageBody>Loading…</PageBody>;
  if (!inv) return <PageBody>Invoice not found.</PageBody>;

  const ship = inv.shippers;
  const load = inv.loads as { load_number?: string; origin?: string; destination?: string; pickup_date?: string; delivery_date?: string; carrier_id?: string; gross_revenue?: number; lumper_fee?: number; detention?: number; layover?: number } | undefined;

  return (
    <>
      <PageHeader
        title={`Invoice ${inv.invoice_number}`}
        subtitle={`${ship?.name ?? "—"} · ${fmtUSD(Number(inv.amount))} · ${inv.status}`}
        actions={
          <Link to="/invoices"><Button variant="outline" size="sm"><ArrowLeft className="h-4 w-4 mr-2" />Back</Button></Link>
        }
      />
      <PageBody>
        <div className="grid lg:grid-cols-3 gap-4">
          <Card className="p-4 lg:col-span-2 space-y-3">
            <div className="flex justify-between items-start">
              <div>
                <div className="text-xs text-muted-foreground">Bill to</div>
                <div className="font-medium">{ship?.name ?? "—"}</div>
                <div className="text-xs text-muted-foreground">{ship?.contact_email} {ship?.contact_phone && `· ${ship.contact_phone}`}</div>
              </div>
              <div className="text-right">
                <StatusPill status={inv.status} />
                <div className="text-2xl font-semibold tabular-nums mt-2">{fmtUSD(Number(inv.amount))}</div>
                <div className="text-xs text-muted-foreground">Balance {fmtUSD(Number(inv.balance ?? 0))}</div>
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm pt-2 border-t border-border">
              <Field label="Issued" value={new Date(inv.invoice_date).toLocaleDateString()} />
              <Field label="Due" value={inv.due_date ? new Date(inv.due_date).toLocaleDateString() : "—"} />
              <Field label="Aging" value={inv.status !== "paid" && inv.due_date ? `${daysBetween(inv.due_date)}d` : "—"} />
              <Field label="Paid" value={fmtUSD(Number(inv.paid_amount))} />
            </div>

            <div className="pt-3 border-t border-border">
              <div className="text-xs text-muted-foreground mb-2">Load</div>
              {load ? (
                <div className="text-sm space-y-1">
                  <div className="font-medium">{load.load_number}</div>
                  <div className="text-muted-foreground">{load.origin} → {load.destination}</div>
                  <div className="text-xs text-muted-foreground">
                    Pickup {load.pickup_date} · Delivery {load.delivery_date}
                  </div>
                </div>
              ) : <div className="text-sm text-muted-foreground">No load linked.</div>}
            </div>

            {load && (
              <div className="pt-3 border-t border-border">
                <div className="text-xs text-muted-foreground mb-2">Revenue breakdown</div>
                <div className="text-sm space-y-1">
                  <RowL label="Gross revenue" v={fmtUSD(Number(load.gross_revenue ?? 0))} />
                  <RowL label="Lumper fee" v={fmtUSD(Number(load.lumper_fee ?? 0))} />
                  <RowL label="Detention" v={fmtUSD(Number(load.detention ?? 0))} />
                  <RowL label="Layover" v={fmtUSD(Number(load.layover ?? 0))} />
                </div>
              </div>
            )}
          </Card>

          <Card className="p-4 space-y-3">
            <div className="text-sm font-medium">Quick actions</div>
            {isSuperAdmin ? (
              <>
                <RecordPaymentForm kind="customer" invoiceId={inv.id} balance={Number(inv.balance ?? 0)} onChanged={invalidate} />
                <ReminderButton kind="customer" invoiceId={inv.id} onChanged={() => qc.invalidateQueries({ queryKey: ["inv-rem","customer",invoiceId] })} />
                <UploadDocButton kind="customer" invoiceId={inv.id} onChanged={() => qc.invalidateQueries({ queryKey: ["inv-docs","customer",invoiceId] })} />
              </>
            ) : <div className="text-xs text-muted-foreground">Read-only access.</div>}
          </Card>
        </div>

        <Tabs defaultValue="payments">
          <TabsList>
            <TabsTrigger value="payments">Payments</TabsTrigger>
            <TabsTrigger value="comms">Communication</TabsTrigger>
            <TabsTrigger value="docs">Documents</TabsTrigger>
            <TabsTrigger value="notes">Notes</TabsTrigger>
            <TabsTrigger value="audit">Audit</TabsTrigger>
          </TabsList>
          <TabsContent value="payments">
            <SimpleList rows={histQ.data ?? []} render={(r) => (
              <div className="flex justify-between">
                <span>{new Date(r.paid_at).toLocaleString()} · {r.payment_method ?? "—"} {r.reference && `(${r.reference})`}</span>
                <span className="tabular-nums">{fmtUSD(Number(r.amount))}</span>
              </div>
            )} empty="No payments yet." />
          </TabsContent>
          <TabsContent value="comms">
            <SimpleList rows={remQ.data ?? []} render={(r) => (
              <div>{new Date(r.sent_at).toLocaleString()} · {r.channel} · {r.template ?? "reminder"}</div>
            )} empty="No reminders sent." />
          </TabsContent>
          <TabsContent value="docs">
            <SimpleList rows={docsQ.data ?? []} render={(r) => <div>{r.doc_type} · {r.file_name}</div>} empty="No documents uploaded." />
          </TabsContent>
          <TabsContent value="notes">
            {isSuperAdmin && <AddNote kind="customer" invoiceId={inv.id} onChanged={() => qc.invalidateQueries({ queryKey: ["inv-notes","customer",invoiceId] })} />}
            <SimpleList rows={notesQ.data ?? []} render={(r) => (
              <div>
                <div className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString()}</div>
                <div>{r.body}</div>
              </div>
            )} empty="No notes." />
          </TabsContent>
          <TabsContent value="audit">
            <SimpleList rows={auditQ.data ?? []} render={(r) => (
              <div className="text-xs">{new Date(r.created_at).toLocaleString()} · {r.action} {r.field_changed && `(${r.field_changed}: ${r.old_value} → ${r.new_value})`}</div>
            )} empty="No audit events." />
          </TabsContent>
        </Tabs>
      </PageBody>
    </>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return <div><div className="text-xs text-muted-foreground">{label}</div><div className="font-medium">{value}</div></div>;
}
function RowL({ label, v }: { label: string; v: string }) {
  return <div className="flex justify-between"><span className="text-muted-foreground">{label}</span><span className="tabular-nums">{v}</span></div>;
}

export function SimpleList<T extends { id: string }>({ rows, render, empty }: { rows: T[]; render: (r: T) => React.ReactNode; empty: string }) {
  if (!rows.length) return <Card className="p-6 text-center text-sm text-muted-foreground">{empty}</Card>;
  return (
    <Card className="divide-y divide-border">
      {rows.map((r) => <div key={r.id} className="p-3 text-sm">{render(r)}</div>)}
    </Card>
  );
}

export function RecordPaymentForm({ kind, invoiceId, balance, onChanged }: { kind: "customer"|"carrier"; invoiceId: string; balance: number; onChanged: () => void }) {
  const [amount, setAmount] = useState(String(balance));
  const [method, setMethod] = useState("ach");
  const [ref, setRef] = useState("");
  const m = useMutation({
    mutationFn: () => recordPayment({ kind, invoiceId, amount: Number(amount), method, reference: ref }),
    onSuccess: () => { toast.success("Payment recorded"); setRef(""); onChanged(); },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <div className="space-y-2">
      <Input value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount" />
      <div className="flex gap-2">
        <select value={method} onChange={(e) => setMethod(e.target.value)} className="flex-1 h-9 px-2 rounded-md border border-input bg-background text-sm">
          <option value="ach">ACH</option><option value="check">Check</option><option value="wire">Wire</option><option value="quickpay">QuickPay</option>
        </select>
        <Input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Reference" />
      </div>
      <Button size="sm" className="w-full" onClick={() => m.mutate()} disabled={m.isPending || !Number(amount)}>Record payment</Button>
    </div>
  );
}

export function ReminderButton({ kind, invoiceId, onChanged }: { kind: "customer"|"carrier"; invoiceId: string; onChanged: () => void }) {
  const m = useMutation({
    mutationFn: () => addReminder(kind, invoiceId, "reminder"),
    onSuccess: () => { toast.success("Reminder logged"); onChanged(); },
    onError: (e: Error) => toast.error(e.message),
  });
  return <Button variant="outline" size="sm" className="w-full" onClick={() => m.mutate()}><Mail className="h-3 w-3 mr-1" />Log reminder</Button>;
}

export function UploadDocButton({ kind, invoiceId, onChanged }: { kind: "customer"|"carrier"; invoiceId: string; onChanged: () => void }) {
  const [type, setType] = useState("pod");
  const m = useMutation({
    mutationFn: (file: File) => uploadInvoiceDoc(kind, invoiceId, file, type),
    onSuccess: () => { toast.success("Uploaded"); onChanged(); },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <div className="space-y-2">
      <select value={type} onChange={(e) => setType(e.target.value)} className="w-full h-9 px-2 rounded-md border border-input bg-background text-sm">
        <option value="invoice">Invoice</option><option value="pod">POD</option><option value="bol">BOL</option>
        <option value="ratecon">Rate Confirmation</option><option value="lumper">Lumper</option><option value="detention">Detention</option>
        <option value="proof_of_payment">Proof of payment</option><option value="other">Other</option>
      </select>
      <label className="flex items-center justify-center gap-2 w-full h-9 px-3 rounded-md border border-dashed border-input bg-background text-sm cursor-pointer hover:bg-muted/40">
        <Upload className="h-3 w-3" /> Upload file
        <input type="file" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) m.mutate(f); }} />
      </label>
    </div>
  );
}

export function AddNote({ kind, invoiceId, onChanged }: { kind: "customer"|"carrier"; invoiceId: string; onChanged: () => void }) {
  const [body, setBody] = useState("");
  const m = useMutation({
    mutationFn: () => addInvoiceNote(kind, invoiceId, body),
    onSuccess: () => { toast.success("Note added"); setBody(""); onChanged(); },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <div className="space-y-2 mb-3">
      <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Add a note…" rows={2} />
      <Button size="sm" onClick={() => m.mutate()} disabled={!body.trim() || m.isPending}>Add note</Button>
    </div>
  );
}
