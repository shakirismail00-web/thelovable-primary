import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PageHeader, PageBody } from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { StatusPill } from "@/components/StatusPill";
import { fmtUSD } from "@/lib/format";
import { exportCsv } from "@/lib/format";
import { toast } from "sonner";
import {
  fetchCustomerInvoices,
  fetchCarrierPayments,
  fetchFinanceKpis,
  buildAging,
  daysBetween,
  recordPayment,
  markFullyPaid,
  addReminder,
  updateCarrierPayment,
  createCustomerInvoiceFromLoad,
  createCarrierPaymentFromLoad,
} from "@/lib/invoices";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import {
  AlertTriangle, TrendingUp, TrendingDown, DollarSign, Clock, FileText,
  BellRing, Mail, CheckCircle2, BarChart3, Download, Plus,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/invoices")({ component: InvoicesPage });

function Kpi({ label, value, sub, tone = "default", icon: Icon }: {
  label: string; value: string; sub?: string; tone?: "default"|"warn"|"danger"|"good"; icon?: React.ComponentType<{className?: string}>;
}) {
  const toneCls = {
    default: "border-border",
    warn: "border-warning/40 bg-warning/5",
    danger: "border-destructive/40 bg-destructive/5",
    good: "border-success/40 bg-success/5",
  }[tone];
  return (
    <Card className={`p-4 ${toneCls}`}>
      <div className="flex items-center justify-between text-xs uppercase text-muted-foreground tracking-wide">
        <span>{label}</span>
        {Icon && <Icon className="h-4 w-4 opacity-60" />}
      </div>
      <div className="mt-2 text-2xl font-semibold tabular-nums">{value}</div>
      {sub && <div className="mt-1 text-xs text-muted-foreground">{sub}</div>}
    </Card>
  );
}

function InvoicesPage() {
  const { isSuperAdmin } = useAuth();
  const qc = useQueryClient();
  const kpisQ = useQuery({ queryKey: ["finance-kpis"], queryFn: fetchFinanceKpis });
  const arQ = useQuery({ queryKey: ["ar-invoices"], queryFn: fetchCustomerInvoices });
  const apQ = useQuery({ queryKey: ["ap-payments"], queryFn: fetchCarrierPayments });

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ["finance-kpis"] });
    qc.invalidateQueries({ queryKey: ["ar-invoices"] });
    qc.invalidateQueries({ queryKey: ["ap-payments"] });
  };

  const k = kpisQ.data;
  const arRows = arQ.data ?? [];
  const apRows = apQ.data ?? [];

  return (
    <>
      <PageHeader
        title="Invoices & Payments"
        subtitle="Customer receivables and carrier payables"
        actions={
          <>
            <Link to="/invoices/reports">
              <Button variant="outline" size="sm"><BarChart3 className="h-4 w-4 mr-2" />Reports</Button>
            </Link>
            {isSuperAdmin && <NewInvoiceButton onCreated={invalidateAll} />}
          </>
        }
      />
      <PageBody>
        {/* ALERT KPIs */}
        {k && (k.ap.unpaid20 > 0 || k.ar.overdueCount > 0) && (
          <div className="grid gap-3 md:grid-cols-3">
            {k.ap.unpaid20 > 0 && (
              <Kpi
                label="Carriers needing attention"
                value={`${k.ap.unpaid20} payments`}
                sub={`Avg ${k.ap.unpaid20AvgDays}d unpaid · ${fmtUSD(k.ap.unpaid20Total)} outstanding`}
                tone={k.ap.unpaid20AvgDays > 30 ? "danger" : "warn"}
                icon={AlertTriangle}
              />
            )}
            {k.ar.overdueCount > 0 && (
              <Kpi
                label="Customer invoices overdue"
                value={`${k.ar.overdueCount} invoices`}
                sub={`${fmtUSD(k.ar.overdueAmount)} past due`}
                tone="warn"
                icon={BellRing}
              />
            )}
            <Kpi
              label="Cash flow exposure"
              value={fmtUSD(k.cashflow.exposure)}
              sub={`Expected margin ${fmtUSD(k.cashflow.expectedMargin)}`}
              icon={DollarSign}
              tone={k.cashflow.expectedMargin < 0 ? "danger" : "default"}
            />
          </div>
        )}

        {/* AR KPIs */}
        <div>
          <div className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Accounts Receivable · Shippers</div>
          <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-6">
            <Kpi label="Outstanding" value={fmtUSD(k?.ar.outstanding ?? 0)} icon={DollarSign} />
            <Kpi label="Due this week" value={fmtUSD(k?.ar.dueThisWeek ?? 0)} icon={Clock} />
            <Kpi label="Overdue" value={String(k?.ar.overdueCount ?? 0)} sub={fmtUSD(k?.ar.overdueAmount ?? 0)} tone={k?.ar.overdueCount ? "warn" : "default"} icon={AlertTriangle} />
            <Kpi label="Avg days to receive" value={`${k?.ar.avgDaysToReceive ?? 0}d`} icon={Clock} />
            <Kpi label="Revenue MTD" value={fmtUSD(k?.ar.mtdRevenue ?? 0)} tone="good" icon={TrendingUp} />
            <Kpi label="Paid / Unpaid" value={`${k?.ar.paidCount ?? 0} / ${k?.ar.unpaidCount ?? 0}`} icon={CheckCircle2} />
          </div>
        </div>

        {/* AP KPIs */}
        <div>
          <div className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Accounts Payable · Carriers</div>
          <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-6">
            <Kpi label="Outstanding" value={fmtUSD(k?.ap.outstanding ?? 0)} icon={DollarSign} />
            <Kpi label="Due this week" value={fmtUSD(k?.ap.dueThisWeek ?? 0)} icon={Clock} />
            <Kpi label="Overdue" value={String(k?.ap.overdueCount ?? 0)} sub={fmtUSD(k?.ap.overdueAmount ?? 0)} tone={k?.ap.overdueCount ? "danger" : "default"} icon={AlertTriangle} />
            <Kpi label="Avg days to pay" value={`${k?.ap.avgDaysToPay ?? 0}d`} sub="Target 15-20" icon={Clock} />
            <Kpi label="Carrier cost MTD" value={fmtUSD(k?.ap.mtdCost ?? 0)} tone="default" icon={TrendingDown} />
            <Kpi label="Paid / Unpaid" value={`${k?.ap.paidCount ?? 0} / ${k?.ap.unpaidCount ?? 0}`} icon={CheckCircle2} />
          </div>
        </div>

        <Tabs defaultValue="ar" className="w-full">
          <TabsList>
            <TabsTrigger value="ar">Customer Invoices (AR)</TabsTrigger>
            <TabsTrigger value="ap">Carrier Payments (AP)</TabsTrigger>
            <TabsTrigger value="aging">Aging</TabsTrigger>
          </TabsList>

          <TabsContent value="ar"><ArTable rows={arRows} onChanged={invalidateAll} canEdit={isSuperAdmin} /></TabsContent>
          <TabsContent value="ap"><ApTable rows={apRows} onChanged={invalidateAll} canEdit={isSuperAdmin} /></TabsContent>
          <TabsContent value="aging"><AgingPanel arRows={arRows} apRows={apRows} /></TabsContent>
        </Tabs>
      </PageBody>
    </>
  );
}

