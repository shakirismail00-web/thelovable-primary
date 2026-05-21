import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { PageHeader, PageBody } from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { fmtUSD, fmtNum, exportCsv } from "@/lib/format";
import { computeFinancials } from "@/lib/finance";
import { useFinanceRates } from "@/hooks/use-finance-settings";
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { Download, DollarSign, TrendingUp, Wallet, Activity, Package, CheckCircle2, Clock } from "lucide-react";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: Dashboard,
});

type Load = {
  id: string; load_number: string; assigned_dispatcher_id: string;
  customer_name: string | null; carrier_id: string | null;
  status: string; gross_revenue: number; carrier_pay: number; other_expenses: number;
  quick_pay: boolean | null;
  created_at: string; delivery_date: string | null;
};

function Dashboard() {
  const { isSuperAdmin, user } = useAuth();
  const rates = useFinanceRates();
  const [days, setDays] = useState("30");
  const [dispatcher, setDispatcher] = useState<string>("all");
  const [customer, setCustomer] = useState("");
  const [carrier, setCarrier] = useState<string>("all");

  const sinceISO = useMemo(() => {
    const d = new Date(); d.setDate(d.getDate() - parseInt(days)); return d.toISOString();
  }, [days]);

  const loadsQuery = useQuery({
    queryKey: ["dash-loads", days, dispatcher, customer, carrier, user?.id],
    queryFn: async () => {
      let q = supabase.from("loads").select("*").gte("created_at", sinceISO);
      if (isSuperAdmin && dispatcher !== "all") q = q.eq("assigned_dispatcher_id", dispatcher);
      if (customer) q = q.ilike("customer_name", `%${customer}%`);
      if (carrier !== "all") q = q.eq("carrier_id", carrier);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as Load[];
    },
  });

  const profilesQuery = useQuery({
    queryKey: ["dash-profiles"], enabled: isSuperAdmin,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id, full_name, email");
      if (error) throw error;
      return data ?? [];
    },
  });

  const carriersQuery = useQuery({
    queryKey: ["dash-carriers"],
    queryFn: async () => {
      const { data, error } = await supabase.from("carriers").select("id, name");
      if (error) throw error;
      return data ?? [];
    },
  });

  const loads = loadsQuery.data ?? [];

  const kpis = useMemo(() => {
    const breakdowns = loads.map((l) => computeFinancials({
      grossRevenue: Number(l.gross_revenue || 0),
      carrierPay: Number(l.carrier_pay || 0),
      otherExpenses: Number(l.other_expenses || 0),
      quickPay: !!l.quick_pay,
    }, rates));
    const gross = breakdowns.reduce((a, b) => a + b.grossRevenue, 0);
    const net = breakdowns.reduce((a, b) => a + b.netProfit, 0);
    const expenses = gross - net;
    const margin = gross > 0 ? net / gross : 0;
    const active = loads.filter((l) => ["pending", "in_transit"].includes(l.status)).length;
    const completed = loads.filter((l) => ["delivered", "paid"].includes(l.status)).length;
    const pendingPayments = loads
      .filter((l) => l.status === "delivered")
      .reduce((a, l) => a + Number(l.gross_revenue || 0), 0);
    return { gross, net, expenses, margin, active, completed, pendingPayments, total: loads.length };
  }, [loads, rates]);

  const trend = useMemo(() => {
    const buckets = new Map<string, { date: string; revenue: number; profit: number }>();
    loads.forEach((l) => {
      const k = l.created_at.slice(0, 10);
      const b = buckets.get(k) ?? { date: k, revenue: 0, profit: 0 };
      const f = computeFinancials({
        grossRevenue: Number(l.gross_revenue || 0),
        carrierPay: Number(l.carrier_pay || 0),
        otherExpenses: Number(l.other_expenses || 0),
        quickPay: !!l.quick_pay,
      }, rates);
      b.revenue += f.grossRevenue;
      b.profit += f.netProfit;
      buckets.set(k, b);
    });
    return Array.from(buckets.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [loads, rates]);

  const byStatus = useMemo(() => {
    const counts: Record<string, number> = {};
    loads.forEach((l) => { counts[l.status] = (counts[l.status] || 0) + 1; });
    return Object.entries(counts).map(([name, value]) => ({
      name: name.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      value,
    }));
  }, [loads]);

  const leaderboard = useMemo(() => {
    if (!isSuperAdmin) return [];
    const map = new Map<string, { id: string; revenue: number; profit: number; loads: number }>();
    loads.forEach((l) => {
      const id = l.assigned_dispatcher_id;
      const e = map.get(id) ?? { id, revenue: 0, profit: 0, loads: 0 };
      const f = computeFinancials({
        grossRevenue: Number(l.gross_revenue || 0),
        carrierPay: Number(l.carrier_pay || 0),
        otherExpenses: Number(l.other_expenses || 0),
        quickPay: !!l.quick_pay,
      }, rates);
      e.revenue += f.grossRevenue;
      e.profit += f.netProfit;
      e.loads += 1;
      map.set(id, e);
    });
    const profiles = profilesQuery.data ?? [];
    return Array.from(map.values())
      .map((r) => ({ ...r, name: profiles.find((p) => p.id === r.id)?.full_name || profiles.find((p) => p.id === r.id)?.email || "Unknown" }))
      .sort((a, b) => b.profit - a.profit);
  }, [loads, isSuperAdmin, profilesQuery.data, rates]);

  // Dark-yellow accented palette
  const PIE_COLORS = [
    "oklch(0.78 0.16 90)",   // dark yellow
    "oklch(0.7 0.16 155)",   // green
    "oklch(0.7 0.14 220)",   // blue
    "oklch(0.65 0.14 50)",   // amber-brown
    "oklch(0.6 0.2 320)",    // magenta
    "oklch(0.55 0.17 30)",   // rust
  ];

  return (
    <>
      <PageHeader
        title={isSuperAdmin ? "Company Dashboard" : "My Dashboard"}
        subtitle={isSuperAdmin ? "Real-time performance across all dispatchers" : "Your loads and performance"}
        actions={
          <Button variant="outline" size="sm" onClick={() => exportCsv("loads-export.csv", loads as unknown as Record<string, unknown>[])}>
            <Download className="h-4 w-4 mr-2" /> Export CSV
          </Button>
        }
      />
      <PageBody>
        {/* Filters */}
        <div className="flex flex-wrap gap-2">
          <Select value={days} onValueChange={setDays}>
            <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="7">Last 7 days</SelectItem>
              <SelectItem value="30">Last 30 days</SelectItem>
              <SelectItem value="90">Last 90 days</SelectItem>
              <SelectItem value="365">Last 12 months</SelectItem>
            </SelectContent>
          </Select>
          {isSuperAdmin && (
            <Select value={dispatcher} onValueChange={setDispatcher}>
              <SelectTrigger className="w-[200px]"><SelectValue placeholder="Dispatcher" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All dispatchers</SelectItem>
                {(profilesQuery.data ?? []).map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.full_name || p.email}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Select value={carrier} onValueChange={setCarrier}>
            <SelectTrigger className="w-[200px]"><SelectValue placeholder="Carrier" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All carriers</SelectItem>
              {(carriersQuery.data ?? []).map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input placeholder="Customer search…" value={customer} onChange={(e) => setCustomer(e.target.value)} className="w-[200px]" />
        </div>

        {/* KPI cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard icon={DollarSign} label="Gross Revenue" value={fmtUSD(kpis.gross)} accent />
          <KpiCard icon={TrendingUp} label="Net Profit" value={fmtUSD(kpis.net)} sub={`${(kpis.margin * 100).toFixed(1)}% margin`} />
          <KpiCard icon={Wallet} label="Expenses" value={fmtUSD(kpis.expenses)} />
          <KpiCard icon={Clock} label="Pending Payments" value={fmtUSD(kpis.pendingPayments)} />
          <KpiCard icon={Activity} label="Active Loads" value={fmtNum(kpis.active)} />
          <KpiCard icon={CheckCircle2} label="Completed" value={fmtNum(kpis.completed)} />
          <KpiCard icon={Package} label="Total Loads" value={fmtNum(kpis.total)} />
          <KpiCard icon={TrendingUp} label="Avg Revenue/Load" value={fmtUSD(kpis.total ? kpis.gross / kpis.total : 0)} />
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2 p-4 bg-card">
            <div className="text-sm font-medium mb-3">Revenue & Profit Over Time</div>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trend}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                  <XAxis dataKey="date" stroke="var(--muted-foreground)" fontSize={11} />
                  <YAxis stroke="var(--muted-foreground)" fontSize={11} tickFormatter={(v) => `$${v / 1000}k`} />
                  <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }} formatter={(v: number) => fmtUSD(v)} />
                  <Legend />
                  <Line type="monotone" dataKey="revenue" stroke="var(--chart-1)" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="profit" stroke="var(--chart-2)" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card className="p-4 bg-card">
            <div className="text-sm font-medium mb-3">Loads by Status</div>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={byStatus} dataKey="value" nameKey="name" innerRadius={50} outerRadius={90}>
                    {byStatus.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        {/* Revenue contribution by user (super admin) */}
        {isSuperAdmin && (
          <Card className="p-4 bg-card">
            <div className="text-sm font-medium mb-1">Revenue Contribution by User</div>
            <div className="text-xs text-muted-foreground mb-3">Share of gross revenue per dispatcher / super admin</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={leaderboard.map((r) => ({ name: r.name, value: r.revenue }))}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={2}
                    >
                      {leaderboard.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                    </Pie>
                    <Tooltip
                      contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }}
                      formatter={(v: number) => fmtUSD(v)}
                    />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2">
                {leaderboard.length === 0 && (
                  <div className="text-sm text-muted-foreground">No revenue in this period.</div>
                )}
                {leaderboard.map((r, i) => {
                  const total = leaderboard.reduce((a, b) => a + b.revenue, 0);
                  const pct = total > 0 ? (r.revenue / total) * 100 : 0;
                  return (
                    <div key={r.id} className="flex items-center gap-3">
                      <span className="h-3 w-3 rounded-sm shrink-0" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between text-sm">
                          <span className="truncate">{r.name}</span>
                          <span className="font-medium">{fmtUSD(r.revenue)}</span>
                        </div>
                        <div className="h-1.5 bg-muted rounded-full overflow-hidden mt-1">
                          <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">{pct.toFixed(1)}% • {r.loads} loads</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </Card>
        )}

        {/* Leaderboard (super admin) */}
        {isSuperAdmin && (
          <Card className="p-4 bg-card">
            <div className="text-sm font-medium mb-3">Dispatcher Leaderboard</div>
            <div className="h-64 mb-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={leaderboard.slice(0, 10)}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                  <XAxis dataKey="name" stroke="var(--muted-foreground)" fontSize={11} />
                  <YAxis stroke="var(--muted-foreground)" fontSize={11} tickFormatter={(v) => `$${v / 1000}k`} />
                  <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }} formatter={(v: number) => fmtUSD(v)} />
                  <Legend />
                  <Bar dataKey="revenue" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="profit" fill="var(--chart-2)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <table className="w-full text-sm">
              <thead className="text-xs uppercase text-muted-foreground">
                <tr><th className="text-left py-2">#</th><th className="text-left">Dispatcher</th><th className="text-right">Loads</th><th className="text-right">Revenue</th><th className="text-right">Profit</th></tr>
              </thead>
              <tbody>
                {leaderboard.map((r, i) => (
                  <tr key={r.id} className="border-t border-border">
                    <td className="py-2">{i + 1}</td>
                    <td>{r.name}</td>
                    <td className="text-right">{r.loads}</td>
                    <td className="text-right">{fmtUSD(r.revenue)}</td>
                    <td className="text-right text-success">{fmtUSD(r.profit)}</td>
                  </tr>
                ))}
                {leaderboard.length === 0 && (
                  <tr><td colSpan={5} className="py-6 text-center text-muted-foreground">No data yet</td></tr>
                )}
              </tbody>
            </table>
          </Card>
        )}
      </PageBody>
    </>
  );
}

function KpiCard({ icon: Icon, label, value, sub, accent }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string; sub?: string; accent?: boolean }) {
  return (
    <Card className={`p-4 bg-card ${accent ? "ring-1 ring-primary/30" : ""}`}>
      <div className="flex items-center justify-between">
        <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
        <Icon className={`h-4 w-4 ${accent ? "text-primary" : "text-muted-foreground"}`} />
      </div>
      <div className="mt-2 text-2xl font-semibold tracking-tight">{value}</div>
      {sub && <div className="text-xs text-muted-foreground mt-1">{sub}</div>}
    </Card>
  );
}
