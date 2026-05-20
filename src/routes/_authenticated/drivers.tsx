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
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/drivers")({ component: DriversPage });

function DriversPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", email: "", license_number: "", carrier_id: "" });

  const driversQ = useQuery({
    queryKey: ["drivers"],
    queryFn: async () => (await supabase.from("drivers").select("*, carriers(name)").order("created_at", { ascending: false })).data ?? [],
  });
  const carriersQ = useQuery({
    queryKey: ["carriers-approved"],
    queryFn: async () => (await supabase.from("carriers").select("id,name").eq("status", "approved")).data ?? [],
  });

  const create = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("drivers").insert({
        ...form, carrier_id: form.carrier_id || null, assigned_dispatcher_id: user!.id,
      });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["drivers"] }); toast.success("Driver added"); setOpen(false); setForm({ name: "", phone: "", email: "", license_number: "", carrier_id: "" }); },
    onError: (e: Error) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("drivers").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["drivers"] }),
  });

  return (
    <>
      <PageHeader title="Drivers" subtitle="Manage your assigned drivers" actions={
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4 mr-1" />Add driver</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Add Driver</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1.5"><Label>Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5"><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
                <div className="space-y-1.5"><Label>Email</Label><Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              </div>
              <div className="space-y-1.5"><Label>License #</Label><Input value={form.license_number} onChange={(e) => setForm({ ...form, license_number: e.target.value })} /></div>
              <div className="space-y-1.5"><Label>Carrier</Label>
                <Select value={form.carrier_id} onValueChange={(v) => setForm({ ...form, carrier_id: v })}>
                  <SelectTrigger><SelectValue placeholder="Select carrier" /></SelectTrigger>
                  <SelectContent>{(carriersQ.data ?? []).map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter><Button disabled={!form.name || create.isPending} onClick={() => create.mutate()}>Save</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      } />
      <PageBody>
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/30 text-xs uppercase text-muted-foreground">
              <tr><th className="text-left px-4 py-3">Name</th><th className="text-left">Contact</th><th className="text-left">License</th><th className="text-left">Carrier</th><th></th></tr>
            </thead>
            <tbody>
              {(driversQ.data ?? []).map((d) => (
                <tr key={d.id} className="border-t border-border hover:bg-muted/20">
                  <td className="px-4 py-3 font-medium">{d.name}</td>
                  <td className="text-muted-foreground">{d.phone} {d.email && `· ${d.email}`}</td>
                  <td>{d.license_number || "—"}</td>
                  <td>{(d as { carriers?: { name?: string } }).carriers?.name || "—"}</td>
                  <td className="pr-4 text-right"><Button variant="ghost" size="icon" onClick={() => del.mutate(d.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button></td>
                </tr>
              ))}
              {(driversQ.data ?? []).length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">No drivers yet.</td></tr>}
            </tbody>
          </table>
        </Card>
      </PageBody>
    </>
  );
}
