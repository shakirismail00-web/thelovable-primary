import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { PageHeader, PageBody } from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatusPill } from "@/components/StatusPill";
import { fmtUSD } from "@/lib/format";
import { computeFinancials } from "@/lib/finance";
import { useFinanceRates } from "@/hooks/use-finance-settings";
import { Plus, Trash2, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useMemo, useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/loads")({
  component: LoadsPage,
});

const STATUSES = ["pending", "booked", "in_transit", "delivered", "tonu", "cancelled", "paid"] as const;

function LoadsPage() {
  const { isSuperAdmin } = useAuth();
  const rates = useFinanceRates();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const loadsQ = useQuery({
    queryKey: ["loads"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("loads")
        .select("*, carriers(name), shippers(name), drivers(name)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  // Lookup map for booked_by display (fetched separately to avoid relying on FK metadata)
  const profilesQ = useQuery({
    queryKey: ["profiles-min"],
    queryFn: async () => (await supabase.from("profiles").select("id,full_name,email")).data ?? [],
  });
  const profileMap = new Map((profilesQ.data ?? []).map((p) => [p.id, p.full_name || p.email || ""]));

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase.from("loads").update({ status: status as "pending" }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["loads"] }); toast.success("Status updated"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("loads").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["loads"] }); toast.success("Load deleted"); },
    onError: (e: Error) => toast.error(e.message),
  });

  // Filters
  const [dispatcherFilter, setDispatcherFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");

  const dispatcherOptions = useMemo(() => {
    const ids = new Set<string>();
    (loadsQ.data ?? []).forEach((l) => {
      const id = (l as { booked_by_user_id?: string | null }).booked_by_user_id;
      if (id) ids.add(id);
    });
    return Array.from(ids).map((id) => ({ id, name: profileMap.get(id) || "Unknown" }));
  }, [loadsQ.data, profilesQ.data]);

  const filteredLoads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (loadsQ.data ?? []).filter((l) => {
      const bookedBy = (l as { booked_by_user_id?: string | null }).booked_by_user_id || "";
      if (dispatcherFilter !== "all" && bookedBy !== dispatcherFilter) return false;
      if (statusFilter !== "all" && l.status !== statusFilter) return false;
      if (q) {
        const hay = [
          l.load_number,
          l.customer_name,
          l.origin,
          l.destination,
          (l as { carriers?: { name?: string } }).carriers?.name,
        ].filter(Boolean).join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [loadsQ.data, dispatcherFilter, statusFilter, search]);

  const hasActiveFilters = dispatcherFilter !== "all" || statusFilter !== "all" || search.trim() !== "";

  return (
    <>
      <PageHeader
        title="Loads"
        subtitle={isSuperAdmin ? "Covered freight in execution" : "Your assigned loads"}
        actions={
          <div className="flex items-center gap-3">
            <span className="hidden md:inline text-xs text-muted-foreground">Most loads start as a Shipment</span>
            <Button size="sm" variant="outline" asChild>
              <Link to="/loads/new"><Plus className="h-4 w-4 mr-1" />Quick load</Link>
            </Button>
          </div>
        }
      />

      <PageBody>
        <Card className="p-3 mb-4 flex flex-col md:flex-row gap-3 md:items-center">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search load #, customer, route, carrier…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={dispatcherFilter} onValueChange={setDispatcherFilter}>
            <SelectTrigger className="md:w-56"><SelectValue placeholder="Dispatcher" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All dispatchers</SelectItem>
              {dispatcherOptions.map((d) => (
                <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="md:w-40"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {STATUSES.map((s) => <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>)}
            </SelectContent>
          </Select>
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={() => { setDispatcherFilter("all"); setStatusFilter("all"); setSearch(""); }}>
              <X className="h-4 w-4 mr-1" />Clear
            </Button>
          )}
          <div className="text-xs text-muted-foreground md:ml-2 whitespace-nowrap">
            {filteredLoads.length} of {(loadsQ.data ?? []).length}
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/30 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="text-left px-4 py-3">Load #</th>
                  <th className="text-left">Customer</th>
                  <th className="text-left">Route</th>
                  <th className="text-left">Carrier</th>
                  <th className="text-left">Booked By</th>
                  <th className="text-right">Revenue</th>
                  <th className="text-right">Profit</th>
                  <th className="text-left">Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filteredLoads.map((l) => {
                  const fin = computeFinancials({
                    grossRevenue: Number(l.gross_revenue || 0),
                    carrierPay: Number(l.carrier_pay || 0),
                    otherExpenses: Number(l.other_expenses || 0),
                    quickPay: !!(l as { quick_pay?: boolean | null }).quick_pay,
                  }, rates);
                  const profit = fin.netProfit;
                  const bookedBy = (l as { booked_by_user_id?: string | null }).booked_by_user_id;
                  return (
                    <tr
                      key={l.id}
                      className="border-t border-border hover:bg-muted/20 cursor-pointer"
                      onClick={() => navigate({ to: "/loads/$loadNumber", params: { loadNumber: l.load_number } })}
                    >
                      <td className="px-4 py-3 font-medium">
                        <Link to="/loads/$loadNumber" params={{ loadNumber: l.load_number }} className="hover:underline" onClick={(e) => e.stopPropagation()}>
                          {l.load_number}
                        </Link>
                      </td>
                      <td>{l.customer_name || "—"}</td>
                      <td className="text-muted-foreground">{l.origin} → {l.destination}</td>
                      <td>{(l as { carriers?: { name?: string } }).carriers?.name || "—"}</td>
                      <td className="text-muted-foreground text-xs">{bookedBy ? profileMap.get(bookedBy) || "—" : "—"}</td>
                      <td className="text-right">{fmtUSD(Number(l.gross_revenue))}</td>
                      <td className="text-right text-success">{fmtUSD(profit)}</td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <Select value={l.status} onValueChange={(v) => updateStatus.mutate({ id: l.id, status: v })}>
                          <SelectTrigger className="h-7 w-32"><SelectValue /></SelectTrigger>
                          <SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>)}</SelectContent>
                        </Select>
                      </td>
                      <td className="pr-4" onClick={(e) => e.stopPropagation()}>
                        <Button variant="ghost" size="icon" onClick={() => del.mutate(l.id)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
                {filteredLoads.length === 0 && (
                  <tr><td colSpan={9} className="px-4 py-10 text-center text-muted-foreground">
                    {(loadsQ.data ?? []).length === 0 ? "No loads yet — click \"New load\" to add one." : "No loads match your filters."}
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </PageBody>
    </>
  );
}

void StatusPill;
