import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { PageHeader, PageBody } from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { StatusPill } from "@/components/StatusPill";
import { fmtUSD } from "@/lib/format";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/loads")({
  component: LoadsPage,
});

const STATUSES = ["pending", "in_transit", "delivered", "cancelled", "paid"] as const;

function LoadsPage() {
  const { user, isSuperAdmin } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);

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

  const carriersQ = useQuery({
    queryKey: ["carriers-approved"],
    queryFn: async () => (await supabase.from("carriers").select("id,name").eq("status", "approved")).data ?? [],
  });
  const shippersQ = useQuery({
    queryKey: ["shippers-approved"],
    queryFn: async () => (await supabase.from("shippers").select("id,name").eq("status", "approved")).data ?? [],
  });
  const driversQ = useQuery({
    queryKey: ["drivers-mine"],
    queryFn: async () => (await supabase.from("drivers").select("id,name")).data ?? [],
  });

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

  return (
    <>
      <PageHeader
        title="Loads"
        subtitle={isSuperAdmin ? "All loads across the company" : "Your assigned loads"}
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4 mr-1" />New load</Button></DialogTrigger>
            <NewLoadDialog
              onClose={() => setOpen(false)}
              userId={user!.id}
              carriers={carriersQ.data ?? []}
              shippers={shippersQ.data ?? []}
              drivers={driversQ.data ?? []}
            />
          </Dialog>
        }
      />
      <PageBody>
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/30 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="text-left px-4 py-3">Load #</th>
                <th className="text-left">Customer</th>
                <th className="text-left">Route</th>
                <th className="text-left">Carrier</th>
                <th className="text-right">Revenue</th>
                <th className="text-right">Profit</th>
                <th className="text-left">Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(loadsQ.data ?? []).map((l) => {
                const profit = Number(l.gross_revenue) - Number(l.carrier_pay) - Number(l.other_expenses);
                return (
                  <tr key={l.id} className="border-t border-border hover:bg-muted/20">
                    <td className="px-4 py-3 font-medium">{l.load_number}</td>
                    <td>{l.customer_name || "—"}</td>
                    <td className="text-muted-foreground">{l.origin} → {l.destination}</td>
                    <td>{(l as { carriers?: { name?: string } }).carriers?.name || "—"}</td>
                    <td className="text-right">{fmtUSD(Number(l.gross_revenue))}</td>
                    <td className="text-right text-success">{fmtUSD(profit)}</td>
                    <td>
                      <Select value={l.status} onValueChange={(v) => updateStatus.mutate({ id: l.id, status: v })}>
                        <SelectTrigger className="h-7 w-32"><SelectValue /></SelectTrigger>
                        <SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>)}</SelectContent>
                      </Select>
                    </td>
                    <td className="pr-4">
                      <Button variant="ghost" size="icon" onClick={() => del.mutate(l.id)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </td>
                  </tr>
                );
              })}
              {(loadsQ.data ?? []).length === 0 && (
                <tr><td colSpan={8} className="px-4 py-10 text-center text-muted-foreground">No loads yet — click "New load" to add one.</td></tr>
              )}
            </tbody>
          </table>
        </Card>
      </PageBody>
    </>
  );
}

function NewLoadDialog({ onClose, userId, carriers, shippers, drivers }: {
  onClose: () => void; userId: string;
  carriers: { id: string; name: string }[];
  shippers: { id: string; name: string }[];
  drivers: { id: string; name: string }[];
}) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    load_number: "", customer_name: "", origin: "", destination: "",
    carrier_id: "", shipper_id: "", driver_id: "",
    gross_revenue: "", carrier_pay: "", other_expenses: "", status: "pending",
  });

  const create = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("loads").insert({
        load_number: form.load_number,
        customer_name: form.customer_name || null,
        origin: form.origin || null,
        destination: form.destination || null,
        carrier_id: form.carrier_id || null,
        shipper_id: form.shipper_id || null,
        driver_id: form.driver_id || null,
        assigned_dispatcher_id: userId,
        gross_revenue: Number(form.gross_revenue) || 0,
        carrier_pay: Number(form.carrier_pay) || 0,
        other_expenses: Number(form.other_expenses) || 0,
        status: form.status as "pending",
      });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["loads"] }); toast.success("Load created"); onClose(); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <DialogContent className="max-w-2xl">
      <DialogHeader><DialogTitle>New Load</DialogTitle></DialogHeader>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Load #"><Input value={form.load_number} onChange={(e) => setForm({ ...form, load_number: e.target.value })} /></Field>
        <Field label="Customer"><Input value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} /></Field>
        <Field label="Origin"><Input value={form.origin} onChange={(e) => setForm({ ...form, origin: e.target.value })} /></Field>
        <Field label="Destination"><Input value={form.destination} onChange={(e) => setForm({ ...form, destination: e.target.value })} /></Field>
        <Field label="Shipper">
          <Select value={form.shipper_id} onValueChange={(v) => setForm({ ...form, shipper_id: v })}>
            <SelectTrigger><SelectValue placeholder="Select shipper" /></SelectTrigger>
            <SelectContent>{shippers.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
        <Field label="Carrier">
          <Select value={form.carrier_id} onValueChange={(v) => setForm({ ...form, carrier_id: v })}>
            <SelectTrigger><SelectValue placeholder="Select carrier" /></SelectTrigger>
            <SelectContent>{carriers.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
        <Field label="Driver">
          <Select value={form.driver_id} onValueChange={(v) => setForm({ ...form, driver_id: v })}>
            <SelectTrigger><SelectValue placeholder="Select driver" /></SelectTrigger>
            <SelectContent>{drivers.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
        <Field label="Status">
          <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
        <Field label="Gross revenue ($)"><Input type="number" value={form.gross_revenue} onChange={(e) => setForm({ ...form, gross_revenue: e.target.value })} /></Field>
        <Field label="Carrier pay ($)"><Input type="number" value={form.carrier_pay} onChange={(e) => setForm({ ...form, carrier_pay: e.target.value })} /></Field>
        <Field label="Other expenses ($)"><Input type="number" value={form.other_expenses} onChange={(e) => setForm({ ...form, other_expenses: e.target.value })} /></Field>
      </div>
      <DialogFooter>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button disabled={!form.load_number || create.isPending} onClick={() => create.mutate()}>Create</Button>
      </DialogFooter>
    </DialogContent>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label className="text-xs">{label}</Label>{children}</div>;
}

void StatusPill;
