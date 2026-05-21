import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { PageHeader, PageBody } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { exportCsv, fmtUSD } from "@/lib/format";
import { toast } from "sonner";
import {
  Plus, Wallet, TrendingUp, TrendingDown, Repeat, AlertTriangle, Calendar, Pencil, Trash2,
  Upload, Download, FileText, Search, DollarSign,
} from "lucide-react";
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

export const Route = createFileRoute("/_authenticated/expenses")({
  component: ExpensesPage,
});

// ---------- Types ----------
type Category = {
  id: string; name: string; color: string | null; sort_order: number; is_default: boolean;
};
type Expense = {
  id: string;
  title: string;
  category_id: string | null;
  amount: number;
  expense_date: string;
  vendor: string | null;
  payment_method: string | null;
  notes: string | null;
  status: "paid" | "pending" | "overdue";
  due_date: string | null;
  recurring: boolean;
  frequency: "weekly" | "monthly" | "quarterly" | "yearly" | null;
  next_due_date: string | null;
  receipt_path: string | null;
  created_at: string;
};

// ---------- Helpers ----------
const startOfMonth = () => {
  const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); return d;
};
const startOfYear = () => new Date(new Date().getFullYear(), 0, 1);
const startOfPrevMonth = () => {
  const d = startOfMonth(); d.setMonth(d.getMonth() - 1); return d;
};

const statusColor: Record<Expense["status"], string> = {
  paid: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  pending: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  overdue: "bg-rose-500/15 text-rose-400 border-rose-500/30",
};

