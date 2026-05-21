import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { PageHeader, PageBody } from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { StatusPill } from "@/components/StatusPill";
import { toast } from "sonner";
import {
  ArrowLeft, Star, Phone, Mail, Save, Trash2, Plus, Upload, FileText, Pin, MessageSquare,
  Users, DollarSign, BarChart3, Building2, ClipboardCheck, History, Download, Ban, MapPin,
  Settings2, AlertTriangle,
} from "lucide-react";
import { fmtUSD, fmtNum, fmtPct, exportCsv } from "@/lib/format";
import { fetchShipperStats } from "@/lib/shippers";
import { cn } from "@/lib/utils";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip as RTooltip, CartesianGrid, LineChart, Line } from "recharts";

export const Route = createFileRoute("/_authenticated/shippers_/$shipperId")({
  component: ShipperDetailPage,
});

function ShipperDetailPage() {
  const { shipperId } = Route.useParams();
  const { isSuperAdmin } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const shipperQ = useQuery({
    queryKey: ["shipper", shipperId],
    queryFn: async () => {
      const { data, error } = await supabase.from("shippers").select("*").eq("id", shipperId).single();
      if (error) throw error;
      return data;
    },
  });
  const s = shipperQ.data;

  const togglePreferred = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("shippers").update({ is_preferred: !s!.is_preferred }).eq("id", shipperId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["shipper", shipperId] }),
  });

  const toggleCreditHold = useMutation({
    mutationFn: async (reason: string | null) => {
      const { error } = await supabase.from("shippers").update({
        credit_hold: !s!.credit_hold,
        credit_hold_reason: !s!.credit_hold ? reason : null,
      }).eq("id", shipperId);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["shipper", shipperId] });
      qc.invalidateQueries({ queryKey: ["shippers"] });
      toast.success("Updated");
    },
  });

  const del = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("shippers").delete().eq("id", shipperId);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Shipper deleted"); navigate({ to: "/shippers" }); },
    onError: (e: Error) => toast.error(e.message),
  });

  if (shipperQ.isLoading) {
    return <PageBody><Card className="p-12 text-center text-muted-foreground">Loading shipper…</Card></PageBody>;
  }
  if (!s) {
    return <PageBody><Card className="p-12 text-center text-muted-foreground">Shipper not found.</Card></PageBody>;
  }

  return (
    <>
      <PageHeader
        title={s.name}
        subtitle={`${s.legal_name || s.dba_name || "Customer"}${s.shipper_id_code ? ` · ID ${s.shipper_id_code}` : ""}`}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild><Link to="/shippers"><ArrowLeft className="h-4 w-4 mr-1" />Back</Link></Button>
            <Button variant="outline" size="sm" asChild><Link to="/shipments" search={{ shipper: s.id }}>View All Shipments</Link></Button>
            {s.contact_phone && <Button variant="outline" size="sm" asChild><a href={`tel:${s.contact_phone}`}><Phone className="h-4 w-4" /></a></Button>}
            {s.contact_email && <Button variant="outline" size="sm" asChild><a href={`mailto:${s.contact_email}`}><Mail className="h-4 w-4" /></a></Button>}
            {isSuperAdmin && (
              <>
                <Button variant="outline" size="sm" onClick={() => togglePreferred.mutate()}>
                  <Star className={cn("h-4 w-4", s.is_preferred && "fill-warning text-warning")} />
                </Button>
                <CreditHoldButton shipper={s} onConfirm={(r) => toggleCreditHold.mutate(r)} />
                <AlertDialog>
                  <AlertDialogTrigger asChild><Button variant="outline" size="sm"><Trash2 className="h-4 w-4 text-destructive" /></Button></AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete shipper?</AlertDialogTitle>
                      <AlertDialogDescription>This permanently removes {s.name} and related records.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={() => del.mutate()}>Delete</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </>
            )}
          </div>
        }
      />
      <PageBody>
        {s.credit_hold && (
          <Card className="p-3 border-destructive/40 bg-destructive/5 text-sm flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-destructive" />
            <div><strong>Credit hold.</strong> {s.credit_hold_reason || "No reason provided."}</div>
          </Card>
        )}

        <Tabs defaultValue="general">
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="general"><Building2 className="h-4 w-4 mr-1" />General</TabsTrigger>
            <TabsTrigger value="contacts"><Users className="h-4 w-4 mr-1" />Contacts</TabsTrigger>
            <TabsTrigger value="locations"><MapPin className="h-4 w-4 mr-1" />Locations</TabsTrigger>
            <TabsTrigger value="documents"><FileText className="h-4 w-4 mr-1" />Documents</TabsTrigger>
            <TabsTrigger value="billing"><DollarSign className="h-4 w-4 mr-1" />Billing</TabsTrigger>
            <TabsTrigger value="preferences"><Settings2 className="h-4 w-4 mr-1" />Preferences</TabsTrigger>
            <TabsTrigger value="history"><BarChart3 className="h-4 w-4 mr-1" />History</TabsTrigger>
            <TabsTrigger value="loads"><History className="h-4 w-4 mr-1" />Loads</TabsTrigger>
            <TabsTrigger value="comments"><MessageSquare className="h-4 w-4 mr-1" />Comments</TabsTrigger>
            <TabsTrigger value="compliance"><ClipboardCheck className="h-4 w-4 mr-1" />Compliance</TabsTrigger>
            <TabsTrigger value="audit">Audit log</TabsTrigger>
          </TabsList>

          <TabsContent value="general"><GeneralTab shipper={s} canEdit={isSuperAdmin} /></TabsContent>
          <TabsContent value="contacts"><ContactsTab shipperId={shipperId} canEdit={isSuperAdmin} /></TabsContent>
          <TabsContent value="locations"><LocationsTab shipperId={shipperId} canEdit={isSuperAdmin} /></TabsContent>
          <TabsContent value="documents"><DocumentsTab shipperId={shipperId} canEdit={isSuperAdmin} /></TabsContent>
          <TabsContent value="billing"><BillingTab shipperId={shipperId} canEdit={isSuperAdmin} /></TabsContent>
          <TabsContent value="preferences"><PreferencesTab shipperId={shipperId} canEdit={isSuperAdmin} /></TabsContent>
          <TabsContent value="history"><HistoryTab shipperId={shipperId} /></TabsContent>
          <TabsContent value="loads"><LoadsTab shipperId={shipperId} /></TabsContent>
          <TabsContent value="comments"><CommentsTab shipperId={shipperId} /></TabsContent>
          <TabsContent value="compliance"><ComplianceTab shipperId={shipperId} canEdit={isSuperAdmin} /></TabsContent>
          <TabsContent value="audit"><AuditTab shipperId={shipperId} /></TabsContent>
        </Tabs>
      </PageBody>
    </>
  );
}

