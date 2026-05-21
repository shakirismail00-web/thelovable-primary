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
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Plus, Lock, Search, Star, ShieldAlert, ShieldCheck, ShieldOff, Phone, Mail } from "lucide-react";
import { StatusPill } from "@/components/StatusPill";
import { toast } from "sonner";
import { fetchAllCarrierStats, insuranceStatus } from "@/lib/carriers";
import { fmtUSD, fmtNum } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/carriers")({ component: CarriersPage });

type Filter = "all" | "approved" | "pending" | "blacklisted" | "expired_ins" | "factoring" | "top";
type Sort = "name" | "last_used" | "revenue" | "loads";

const PAGE_SIZE = 20;

function CarriersPage() {
  const { isSuperAdmin } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("name");
  const [page, setPage] = useState(1);
  const emptyForm = {
    name: "", legal_name: "", dba_name: "", mc_number: "", dot_number: "", ein_number: "",
    website: "", years_in_business: "",
    contact_name: "", contact_email: "", contact_phone: "", dispatch_email: "", carrier_phone: "",
    safety_rating: "none", factoring_enabled: false, fraud_risk: "low", notes: "", internal_notes: "",
  };
  const [form, setForm] = useState(emptyForm);

  const carriersQ = useQuery({
    queryKey: ["carriers"],
    queryFn: async () => (await supabase.from("carriers").select("*").order("created_at", { ascending: false })).data ?? [],
  });

  const insQ = useQuery({
    queryKey: ["carrier-insurance-all"],
    queryFn: async () => (await supabase.from("carrier_insurance").select("carrier_id,expires_at,coverage_type")).data ?? [],
  });

  const statsQ = useQuery({
    queryKey: ["carrier-stats-all"],
    queryFn: fetchAllCarrierStats,
  });

  const create = useMutation({
    mutationFn: async () => {
      const { years_in_business, ...rest } = form;
      const payload = {
        ...rest,
        years_in_business: years_in_business ? Number(years_in_business) : null,
        status: "approved" as const,
      };
      const { error } = await supabase.from("carriers").insert(payload);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["carriers"] });
      toast.success("Carrier added");
      setOpen(false);
      setForm(emptyForm);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const insByCarrier = useMemo(() => {
    const m = new Map<string, string | null>();
    (insQ.data ?? []).forEach((r) => {
      const cur = m.get(r.carrier_id);
      if (!cur || (r.expires_at && r.expires_at > cur)) m.set(r.carrier_id, r.expires_at);
    });
    return m;
  }, [insQ.data]);

  const rows = useMemo(() => {
    const carriers = carriersQ.data ?? [];
    const stats = statsQ.data ?? new Map();
    const enriched = carriers.map((c) => {
      const s = stats.get(c.id) ?? { total_loads: 0, total_revenue: 0, last_used: null };
      const insExp = insByCarrier.get(c.id) ?? null;
      return {
        ...c,
        total_loads: s.total_loads,
        total_revenue: s.total_revenue,
        last_used: s.last_used ?? c.last_used_at,
        ins_expires: insExp,
        ins_status: insuranceStatus(insExp),
      };
    });

    const q = search.trim().toLowerCase();
    let filtered = enriched.filter((c) => {
      if (q) {
        const hay = `${c.name} ${c.mc_number ?? ""} ${c.dot_number ?? ""} ${c.contact_phone ?? ""} ${c.contact_email ?? ""} ${c.dispatch_email ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      switch (filter) {
        case "approved": return c.status === "approved" && !c.blacklisted;
        case "pending": return c.status === "pending";
        case "blacklisted": return c.blacklisted === true;
        case "expired_ins": return c.ins_status === "expired" || c.ins_status === "none";
        case "factoring": return c.factoring_enabled === true;
        case "top": return c.total_loads >= 10;
        default: return true;
      }
    });

    filtered.sort((a, b) => {
      switch (sort) {
        case "revenue": return b.total_revenue - a.total_revenue;
        case "loads": return b.total_loads - a.total_loads;
        case "last_used": return (b.last_used ?? "").localeCompare(a.last_used ?? "");
        default: return a.name.localeCompare(b.name);
      }
    });

    return filtered;
  }, [carriersQ.data, statsQ.data, insByCarrier, search, filter, sort]);

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const pageRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const expiringCount = rows.filter((r) => r.ins_status === "expired" || r.ins_status === "expiring").length;

  const filters: { v: Filter; label: string }[] = [
    { v: "all", label: "All" },
    { v: "approved", label: "Approved" },
    { v: "pending", label: "Pending" },
    { v: "blacklisted", label: "Blacklisted" },
    { v: "expired_ins", label: `Expired insurance${expiringCount ? ` (${expiringCount})` : ""}` },
    { v: "factoring", label: "Factoring" },
    { v: "top", label: "High performing" },
  ];

  return (
    <>
      <PageHeader
        title="Carriers"
        subtitle={isSuperAdmin ? "Manage approved carriers" : "Read-only view of carrier network"}
        actions={isSuperAdmin ? (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm"><Plus className="h-4 w-4 mr-1" />Add carrier</Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
              <DialogHeader><DialogTitle>Add Carrier</DialogTitle></DialogHeader>
              <div className="space-y-5">
                <section className="space-y-2">
                  <h4 className="text-xs uppercase tracking-wide text-muted-foreground">Company</h4>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5 col-span-2"><Label>Carrier name *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
                    <div className="space-y-1.5"><Label>Legal name</Label><Input value={form.legal_name} onChange={(e) => setForm({ ...form, legal_name: e.target.value })} /></div>
                    <div className="space-y-1.5"><Label>DBA name</Label><Input value={form.dba_name} onChange={(e) => setForm({ ...form, dba_name: e.target.value })} /></div>
                    <div className="space-y-1.5"><Label>MC #</Label><Input value={form.mc_number} onChange={(e) => setForm({ ...form, mc_number: e.target.value })} /></div>
                    <div className="space-y-1.5"><Label>DOT #</Label><Input value={form.dot_number} onChange={(e) => setForm({ ...form, dot_number: e.target.value })} /></div>
                    <div className="space-y-1.5"><Label>EIN</Label><Input value={form.ein_number} onChange={(e) => setForm({ ...form, ein_number: e.target.value })} /></div>
                    <div className="space-y-1.5"><Label>Years in business</Label><Input type="number" value={form.years_in_business} onChange={(e) => setForm({ ...form, years_in_business: e.target.value })} /></div>
                    <div className="space-y-1.5 col-span-2"><Label>Website</Label><Input placeholder="https://" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} /></div>
                  </div>
                </section>

                <section className="space-y-2">
                  <h4 className="text-xs uppercase tracking-wide text-muted-foreground">Contact</h4>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5"><Label>Contact name</Label><Input value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} /></div>
                    <div className="space-y-1.5"><Label>Carrier main phone</Label><Input value={form.carrier_phone} onChange={(e) => setForm({ ...form, carrier_phone: e.target.value })} /></div>
                    <div className="space-y-1.5"><Label>Contact email</Label><Input value={form.contact_email} onChange={(e) => setForm({ ...form, contact_email: e.target.value })} /></div>
                    <div className="space-y-1.5"><Label>Contact phone</Label><Input value={form.contact_phone} onChange={(e) => setForm({ ...form, contact_phone: e.target.value })} /></div>
                    <div className="space-y-1.5 col-span-2"><Label>Dispatch email</Label><Input value={form.dispatch_email} onChange={(e) => setForm({ ...form, dispatch_email: e.target.value })} /></div>
                  </div>
                </section>

                <section className="space-y-2">
                  <h4 className="text-xs uppercase tracking-wide text-muted-foreground">Compliance & risk</h4>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label>Safety rating</Label>
                      <Select value={form.safety_rating} onValueChange={(v) => setForm({ ...form, safety_rating: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">None</SelectItem>
                          <SelectItem value="satisfactory">Satisfactory</SelectItem>
                          <SelectItem value="conditional">Conditional</SelectItem>
                          <SelectItem value="unsatisfactory">Unsatisfactory</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Fraud risk</Label>
                      <Select value={form.fraud_risk} onValueChange={(v) => setForm({ ...form, fraud_risk: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="low">Low</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="high">High</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <label className="col-span-2 flex items-center gap-2 text-sm pt-1">
                      <input type="checkbox" checked={form.factoring_enabled} onChange={(e) => setForm({ ...form, factoring_enabled: e.target.checked })} />
                      Factoring enabled
                    </label>
                  </div>
                </section>

                <section className="space-y-2">
                  <h4 className="text-xs uppercase tracking-wide text-muted-foreground">Notes</h4>
                  <div className="grid grid-cols-1 gap-3">
                    <div className="space-y-1.5"><Label>Public notes</Label><Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
                    <div className="space-y-1.5"><Label>Internal notes (admin only)</Label><Input value={form.internal_notes} onChange={(e) => setForm({ ...form, internal_notes: e.target.value })} /></div>
                  </div>
                </section>

                <p className="text-xs text-muted-foreground">
                  After creating, open the carrier to add contacts, documents, insurance, trucks, drivers and accounting.
                </p>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button disabled={!form.name || create.isPending} onClick={() => create.mutate()}>
                  {create.isPending ? "Saving…" : "Save carrier"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        ) : (
          <span className="text-xs text-muted-foreground inline-flex items-center gap-1"><Lock className="h-3 w-3" /> Admin-managed</span>
        )}
      />
      <PageBody>
        <Card className="p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input className="pl-8" placeholder="Search name, MC, DOT, phone, email…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
            </div>
            <Select value={sort} onValueChange={(v) => setSort(v as Sort)}>
              <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="name">Sort: Name</SelectItem>
                <SelectItem value="last_used">Sort: Last used</SelectItem>
                <SelectItem value="revenue">Sort: Revenue</SelectItem>
                <SelectItem value="loads">Sort: Loads</SelectItem>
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
                <th className="text-left px-4 py-3">Carrier</th>
                <th className="text-left">MC / DOT</th>
                <th className="text-left">Contact</th>
                <th className="text-left">Status</th>
                <th className="text-left">Insurance</th>
                <th className="text-left">Factoring</th>
                <th className="text-right">Loads</th>
                <th className="text-right">Revenue</th>
                <th className="text-left">Safety</th>
                <th className="text-left">Last used</th>
              </tr>
            </thead>
            <tbody>
              {carriersQ.isLoading && (
                <tr><td colSpan={10} className="px-4 py-10 text-center text-muted-foreground">Loading…</td></tr>
              )}
              {!carriersQ.isLoading && pageRows.length === 0 && (
                <tr><td colSpan={10} className="px-4 py-10 text-center text-muted-foreground">No carriers match.</td></tr>
              )}
              {pageRows.map((c) => (
                <tr key={c.id} className="border-t border-border hover:bg-muted/20">
                  <td className="px-4 py-3 font-medium">
                    <Link to="/carriers/$carrierId" params={{ carrierId: c.id }} className="hover:underline inline-flex items-center gap-1.5">
                      {c.is_favorite && <Star className="h-3 w-3 fill-warning text-warning" />}
                      {c.name}
                      {c.blacklisted && <span className="ml-1 px-1.5 py-0.5 text-[10px] rounded bg-destructive/15 text-destructive">BLACKLISTED</span>}
                    </Link>
                  </td>
                  <td className="text-muted-foreground">{c.mc_number || "—"} / {c.dot_number || "—"}</td>
                  <td>
                    <div>{c.contact_name || "—"}</div>
                    <div className="text-xs text-muted-foreground inline-flex items-center gap-2">
                      {c.contact_phone && <a href={`tel:${c.contact_phone}`} className="inline-flex items-center gap-0.5 hover:text-foreground"><Phone className="h-3 w-3" />{c.contact_phone}</a>}
                      {(c.dispatch_email || c.contact_email) && <a href={`mailto:${c.dispatch_email || c.contact_email}`} className="inline-flex items-center gap-0.5 hover:text-foreground"><Mail className="h-3 w-3" />{c.dispatch_email || c.contact_email}</a>}
                    </div>
                  </td>
                  <td><StatusPill status={c.status} /></td>
                  <td><InsuranceBadge status={c.ins_status} date={c.ins_expires} /></td>
                  <td>{c.factoring_enabled ? <span className="text-xs px-2 py-0.5 rounded-full bg-chart-3/20 text-chart-3">Yes</span> : <span className="text-xs text-muted-foreground">No</span>}</td>
                  <td className="text-right">{fmtNum(c.total_loads)}</td>
                  <td className="text-right">{fmtUSD(c.total_revenue)}</td>
                  <td className="text-muted-foreground capitalize">{c.safety_rating || "—"}</td>
                  <td className="text-muted-foreground">{c.last_used ? new Date(c.last_used).toLocaleDateString() : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          {rows.length > PAGE_SIZE && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-border text-sm">
              <div className="text-muted-foreground">{rows.length} carriers · Page {page} of {totalPages}</div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
                <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
              </div>
            </div>
          )}
        </Card>
      </PageBody>
    </>
  );
}

function InsuranceBadge({ status, date }: { status: "ok" | "expiring" | "expired" | "none"; date: string | null }) {
  if (status === "none") return <span className="text-xs text-muted-foreground inline-flex items-center gap-1"><ShieldOff className="h-3 w-3" />None</span>;
  if (status === "expired") return <span className="text-xs px-2 py-0.5 rounded-full bg-destructive/15 text-destructive inline-flex items-center gap-1"><ShieldAlert className="h-3 w-3" />Expired</span>;
  if (status === "expiring") return <span className="text-xs px-2 py-0.5 rounded-full bg-warning/15 text-warning inline-flex items-center gap-1"><ShieldAlert className="h-3 w-3" />{date ? new Date(date).toLocaleDateString() : "Expiring"}</span>;
  return <span className="text-xs px-2 py-0.5 rounded-full bg-success/15 text-success inline-flex items-center gap-1"><ShieldCheck className="h-3 w-3" />{date ? new Date(date).toLocaleDateString() : "Active"}</span>;
}