// =====================================================
function ExpensesPage() {
  const { isSuperAdmin } = useAuth();
  const qc = useQueryClient();

  const categoriesQ = useQuery({
    queryKey: ["expense-categories"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("expense_categories").select("*").order("sort_order");
      if (error) throw error;
      return (data ?? []) as Category[];
    },
  });
  const expensesQ = useQuery({
    queryKey: ["company-expenses"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("company_expenses").select("*").order("expense_date", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Expense[];
    },
  });
  const loadsQ = useQuery({
    queryKey: ["expense-loads-profit"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("loads")
        .select("gross_revenue, carrier_pay, other_expenses, status, delivery_date, created_at");
      if (error) throw error;
      return data ?? [];
    },
  });

  const categories = categoriesQ.data ?? [];
  const catById = useMemo(() => {
    const m = new Map<string, Category>();
    categories.forEach((c) => m.set(c.id, c));
    return m;
  }, [categories]);

  const expenses = expensesQ.data ?? [];

  // ---------- KPIs ----------
  const kpis = useMemo(() => {
    const som = startOfMonth();
    const soy = startOfYear();
    const sopm = startOfPrevMonth();
    const thisMonth = expenses.filter((e) => new Date(e.expense_date) >= som);
    const prevMonth = expenses.filter((e) => {
      const d = new Date(e.expense_date);
      return d >= sopm && d < som;
    });
    const thisYear = expenses.filter((e) => new Date(e.expense_date) >= soy);
    const recurring = expenses.filter((e) => e.recurring);
    const recurringMonthly = recurring.reduce((s, e) => {
      const a = Number(e.amount || 0);
      switch (e.frequency) {
        case "weekly": return s + a * 4.33;
        case "monthly": return s + a;
        case "quarterly": return s + a / 3;
        case "yearly": return s + a / 12;
        default: return s + a;
      }
    }, 0);

    const tmTotal = thisMonth.reduce((s, e) => s + Number(e.amount || 0), 0);
    const pmTotal = prevMonth.reduce((s, e) => s + Number(e.amount || 0), 0);
    const tyTotal = thisYear.reduce((s, e) => s + Number(e.amount || 0), 0);
    const growth = pmTotal > 0 ? ((tmTotal - pmTotal) / pmTotal) * 100 : 0;

    // most expensive category this month
    const byCat = new Map<string, number>();
    thisMonth.forEach((e) => {
      const k = e.category_id ?? "uncat";
      byCat.set(k, (byCat.get(k) ?? 0) + Number(e.amount || 0));
    });
    let topCat = "—"; let topAmt = 0;
    byCat.forEach((v, k) => { if (v > topAmt) { topAmt = v; topCat = k === "uncat" ? "Uncategorized" : (catById.get(k)?.name ?? "—"); } });

    // profit
    const loads = (loadsQ.data ?? []) as any[];
    const monthLoads = loads.filter((l) => {
      const d = new Date(l.delivery_date ?? l.created_at);
      return d >= som && l.status === "delivered";
    });
    const revenue = monthLoads.reduce((s, l) => s + Number(l.gross_revenue || 0), 0);
    const cost = monthLoads.reduce((s, l) => s + Number(l.carrier_pay || 0) + Number(l.other_expenses || 0), 0);
    const netProfit = revenue - cost - tmTotal;

    return { tmTotal, pmTotal, tyTotal, recurringMonthly, growth, topCat, topAmt, netProfit, revenue };
  }, [expenses, loadsQ.data, catById]);

  // ---------- Filters ----------
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const filtered = useMemo(() => {
    return expenses.filter((e) => {
      if (catFilter !== "all" && e.category_id !== catFilter) return false;
      if (statusFilter !== "all" && e.status !== statusFilter) return false;
      if (search) {
        const s = search.toLowerCase();
        return (
          e.title.toLowerCase().includes(s) ||
          (e.vendor ?? "").toLowerCase().includes(s) ||
          (e.notes ?? "").toLowerCase().includes(s)
        );
      }
      return true;
    });
  }, [expenses, catFilter, statusFilter, search]);

  // ---------- Charts data ----------
  const pieData = useMemo(() => {
    const map = new Map<string, { name: string; value: number; color: string }>();
    expenses.filter((e) => new Date(e.expense_date) >= startOfYear()).forEach((e) => {
      const cat = e.category_id ? catById.get(e.category_id) : null;
      const name = cat?.name ?? "Uncategorized";
      const cur = map.get(name);
      const amount = Number(e.amount || 0);
      if (cur) cur.value += amount;
      else map.set(name, { name, value: amount, color: cat?.color ?? "#64748b" });
    });
    return Array.from(map.values()).sort((a, b) => b.value - a.value);
  }, [expenses, catById]);

  const monthlyTrend = useMemo(() => {
    const arr: { month: string; expenses: number; profit: number }[] = [];
    const loads = (loadsQ.data ?? []) as any[];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i);
      const next = new Date(d); next.setMonth(next.getMonth() + 1);
      const label = d.toLocaleDateString("en-US", { month: "short" });
      const exp = expenses
        .filter((e) => { const ed = new Date(e.expense_date); return ed >= d && ed < next; })
        .reduce((s, e) => s + Number(e.amount || 0), 0);
      const rev = loads
        .filter((l) => { const ld = new Date(l.delivery_date ?? l.created_at); return ld >= d && ld < next && l.status === "delivered"; })
        .reduce((s, l) => s + Number(l.gross_revenue || 0) - Number(l.carrier_pay || 0) - Number(l.other_expenses || 0), 0);
      arr.push({ month: label, expenses: Math.round(exp), profit: Math.round(rev - exp) });
    }
    return arr;
  }, [expenses, loadsQ.data]);

  // ---------- Mutations ----------
  const delMut = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from("company_expenses").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["company-expenses"] }); toast.success("Expense deleted"); },
    onError: (e: Error) => toast.error(e.message),
  });

  // ---------- Dialog state ----------
  const [editing, setEditing] = useState<Expense | null>(null);
  const [open, setOpen] = useState(false);
  const openNew = () => { setEditing(null); setOpen(true); };
  const openEdit = (e: Expense) => { setEditing(e); setOpen(true); };

  const exportRows = () =>
    exportCsv("company-expenses.csv", filtered.map((e) => ({
      Date: e.expense_date, Title: e.title,
      Category: e.category_id ? catById.get(e.category_id)?.name ?? "" : "",
      Vendor: e.vendor ?? "", Amount: e.amount, Status: e.status,
      Recurring: e.recurring ? e.frequency ?? "yes" : "no",
      Notes: e.notes ?? "",
    })));

  return (
    <>
      <PageHeader
        title="Company Expenses"
        subtitle="Track operating costs, recurring bills, and net profit impact"
        actions={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={exportRows}><Download className="h-4 w-4 mr-1" />Export</Button>
            {isSuperAdmin && <Button size="sm" onClick={openNew}><Plus className="h-4 w-4 mr-1" />Add Expense</Button>}
          </div>
        }
      />
      <PageBody>
        {/* KPI cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          <Kpi icon={<DollarSign className="h-4 w-4" />} label="This Month" value={fmtUSD(kpis.tmTotal)}
            trend={kpis.growth} trendInverse />
          <Kpi icon={<Calendar className="h-4 w-4" />} label="This Year" value={fmtUSD(kpis.tyTotal)} />
          <Kpi icon={<Repeat className="h-4 w-4" />} label="Recurring/mo" value={fmtUSD(kpis.recurringMonthly)} />
          <Kpi icon={<Wallet className="h-4 w-4" />} label="Net Profit (MTD)" value={fmtUSD(kpis.netProfit)}
            valueClass={kpis.netProfit >= 0 ? "text-emerald-400" : "text-rose-400"} />
          <Kpi icon={kpis.growth >= 0 ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
            label="Expense Growth" value={`${kpis.growth.toFixed(1)}%`}
            valueClass={kpis.growth > 0 ? "text-rose-400" : "text-emerald-400"} />
          <Kpi icon={<AlertTriangle className="h-4 w-4" />} label="Top Category" value={kpis.topCat}
            sub={fmtUSD(kpis.topAmt)} />
        </div>

        <Tabs defaultValue="expenses" className="w-full">
          <TabsList>
            <TabsTrigger value="expenses">Expenses</TabsTrigger>
            <TabsTrigger value="recurring">Recurring</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
            <TabsTrigger value="categories">Categories</TabsTrigger>
          </TabsList>

          {/* Expenses tab */}
          <TabsContent value="expenses" className="space-y-4">
            <div className="flex flex-wrap gap-2 items-center">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="h-4 w-4 absolute left-2 top-2.5 text-muted-foreground" />
                <Input className="pl-8" placeholder="Search expenses…" value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
              <Select value={catFilter} onValueChange={setCatFilter}>
                <SelectTrigger className="w-[180px]"><SelectValue placeholder="Category" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[140px]"><SelectValue placeholder="Status" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="paid">Paid</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="overdue">Overdue</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Card>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Expense</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Vendor</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Recurring</TableHead>
                      <TableHead>Receipt</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.length === 0 && (
                      <TableRow><TableCell colSpan={9} className="text-center text-muted-foreground py-8">No expenses yet.</TableCell></TableRow>
                    )}
                    {filtered.map((e) => {
                      const cat = e.category_id ? catById.get(e.category_id) : null;
                      return (
                        <TableRow key={e.id}>
                          <TableCell className="text-xs text-muted-foreground">{e.expense_date}</TableCell>
                          <TableCell className="font-medium">{e.title}</TableCell>
                          <TableCell>
                            {cat ? <Badge variant="outline" style={{ borderColor: cat.color ?? undefined, color: cat.color ?? undefined }}>{cat.name}</Badge> : <span className="text-muted-foreground">—</span>}
                          </TableCell>
                          <TableCell>{e.vendor ?? "—"}</TableCell>
                          <TableCell className="text-right font-medium">{fmtUSD(Number(e.amount))}</TableCell>
                          <TableCell><Badge className={statusColor[e.status]} variant="outline">{e.status}</Badge></TableCell>
                          <TableCell>{e.recurring ? <Badge variant="outline"><Repeat className="h-3 w-3 mr-1" />{e.frequency}</Badge> : <span className="text-muted-foreground text-xs">—</span>}</TableCell>
                          <TableCell><ReceiptLink path={e.receipt_path} /></TableCell>
                          <TableCell>
                            {isSuperAdmin && (
                              <div className="flex gap-1 justify-end">
                                <Button size="icon" variant="ghost" onClick={() => openEdit(e)}><Pencil className="h-3.5 w-3.5" /></Button>
                                <Button size="icon" variant="ghost" onClick={() => { if (confirm("Delete this expense?")) delMut.mutate(e.id); }}><Trash2 className="h-3.5 w-3.5 text-rose-400" /></Button>
                              </div>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </Card>
          </TabsContent>

          {/* Recurring tab */}
          <TabsContent value="recurring" className="space-y-4">
            <Card>
              <CardHeader><CardTitle className="text-sm">Upcoming & Recurring Payments</CardTitle></CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Expense</TableHead>
                      <TableHead>Frequency</TableHead>
                      <TableHead>Next Due</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {expenses.filter((e) => e.recurring).length === 0 && (
                      <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-6">No recurring expenses.</TableCell></TableRow>
                    )}
                    {expenses.filter((e) => e.recurring).map((e) => {
                      const nd = e.next_due_date ? new Date(e.next_due_date) : null;
                      const overdue = nd && nd < new Date() && e.status !== "paid";
                      return (
                        <TableRow key={e.id}>
                          <TableCell className="font-medium">{e.title}</TableCell>
                          <TableCell><Badge variant="outline">{e.frequency}</Badge></TableCell>
                          <TableCell className={overdue ? "text-rose-400" : ""}>{e.next_due_date ?? "—"}</TableCell>
                          <TableCell className="text-right">{fmtUSD(Number(e.amount))}</TableCell>
                          <TableCell><Badge className={statusColor[e.status]} variant="outline">{e.status}</Badge></TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Analytics tab */}
          <TabsContent value="analytics" className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader><CardTitle className="text-sm">Expense Breakdown (YTD)</CardTitle></CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={90}>
                      {pieData.map((d, i) => <Cell key={i} fill={d.color} />)}
                    </Pie>
                    <Tooltip formatter={(v: number) => fmtUSD(v)} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-sm">Expenses vs Profit (Last 6 mo)</CardTitle></CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyTrend}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="month" />
                    <YAxis tickFormatter={(v) => `$${v / 1000}k`} />
                    <Tooltip formatter={(v: number) => fmtUSD(v)} />
                    <Legend />
                    <Bar dataKey="expenses" fill="#ef4444" />
                    <Bar dataKey="profit" fill="#10b981" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader><CardTitle className="text-sm">Monthly Expense Trend</CardTitle></CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={monthlyTrend}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="month" />
                    <YAxis tickFormatter={(v) => `$${v / 1000}k`} />
                    <Tooltip formatter={(v: number) => fmtUSD(v)} />
                    <Line type="monotone" dataKey="expenses" stroke="#ef4444" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Categories tab */}
          <TabsContent value="categories">
            <CategoriesPanel categories={categories} isAdmin={isSuperAdmin} />
          </TabsContent>
        </Tabs>
      </PageBody>

      <ExpenseDialog
        open={open}
        onOpenChange={setOpen}
        editing={editing}
        categories={categories}
      />
    </>
  );
}

// ====================== Sub-components ======================

function Kpi({
  icon, label, value, sub, trend, trendInverse, valueClass,
}: {
  icon: React.ReactNode; label: string; value: string; sub?: string;
  trend?: number; trendInverse?: boolean; valueClass?: string;
}) {
  const trendUp = (trend ?? 0) >= 0;
  const trendGood = trendInverse ? !trendUp : trendUp;
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">{icon}{label}</span>
          {typeof trend === "number" && (
            <span className={`flex items-center gap-0.5 ${trendGood ? "text-emerald-400" : "text-rose-400"}`}>
              {trendUp ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
              {Math.abs(trend).toFixed(1)}%
            </span>
          )}
        </div>
        <div className={`text-xl font-semibold mt-1 truncate ${valueClass ?? ""}`}>{value}</div>
        {sub && <div className="text-xs text-muted-foreground mt-0.5">{sub}</div>}
      </CardContent>
    </Card>
  );
}

function ReceiptLink({ path }: { path: string | null }) {
  const [url, setUrl] = useState<string | null>(null);
  if (!path) return <span className="text-muted-foreground text-xs">—</span>;
  const open = async () => {
    const { data } = await (supabase as any).storage.from("expense-receipts").createSignedUrl(path, 300);
    if (data?.signedUrl) { setUrl(data.signedUrl); window.open(data.signedUrl, "_blank"); }
  };
  return (
    <Button size="sm" variant="ghost" onClick={open}>
      <FileText className="h-3.5 w-3.5 mr-1" />View
    </Button>
  );
}

function CategoriesPanel({ categories, isAdmin }: { categories: Category[]; isAdmin: boolean }) {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [color, setColor] = useState("#64748b");

  const addMut = useMutation({
    mutationFn: async () => {
      const { error } = await (supabase as any).from("expense_categories")
        .insert({ name, color, sort_order: 999 });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["expense-categories"] }); setName(""); toast.success("Category added"); },
    onError: (e: Error) => toast.error(e.message),
  });
  const delMut = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from("expense_categories").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["expense-categories"] }); toast.success("Removed"); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Card>
      <CardHeader><CardTitle className="text-sm">Manage Categories</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        {isAdmin && (
          <div className="flex gap-2 items-end">
            <div className="flex-1">
              <Label className="text-xs">Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Equipment Lease" />
            </div>
            <div>
              <Label className="text-xs">Color</Label>
              <Input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-16 h-9 p-1" />
            </div>
            <Button onClick={() => name && addMut.mutate()} disabled={!name || addMut.isPending}>
              <Plus className="h-4 w-4 mr-1" />Add
            </Button>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <div key={c.id} className="flex items-center gap-2 px-3 py-1.5 rounded-md border border-border bg-card">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color ?? "#64748b" }} />
              <span className="text-sm">{c.name}</span>
              {c.is_default && <Badge variant="outline" className="text-[10px]">default</Badge>}
              {isAdmin && !c.is_default && (
                <button onClick={() => { if (confirm(`Delete ${c.name}?`)) delMut.mutate(c.id); }}>
                  <Trash2 className="h-3.5 w-3.5 text-rose-400" />
                </button>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// ====================== Add/Edit Dialog ======================

function ExpenseDialog({
  open, onOpenChange, editing, categories,
}: {
  open: boolean; onOpenChange: (v: boolean) => void;
  editing: Expense | null; categories: Category[];
}) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const today = new Date().toISOString().slice(0, 10);

  const [form, setForm] = useState({
    title: "", category_id: "", amount: "", expense_date: today, vendor: "",
    payment_method: "", notes: "", status: "pending" as Expense["status"],
    due_date: "", recurring: false, frequency: "monthly" as Expense["frequency"],
  });
  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);

  // Reset when opened
  useEffect(() => {
    if (open) {
      if (editing) {
        setForm({
          title: editing.title,
          category_id: editing.category_id ?? "",
          amount: String(editing.amount),
          expense_date: editing.expense_date,
          vendor: editing.vendor ?? "",
          payment_method: editing.payment_method ?? "",
          notes: editing.notes ?? "",
          status: editing.status,
          due_date: editing.due_date ?? "",
          recurring: editing.recurring,
          frequency: editing.frequency ?? "monthly",
        });
      } else {
        setForm({
          title: "", category_id: "", amount: "", expense_date: today, vendor: "",
          payment_method: "", notes: "", status: "pending", due_date: "",
          recurring: false, frequency: "monthly",
        });
      }
      setFile(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing]);

  const nextDueFrom = (date: string, freq: Expense["frequency"]) => {
    const d = new Date(date);
    switch (freq) {
      case "weekly": d.setDate(d.getDate() + 7); break;
      case "monthly": d.setMonth(d.getMonth() + 1); break;
      case "quarterly": d.setMonth(d.getMonth() + 3); break;
      case "yearly": d.setFullYear(d.getFullYear() + 1); break;
      default: return null;
    }
    return d.toISOString().slice(0, 10);
  };

  const saveMut = useMutation({
    mutationFn: async () => {
      let receipt_path = editing?.receipt_path ?? null;
      if (file) {
        const ext = file.name.split(".").pop();
        const path = `${user?.id ?? "x"}/${Date.now()}.${ext}`;
        const { error: upErr } = await (supabase as any).storage
          .from("expense-receipts").upload(path, file, { upsert: false });
        if (upErr) throw upErr;
        receipt_path = path;
      }
      const payload: any = {
        title: form.title,
        category_id: form.category_id || null,
        amount: Number(form.amount || 0),
        expense_date: form.expense_date,
        vendor: form.vendor || null,
        payment_method: form.payment_method || null,
        notes: form.notes || null,
        status: form.status,
        due_date: form.due_date || null,
        recurring: form.recurring,
        frequency: form.recurring ? form.frequency : null,
        next_due_date: form.recurring ? nextDueFrom(form.expense_date, form.frequency) : null,
        receipt_path,
      };
      if (editing) {
        const { error } = await (supabase as any).from("company_expenses").update(payload).eq("id", editing.id);
        if (error) throw error;
      } else {
        payload.created_by = user?.id ?? null;
        const { error } = await (supabase as any).from("company_expenses").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["company-expenses"] });
      toast.success(editing ? "Expense updated" : "Expense added");
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{editing ? "Edit Expense" : "Add Expense"}</DialogTitle></DialogHeader>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="md:col-span-2">
            <Label>Title *</Label>
            <Input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
          </div>
          <div>
            <Label>Category</Label>
            <Select value={form.category_id} onValueChange={(v) => setForm((f) => ({ ...f, category_id: v }))}>
              <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
              <SelectContent>
                {categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Amount *</Label>
            <Input type="number" step="0.01" value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} />
          </div>
          <div>
            <Label>Expense Date</Label>
            <Input type="date" value={form.expense_date} onChange={(e) => setForm((f) => ({ ...f, expense_date: e.target.value }))} />
          </div>
          <div>
            <Label>Due Date</Label>
            <Input type="date" value={form.due_date} onChange={(e) => setForm((f) => ({ ...f, due_date: e.target.value }))} />
          </div>
          <div>
            <Label>Vendor</Label>
            <Input value={form.vendor} onChange={(e) => setForm((f) => ({ ...f, vendor: e.target.value }))} />
          </div>
          <div>
            <Label>Payment Method</Label>
            <Select value={form.payment_method} onValueChange={(v) => setForm((f) => ({ ...f, payment_method: v }))}>
              <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ach">ACH</SelectItem>
                <SelectItem value="check">Check</SelectItem>
                <SelectItem value="wire">Wire</SelectItem>
                <SelectItem value="credit_card">Credit Card</SelectItem>
                <SelectItem value="cash">Cash</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Status</Label>
            <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v as Expense["status"] }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="paid">Paid</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="overdue">Overdue</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="md:col-span-2 flex items-center justify-between p-3 border border-border rounded-md">
            <div>
              <Label>Recurring Expense</Label>
              <p className="text-xs text-muted-foreground">Auto-track next billing cycle</p>
            </div>
            <Switch checked={form.recurring} onCheckedChange={(v) => setForm((f) => ({ ...f, recurring: v }))} />
          </div>
          {form.recurring && (
            <div className="md:col-span-2">
              <Label>Frequency</Label>
              <Select value={form.frequency ?? "monthly"} onValueChange={(v) => setForm((f) => ({ ...f, frequency: v as Expense["frequency"] }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="quarterly">Quarterly</SelectItem>
                  <SelectItem value="yearly">Yearly</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="md:col-span-2">
            <Label>Notes</Label>
            <Textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} rows={2} />
          </div>

          <div className="md:col-span-2">
            <Label>Receipt / Invoice</Label>
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files?.[0]; if (f) setFile(f); }}
              className={`mt-1 border-2 border-dashed rounded-md p-4 text-center text-sm cursor-pointer transition ${dragOver ? "border-primary bg-primary/5" : "border-border"}`}
              onClick={() => document.getElementById("receipt-file-input")?.click()}
            >
              <Upload className="h-5 w-5 mx-auto mb-1 text-muted-foreground" />
              {file ? <span className="font-medium">{file.name}</span> : <span className="text-muted-foreground">Drag & drop PDF / JPG / PNG, or click to browse</span>}
              <input
                id="receipt-file-input" type="file" accept=".pdf,image/*" className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </div>
            {editing?.receipt_path && !file && (
              <p className="text-xs text-muted-foreground mt-1">Existing receipt attached</p>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={!form.title || !form.amount || saveMut.isPending} onClick={() => saveMut.mutate()}>
            {saveMut.isPending ? "Saving…" : "Save Expense"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