/* ------------------------------ General ------------------------------ */

function GeneralTab({ shipper, canEdit }: { shipper: Record<string, unknown>; canEdit: boolean }) {
  const qc = useQueryClient();
  const s = shipper as Record<string, string | boolean | null>;
  const [form, setForm] = useState({
    name: (s.name as string) ?? "",
    legal_name: (s.legal_name as string) ?? "",
    dba_name: (s.dba_name as string) ?? "",
    shipper_id_code: (s.shipper_id_code as string) ?? "",
    ein_number: (s.ein_number as string) ?? "",
    website: (s.website as string) ?? "",
    industry: (s.industry as string) ?? "",
    company_size: (s.company_size as string) ?? "",
    status: (s.status as string) ?? "approved",
    main_office_address: (s.main_office_address as string) ?? "",
    billing_address: (s.billing_address as string) ?? "",
    notes: (s.notes as string) ?? "",
    internal_notes: (s.internal_notes as string) ?? "",
  });

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("shippers").update({ ...form, status: form.status as "approved" | "pending" }).eq("id", s.id as string);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["shipper", s.id] }); toast.success("Saved"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const disabled = !canEdit;
  return (
    <Card className="p-5 space-y-5">
      <section>
        <h4 className="text-xs uppercase tracking-wide text-muted-foreground mb-2">Company</h4>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Name"><Input disabled={disabled} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Legal name"><Input disabled={disabled} value={form.legal_name} onChange={(e) => setForm({ ...form, legal_name: e.target.value })} /></Field>
          <Field label="DBA name"><Input disabled={disabled} value={form.dba_name} onChange={(e) => setForm({ ...form, dba_name: e.target.value })} /></Field>
          <Field label="Shipper ID / MC"><Input disabled={disabled} value={form.shipper_id_code} onChange={(e) => setForm({ ...form, shipper_id_code: e.target.value })} /></Field>
          <Field label="Tax ID / EIN"><Input disabled={disabled} value={form.ein_number} onChange={(e) => setForm({ ...form, ein_number: e.target.value })} /></Field>
          <Field label="Website"><Input disabled={disabled} value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} /></Field>
          <Field label="Industry"><Input disabled={disabled} value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} /></Field>
          <Field label="Company size">
            <Select value={form.company_size} disabled={disabled} onValueChange={(v) => setForm({ ...form, company_size: v })}>
              <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="small">Small</SelectItem>
                <SelectItem value="mid">Mid</SelectItem>
                <SelectItem value="large">Large</SelectItem>
                <SelectItem value="enterprise">Enterprise</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Status">
            <Select value={form.status} disabled={disabled} onValueChange={(v) => setForm({ ...form, status: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>
      </section>
      <section>
        <h4 className="text-xs uppercase tracking-wide text-muted-foreground mb-2">Addresses</h4>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Main office address" wide><Input disabled={disabled} value={form.main_office_address} onChange={(e) => setForm({ ...form, main_office_address: e.target.value })} /></Field>
          <Field label="Billing address" wide><Input disabled={disabled} value={form.billing_address} onChange={(e) => setForm({ ...form, billing_address: e.target.value })} /></Field>
        </div>
      </section>
      <section>
        <h4 className="text-xs uppercase tracking-wide text-muted-foreground mb-2">Notes</h4>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Public notes"><Textarea disabled={disabled} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
          <Field label="Internal broker notes"><Textarea disabled={disabled} value={form.internal_notes} onChange={(e) => setForm({ ...form, internal_notes: e.target.value })} /></Field>
        </div>
      </section>
      {canEdit && (
        <div className="flex justify-end">
          <Button onClick={() => save.mutate()} disabled={save.isPending}><Save className="h-4 w-4 mr-1" />{save.isPending ? "Saving…" : "Save changes"}</Button>
        </div>
      )}
    </Card>
  );
}

function Field({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return <div className={cn("space-y-1.5", wide && "col-span-2")}><Label>{label}</Label>{children}</div>;
}

/* ------------------------------ Contacts ------------------------------ */

function ContactsTab({ shipperId, canEdit }: { shipperId: string; canEdit: boolean }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["shipper-contacts", shipperId],
    queryFn: async () => (await supabase.from("shipper_contacts").select("*").eq("shipper_id", shipperId).order("created_at")).data ?? [],
  });
  const empty = { name: "", role: "primary", title: "", phone: "", extension: "", mobile: "", email: "", preferred_contact: "email" };
  const [form, setForm] = useState(empty);

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("shipper_contacts").insert({ ...form, shipper_id: shipperId });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["shipper-contacts", shipperId] }); setForm(empty); toast.success("Contact added"); },
    onError: (e: Error) => toast.error(e.message),
  });
  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("shipper_contacts").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["shipper-contacts", shipperId] }),
  });

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/30 text-xs uppercase text-muted-foreground">
            <tr><th className="text-left px-4 py-2">Role</th><th className="text-left">Name</th><th className="text-left">Title</th><th className="text-left">Phone</th><th className="text-left">Mobile</th><th className="text-left">Email</th><th className="text-left">Preferred</th>{canEdit && <th></th>}</tr>
          </thead>
          <tbody>
            {(q.data ?? []).map((c) => (
              <tr key={c.id} className="border-t border-border">
                <td className="px-4 py-2 capitalize text-muted-foreground">{c.role || "—"}</td>
                <td className="font-medium">{c.name}</td>
                <td>{c.title || "—"}</td>
                <td>{c.phone || "—"}{c.extension ? ` x${c.extension}` : ""}</td>
                <td>{c.mobile || "—"}</td>
                <td>{c.email || "—"}</td>
                <td className="capitalize text-muted-foreground">{c.preferred_contact || "—"}</td>
                {canEdit && <td className="pr-2 text-right"><Button variant="ghost" size="icon" onClick={() => del.mutate(c.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button></td>}
              </tr>
            ))}
            {(q.data ?? []).length === 0 && <tr><td colSpan={canEdit ? 8 : 7} className="px-4 py-6 text-center text-muted-foreground">No contacts yet.</td></tr>}
          </tbody>
        </table>
      </Card>
      {canEdit && (
        <Card className="p-4 space-y-3">
          <h4 className="text-xs uppercase tracking-wide text-muted-foreground">Add contact</h4>
          <div className="grid grid-cols-4 gap-3">
            <Field label="Role">
              <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="primary">Primary</SelectItem>
                  <SelectItem value="shipping">Shipping mgr</SelectItem>
                  <SelectItem value="warehouse">Warehouse</SelectItem>
                  <SelectItem value="billing">Billing / AP</SelectItem>
                  <SelectItem value="after_hours">After-hours</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Title"><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
            <Field label="Preferred">
              <Select value={form.preferred_contact} onValueChange={(v) => setForm({ ...form, preferred_contact: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="email">Email</SelectItem>
                  <SelectItem value="phone">Phone</SelectItem>
                  <SelectItem value="mobile">Mobile</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Phone"><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
            <Field label="Ext"><Input value={form.extension} onChange={(e) => setForm({ ...form, extension: e.target.value })} /></Field>
            <Field label="Mobile"><Input value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} /></Field>
            <Field label="Email"><Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          </div>
          <div className="flex justify-end"><Button disabled={!form.name || add.isPending} onClick={() => add.mutate()}><Plus className="h-4 w-4 mr-1" />Add</Button></div>
        </Card>
      )}
    </div>
  );
}

/* ------------------------------ Locations ------------------------------ */

function LocationsTab({ shipperId, canEdit }: { shipperId: string; canEdit: boolean }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["shipper-locations", shipperId],
    queryFn: async () => (await supabase.from("shipper_locations").select("*").eq("shipper_id", shipperId).order("is_favorite", { ascending: false })).data ?? [],
  });
  const empty = { facility_name: "", address: "", contact_name: "", phone: "", hours: "", dock_type: "", appointment_type: "FCFS", special_instructions: "", loading_notes: "" };
  const [form, setForm] = useState(empty);
  const [search, setSearch] = useState("");

  const add = useMutation({
    mutationFn: async () => { const { error } = await supabase.from("shipper_locations").insert({ ...form, shipper_id: shipperId }); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["shipper-locations", shipperId] }); setForm(empty); toast.success("Location added"); },
    onError: (e: Error) => toast.error(e.message),
  });
  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("shipper_locations").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["shipper-locations", shipperId] }),
  });
  const fav = useMutation({
    mutationFn: async ({ id, val }: { id: string; val: boolean }) => { const { error } = await supabase.from("shipper_locations").update({ is_favorite: val }).eq("id", id); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["shipper-locations", shipperId] }),
  });

  const rows = (q.data ?? []).filter((l) => !search || `${l.facility_name} ${l.address}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-4">
      <Card className="p-3 flex gap-3">
        <Input placeholder="Search facilities…" value={search} onChange={(e) => setSearch(e.target.value)} />
      </Card>
      <div className="grid md:grid-cols-2 gap-3">
        {rows.map((l) => (
          <Card key={l.id} className="p-4 space-y-1.5">
            <div className="flex items-start justify-between">
              <div>
                <div className="font-medium inline-flex items-center gap-1.5">{l.is_favorite && <Star className="h-3 w-3 fill-warning text-warning" />}{l.facility_name}</div>
                <div className="text-xs text-muted-foreground">{l.address}</div>
              </div>
              {canEdit && (
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" onClick={() => fav.mutate({ id: l.id, val: !l.is_favorite })}><Star className={cn("h-4 w-4", l.is_favorite && "fill-warning text-warning")} /></Button>
                  {l.address && <Button variant="ghost" size="icon" asChild><a target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(l.address)}`}><MapPin className="h-4 w-4" /></a></Button>}
                  <Button variant="ghost" size="icon" onClick={() => del.mutate(l.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
              <div>Contact: {l.contact_name || "—"}{l.phone ? ` · ${l.phone}` : ""}</div>
              <div>Hours: {l.hours || "—"}</div>
              <div>Dock: {l.dock_type || "—"}</div>
              <div>Appt: {l.appointment_type || "—"}</div>
            </div>
            {l.special_instructions && <div className="text-xs"><span className="text-muted-foreground">Notes: </span>{l.special_instructions}</div>}
          </Card>
        ))}
        {rows.length === 0 && <Card className="p-6 text-center text-muted-foreground text-sm md:col-span-2">No locations.</Card>}
      </div>
      {canEdit && (
        <Card className="p-4 space-y-3">
          <h4 className="text-xs uppercase tracking-wide text-muted-foreground">Add facility</h4>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Facility name"><Input value={form.facility_name} onChange={(e) => setForm({ ...form, facility_name: e.target.value })} /></Field>
            <Field label="Address" wide><Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
            <Field label="Contact name"><Input value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} /></Field>
            <Field label="Phone"><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
            <Field label="Hours"><Input placeholder="Mon–Fri 8a–5p" value={form.hours} onChange={(e) => setForm({ ...form, hours: e.target.value })} /></Field>
            <Field label="Dock type"><Input value={form.dock_type} onChange={(e) => setForm({ ...form, dock_type: e.target.value })} /></Field>
            <Field label="Appointment">
              <Select value={form.appointment_type} onValueChange={(v) => setForm({ ...form, appointment_type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="FCFS">FCFS</SelectItem><SelectItem value="Appointment">Appointment</SelectItem></SelectContent>
              </Select>
            </Field>
            <Field label="Special instructions" wide><Textarea value={form.special_instructions} onChange={(e) => setForm({ ...form, special_instructions: e.target.value })} /></Field>
            <Field label="Loading / unloading" wide><Textarea value={form.loading_notes} onChange={(e) => setForm({ ...form, loading_notes: e.target.value })} /></Field>
          </div>
          <div className="flex justify-end"><Button disabled={!form.facility_name || add.isPending} onClick={() => add.mutate()}><Plus className="h-4 w-4 mr-1" />Add</Button></div>
        </Card>
      )}
    </div>
  );
}

