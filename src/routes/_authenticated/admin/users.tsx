import { createFileRoute, redirect } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader, PageBody } from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { StatusPill } from "@/components/StatusPill";
import { Plus, Trash2, KeyRound } from "lucide-react";
import { toast } from "sonner";
import {
  listDispatchers, createDispatcher, setUserStatus, setUserRole, deleteUser, updatePassword, setUserCommission,
} from "@/lib/admin.functions";

export const Route = createFileRoute("/_authenticated/admin/users")({
  beforeLoad: async () => {
    const { data: sess } = await supabase.auth.getSession();
    if (!sess.session) throw redirect({ to: "/login" });
    const { data } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", sess.session.user.id)
      .eq("role", "super_admin")
      .maybeSingle();
    if (!data) throw redirect({ to: "/dashboard" });
  },
  component: AdminUsersPage,
});

function AdminUsersPage() {
  const list = useServerFn(listDispatchers);
  const create = useServerFn(createDispatcher);
  const setStatus = useServerFn(setUserStatus);
  const setRole = useServerFn(setUserRole);
  const del = useServerFn(deleteUser);
  const updatePass = useServerFn(updatePassword);
  const setComm = useServerFn(setUserCommission);

  const qc = useQueryClient();
  const usersQ = useQuery({ queryKey: ["admin-users"], queryFn: () => list() });

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ full_name: "", email: "", password: "", role: "dispatcher" as "dispatcher" | "super_admin", commission_pct: 0 });
  const [pwOpen, setPwOpen] = useState<string | null>(null);
  const [newPw, setNewPw] = useState("");

  const createMut = useMutation({
    mutationFn: () => create({ data: form }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-users"] }); toast.success("User created"); setOpen(false); setForm({ full_name: "", email: "", password: "", role: "dispatcher", commission_pct: 0 }); },
    onError: (e: Error) => toast.error(e.message),
  });

  const statusMut = useMutation({
    mutationFn: (v: { user_id: string; status: "active" | "suspended" }) => setStatus({ data: v }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-users"] }); toast.success("Updated"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const roleMut = useMutation({
    mutationFn: (v: { user_id: string; role: "super_admin" | "dispatcher"; grant: boolean }) => setRole({ data: v }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-users"] }); toast.success("Role updated"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const delMut = useMutation({
    mutationFn: (id: string) => del({ data: { user_id: id } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-users"] }); toast.success("User deleted"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const pwMut = useMutation({
    mutationFn: (v: { user_id: string; password: string }) => updatePass({ data: v }),
    onSuccess: () => { toast.success("Password reset"); setPwOpen(null); setNewPw(""); },
    onError: (e: Error) => toast.error(e.message),
  });
  const commMut = useMutation({
    mutationFn: (v: { user_id: string; commission_pct: number }) => setComm({ data: v }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-users"] }); toast.success("Commission updated"); },
    onError: (e: Error) => toast.error(e.message),
  });


  return (
    <>
      <PageHeader title="User Management" subtitle="Create, suspend, and manage dispatcher accounts" actions={
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4 mr-1" />New user</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Create User</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1.5"><Label>Full name</Label><Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></div>
              <div className="space-y-1.5"><Label>Email</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              <div className="space-y-1.5"><Label>Temporary password</Label><Input type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
              <div className="space-y-1.5"><Label>User Commission %</Label><Input type="number" min={0} max={100} step="0.01" value={form.commission_pct} onChange={(e) => setForm({ ...form, commission_pct: Number(e.target.value) })} /></div>
              <div className="space-y-1.5"><Label>Role</Label>
                <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v as "dispatcher" | "super_admin" })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="dispatcher">Dispatcher</SelectItem>
                    <SelectItem value="super_admin">Super Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button disabled={!form.email || form.password.length < 8 || createMut.isPending} onClick={() => createMut.mutate()}>Create</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      } />
      <PageBody>
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/30 text-xs uppercase text-muted-foreground">
              <tr><th className="text-left px-4 py-3">Name</th><th className="text-left">Email</th><th className="text-left">Roles</th><th className="text-left">Commission %</th><th className="text-left">Status</th><th></th></tr>
            </thead>
            <tbody>
              {(usersQ.data ?? []).map((u) => {
                const isAdmin = u.roles.includes("super_admin");
                return (
                  <tr key={u.id} className="border-t border-border">
                    <td className="px-4 py-3 font-medium">{u.full_name || "—"}</td>
                    <td>{u.email}</td>
                    <td>
                      <div className="flex gap-1.5 items-center">
                        {u.roles.map((r) => <span key={r} className="text-xs rounded bg-secondary px-1.5 py-0.5">{r.replace("_", " ")}</span>)}
                        <button
                          className="text-xs text-primary hover:underline ml-2"
                          onClick={() => roleMut.mutate({ user_id: u.id, role: "super_admin", grant: !isAdmin })}
                        >{isAdmin ? "Revoke admin" : "Make admin"}</button>
                      </div>
                    </td>
                    <td>
                      <Input
                        type="number" min={0} max={100} step="0.01"
                        defaultValue={Number(u.commission_pct ?? 0)}
                        className="h-8 w-24"
                        onBlur={(e) => {
                          const v = Number(e.target.value);
                          if (v !== Number(u.commission_pct ?? 0)) commMut.mutate({ user_id: u.id, commission_pct: v });
                        }}
                      />
                    </td>
                    <td><StatusPill status={u.status} /></td>
                    <td className="pr-4 text-right space-x-1">
                      <Button variant="outline" size="sm" onClick={() => statusMut.mutate({ user_id: u.id, status: u.status === "active" ? "suspended" : "active" })}>
                        {u.status === "active" ? "Suspend" : "Activate"}
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => setPwOpen(u.id)}><KeyRound className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" onClick={() => { if (confirm(`Delete ${u.email}?`)) delMut.mutate(u.id); }}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </td>
                  </tr>
                );
              })}
              {(usersQ.data ?? []).length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">No users.</td></tr>}
            </tbody>
          </table>
        </Card>

        <Dialog open={!!pwOpen} onOpenChange={(o) => !o && setPwOpen(null)}>
          <DialogContent>
            <DialogHeader><DialogTitle>Reset password</DialogTitle></DialogHeader>
            <div className="space-y-1.5"><Label>New password</Label><Input type="text" value={newPw} onChange={(e) => setNewPw(e.target.value)} /></div>
            <DialogFooter>
              <Button disabled={newPw.length < 8 || pwMut.isPending} onClick={() => pwOpen && pwMut.mutate({ user_id: pwOpen, password: newPw })}>Update</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </PageBody>
    </>
  );
}
