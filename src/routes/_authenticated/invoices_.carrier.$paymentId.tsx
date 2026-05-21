import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PageHeader, PageBody } from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { StatusPill } from "@/components/StatusPill";
import { fmtUSD } from "@/lib/format";
import { ArrowLeft, AlertTriangle } from "lucide-react";
import {
  fetchInvoiceDetail, fetchPaymentHistory, fetchInvoiceNotes,
  fetchInvoiceDocuments, fetchInvoiceAudit, daysBetween,
} from "@/lib/invoices";
import {
  SimpleList, RecordPaymentForm, UploadDocButton, AddNote,
} from "./invoices_.customer.$invoiceId";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/_authenticated/invoices_/carrier/$paymentId")({
  component: CarrierPaymentDetail,
});

function CarrierPaymentDetail() {
  const { paymentId } = Route.useParams();
  const { isSuperAdmin } = useAuth();
  const qc = useQueryClient();

  const detQ = useQuery({ queryKey: ["inv-detail","carrier",paymentId], queryFn: () => fetchInvoiceDetail("carrier", paymentId) });
  const histQ = useQuery({ queryKey: ["inv-hist","carrier",paymentId], queryFn: () => fetchPaymentHistory("carrier", paymentId) });
  const notesQ = useQuery({ queryKey: ["inv-notes","carrier",paymentId], queryFn: () => fetchInvoiceNotes("carrier", paymentId) });
  const docsQ = useQuery({ queryKey: ["inv-docs","carrier",paymentId], queryFn: () => fetchInvoiceDocuments("carrier", paymentId) });
  const auditQ = useQuery({ queryKey: ["inv-audit","carrier",paymentId], queryFn: () => fetchInvoiceAudit("carrier", paymentId) });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["inv-detail","carrier",paymentId] });
    qc.invalidateQueries({ queryKey: ["inv-hist","carrier",paymentId] });
    qc.invalidateQueries({ queryKey: ["finance-kpis"] });
    qc.invalidateQueries({ queryKey: ["ap-payments"] });
  };

  if (detQ.isLoading) return <PageBody>Loading…</PageBody>;
  const p = detQ.data as
    | (Record<string, unknown> & { id: string; carrier_invoice_number: string; amount: number; paid_amount: number; balance: number; status: string; due_date: string|null; delivery_date: string|null; invoice_received_date: string|null; quick_pay: boolean; docs_pod: boolean; docs_bol: boolean; docs_invoice: boolean; docs_ratecon: boolean; hold_reason: string|null; payment_method: string|null; payment_reference: string|null; carriers?: { name?: string; mc_number?: string; dot_number?: string; contact_email?: string; contact_phone?: string }; loads?: { load_number?: string; origin?: string; destination?: string }; factoring_companies?: { name?: string; remittance_email?: string } })
    | null | undefined;
  if (!p) return <PageBody>Payment not found.</PageBody>;

  const carrier = p.carriers;
  const load = p.loads;
  const ageRef = p.invoice_received_date ?? p.delivery_date;
  const aging = ageRef ? daysBetween(ageRef) : 0;
  const missingDocs = !p.docs_pod || !p.docs_invoice;

  return (
    <>
      <PageHeader
        title={`Bill ${p.carrier_invoice_number}`}
        subtitle={`${carrier?.name ?? "—"} · ${fmtUSD(Number(p.amount))} · ${p.status}`}
        actions={<Link to="/invoices"><Button variant="outline" size="sm"><ArrowLeft className="h-4 w-4 mr-2" />Back</Button></Link>}
      />
      <PageBody>
        {missingDocs && (
          <Card className="p-3 border-warning/40 bg-warning/5 text-sm flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-warning" />
            Missing required documents (POD &amp; Invoice). Payment held until received.
          </Card>
        )}
        <div className="grid lg:grid-cols-3 gap-4">
          <Card className="p-4 lg:col-span-2 space-y-3">
            <div className="flex justify-between items-start">
              <div>
                <div className="text-xs text-muted-foreground">Pay to</div>
                <div className="font-medium">{carrier?.name ?? "—"}</div>
                <div className="text-xs text-muted-foreground">MC {carrier?.mc_number ?? "—"} · DOT {carrier?.dot_number ?? "—"}</div>
                <div className="text-xs text-muted-foreground">{carrier?.contact_email} {carrier?.contact_phone && `· ${carrier.contact_phone}`}</div>
              </div>
              <div className="text-right">
                <StatusPill status={p.status} />
                <div className="text-2xl font-semibold tabular-nums mt-2">{fmtUSD(Number(p.amount))}</div>
                <div className="text-xs text-muted-foreground">Balance {fmtUSD(Number(p.balance ?? 0))}</div>
                {p.quick_pay && <div className="text-[10px] uppercase tracking-wider text-primary mt-1">QuickPay</div>}
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm pt-2 border-t border-border">
              <F label="Delivery" v={p.delivery_date ?? "—"} />
              <F label="Invoice rec'd" v={p.invoice_received_date ?? "—"} />
              <F label="Due" v={p.due_date ?? "—"} />
              <F label="Aging" v={p.status === "paid" ? "—" : `${aging}d`} />
            </div>
            <div className="pt-3 border-t border-border">
              <div className="text-xs text-muted-foreground mb-1">Load</div>
              {load ? <div className="text-sm">{load.load_number} · {load.origin} → {load.destination}</div> : <div className="text-sm text-muted-foreground">No load linked.</div>}
            </div>
            <div className="pt-3 border-t border-border grid grid-cols-4 gap-2 text-xs">
              <Doc on={p.docs_ratecon} l="Rate Con" />
              <Doc on={p.docs_invoice} l="Invoice" />
              <Doc on={p.docs_pod} l="POD" />
              <Doc on={p.docs_bol} l="BOL" />
            </div>
            {p.factoring_companies && (
              <div className="pt-3 border-t border-border text-sm">
                <div className="text-xs text-muted-foreground">Factoring</div>
                <div>{p.factoring_companies.name} · {p.factoring_companies.remittance_email}</div>
              </div>
            )}
            {p.payment_method && (
              <div className="pt-3 border-t border-border text-sm">
                <div className="text-xs text-muted-foreground">Last payment</div>
                <div>{p.payment_method.toUpperCase()} {p.payment_reference && `· ${p.payment_reference}`}</div>
              </div>
            )}
          </Card>

          <Card className="p-4 space-y-3">
            <div className="text-sm font-medium">Quick actions</div>
            {isSuperAdmin ? (
              <>
                <RecordPaymentForm kind="carrier" invoiceId={p.id} balance={Number(p.balance ?? 0)} onChanged={invalidate} />
                <UploadDocButton kind="carrier" invoiceId={p.id} onChanged={() => qc.invalidateQueries({ queryKey: ["inv-docs","carrier",paymentId] })} />
              </>
            ) : <div className="text-xs text-muted-foreground">Read-only access.</div>}
          </Card>
        </div>

        <Tabs defaultValue="payments">
          <TabsList>
            <TabsTrigger value="payments">Payment timeline</TabsTrigger>
            <TabsTrigger value="docs">Documents</TabsTrigger>
            <TabsTrigger value="notes">Accounting notes</TabsTrigger>
            <TabsTrigger value="audit">Approval history</TabsTrigger>
          </TabsList>
          <TabsContent value="payments">
            <SimpleList rows={histQ.data ?? []} render={(r) => (
              <div className="flex justify-between">
                <span>{new Date(r.paid_at).toLocaleString()} · {r.payment_method ?? "—"} {r.reference && `(${r.reference})`}</span>
                <span className="tabular-nums">{fmtUSD(Number(r.amount))}</span>
              </div>
            )} empty="No payments yet." />
          </TabsContent>
          <TabsContent value="docs">
            <SimpleList rows={docsQ.data ?? []} render={(r) => <div>{r.doc_type} · {r.file_name}</div>} empty="No documents uploaded." />
          </TabsContent>
          <TabsContent value="notes">
            {isSuperAdmin && <AddNote kind="carrier" invoiceId={p.id} onChanged={() => qc.invalidateQueries({ queryKey: ["inv-notes","carrier",paymentId] })} />}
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

function F({ label, v }: { label: string; v: string }) {
  return <div><div className="text-xs text-muted-foreground">{label}</div><div className="font-medium">{v}</div></div>;
}
function Doc({ on, l }: { on: boolean; l: string }) {
  return <div className={`text-center py-1 rounded ${on ? "bg-success/15 text-success" : "bg-muted text-muted-foreground"}`}>{l}</div>;
}