/* ------------------------------ Documents ------------------------------ */

function DocumentsTab({ shipperId, canEdit }: { shipperId: string; canEdit: boolean }) {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [type, setType] = useState("contract");
  const [expires, setExpires] = useState("");

  const q = useQuery({
    queryKey: ["shipper-documents", shipperId],
    queryFn: async () => (await supabase.from("shipper_documents").select("*").eq("shipper_id", shipperId).order("created_at", { ascending: false })).data ?? [],
  });

  const upload = useMutation({
    mutationFn: async (file: File) => {
      const path = `${shipperId}/${Date.now()}-${file.name}`;
      const { error: upErr } = await supabase.storage.from("shipper-documents").upload(path, file);
      if (upErr) throw upErr;
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from("shipper_documents").insert({
        shipper_id: shipperId, type, file_path: path, file_name: file.name,
        expires_at: expires || null, uploaded_by: u.user?.id,
      });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["shipper-documents", shipperId] }); toast.success("Uploaded"); setExpires(""); if (fileRef.current) fileRef.current.value = ""; },
    onError: (e: Error) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (doc: { id: string; file_path: string }) => {
      await supabase.storage.from("shipper-documents").remove([doc.file_path]);
      const { error } = await supabase.from("shipper_documents").delete().eq("id", doc.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["shipper-documents", shipperId] }),
  });

  async function download(path: string, name: string) {
    const { data, error } = await supabase.storage.from("shipper-documents").createSignedUrl(path, 60);
    if (error || !data) { toast.error("Could not generate link"); return; }
    const a = document.createElement("a"); a.href = data.signedUrl; a.download = name; a.target = "_blank"; a.click();
  }

  return (
    <div className="space-y-4">
      {canEdit && (
        <Card className="p-4 space-y-3">
          <div className="grid grid-cols-4 gap-3">
            <Field label="Document type">
              <Select value={type} onValueChange={setType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="broker_shipper_agreement">Broker-Shipper Agreement</SelectItem>
                  <SelectItem value="credit_application">Credit Application</SelectItem>
                  <SelectItem value="rate_confirmation">Rate Confirmation</SelectItem>
                  <SelectItem value="contract">Contract</SelectItem>
                  <SelectItem value="insurance_requirements">Insurance Requirements</SelectItem>
                  <SelectItem value="sop">SOP</SelectItem>
                  <SelectItem value="customs">Customs</SelectItem>
                  <SelectItem value="tax_form">Tax Form</SelectItem>
                  <SelectItem value="load_tender">Load Tender</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Expires"><Input type="date" value={expires} onChange={(e) => setExpires(e.target.value)} /></Field>
            <Field label="File" wide>
              <input ref={fileRef} type="file" className="block text-sm" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload.mutate(f); }} />
            </Field>
          </div>
          <p className="text-xs text-muted-foreground inline-flex items-center gap-1"><Upload className="h-3 w-3" />Files are private and stored securely.</p>
        </Card>
      )}
      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/30 text-xs uppercase text-muted-foreground">
            <tr><th className="text-left px-4 py-2">Type</th><th className="text-left">File</th><th className="text-left">Uploaded</th><th className="text-left">Expires</th><th></th></tr>
          </thead>
          <tbody>
            {(q.data ?? []).map((d) => {
              const expired = d.expires_at && new Date(d.expires_at) < new Date();
              return (
                <tr key={d.id} className="border-t border-border">
                  <td className="px-4 py-2 capitalize">{(d.type || "").replace(/_/g, " ")}</td>
                  <td>{d.file_name}</td>
                  <td className="text-muted-foreground">{new Date(d.created_at).toLocaleDateString()}</td>
                  <td className={cn(expired && "text-destructive")}>{d.expires_at || "—"}</td>
                  <td className="pr-2 text-right">
                    <Button variant="ghost" size="icon" onClick={() => download(d.file_path, d.file_name || "file")}><Download className="h-4 w-4" /></Button>
                    {canEdit && <Button variant="ghost" size="icon" onClick={() => del.mutate({ id: d.id, file_path: d.file_path })}><Trash2 className="h-4 w-4 text-destructive" /></Button>}
                  </td>
                </tr>
              );
            })}
            {(q.data ?? []).length === 0 && <tr><td colSpan={5} className="px-4 py-6 text-center text-muted-foreground">No documents.</td></tr>}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

