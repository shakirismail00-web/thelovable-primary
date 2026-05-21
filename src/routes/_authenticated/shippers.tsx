import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { PageHeader, PageBody } from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Plus, Lock, Search, Star, Phone, Mail, AlertTriangle } from "lucide-react";
import { StatusPill } from "@/components/StatusPill";
import { toast } from "sonner";
import { fetchAllShipperStats } from "@/lib/shippers";
import { fmtUSD, fmtNum, fmtPct, exportCsv } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/shippers")({ component: ShippersPage });

type Filter = "all" | "active" | "inactive" | "credit_hold" | "high_revenue" | "slow_paying" | "preferred";
type Sort = "name" | "last_load" | "revenue" | "loads" | "margin";

const PAGE_SIZE = 20;

function ShippersPage() {
  const { isSuperAdmin } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("name");
  const [page, setPage] = useState(1);

  const emptyForm = {
    name: "", legal_name: "", dba_name: "", shipper_id_code: "", ein_number: "", website: "",
    industry: "", company_size: "", main_office_address: "", billing_address: "",
    contact_name: "", contact_email: "", contact_phone: "", payment_terms: "Net 30",
    credit_score: "", notes: "", internal_notes: "", is_preferred: false,
  };
  const [form, setForm] = useState(emptyForm);

  const shippersQ = useQuery({
    queryKey: ["shippers"],
    queryFn: async () => (await supabase.from("shippers").select("*").order("created_at", { ascending: false })).data ?? [],
  });

  const billingQ = useQuery({
    queryKey: ["shipper-billing-all"],
    queryFn: async () => (await supabase.from("shipper_billing").select("*")).data ?? [],
  });

  const statsQ = useQuery({
    queryKey: ["shipper-stats-all"],
    queryFn: fetchAllShipperStats,
  });

  const create = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("shippers").insert({ ...form, status: "approved" });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["shippers"] });
      toast.success("Shipper added");
      setOpen(false);
      setForm(emptyForm);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const billingByShipper = useMemo(() => {
    const m = new Map<string, { billing_email?: string | null; payment_terms?: string | null; outstanding_balance?: number | null; credit_limit?: number | null }>();
    (billingQ.data ?? []).forEach((b) => m.set(b.shipper_id, b));
    return m;
  }, [billingQ.data]);

  const rows = useMemo(() => {
    const list = shippersQ.data ?? [];
    const stats = statsQ.data ?? new Map();
    const enriched = list.map((s) => {
      const st = stats.get(s.id) ?? { total_loads: 0, active_loads: 0, total_revenue: 0, total_margin: 0, last_load: null };
      const bill = billingByShipper.get(s.id) ?? {};
      const marginPct = st.total_revenue ? st.total_margin / st.total_revenue : 0;
      return { ...s, ...st, billing_email: bill.billing_email ?? null, payment_terms_eff: bill.payment_terms ?? s.payment_terms, outstanding_balance: bill.outstanding_balance ?? 0, credit_limit_eff: bill.credit_limit ?? null, margin_pct: marginPct };
    });

    const q = search.trim().toLowerCase();
    const filtered = enriched.filter((s) => {
      if (q) {
        const hay = `${s.name} ${s.contact_name ?? ""} ${s.contact_phone ?? ""} ${s.contact_email ?? ""} ${s.address ?? ""} ${s.main_office_address ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      switch (filter) {
        case "active": return s.status === "approved" && !s.credit_hold && !s.blacklisted;
        case "inactive": return s.status !== "approved" || s.blacklisted;
        case "credit_hold": return s.credit_hold === true;
        case "high_revenue": return s.total_revenue >= 50000;
        case "slow_paying": return (s.outstanding_balance ?? 0) > 0;
        case "preferred": return s.is_preferred === true;
        default: return true;
      }
    });

    filtered.sort((a, b) => {
      switch (sort) {
        case "revenue": return b.total_revenue - a.total_revenue;
        case "loads": return b.total_loads - a.total_loads;
        case "margin": return b.margin_pct - a.margin_pct;
        case "last_load": return (b.last_load ?? "").localeCompare(a.last_load ?? "");
        default: return a.name.localeCompare(b.name);
      }
    });
    return filtered;
  }, [shippersQ.data, statsQ.data, billingByShipper, search, filter, sort]);

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const pageRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const filters: { v: Filter; label: string }[] = [
    { v: "all", label: "All" },
    { v: "active", label: "Active" },
    { v: "inactive", label: "Inactive" },
    { v: "credit_hold", label: "Credit hold" },
    { v: "high_revenue", label: "High revenue" },
    { v: "slow_paying", label: "Slow paying" },
    { v: "preferred", label: "Preferred" },
  ];

  function doExport() {
    exportCsv("shippers.csv", rows.map((r) => ({
      name: r.name,
      contact_name: r.contact_name ?? "",
      phone: r.contact_phone ?? "",
      email: r.contact_email ?? "",
      billing_email: r.billing_email ?? "",
      payment_terms: r.payment_terms_eff ?? "",
      active_loads: r.active_loads,
      total_loads: r.total_loads,
      total_revenue: r.total_revenue,
      margin_pct: r.margin_pct,
      status: r.status,
      last_load: r.last_load ?? "",
    })));
  }

  return (
    <>
      <PageHeader
        title="Shippers"
        subtitle={isSuperAdmin ? "Manage customer / shipper accounts" : "Read-only view of approved shippers"}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={doExport}>Export CSV</Button>
            {isSuperAdmin ? (
              <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4 mr-1" />Add shipper</Button></DialogTrigger>
                <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
                  <DialogHeader><DialogTitle>Add Shipper</DialogTitle></DialogHeader>
                  <div className="space-y-5">
                    <section className="space-y-2">
                      <h4 className="text-xs uppercase tracking-wide text-muted-foreground">Company</h4>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5 col-span-2"><Label>Company name *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
                        <div className="space-y-1.5"><Label>Legal name</Label><Input value={form.legal_name} onChange={(e) => setForm({ ...form, legal_name: e.target.value })} /></div>
                        <div className="space-y-1.5"><Label>DBA name</Label><Input value={form.dba_name} onChange={(e) => setForm({ ...form, dba_name: e.target.value })} /></div>
                        <div className="space-y-1.5"><Label>Shipper ID / MC</Label><Input value={form.shipper_id_code} onChange={(e) => setForm({ ...form, shipper_id_code: e.target.value })} /></div>
                        <div className="space-y-1.5"><Label>Tax ID / EIN</Label><Input value={form.ein_number} onChange={(e) => setForm({ ...form, ein_number: e.target.value })} /></div>
                        <div className="space-y-1.5"><Label>Industry</Label><Input value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} /></div>
                        <div className="space-y-1.5"><Label>Company size</Label>
                          <Select value={form.company_size} onValueChange={(v) => setForm({ ...form, company_size: v })}>
                            <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="small">Small (&lt;50)</SelectItem>
                              <SelectItem value="mid">Mid (50–500)</SelectItem>
                              <SelectItem value="large">Large (500+)</SelectItem>
                              <SelectItem value="enterprise">Enterprise</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1.5 col-span-2"><Label>Website</Label><Input placeholder="https://" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} /></div>
                        <div className="space-y-1.5 col-span-2"><Label>Main office address</Label><Input value={form.main_office_address} onChange={(e) => setForm({ ...form, main_office_address: e.target.value })} /></div>
                        <div className="space-y-1.5 col-span-2"><Label>Billing address</Label><Input value={form.billing_address} onChange={(e) => setForm({ ...form, billing_address: e.target.value })} /></div>
                      </div>
                    </section>

                    <section className="space-y-2">
                      <h4 className="text-xs uppercase tracking-wide text-muted-foreground">Primary contact</h4>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5"><Label>Contact name</Label><Input value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} /></div>
                        <div className="space-y-1.5"><Label>Phone</Label><Input value={form.contact_phone} onChange={(e) => setForm({ ...form, contact_phone: e.target.value })} /></div>
                        <div className="space-y-1.5 col-span-2"><Label>Email</Label><Input value={form.contact_email} onChange={(e) => setForm({ ...form, contact_email: e.target.value })} /></div>
                      </div>
                    </section>

                    <section className="space-y-2">
                      <h4 className="text-xs uppercase tracking-wide text-muted-foreground">Billing basics</h4>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5"><Label>Payment terms</Label><Input value={form.payment_terms} onChange={(e) => setForm({ ...form, payment_terms: e.target.value })} /></div>
                        <div className="space-y-1.5"><Label>Credit score</Label><Input value={form.credit_score} onChange={(e) => setForm({ ...form, credit_score: e.target.value })} /></div>
                        <label className="col-span-2 flex items-center gap-2 text-sm pt-1">
                          <input type="checkbox" checked={form.is_preferred} onChange={(e) => setForm({ ...form, is_preferred: e.target.checked })} />
                          Preferred shipper
                        </label>
                      </div>
                    </section>

                    <section className="space-y-2">
                      <h4 className="text-xs uppercase tracking-wide text-muted-foreground">Notes</h4>
                      <Textarea placeholder="Public notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                      <Textarea placeholder="Internal broker notes (admin only)" value={form.internal_notes} onChange={(e) => setForm({ ...form, internal_notes: e.target.value })} />
                    </section>

                    <p className="text-xs text-muted-foreground">After creating, open the shipper to add contacts, locations, billing, preferences, documents and more.</p>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                    <Button disabled={!form.name || create.isPending} onClick={() => create.mutate()}>{create.isPending ? "Saving…" : "Save shipper"}</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            ) : (
              <span className="text-xs text-muted-foreground inline-flex items-center gap-1"><Lock className="h-3 w-3" /> Admin-managed</span>
            )}
          </div>
        }
      />
      <PageBody>
        <Card className="p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input className="pl-8" placeholder="Search name, contact, phone, email, city…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
            </div>
            <Select value={sort} onValueChange={(v) => setSort(v as Sort)}>
              <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="name">Sort: Name</SelectItem>
                <SelectItem value="last_load">Sort: Last load</SelectItem>
                <SelectItem value="revenue">Sort: Revenue</SelectItem>
                <SelectItem value="loads">Sort: Loads</SelectItem>
                <SelectItem value="margin">Sort: Margin %</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {filters.map((f) => (
              <button
                key={f.v}
                onClick={() => { setFilter(f.v); setPage(1); }}
                className={cn(
                  "px-3 py-1 rounded-full text-xs border transition-colors",
                  filter === f.v ? "bg-primary text-primary-foreground border-primary" : "border-border text-muted-foreground hover:bg-muted/40",
                )}
              >{f.label}</button>
            ))}
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/30 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="text-left px-4 py-3">Shipper</th>
                  <th className="text-left">Contact</th>
                  <th className="text-left">Billing</th>
                  <th className="text-left">Terms</th>
                  <th className="text-left">Status</th>
                  <th className="text-right">Active</th>
                  <th className="text-right">Loads</th>
                  <th className="text-right">Revenue</th>
                  <th className="text-right">Margin</th>
                  <th className="text-left">Last load</th>
                </tr>
              </thead>
              <tbody>
                {shippersQ.isLoading && (<tr><td colSpan={10} className="px-4 py-10 text-center text-muted-foreground">Loading…</td></tr>)}
                {!shippersQ.isLoading && pageRows.length === 0 && (<tr><td colSpan={10} className="px-4 py-10 text-center text-muted-foreground">No shippers match.</td></tr>)}
                {pageRows.map((s) => (
                  <tr key={s.id} className="border-t border-border hover:bg-muted/20">
                    <td className="px-4 py-3 font-medium">
                      <Link to="/shippers/$shipperId" params={{ shipperId: s.id }} className="hover:underline inline-flex items-center gap-1.5">
                        {s.is_preferred && <Star className="h-3 w-3 fill-warning text-warning" />}
                        {s.name}
                        {s.credit_hold && <span className="ml-1 px-1.5 py-0.5 text-[10px] rounded bg-destructive/15 text-destructive inline-flex items-center gap-0.5"><AlertTriangle className="h-3 w-3" />CREDIT HOLD</span>}
                        {s.blacklisted && <span className="ml-1 px-1.5 py-0.5 text-[10px] rounded bg-destructive/15 text-destructive">BLOCKED</span>}
                      </Link>
                    </td>
                    <td>
                      <div>{s.contact_name || "—"}</div>
                      <div className="text-xs text-muted-foreground inline-flex items-center gap-2">
                        {s.contact_phone && <a href={`tel:${s.contact_phone}`} className="inline-flex items-center gap-0.5 hover:text-foreground"><Phone className="h-3 w-3" />{s.contact_phone}</a>}
                        {s.contact_email && <a href={`mailto:${s.contact_email}`} className="inline-flex items-center gap-0.5 hover:text-foreground"><Mail className="h-3 w-3" />{s.contact_email}</a>}
                      </div>
                    </td>
                    <td className="text-muted-foreground">{s.billing_email || "—"}</td>
                    <td className="text-muted-foreground">{s.payment_terms_eff || "—"}</td>
                    <td><StatusPill status={s.status} /></td>
                    <td className="text-right">{fmtNum(s.active_loads)}</td>
                    <td className="text-right">{fmtNum(s.total_loads)}</td>
                    <td className="text-right">{fmtUSD(s.total_revenue)}</td>
                    <td className="text-right">{s.total_revenue ? fmtPct(s.margin_pct) : "—"}</td>
                    <td className="text-muted-foreground">{s.last_load ? new Date(s.last_load).toLocaleDateString() : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > PAGE_SIZE && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-border text-sm">
              <div className="text-muted-foreground">{rows.length} shippers · Page {page} of {totalPages}</div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
                <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next</Button>
              </div>
            </div>
          )}
        </Card>
      </PageBody>
    </>
  );
}
