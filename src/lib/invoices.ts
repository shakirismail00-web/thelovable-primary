import { supabase } from "@/integrations/supabase/client";

export type InvoiceKind = "customer" | "carrier";

export type CustomerInvoice = {
  id: string;
  invoice_number: string | null;
  load_id: string | null;
  shipper_id: string | null;
  dispatcher_id: string | null;
  invoice_date: string;
  due_date: string | null;
  terms_days: number;
  amount: number;
  paid_amount: number;
  balance: number;
  status: string;
  payment_method: string | null;
  factoring_company_id: string | null;
  last_followup_at: string | null;
  viewed_at: string | null;
  sent_at: string | null;
  notes: string | null;
  internal_notes: string | null;
  created_at: string;
  updated_at: string;
};

export type CarrierPayment = {
  id: string;
  carrier_invoice_number: string | null;
  load_id: string | null;
  carrier_id: string | null;
  dispatcher_id: string | null;
  delivery_date: string | null;
  invoice_received_date: string | null;
  due_date: string | null;
  terms_days: number;
  amount: number;
  paid_amount: number;
  balance: number;
  status: string;
  quick_pay: boolean;
  factoring_company_id: string | null;
  payment_method: string | null;
  payment_reference: string | null;
  paid_at: string | null;
  scheduled_for: string | null;
  docs_pod: boolean;
  docs_bol: boolean;
  docs_invoice: boolean;
  docs_ratecon: boolean;
  notes: string | null;
  internal_notes: string | null;
  hold_reason: string | null;
  created_at: string;
  updated_at: string;
};

export const daysBetween = (a: string | null | undefined, b: Date = new Date()) => {
  if (!a) return 0;
  const d = new Date(a);
  return Math.floor((b.getTime() - d.getTime()) / 86400000);
};

export const agingBucket = (days: number) => {
  if (days <= 0) return "Current";
  if (days <= 15) return "1-15";
  if (days <= 30) return "16-30";
  if (days <= 45) return "31-45";
  if (days <= 60) return "46-60";
  return "60+";
};

export const AGING_BUCKETS = ["Current", "1-15", "16-30", "31-45", "46-60", "60+"] as const;

const uniqueIds = (ids: Array<string | null | undefined>) => [...new Set(ids.filter((id): id is string => !!id))];

export async function fetchCustomerInvoices() {
  const { data, error } = await supabase
    .from("customer_invoices")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;

  const rows = data ?? [];
  const [shippers, loads, factoringCompanies] = await Promise.all([
    fetchRowsByIds("shippers", uniqueIds(rows.map((r) => r.shipper_id)), "id, name"),
    fetchRowsByIds("loads", uniqueIds(rows.map((r) => r.load_id)), "id, load_number, origin, destination"),
    fetchRowsByIds("factoring_companies", uniqueIds(rows.map((r) => r.factoring_company_id)), "id, name"),
  ]);

  return rows.map((row) => ({
    ...row,
    shippers: shippers.get(row.shipper_id ?? "") ?? null,
    loads: loads.get(row.load_id ?? "") ?? null,
    factoring_companies: factoringCompanies.get(row.factoring_company_id ?? "") ?? null,
  }));
}

export async function fetchCarrierPayments() {
  const { data, error } = await supabase
    .from("carrier_payments")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;

  const rows = data ?? [];
  const [carriers, loads, factoringCompanies] = await Promise.all([
    fetchRowsByIds("carriers", uniqueIds(rows.map((r) => r.carrier_id)), "id, name, mc_number"),
    fetchRowsByIds("loads", uniqueIds(rows.map((r) => r.load_id)), "id, load_number, origin, destination"),
    fetchRowsByIds("factoring_companies", uniqueIds(rows.map((r) => r.factoring_company_id)), "id, name"),
  ]);

  return rows.map((row) => ({
    ...row,
    carriers: carriers.get(row.carrier_id ?? "") ?? null,
    loads: loads.get(row.load_id ?? "") ?? null,
    factoring_companies: factoringCompanies.get(row.factoring_company_id ?? "") ?? null,
  }));
}

async function fetchRowsByIds(table: string, ids: string[], columns: string) {
  if (!ids.length) return new Map<string, Record<string, unknown>>();
  const { data } = await supabase.from(table as any).select(columns).in("id", ids);
  const rows = (data ?? []) as unknown as Array<Record<string, unknown>>;
  return new Map(rows.map((row) => [String(row.id), row]));
}