/* ------------------------------ Billing ------------------------------ */

function BillingTab({ shipperId, canEdit }: { shipperId: string; canEdit: boolean }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["shipper-billing", shipperId],
    queryFn: async () => (await supabase.from("shipper_billing").select("*").eq("shipper_id", shipperId).maybeSingle()).data,
  });
  const empty = {
    billing_company_name: "", ap_contact: "", billing_email: "", payment_terms: "Net 30",
    credit_limit: 0, outstanding_balance: 0, quick_pay_enabled: false, tax_info: "",
    invoice_delivery: "email", factoring_company: "", preferred_payment_method: "ACH", internal_notes: "",
  };
  const [form, setForm] = useState(empty);
  const loaded = useRef(false);
  if (q.data && !loaded.current) { setForm({ ...empty, ...(q.data as Partial<typeof empty>) }); loaded.current = true; }

  const save = useMutation({
    mutationFn: async () => {
      const payload = { ...form, shipper_id: shipperId };
      const { error } = await supabase.from("shipper_billing").upsert(payload, { onConflict: "shipper_id" });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["shipper-billing", shipperId] }); toast.success("Saved"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const overLimit = (form.credit_limit || 0) > 0 && (form.outstanding_balance || 0) > (form.credit_limit || 0);

  return (
    <Card className="p-5 space-y-4">
      {overLimit && (
        <div className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm inline-flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-destructive" />Outstanding balance exceeds credit limit.</div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Billing company name"><Input disabled={!canEdit} value={form.billing_company_name ?? ""} onChange={(e) => setForm({ ...form, billing_company_name: e.target.value })} /></Field>
        <Field label="AP contact"><Input disabled={!canEdit} value={form.ap_contact ?? ""} onChange={(e) => setForm({ ...form, ap_contact: e.target.value })} /></Field>
        <Field label="Billing email"><Input disabled={!canEdit} value={form.billing_email ?? ""} onChange={(e) => setForm({ ...form, billing_email: e.target.value })} /></Field>
        <Field label="Payment terms"><Input disabled={!canEdit} value={form.payment_terms ?? ""} onChange={(e) => setForm({ ...form, payment_terms: e.target.value })} /></Field>
        <Field label="Credit limit"><Input type="number" disabled={!canEdit} value={form.credit_limit ?? 0} onChange={(e) => setForm({ ...form, credit_limit: Number(e.target.value) })} /></Field>
        <Field label="Outstanding balance"><Input type="number" disabled={!canEdit} value={form.outstanding_balance ?? 0} onChange={(e) => setForm({ ...form, outstanding_balance: Number(e.target.value) })} /></Field>
        <Field label="Tax info"><Input disabled={!canEdit} value={form.tax_info ?? ""} onChange={(e) => setForm({ ...form, tax_info: e.target.value })} /></Field>
        <Field label="Invoice delivery">
          <Select value={form.invoice_delivery ?? "email"} disabled={!canEdit} onValueChange={(v) => setForm({ ...form, invoice_delivery: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="email">Email</SelectItem><SelectItem value="portal">Portal</SelectItem><SelectItem value="mail">Mail</SelectItem><SelectItem value="edi">EDI</SelectItem></SelectContent>
          </Select>
        </Field>
        <Field label="Factoring company"><Input disabled={!canEdit} value={form.factoring_company ?? ""} onChange={(e) => setForm({ ...form, factoring_company: e.target.value })} /></Field>
        <Field label="Preferred payment method">
          <Select value={form.preferred_payment_method ?? "ACH"} disabled={!canEdit} onValueChange={(v) => setForm({ ...form, preferred_payment_method: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="ACH">ACH</SelectItem><SelectItem value="Check">Check</SelectItem><SelectItem value="Wire">Wire</SelectItem><SelectItem value="QuickPay">QuickPay</SelectItem></SelectContent>
          </Select>
        </Field>
        <label className="col-span-2 flex items-center gap-2 text-sm pt-1">
          <input type="checkbox" disabled={!canEdit} checked={!!form.quick_pay_enabled} onChange={(e) => setForm({ ...form, quick_pay_enabled: e.target.checked })} />
          QuickPay enabled
        </label>
        <Field label="Internal accounting notes" wide><Textarea disabled={!canEdit} value={form.internal_notes ?? ""} onChange={(e) => setForm({ ...form, internal_notes: e.target.value })} /></Field>
      </div>
      {canEdit && (
        <div className="flex justify-end"><Button onClick={() => save.mutate()} disabled={save.isPending}><Save className="h-4 w-4 mr-1" />{save.isPending ? "Saving…" : "Save billing"}</Button></div>
      )}
    </Card>
  );
}

/* ------------------------------ Preferences ------------------------------ */

function PreferencesTab({ shipperId, canEdit }: { shipperId: string; canEdit: boolean }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["shipper-prefs", shipperId],
    queryFn: async () => (await supabase.from("shipper_preferences").select("*").eq("shipper_id", shipperId).maybeSingle()).data,
  });
  const empty = {
    preferred_equipment: "", preferred_carriers: "", common_lanes: "", commodity_types: "",
    temperature_requirements: "", hazmat: false, weight_limits: "", appointment_preferences: "",
    special_handling: "", accessorial_preferences: "",
  };
  const [form, setForm] = useState(empty);
  const loaded = useRef(false);
  if (q.data && !loaded.current) { setForm({ ...empty, ...(q.data as Partial<typeof empty>) }); loaded.current = true; }

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("shipper_preferences").upsert({ ...form, shipper_id: shipperId }, { onConflict: "shipper_id" });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["shipper-prefs", shipperId] }); toast.success("Saved"); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Card className="p-5 space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Preferred equipment"><Input disabled={!canEdit} value={form.preferred_equipment} onChange={(e) => setForm({ ...form, preferred_equipment: e.target.value })} /></Field>
        <Field label="Preferred carriers"><Input disabled={!canEdit} value={form.preferred_carriers} onChange={(e) => setForm({ ...form, preferred_carriers: e.target.value })} /></Field>
        <Field label="Common lanes" wide><Textarea disabled={!canEdit} value={form.common_lanes} onChange={(e) => setForm({ ...form, common_lanes: e.target.value })} /></Field>
        <Field label="Commodity types"><Input disabled={!canEdit} value={form.commodity_types} onChange={(e) => setForm({ ...form, commodity_types: e.target.value })} /></Field>
        <Field label="Temperature requirements"><Input disabled={!canEdit} value={form.temperature_requirements} onChange={(e) => setForm({ ...form, temperature_requirements: e.target.value })} /></Field>
        <Field label="Weight limits"><Input disabled={!canEdit} value={form.weight_limits} onChange={(e) => setForm({ ...form, weight_limits: e.target.value })} /></Field>
        <Field label="Appointment preferences"><Input disabled={!canEdit} value={form.appointment_preferences} onChange={(e) => setForm({ ...form, appointment_preferences: e.target.value })} /></Field>
        <Field label="Special handling" wide><Textarea disabled={!canEdit} value={form.special_handling} onChange={(e) => setForm({ ...form, special_handling: e.target.value })} /></Field>
        <Field label="Accessorial preferences" wide><Textarea disabled={!canEdit} value={form.accessorial_preferences} onChange={(e) => setForm({ ...form, accessorial_preferences: e.target.value })} /></Field>
        <label className="col-span-2 flex items-center gap-2 text-sm pt-1">
          <input type="checkbox" disabled={!canEdit} checked={form.hazmat} onChange={(e) => setForm({ ...form, hazmat: e.target.checked })} />
          Hazmat allowed
        </label>
      </div>
      {canEdit && (
        <div className="flex justify-end"><Button onClick={() => save.mutate()} disabled={save.isPending}><Save className="h-4 w-4 mr-1" />{save.isPending ? "Saving…" : "Save preferences"}</Button></div>
      )}
    </Card>
  );
}

/* ------------------------------ History (analytics) ------------------------------ */

function HistoryTab({ shipperId }: { shipperId: string }) {
  const q = useQuery({ queryKey: ["shipper-stats", shipperId], queryFn: () => fetchShipperStats(shipperId) });
  const s = q.data;
  if (!s) return <Card className="p-8 text-center text-muted-foreground">Loading analytics…</Card>;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Kpi label="Total loads" value={fmtNum(s.total_loads)} />
        <Kpi label="Total revenue" value={fmtUSD(s.total_revenue)} />
        <Kpi label="Total margin" value={fmtUSD(s.total_margin)} />
        <Kpi label="Avg margin %" value={s.total_revenue ? fmtPct(s.avg_margin_pct) : "—"} />
        <Kpi label="Avg RPM" value={s.avg_rpm ? fmtUSD(s.avg_rpm) : "—"} />
        <Kpi label="Delivered" value={fmtNum(s.delivered_count)} />
        <Kpi label="Cancelled" value={fmtNum(s.cancelled_count)} />
        <Kpi label="Last load" value={s.last_load_date ? new Date(s.last_load_date).toLocaleDateString() : "—"} />
      </div>
      <Card className="p-4">
        <h4 className="text-sm font-medium mb-3">Monthly revenue & margin</h4>
        <div className="h-64">
          <ResponsiveContainer>
            <BarChart data={s.monthly}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
              <XAxis dataKey="month" fontSize={11} />
              <YAxis fontSize={11} />
              <RTooltip />
              <Bar dataKey="revenue" fill="hsl(var(--primary))" />
              <Bar dataKey="margin" fill="hsl(var(--chart-3))" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
      <Card className="p-4">
        <h4 className="text-sm font-medium mb-3">Loads per month</h4>
        <div className="h-48">
          <ResponsiveContainer>
            <LineChart data={s.monthly}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
              <XAxis dataKey="month" fontSize={11} />
              <YAxis fontSize={11} />
              <RTooltip />
              <Line type="monotone" dataKey="loads" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>
      <div className="grid md:grid-cols-2 gap-3">
        <Card className="p-4">
          <h4 className="text-sm font-medium mb-3">Top lanes</h4>
          {s.top_lanes.length === 0 ? <p className="text-sm text-muted-foreground">No lane data.</p> : (
            <ul className="space-y-1.5 text-sm">
              {s.top_lanes.map((l) => <li key={l.lane} className="flex justify-between"><span className="truncate pr-2">{l.lane}</span><span className="text-muted-foreground">{l.count} · {fmtUSD(l.revenue)}</span></li>)}
            </ul>
          )}
        </Card>
        <Card className="p-4">
          <h4 className="text-sm font-medium mb-3">Top carriers</h4>
          {s.top_carriers.length === 0 ? <p className="text-sm text-muted-foreground">No carrier data.</p> : (
            <ul className="space-y-1.5 text-sm">
              {s.top_carriers.map((c) => <li key={c.carrier_id} className="flex justify-between"><Link to="/carriers/$carrierId" params={{ carrierId: c.carrier_id }} className="hover:underline truncate pr-2">{c.carrier_id.slice(0, 8)}…</Link><span className="text-muted-foreground">{c.count} · {fmtUSD(c.revenue)}</span></li>)}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return <Card className="p-4"><div className="text-xs text-muted-foreground">{label}</div><div className="text-xl font-semibold mt-1">{value}</div></Card>;
}

/* ------------------------------ Loads ------------------------------ */

function LoadsTab({ shipperId }: { shipperId: string }) {
  const q = useQuery({
    queryKey: ["shipper-loads", shipperId],
    queryFn: async () => (await supabase.from("loads").select("id,load_number,origin,destination,carrier_id,gross_revenue,carrier_pay,other_expenses,status,delivery_date,pickup_date,created_at").eq("shipper_id", shipperId).order("created_at", { ascending: false })).data ?? [],
  });
  const [status, setStatus] = useState<string>("all");
  const rows = (q.data ?? []).filter((r) => status === "all" ? true : r.status === status);

  function doExport() {
    exportCsv("shipper-loads.csv", rows.map((r) => ({
      load_number: r.load_number,
      origin: r.origin ?? "",
      destination: r.destination ?? "",
      pickup: r.pickup_date ?? "",
      delivery: r.delivery_date ?? "",
      status: r.status,
      revenue: r.gross_revenue,
      margin: Number(r.gross_revenue || 0) - Number(r.carrier_pay || 0) - Number(r.other_expenses || 0),
    })));
  }

  return (
    <div className="space-y-3">
      <Card className="p-3 flex gap-3 items-center">
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="booked">Booked</SelectItem>
            <SelectItem value="in_transit">In transit</SelectItem>
            <SelectItem value="delivered">Delivered</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" size="sm" onClick={doExport}><Download className="h-4 w-4 mr-1" />Export</Button>
        <div className="text-xs text-muted-foreground ml-auto">{rows.length} loads</div>
      </Card>
      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/30 text-xs uppercase text-muted-foreground">
            <tr><th className="text-left px-4 py-2">Load #</th><th className="text-left">Pickup</th><th className="text-left">Delivery</th><th className="text-left">Carrier</th><th className="text-right">Revenue</th><th className="text-right">Margin</th><th className="text-left">Status</th><th className="text-left">Delivered</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const margin = Number(r.gross_revenue || 0) - Number(r.carrier_pay || 0) - Number(r.other_expenses || 0);
              return (
                <tr key={r.id} className="border-t border-border hover:bg-muted/20">
                  <td className="px-4 py-2 font-medium"><Link to="/loads/$loadNumber" params={{ loadNumber: r.load_number }} className="hover:underline">{r.load_number}</Link></td>
                  <td>{r.origin || "—"}</td>
                  <td>{r.destination || "—"}</td>
                  <td className="text-muted-foreground">{r.carrier_id ? `${r.carrier_id.slice(0, 8)}…` : "—"}</td>
                  <td className="text-right">{fmtUSD(Number(r.gross_revenue || 0))}</td>
                  <td className="text-right">{fmtUSD(margin)}</td>
                  <td><StatusPill status={r.status} /></td>
                  <td className="text-muted-foreground">{r.delivery_date || "—"}</td>
                </tr>
              );
            })}
            {rows.length === 0 && <tr><td colSpan={8} className="px-4 py-6 text-center text-muted-foreground">No loads.</td></tr>}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

/* ------------------------------ Comments ------------------------------ */

function CommentsTab({ shipperId }: { shipperId: string }) {
  const { user, isSuperAdmin } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["shipper-comments", shipperId],
    queryFn: async () => (await supabase.from("shipper_comments").select("*").eq("shipper_id", shipperId).order("pinned", { ascending: false }).order("created_at", { ascending: false })).data ?? [],
  });
  const [body, setBody] = useState("");
  const [sentiment, setSentiment] = useState("neutral");
  const [tag, setTag] = useState("");

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("shipper_comments").insert({
        shipper_id: shipperId, body, sentiment, tag: tag || null, author_user_id: user?.id,
      });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["shipper-comments", shipperId] }); setBody(""); setTag(""); },
    onError: (e: Error) => toast.error(e.message),
  });

  const pin = useMutation({
    mutationFn: async ({ id, val }: { id: string; val: boolean }) => { const { error } = await supabase.from("shipper_comments").update({ pinned: val }).eq("id", id); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["shipper-comments", shipperId] }),
  });
  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("shipper_comments").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["shipper-comments", shipperId] }),
  });

  return (
    <div className="space-y-4">
      <Card className="p-4 space-y-3">
        <Textarea placeholder="Add an internal comment… (slow payment, requires 24h appt, excellent customer, etc.)" value={body} onChange={(e) => setBody(e.target.value)} />
        <div className="flex flex-wrap gap-3 items-center">
          <Select value={sentiment} onValueChange={setSentiment}>
            <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="positive">Positive</SelectItem>
              <SelectItem value="neutral">Neutral</SelectItem>
              <SelectItem value="negative">Negative</SelectItem>
              <SelectItem value="incident">Incident</SelectItem>
            </SelectContent>
          </Select>
          <Input className="w-[200px]" placeholder="Tag (optional)" value={tag} onChange={(e) => setTag(e.target.value)} />
          <Button onClick={() => add.mutate()} disabled={!body || add.isPending} className="ml-auto"><MessageSquare className="h-4 w-4 mr-1" />Post</Button>
        </div>
      </Card>
      <div className="space-y-2">
        {(q.data ?? []).map((c) => (
          <Card key={c.id} className={cn("p-4", c.pinned && "border-primary/40")}>
            <div className="flex items-start gap-3">
              <div className={cn("h-2 w-2 mt-2 rounded-full",
                c.sentiment === "positive" && "bg-chart-3",
                c.sentiment === "negative" && "bg-destructive",
                c.sentiment === "incident" && "bg-warning",
                (!c.sentiment || c.sentiment === "neutral") && "bg-muted-foreground",
              )} />
              <div className="flex-1 min-w-0">
                <div className="text-xs text-muted-foreground flex items-center gap-2">
                  <span>{new Date(c.created_at).toLocaleString()}</span>
                  {c.tag && <span className="px-1.5 py-0.5 rounded bg-muted/40">{c.tag}</span>}
                  {c.pinned && <span className="inline-flex items-center gap-0.5 text-primary"><Pin className="h-3 w-3" />Pinned</span>}
                </div>
                <div className="text-sm mt-1 whitespace-pre-wrap">{c.body}</div>
              </div>
              <div className="flex gap-1">
                {(c.author_user_id === user?.id || isSuperAdmin) && (
                  <>
                    <Button variant="ghost" size="icon" onClick={() => pin.mutate({ id: c.id, val: !c.pinned })}><Pin className={cn("h-4 w-4", c.pinned && "text-primary")} /></Button>
                    <Button variant="ghost" size="icon" onClick={() => del.mutate(c.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                  </>
                )}
              </div>
            </div>
          </Card>
        ))}
        {(q.data ?? []).length === 0 && <Card className="p-6 text-center text-muted-foreground text-sm">No comments yet.</Card>}
      </div>
    </div>
  );
}

/* ------------------------------ Compliance & Risk ------------------------------ */

function ComplianceTab({ shipperId, canEdit }: { shipperId: string; canEdit: boolean }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["shipper-compliance", shipperId],
    queryFn: async () => (await supabase.from("shipper_compliance_logs").select("*").eq("shipper_id", shipperId).order("created_at", { ascending: false })).data ?? [],
  });
  const [form, setForm] = useState({ check_type: "credit_verification", status: "ok", note: "" });

  const add = useMutation({
    mutationFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from("shipper_compliance_logs").insert({ ...form, shipper_id: shipperId, checked_by: u.user?.id });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["shipper-compliance", shipperId] }); setForm({ check_type: "credit_verification", status: "ok", note: "" }); toast.success("Logged"); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-4">
      {canEdit && (
        <Card className="p-4 space-y-3">
          <h4 className="text-xs uppercase tracking-wide text-muted-foreground">Add compliance check</h4>
          <div className="grid grid-cols-4 gap-3">
            <Field label="Check type">
              <Select value={form.check_type} onValueChange={(v) => setForm({ ...form, check_type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="credit_verification">Credit verification</SelectItem>
                  <SelectItem value="risk_score">Risk score</SelectItem>
                  <SelectItem value="claims_history">Claims history</SelectItem>
                  <SelectItem value="contract_status">Contract status</SelectItem>
                  <SelectItem value="insurance_requirement">Insurance requirement</SelectItem>
                  <SelectItem value="fraud_check">Fraud check</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Status">
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="ok">OK</SelectItem><SelectItem value="warning">Warning</SelectItem><SelectItem value="failed">Failed</SelectItem></SelectContent>
              </Select>
            </Field>
            <Field label="Note" wide><Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
          </div>
          <div className="flex justify-end"><Button disabled={add.isPending} onClick={() => add.mutate()}><Plus className="h-4 w-4 mr-1" />Add</Button></div>
        </Card>
      )}
      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/30 text-xs uppercase text-muted-foreground">
            <tr><th className="text-left px-4 py-2">Date</th><th className="text-left">Check</th><th className="text-left">Status</th><th className="text-left">Note</th></tr>
          </thead>
          <tbody>
            {(q.data ?? []).map((r) => (
              <tr key={r.id} className="border-t border-border">
                <td className="px-4 py-2 text-muted-foreground">{new Date(r.created_at).toLocaleString()}</td>
                <td className="capitalize">{(r.check_type || "").replace(/_/g, " ")}</td>
                <td><span className={cn("px-2 py-0.5 rounded-full text-xs",
                  r.status === "ok" && "bg-chart-3/20 text-chart-3",
                  r.status === "warning" && "bg-warning/20 text-warning",
                  r.status === "failed" && "bg-destructive/20 text-destructive",
                )}>{r.status}</span></td>
                <td>{r.note || "—"}</td>
              </tr>
            ))}
            {(q.data ?? []).length === 0 && <tr><td colSpan={4} className="px-4 py-6 text-center text-muted-foreground">No compliance checks logged.</td></tr>}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

/* ------------------------------ Audit ------------------------------ */

function AuditTab({ shipperId }: { shipperId: string }) {
  const q = useQuery({
    queryKey: ["shipper-audit", shipperId],
    queryFn: async () => (await supabase.from("shipper_audit_log").select("*").eq("shipper_id", shipperId).order("created_at", { ascending: false })).data ?? [],
  });
  return (
    <Card className="overflow-hidden">
      <table className="w-full text-sm">
        <thead className="bg-muted/30 text-xs uppercase text-muted-foreground">
          <tr><th className="text-left px-4 py-2">When</th><th className="text-left">Action</th><th className="text-left">Field</th><th className="text-left">Old → New</th></tr>
        </thead>
        <tbody>
          {(q.data ?? []).map((r) => (
            <tr key={r.id} className="border-t border-border">
              <td className="px-4 py-2 text-muted-foreground">{new Date(r.created_at).toLocaleString()}</td>
              <td className="capitalize">{(r.action || "").replace(/_/g, " ")}</td>
              <td className="text-muted-foreground">{r.field_changed || "—"}</td>
              <td className="text-muted-foreground">{r.old_value ? `${r.old_value} → ${r.new_value}` : "—"}</td>
            </tr>
          ))}
          {(q.data ?? []).length === 0 && <tr><td colSpan={4} className="px-4 py-6 text-center text-muted-foreground">No audit entries.</td></tr>}
        </tbody>
      </table>
    </Card>
  );
}

/* ------------------------------ Credit hold button ------------------------------ */

function CreditHoldButton({ shipper, onConfirm }: { shipper: { credit_hold: boolean }; onConfirm: (reason: string | null) => void }) {
  const [reason, setReason] = useState("");
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" size="sm" className={cn(shipper.credit_hold && "border-destructive text-destructive")}>
          <Ban className="h-4 w-4 mr-1" />{shipper.credit_hold ? "Lift hold" : "Credit hold"}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{shipper.credit_hold ? "Lift credit hold?" : "Place on credit hold?"}</AlertDialogTitle>
          <AlertDialogDescription>{shipper.credit_hold ? "This shipper will be allowed to book new loads again." : "New loads will display a warning while on hold."}</AlertDialogDescription>
        </AlertDialogHeader>
        {!shipper.credit_hold && <Textarea placeholder="Reason (e.g. unpaid > 60 days)" value={reason} onChange={(e) => setReason(e.target.value)} />}
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={() => onConfirm(shipper.credit_hold ? null : reason)}>Confirm</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
