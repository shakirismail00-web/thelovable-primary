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
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Plus, Trash2, Lock } from "lucide-react";
import { StatusPill } from "@/components/StatusPill";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/carriers")({ component: CarriersPage });

function CarriersPage() {
  const { isSuperAdmin } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", mc_number: "", dot_number: "", contact_name: "", contact_email: "", contact_phone: "", notes: "" });

  const q = useQuery({
    queryKey: ["carriers"],
    queryFn: async () => (await supabase.from("carriers").select("*").order("created_at", { ascending: false })).data ?? [],
  });

  const create = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("carriers").insert({ ...form, status: "approved" });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["carriers"] }); toast.success("Carrier added"); setOpen(false); setForm({ name: "", mc_number: "", dot_number: "", contact_name: "", contact_email: "", contact_phone: "", notes: "" }); },
    onError: (e: Error) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("carriers").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["carriers"] }),
  });

  return (
    <>
      <PageHeader
        title="Carriers"
        subtitle={isSuperAdmin ? "Manage approved carriers" : "Approved carriers (read-only)"}
        actions={isSuperAdmin ? (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4 mr-1" />Add carrier</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Add Carrier</DialogTitle></DialogHeader>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5 col-span-2"><Label>Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
                <div className="space-y-1.5"><Label>MC #</Label><Input value={form.mc_number} onChange={(e) => setForm({ ...form, mc_number: e.target.value })} /></div>
                <div className="space-y-1.5"><Label>DOT #</Label><Input value={form.dot_number} onChange={(e) => setForm({ ...form, dot_number: e.target.value })} /></div>
                <div className="space-y-1.5"><Label>Contact name</Label><Input value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} /></div>
                <div className="space-y-1.5"><Label>Contact email</Label><Input value={form.contact_email} onChange={(e) => setForm({ ...form, contact_email: e.target.value })} /></div>
                <div className="space-y-1.5 col-span-2"><Label>Phone</Label><Input value={form.contact_phone} onChange={(e) => setForm({ ...form, contact_phone: e.target.value })} /></div>
              </div>
              <DialogFooter><Button disabled={!form.name || create.isPending} onClick={() => create.mutate()}>Save</Button></DialogFooter>
            </DialogContent>
          </Dialog>
        ) : (
          <span className="text-xs text-muted-foreground inline-flex items-center gap-1"><Lock className="h-3 w-3" /> Admin-managed</span>
        )}
      />
      <PageBody>
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/30 text-xs uppercase text-muted-foreground">
              <tr><th className="text-left px-4 py-3">Name</th><th className="text-left">MC / DOT</th><th className="text-left">Contact</th><th className="text-left">Status</th>{isSuperAdmin && <th></th>}</tr>
            </thead>
            <tbody>
              {(q.data ?? []).map((c) => (
                <tr key={c.id} className="border-t border-border hover:bg-muted/20">
                  <td className="px-4 py-3 font-medium">{c.name}</td>
                  <td className="text-muted-foreground">{c.mc_number || "—"} / {c.dot_number || "—"}</td>
                  <td>{c.contact_name} {c.contact_email && `· ${c.contact_email}`}</td>
                  <td><StatusPill status={c.status} /></td>
                  {isSuperAdmin && <td className="pr-4 text-right"><Button variant="ghost" size="icon" onClick={() => del.mutate(c.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button></td>}
                </tr>
              ))}
              {(q.data ?? []).length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">No carriers yet.</td></tr>}
            </tbody>
          </table>
        </Card>
      </PageBody>
    </>
  );
}