// =====================================================================
// AR TABLE
// =====================================================================

type ArRow = Awaited<ReturnType<typeof fetchCustomerInvoices>>[number];

const AR_FILTERS = ["All","Paid","Unpaid","Overdue","Due this week","High value"] as const;

function ArTable({ rows, onChanged, canEdit }: { rows: ArRow[]; onChanged: () => void; canEdit: boolean }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<typeof AR_FILTERS[number]>("All");
  const today = new Date();
  const weekAhead = new Date(today.getTime() + 7 * 86400000);

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      const ship = (r as ArRow & { shippers?: { name?: string } }).shippers?.name ?? "";
      const load = (r as ArRow & { loads?: { load_number?: string } }).loads?.load_number ?? "";
      const q = search.toLowerCase();
      if (q && !`${r.invoice_number} ${ship} ${load}`.toLowerCase().includes(q)) return false;
      switch (filter) {
        case "Paid": return r.status === "paid";
        case "Unpaid": return r.status !== "paid" && r.status !== "draft";
        case "Overdue": return r.due_date ? new Date(r.due_date) < today && r.status !== "paid" : false;
        case "Due this week": return r.due_date ? new Date(r.due_date) <= weekAhead && r.status !== "paid" : false;
        case "High value": return Number(r.amount) >= 5000;
        default: return true;
      }
    });
  }, [rows, search, filter]);

  const totals = useMemo(() => ({
    count: filtered.length,
    amount: filtered.reduce((a, r) => a + Number(r.amount), 0),
    balance: filtered.reduce((a, r) => a + Number(r.balance ?? 0), 0),
  }), [filtered]);

  return (
    <Card className="overflow-hidden">
      <div className="p-3 border-b border-border flex flex-wrap items-center gap-2">
        <Input placeholder="Search invoice, shipper, load…" value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-sm" />
        <div className="flex flex-wrap gap-1">
          {AR_FILTERS.map((f) => (
            <Button key={f} variant={filter === f ? "default" : "outline"} size="sm" onClick={() => setFilter(f)}>{f}</Button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-3 text-xs text-muted-foreground">
          <span>{totals.count} invoices</span>
          <span>·</span>
          <span>{fmtUSD(totals.amount)} total</span>
          <span>·</span>
          <span className="text-warning">{fmtUSD(totals.balance)} open</span>
          <Button variant="outline" size="sm" onClick={() => exportCsv("customer-invoices.csv", filtered.map(arToCsv))}>
            <Download className="h-3 w-3 mr-1" />CSV
          </Button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/30 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="text-left px-3 py-2">Invoice #</th>
              <th className="text-left">Load</th>
              <th className="text-left">Shipper</th>
              <th className="text-left">Issued</th>
              <th className="text-left">Due</th>
              <th className="text-right">Amount</th>
              <th className="text-right">Paid</th>
              <th className="text-right">Balance</th>
              <th className="text-left">Status</th>
              <th className="text-right">Aging</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => {
              const ship = (r as ArRow & { shippers?: { name?: string } }).shippers?.name;
              const load = (r as ArRow & { loads?: { load_number?: string } }).loads?.load_number;
              const aging = r.due_date ? daysBetween(r.due_date) : 0;
              return (
                <tr key={r.id} className="border-t border-border hover:bg-muted/20">
                  <td className="px-3 py-3 font-medium">
                    <Link to="/invoices/customer/$invoiceId" params={{ invoiceId: r.id }} className="text-primary hover:underline">
                      {r.invoice_number}
                    </Link>
                  </td>
                  <td>{load ?? "—"}</td>
                  <td>{ship ?? "—"}</td>
                  <td className="text-muted-foreground">{new Date(r.invoice_date).toLocaleDateString()}</td>
                  <td className="text-muted-foreground">{r.due_date ? new Date(r.due_date).toLocaleDateString() : "—"}</td>
                  <td className="text-right tabular-nums">{fmtUSD(Number(r.amount))}</td>
                  <td className="text-right tabular-nums">{fmtUSD(Number(r.paid_amount))}</td>
                  <td className="text-right tabular-nums font-medium">{fmtUSD(Number(r.balance ?? 0))}</td>
                  <td><StatusPill status={r.status} /></td>
                  <td className="text-right">
                    {r.status === "paid" ? "—" : <span className={aging > 0 ? "text-warning" : ""}>{aging > 0 ? `${aging}d` : "—"}</span>}
                  </td>
                  <td className="pr-3 text-right">
                    {canEdit && r.status !== "paid" && (
                      <ArRowActions row={r} onChanged={onChanged} />
                    )}
                  </td>
                </tr>
              );
            })}
            {!filtered.length && (
              <tr><td colSpan={11} className="px-4 py-10 text-center text-muted-foreground">No invoices match.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function ArRowActions({ row, onChanged }: { row: ArRow; onChanged: () => void }) {
  const pay = useMutation({
    mutationFn: () => markFullyPaid("customer", row.id, Number(row.balance ?? 0)),
    onSuccess: () => { toast.success("Invoice marked paid"); onChanged(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const remind = useMutation({
    mutationFn: () => addReminder("customer", row.id, "payment_reminder"),
    onSuccess: () => { toast.success("Reminder logged"); onChanged(); },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <div className="inline-flex gap-1">
      <Button size="sm" variant="outline" onClick={() => remind.mutate()}><Mail className="h-3 w-3 mr-1" />Remind</Button>
      <Button size="sm" onClick={() => pay.mutate()}>Mark paid</Button>
    </div>
  );
}

// =====================================================================
// AP TABLE
// =====================================================================

type ApRow = Awaited<ReturnType<typeof fetchCarrierPayments>>[number];

const AP_FILTERS = ["All","Due soon","Overdue","QuickPay","Factoring","Missing docs","Recently paid"] as const;

function ApTable({ rows, onChanged, canEdit }: { rows: ApRow[]; onChanged: () => void; canEdit: boolean }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<typeof AP_FILTERS[number]>("All");
  const today = new Date();
  const weekAhead = new Date(today.getTime() + 7 * 86400000);

  const filtered = useMemo(() => rows.filter((r) => {
    const carrier = (r as ApRow & { carriers?: { name?: string; mc_number?: string } }).carriers;
    const load = (r as ApRow & { loads?: { load_number?: string } }).loads?.load_number ?? "";
    const q = search.toLowerCase();
    if (q && !`${r.carrier_invoice_number} ${carrier?.name ?? ""} ${carrier?.mc_number ?? ""} ${load}`.toLowerCase().includes(q)) return false;
    switch (filter) {
      case "Due soon": return r.due_date ? new Date(r.due_date) <= weekAhead && r.status !== "paid" : false;
      case "Overdue": return r.due_date ? new Date(r.due_date) < today && r.status !== "paid" : false;
      case "QuickPay": return !!r.quick_pay;
      case "Factoring": return !!r.factoring_company_id;
      case "Missing docs": return !r.docs_pod || !r.docs_invoice;
      case "Recently paid": return r.status === "paid" && r.paid_at && daysBetween(r.paid_at) <= 14;
      default: return true;
    }
  }), [rows, search, filter]);

  const totals = useMemo(() => ({
    count: filtered.length,
    amount: filtered.reduce((a, r) => a + Number(r.amount), 0),
    balance: filtered.reduce((a, r) => a + Number(r.balance ?? 0), 0),
  }), [filtered]);

  return (
    <Card className="overflow-hidden">
      <div className="p-3 border-b border-border flex flex-wrap items-center gap-2">
        <Input placeholder="Search bill, carrier, MC, load…" value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-sm" />
        <div className="flex flex-wrap gap-1">
          {AP_FILTERS.map((f) => (
            <Button key={f} variant={filter === f ? "default" : "outline"} size="sm" onClick={() => setFilter(f)}>{f}</Button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-3 text-xs text-muted-foreground">
          <span>{totals.count} bills</span>
          <span>·</span>
          <span>{fmtUSD(totals.amount)} total</span>
          <span>·</span>
          <span className="text-warning">{fmtUSD(totals.balance)} open</span>
          <Button variant="outline" size="sm" onClick={() => exportCsv("carrier-payments.csv", filtered.map(apToCsv))}>
            <Download className="h-3 w-3 mr-1" />CSV
          </Button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/30 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="text-left px-3 py-2">Bill #</th>
              <th className="text-left">Load</th>
              <th className="text-left">Carrier</th>
              <th className="text-left">MC</th>
              <th className="text-left">Due</th>
              <th className="text-right">Amount</th>
              <th className="text-right">Paid</th>
              <th className="text-right">Balance</th>
              <th className="text-left">Docs</th>
              <th className="text-left">Status</th>
              <th className="text-right">Aging</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => {
              const carrier = (r as ApRow & { carriers?: { name?: string; mc_number?: string } }).carriers;
              const load = (r as ApRow & { loads?: { load_number?: string } }).loads?.load_number;
              const ageRef = r.invoice_received_date ?? r.delivery_date;
              const aging = ageRef ? daysBetween(ageRef) : 0;
              const ageTone = aging > 30 ? "text-destructive" : aging > 20 ? "text-warning" : "";
              return (
                <tr key={r.id} className="border-t border-border hover:bg-muted/20">
                  <td className="px-3 py-3 font-medium">
                    <Link to="/invoices/carrier/$paymentId" params={{ paymentId: r.id }} className="text-primary hover:underline">
                      {r.carrier_invoice_number}
                    </Link>
                  </td>
                  <td>{load ?? "—"}</td>
                  <td>
                    {carrier?.name ?? "—"}
                    {r.quick_pay && <Badge variant="secondary" className="ml-1 h-4 text-[10px]">QP</Badge>}
                  </td>
                  <td className="text-muted-foreground">{carrier?.mc_number ?? "—"}</td>
                  <td className="text-muted-foreground">{r.due_date ? new Date(r.due_date).toLocaleDateString() : "—"}</td>
                  <td className="text-right tabular-nums">{fmtUSD(Number(r.amount))}</td>
                  <td className="text-right tabular-nums">{fmtUSD(Number(r.paid_amount))}</td>
                  <td className="text-right tabular-nums font-medium">{fmtUSD(Number(r.balance ?? 0))}</td>
                  <td><DocsPill r={r} /></td>
                  <td><StatusPill status={r.status} /></td>
                  <td className={`text-right ${ageTone}`}>{r.status === "paid" ? "—" : `${aging}d`}</td>
                  <td className="pr-3 text-right">
                    {canEdit && r.status !== "paid" && (
                      <ApRowActions row={r} onChanged={onChanged} />
                    )}
                  </td>
                </tr>
              );
            })}
            {!filtered.length && (
              <tr><td colSpan={12} className="px-4 py-10 text-center text-muted-foreground">No carrier bills match.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function DocsPill({ r }: { r: ApRow }) {
  const items = [
    { k: "RC", on: r.docs_ratecon },
    { k: "INV", on: r.docs_invoice },
    { k: "POD", on: r.docs_pod },
    { k: "BOL", on: r.docs_bol },
  ];
  return (
    <div className="flex gap-1">
      {items.map((i) => (
        <span key={i.k} className={`text-[10px] px-1.5 py-0.5 rounded ${i.on ? "bg-success/15 text-success" : "bg-muted text-muted-foreground"}`}>{i.k}</span>
      ))}
    </div>
  );
}

function ApRowActions({ row, onChanged }: { row: ApRow; onChanged: () => void }) {
  const pay = useMutation({
    mutationFn: () => markFullyPaid("carrier", row.id, Number(row.balance ?? 0)),
    onSuccess: () => { toast.success("Payment recorded"); onChanged(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const hold = useMutation({
    mutationFn: () => updateCarrierPayment(row.id, { status: "on_hold" as never, hold_reason: "Manual hold" }),
    onSuccess: () => { toast.success("Payment held"); onChanged(); },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <div className="inline-flex gap-1">
      <Button size="sm" variant="outline" onClick={() => hold.mutate()}>Hold</Button>
      <Button size="sm" onClick={() => pay.mutate()}>Mark paid</Button>
    </div>
  );
}

// =====================================================================
// AGING
// =====================================================================

function AgingPanel({ arRows, apRows }: { arRows: ArRow[]; apRows: ApRow[] }) {
  const arOpen = arRows.filter((r) => r.status !== "paid" && r.status !== "draft");
  const apOpen = apRows.filter((r) => r.status !== "paid");
  const arAging = buildAging(arOpen as { due_date: string|null; balance: number|null }[]);
  const apAging = buildAging(apOpen as { due_date: string|null; balance: number|null }[]);
  return (
    <div className="grid md:grid-cols-2 gap-4">
      <AgingCard title="AR Aging · Customer Invoices" rows={arAging} />
      <AgingCard title="AP Aging · Carrier Payments" rows={apAging} />
    </div>
  );
}

function AgingCard({ title, rows }: { title: string; rows: { bucket: string; count: number; total: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.total));
  return (
    <Card className="p-4">
      <div className="text-sm font-medium mb-3">{title}</div>
      <div className="space-y-2">
        {rows.map((r) => (
          <div key={r.bucket}>
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{r.bucket}{r.bucket !== "Current" ? " days" : ""}</span>
              <span>{r.count} · {fmtUSD(r.total)}</span>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div className={`h-full ${r.bucket === "60+" ? "bg-destructive" : r.bucket === "46-60" || r.bucket === "31-45" ? "bg-warning" : "bg-primary"}`} style={{ width: `${(r.total/max)*100}%` }} />
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

// =====================================================================
// New invoice dialog (super admin)
// =====================================================================

function NewInvoiceButton({ onCreated }: { onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<"customer" | "carrier">("customer");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const navigate = useNavigate();

  const loadsQ = useQuery({
    queryKey: ["loads-picker"],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("loads")
        .select(
          "id, load_number, status, origin, destination, pickup_date, delivery_date, gross_revenue, carrier_pay, other_expenses, quick_pay, shipper_id, carrier_id, shippers(name), carriers(name, mc_number)"
        )
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data ?? [];
    },
  });

  const linkedQ = useQuery({
    queryKey: ["linked-financials", selectedId, kind],
    enabled: !!selectedId,
    queryFn: async () => {
      if (!selectedId) return null;
      const table = kind === "customer" ? "customer_invoices" : "carrier_payments";
      const { data } = await supabase.from(table).select("id").eq("load_id", selectedId).maybeSingle();
      return data;
    },
  });

  type LoadPick = NonNullable<typeof loadsQ.data>[number];

  const filtered = useMemo(() => {
    const list: LoadPick[] = loadsQ.data ?? [];
    const q = search.trim().toLowerCase();
    const base = kind === "customer"
      ? list.filter((l) => !!l.shipper_id && Number(l.gross_revenue ?? 0) > 0)
      : list.filter((l) => !!l.carrier_id && Number(l.carrier_pay ?? 0) > 0);
    if (!q) return base.slice(0, 50);
    return base.filter((l) => {
      const ship = l.shippers?.name ?? "";
      const carr = l.carriers?.name ?? "";
      const mc = l.carriers?.mc_number ?? "";
      return `${l.load_number} ${ship} ${carr} ${mc} ${l.origin ?? ""} ${l.destination ?? ""}`
        .toLowerCase()
        .includes(q);
    }).slice(0, 50);
  }, [loadsQ.data, search, kind]);

  const selected: LoadPick | null = useMemo(
    () => (loadsQ.data ?? []).find((l) => l.id === selectedId) ?? null,
    [loadsQ.data, selectedId]
  );

  const previewAmount = selected
    ? kind === "customer" ? Number(selected.gross_revenue ?? 0) : Number(selected.carrier_pay ?? 0)
    : 0;
  const previewDue = (() => {
    const base = kind === "customer"
      ? new Date()
      : selected?.delivery_date ? new Date(selected.delivery_date) : new Date();
    return new Date(base.getTime() + 30 * 86400000);
  })();
  const margin = selected
    ? Number(selected.gross_revenue ?? 0) - Number(selected.carrier_pay ?? 0) - Number(selected.other_expenses ?? 0)
    : 0;
  const marginPct = selected && Number(selected.gross_revenue ?? 0) > 0
    ? (margin / Number(selected.gross_revenue)) * 100
    : 0;

  const create = useMutation({
    mutationFn: async () => {
      if (!selectedId) throw new Error("Select a load first");
      if (linkedQ.data?.id) throw new Error("This load already has a " + (kind === "customer" ? "customer invoice" : "carrier bill"));
      const row = kind === "customer"
        ? await createCustomerInvoiceFromLoad(selectedId)
        : await createCarrierPaymentFromLoad(selectedId);
      return { kind, id: row.id };
    },
    onSuccess: ({ kind, id }) => {
      toast.success("Generated from load");
      setOpen(false); setSelectedId(null); setSearch("");
      onCreated();
      if (kind === "customer") navigate({ to: "/invoices/customer/$invoiceId", params: { invoiceId: id } });
      else navigate({ to: "/invoices/carrier/$paymentId", params: { paymentId: id } });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const reset = () => { setOpen(false); setSelectedId(null); setSearch(""); };

  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-2" />New</Button>
      {open && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={reset}>
          <Card className="w-full max-w-4xl p-0 overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="p-5 border-b border-border">
              <div className="text-base font-semibold">Generate from load</div>
              <div className="text-xs text-muted-foreground">
                Loads are the source of truth — amounts, dates, parties and docs pull automatically.
              </div>
              <div className="flex gap-2 mt-3">
                <Button size="sm" variant={kind === "customer" ? "default" : "outline"} onClick={() => { setKind("customer"); setSelectedId(null); }}>
                  Customer invoice (AR)
                </Button>
                <Button size="sm" variant={kind === "carrier" ? "default" : "outline"} onClick={() => { setKind("carrier"); setSelectedId(null); }}>
                  Carrier bill (AP)
                </Button>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-0">
              <div className="border-r border-border">
                <div className="p-3 border-b border-border">
                  <Input
                    autoFocus
                    placeholder="Search load #, shipper, carrier, MC, city…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <div className="max-h-[420px] overflow-y-auto">
                  {loadsQ.isLoading && (
                    <div className="p-6 text-center text-xs text-muted-foreground">Loading loads…</div>
                  )}
                  {!loadsQ.isLoading && filtered.length === 0 && (
                    <div className="p-6 text-center text-xs text-muted-foreground">
                      No matching loads with {kind === "customer" ? "a shipper and revenue" : "a carrier and pay"}.
                    </div>
                  )}
                  {filtered.map((l) => {
                    const isSel = l.id === selectedId;
                    const party = kind === "customer" ? l.shippers?.name : l.carriers?.name;
                    const amt = kind === "customer" ? Number(l.gross_revenue ?? 0) : Number(l.carrier_pay ?? 0);
                    return (
                      <button
                        type="button"
                        key={l.id}
                        onClick={() => setSelectedId(l.id)}
                        className={`w-full text-left px-3 py-2 border-b border-border/60 hover:bg-muted/40 ${isSel ? "bg-primary/10" : ""}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-sm">{l.load_number}</span>
                          <span className="text-xs tabular-nums">{fmtUSD(amt)}</span>
                        </div>
                        <div className="text-xs text-muted-foreground truncate">{party ?? "—"}</div>
                        <div className="text-[11px] text-muted-foreground truncate">
                          {l.origin ?? "—"} → {l.destination ?? "—"}
                          {l.delivery_date ? ` · del ${new Date(l.delivery_date).toLocaleDateString()}` : ""}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-5 space-y-3">
                {!selected ? (
                  <div className="h-full min-h-[300px] flex items-center justify-center text-sm text-muted-foreground text-center">
                    Select a load to preview the {kind === "customer" ? "invoice" : "bill"}.
                  </div>
                ) : (
                  <>
                    <div>
                      <div className="text-xs uppercase tracking-wider text-muted-foreground">Preview</div>
                      <div className="text-lg font-semibold mt-1">Load {selected.load_number}</div>
                      <div className="text-xs text-muted-foreground">
                        Status: <span className="capitalize">{selected.status.replace("_", " ")}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <PreviewRow label={kind === "customer" ? "Shipper" : "Carrier"} value={(kind === "customer" ? selected.shippers?.name : selected.carriers?.name) ?? "—"} />
                      {kind === "carrier" && <PreviewRow label="MC #" value={selected.carriers?.mc_number ?? "—"} />}
                      <PreviewRow label="Origin" value={selected.origin ?? "—"} />
                      <PreviewRow label="Destination" value={selected.destination ?? "—"} />
                      <PreviewRow label="Pickup" value={selected.pickup_date ? new Date(selected.pickup_date).toLocaleDateString() : "—"} />
                      <PreviewRow label="Delivery" value={selected.delivery_date ? new Date(selected.delivery_date).toLocaleDateString() : "—"} />
                    </div>

                    <div className="rounded-md border border-border p-3 space-y-1.5 bg-muted/20">
                      <PreviewRow label="Amount" value={fmtUSD(previewAmount)} strong />
                      <PreviewRow label="Terms" value="NET 30" />
                      <PreviewRow label="Due date" value={previewDue.toLocaleDateString()} />
                      {kind === "carrier" && selected.quick_pay && <PreviewRow label="Quick pay" value="Enabled" />}
                    </div>

                    <div className="rounded-md border border-border p-3 space-y-1.5">
                      <div className="text-xs uppercase tracking-wider text-muted-foreground">Load margin</div>
                      <PreviewRow label="Revenue" value={fmtUSD(Number(selected.gross_revenue ?? 0))} />
                      <PreviewRow label="Carrier cost" value={fmtUSD(Number(selected.carrier_pay ?? 0))} />
                      <PreviewRow label="Gross margin" value={`${fmtUSD(margin)} (${marginPct.toFixed(1)}%)`} strong />
                    </div>

                    {linkedQ.data?.id && (
                      <div className="text-xs text-warning flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" />
                        This load already has a {kind === "customer" ? "customer invoice" : "carrier bill"} linked.
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className="flex justify-between items-center p-4 border-t border-border bg-muted/20">
              <div className="text-xs text-muted-foreground">
                Need to change rates? Edit the load — financials sync automatically.
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={reset}>Cancel</Button>
                <Button size="sm" onClick={() => create.mutate()} disabled={!selectedId || !!linkedQ.data?.id || create.isPending}>
                  {create.isPending ? "Generating…" : `Generate ${kind === "customer" ? "invoice" : "bill"}`}
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}
    </>
  );
}

function PreviewRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-3 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className={`tabular-nums text-right ${strong ? "font-semibold" : ""}`}>{value}</span>
    </div>
  );
}

// =====================================================================
// CSV helpers
// =====================================================================
function arToCsv(r: ArRow) {
  const ship = (r as ArRow & { shippers?: { name?: string } }).shippers?.name ?? "";
  const load = (r as ArRow & { loads?: { load_number?: string } }).loads?.load_number ?? "";
  return {
    invoice: r.invoice_number, load, shipper: ship,
    issued: r.invoice_date, due: r.due_date ?? "",
    amount: r.amount, paid: r.paid_amount, balance: r.balance, status: r.status,
  };
}
function apToCsv(r: ApRow) {
  const c = (r as ApRow & { carriers?: { name?: string; mc_number?: string } }).carriers;
  const load = (r as ApRow & { loads?: { load_number?: string } }).loads?.load_number ?? "";
  return {
    bill: r.carrier_invoice_number, load, carrier: c?.name ?? "", mc: c?.mc_number ?? "",
    delivery: r.delivery_date ?? "", due: r.due_date ?? "",
    amount: r.amount, paid: r.paid_amount, balance: r.balance, status: r.status, quick_pay: r.quick_pay,
  };
}

// silence unused
void FileText;