export async function fetchInvoiceDetail(kind: InvoiceKind, id: string) {
  const table = kind === "customer" ? "customer_invoices" : "carrier_payments";
  const join =
    kind === "customer"
      ? "*, shippers(*), loads(*), factoring_companies(*)"
      : "*, carriers(*), loads(*), factoring_companies(*)";
  const { data, error } = await supabase.from(table).select(join).eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}

export async function fetchPaymentHistory(kind: InvoiceKind, id: string) {
  const { data, error } = await supabase
    .from("payment_history")
    .select("*")
    .eq("invoice_kind", kind)
    .eq("invoice_id", id)
    .order("paid_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function fetchInvoiceNotes(kind: InvoiceKind, id: string) {
  const { data, error } = await supabase
    .from("invoice_notes")
    .select("*")
    .eq("invoice_kind", kind)
    .eq("invoice_id", id)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function fetchInvoiceDocuments(kind: InvoiceKind, id: string) {
  const { data, error } = await supabase
    .from("invoice_documents")
    .select("*")
    .eq("invoice_kind", kind)
    .eq("invoice_id", id)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function fetchInvoiceAudit(kind: InvoiceKind, id: string) {
  const { data, error } = await supabase
    .from("invoice_audit_log")
    .select("*")
    .eq("invoice_kind", kind)
    .eq("invoice_id", id)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function fetchReminders(kind: InvoiceKind, id: string) {
  const { data, error } = await supabase
    .from("invoice_reminders")
    .select("*")
    .eq("invoice_kind", kind)
    .eq("invoice_id", id)
    .order("sent_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function fetchFactoringCompanies() {
  const { data, error } = await supabase.from("factoring_companies").select("*").order("name");
  if (error) throw error;
  return data ?? [];
}

export async function regenerateAccountingForLoad(loadId: string) {
  const { data: load, error } = await supabase
    .from("loads")
    .select("id, status")
    .eq("id", loadId)
    .maybeSingle();
  if (error) throw error;
  if (!load) throw new Error("Load not found");

  const { error: updateError } = await supabase
    .from("loads")
    .update({ status: load.status })
    .eq("id", load.id);
  if (updateError) throw updateError;
}

export async function regenerateAllLoadAccounting() {
  const { data: loads, error } = await supabase
    .from("loads")
    .select("id, status")
    .or("shipper_id.not.is.null,customer_name.not.is.null,gross_revenue.gt.0,carrier_id.not.is.null")
    .limit(500);
  if (error) throw error;

  for (const load of loads ?? []) {
    const { error: updateError } = await supabase
      .from("loads")
      .update({ status: load.status })
      .eq("id", load.id);
    if (updateError) throw updateError;
  }

  return { count: loads?.length ?? 0 };
}

// KPIs ----------------------------------------------------------------------

export type FinanceKpis = {
  ar: {
    outstanding: number;
    dueThisWeek: number;
    overdueCount: number;
    overdueAmount: number;
    avgDaysToReceive: number;
    mtdRevenue: number;
    paidCount: number;
    unpaidCount: number;
  };
  ap: {
    outstanding: number;
    dueThisWeek: number;
    overdueCount: number;
    overdueAmount: number;
    avgDaysToPay: number;
    mtdCost: number;
    paidCount: number;
    unpaidCount: number;
    unpaid20: number;
    unpaid20Total: number;
    unpaid20AvgDays: number;
  };
  cashflow: {
    incoming: number;
    outgoing: number;
    expectedMargin: number;
    exposure: number;
  };
};

export async function fetchFinanceKpis(): Promise<FinanceKpis> {
  const [ar, ap] = await Promise.all([
    supabase.from("customer_invoices").select("amount, paid_amount, balance, status, due_date, invoice_date, sent_at"),
    supabase.from("carrier_payments").select("amount, paid_amount, balance, status, due_date, invoice_received_date, paid_at"),
  ]);
  const arRows = ar.data ?? [];
  const apRows = ap.data ?? [];
  const today = new Date();
  const weekAhead = new Date(today.getTime() + 7 * 86400000);
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

  const arOpen = arRows.filter((r) => r.status !== "paid" && r.status !== "draft");
  const arOverdue = arOpen.filter((r) => r.due_date && new Date(r.due_date) < today);
  const arPaid = arRows.filter((r) => r.status === "paid");
  const arDaysToReceive = arPaid
    .map((r) => {
      if (!r.sent_at) return null;
      return daysBetween(r.sent_at, today);
    })
    .filter((n): n is number => n != null);

  const apOpen = apRows.filter((r) => r.status !== "paid");
  const apOverdue = apOpen.filter((r) => r.due_date && new Date(r.due_date) < today);
  const apPaid = apRows.filter((r) => r.status === "paid");
  const apDaysToPay = apPaid
    .map((r) => (r.invoice_received_date && r.paid_at ? daysBetween(r.invoice_received_date, new Date(r.paid_at)) : null))
    .filter((n): n is number => n != null);

  const unpaid20Rows = apOpen.filter(
    (r) => r.invoice_received_date && daysBetween(r.invoice_received_date, today) > 20,
  );

  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  const avg = (xs: number[]) => (xs.length ? sum(xs) / xs.length : 0);

  return {
    ar: {
      outstanding: sum(arOpen.map((r) => Number(r.balance ?? 0))),
      dueThisWeek: sum(arOpen.filter((r) => r.due_date && new Date(r.due_date) <= weekAhead).map((r) => Number(r.balance ?? 0))),
      overdueCount: arOverdue.length,
      overdueAmount: sum(arOverdue.map((r) => Number(r.balance ?? 0))),
      avgDaysToReceive: Math.round(avg(arDaysToReceive)),
      mtdRevenue: sum(arRows.filter((r) => new Date(r.invoice_date) >= monthStart).map((r) => Number(r.amount ?? 0))),
      paidCount: arPaid.length,
      unpaidCount: arOpen.length,
    },
    ap: {
      outstanding: sum(apOpen.map((r) => Number(r.balance ?? 0))),
      dueThisWeek: sum(apOpen.filter((r) => r.due_date && new Date(r.due_date) <= weekAhead).map((r) => Number(r.balance ?? 0))),
      overdueCount: apOverdue.length,
      overdueAmount: sum(apOverdue.map((r) => Number(r.balance ?? 0))),
      avgDaysToPay: Math.round(avg(apDaysToPay)),
      mtdCost: sum(apRows.filter((r) => r.invoice_received_date && new Date(r.invoice_received_date) >= monthStart).map((r) => Number(r.amount ?? 0))),
      paidCount: apPaid.length,
      unpaidCount: apOpen.length,
      unpaid20: unpaid20Rows.length,
      unpaid20Total: sum(unpaid20Rows.map((r) => Number(r.balance ?? 0))),
      unpaid20AvgDays: Math.round(avg(unpaid20Rows.map((r) => daysBetween(r.invoice_received_date, today)))),
    },
    cashflow: {
      incoming: sum(arOpen.map((r) => Number(r.balance ?? 0))),
      outgoing: sum(apOpen.map((r) => Number(r.balance ?? 0))),
      expectedMargin:
        sum(arOpen.map((r) => Number(r.balance ?? 0))) - sum(apOpen.map((r) => Number(r.balance ?? 0))),
      exposure: sum(arOverdue.map((r) => Number(r.balance ?? 0))) + sum(apOverdue.map((r) => Number(r.balance ?? 0))),
    },
  };
}

// Aging
export function buildAging<T extends { due_date: string | null; balance: number | null }>(rows: T[]) {
  const today = new Date();
  const buckets: Record<string, { count: number; total: number }> = {};
  for (const b of AGING_BUCKETS) buckets[b] = { count: 0, total: 0 };
  for (const r of rows) {
    const days = r.due_date ? daysBetween(r.due_date, today) : 0;
    const key = agingBucket(days);
    buckets[key].count += 1;
    buckets[key].total += Number(r.balance ?? 0);
  }
  return AGING_BUCKETS.map((k) => ({ bucket: k, ...buckets[k] }));
}

// Mutations (admin-only via RLS) -------------------------------------------

export async function recordPayment(args: {
  kind: InvoiceKind;
  invoiceId: string;
  amount: number;
  method?: string;
  reference?: string;
  note?: string;
}) {
  const userId = (await supabase.auth.getUser()).data.user?.id;
  const { error: insErr } = await supabase.from("payment_history").insert({
    invoice_kind: args.kind,
    invoice_id: args.invoiceId,
    amount: args.amount,
    payment_method: args.method,
    reference: args.reference,
    note: args.note,
    recorded_by: userId,
  });
  if (insErr) throw insErr;
  const table = args.kind === "customer" ? "customer_invoices" : "carrier_payments";
  const { data: row } = await supabase.from(table).select("paid_amount").eq("id", args.invoiceId).maybeSingle();
  const newPaid = Number(row?.paid_amount ?? 0) + args.amount;
  const patch: Record<string, unknown> = { paid_amount: newPaid };
  if (args.kind === "carrier" && args.method) patch.payment_method = args.method;
  if (args.kind === "carrier" && args.reference) patch.payment_reference = args.reference;
  const { error: upErr } = await supabase.from(table).update(patch as never).eq("id", args.invoiceId);
  if (upErr) throw upErr;
}

export async function markFullyPaid(kind: InvoiceKind, invoiceId: string, amount: number) {
  await recordPayment({ kind, invoiceId, amount });
}

export async function updateCarrierPayment(id: string, patch: Partial<CarrierPayment>) {
  const { error } = await supabase.from("carrier_payments").update(patch as never).eq("id", id);
  if (error) throw error;
}

export async function updateCustomerInvoice(id: string, patch: Partial<CustomerInvoice>) {
  const { error } = await supabase.from("customer_invoices").update(patch as never).eq("id", id);
  if (error) throw error;
}

export async function addInvoiceNote(kind: InvoiceKind, invoiceId: string, body: string, pinned = false) {
  const userId = (await supabase.auth.getUser()).data.user?.id;
  const { error } = await supabase
    .from("invoice_notes")
    .insert({ invoice_kind: kind, invoice_id: invoiceId, body, pinned, author_user_id: userId });
  if (error) throw error;
}

export async function addReminder(kind: InvoiceKind, invoiceId: string, template?: string) {
  const userId = (await supabase.auth.getUser()).data.user?.id;
  const { error } = await supabase
    .from("invoice_reminders")
    .insert({ invoice_kind: kind, invoice_id: invoiceId, channel: "manual", template, sent_by: userId });
  if (error) throw error;
  if (kind === "customer") {
    await supabase.from("customer_invoices").update({ last_followup_at: new Date().toISOString() }).eq("id", invoiceId);
  }
}

export async function uploadInvoiceDoc(kind: InvoiceKind, invoiceId: string, file: File, docType: string) {
  const userId = (await supabase.auth.getUser()).data.user?.id;
  const path = `${kind}/${invoiceId}/${Date.now()}-${file.name}`;
  const { error: upErr } = await supabase.storage.from("invoice-documents").upload(path, file);
  if (upErr) throw upErr;
  const { error: insErr } = await supabase.from("invoice_documents").insert({
    invoice_kind: kind,
    invoice_id: invoiceId,
    doc_type: docType,
    file_path: path,
    file_name: file.name,
    uploaded_by: userId,
  });
  if (insErr) throw insErr;
}

export async function createCustomerInvoiceFromLoad(loadId: string) {
  const { data: load, error } = await supabase
    .from("loads")
    .select("id, shipper_id, gross_revenue, assigned_dispatcher_id")
    .eq("id", loadId)
    .maybeSingle();
  if (error) throw error;
  if (!load) throw new Error("Load not found");
  const userId = (await supabase.auth.getUser()).data.user?.id;
  const { data, error: insErr } = await supabase
    .from("customer_invoices")
    .insert({
      load_id: load.id,
      shipper_id: load.shipper_id,
      dispatcher_id: load.assigned_dispatcher_id,
      amount: load.gross_revenue ?? 0,
      status: "draft",
      created_by: userId,
    })
    .select()
    .single();
  if (insErr) throw insErr;
  return data;
}

export async function createCarrierPaymentFromLoad(loadId: string) {
  const { data: load, error } = await supabase
    .from("loads")
    .select("id, carrier_id, carrier_pay, assigned_dispatcher_id, delivery_date, quick_pay")
    .eq("id", loadId)
    .maybeSingle();
  if (error) throw error;
  if (!load) throw new Error("Load not found");
  const userId = (await supabase.auth.getUser()).data.user?.id;
  const { data, error: insErr } = await supabase
    .from("carrier_payments")
    .insert({
      load_id: load.id,
      carrier_id: load.carrier_id,
      dispatcher_id: load.assigned_dispatcher_id,
      amount: load.carrier_pay ?? 0,
      delivery_date: load.delivery_date,
      quick_pay: load.quick_pay ?? false,
      status: "awaiting_docs",
      created_by: userId,
    })
    .select()
    .single();
  if (insErr) throw insErr;
  return data;
}
