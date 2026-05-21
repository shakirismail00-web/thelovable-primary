import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { PageHeader, PageBody } from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter,
} from "@/components/ui/dialog";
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
  ArrowLeft, Star, Phone, Mail, Save, Trash2, Plus, Upload, FileText, ShieldAlert, ShieldCheck,
  ShieldOff, Pin, ThumbsUp, ThumbsDown, MessageSquare, Truck, Users, DollarSign, BarChart3,
  Building2, ClipboardCheck, History, Download, Ban,
} from "lucide-react";
import { fmtUSD, fmtNum } from "@/lib/format";
import { fetchCarrierStats, insuranceStatus } from "@/lib/carriers";
import { cn } from "@/lib/utils";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip as RTooltip, CartesianGrid } from "recharts";

export const Route = createFileRoute("/_authenticated/carriers_/$carrierId")({
  component: CarrierDetailPage,
});

function CarrierDetailPage() {
  const { carrierId } = Route.useParams();
  const { isSuperAdmin, user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const carrierQ = useQuery({
    queryKey: ["carrier", carrierId],
    queryFn: async () => {
      const { data, error } = await supabase.from("carriers").select("*").eq("id", carrierId).single();
      if (error) throw error;
      return data;
    },
  });

  const c = carrierQ.data;

  const toggleFavorite = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("carriers").update({ is_favorite: !c!.is_favorite }).eq("id", carrierId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["carrier", carrierId] }),
  });

  const toggleBlacklist = useMutation({
    mutationFn: async (reason: string | null) => {
      const { error } = await supabase.from("carriers").update({
        blacklisted: !c!.blacklisted,
        blacklist_reason: !c!.blacklisted ? reason : null,
      }).eq("id", carrierId);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["carrier", carrierId] });
      qc.invalidateQueries({ queryKey: ["carriers"] });
      toast.success("Updated");
    },
  });

  const del = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("carriers").delete().eq("id", carrierId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Carrier deleted");
      navigate({ to: "/carriers" });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (carrierQ.isLoading) {
    return <PageBody><Card className="p-12 text-center text-muted-foreground">Loading carrier…</Card></PageBody>;
  }
  if (!c) {
    return <PageBody><Card className="p-12 text-center text-muted-foreground">Carrier not found.</Card></PageBody>;
  }

  return (
    <>
      <PageHeader
        title={c.name}
        subtitle={`MC ${c.mc_number || "—"} · DOT ${c.dot_number || "—"}`}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link to="/carriers"><ArrowLeft className="h-4 w-4 mr-1" />Back</Link>
            </Button>
            {c.contact_phone && <Button variant="outline" size="sm" asChild><a href={`tel:${c.contact_phone}`}><Phone className="h-4 w-4" /></a></Button>}
            {(c.dispatch_email || c.contact_email) && <Button variant="outline" size="sm" asChild><a href={`mailto:${c.dispatch_email || c.contact_email}`}><Mail className="h-4 w-4" /></a></Button>}
            {isSuperAdmin && (
              <>
                <Button variant="outline" size="sm" onClick={() => toggleFavorite.mutate()}>
                  <Star className={cn("h-4 w-4", c.is_favorite && "fill-warning text-warning")} />
                </Button>
                <BlacklistButton carrier={c} onConfirm={(r) => toggleBlacklist.mutate(r)} />
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline" size="sm"><Trash2 className="h-4 w-4 text-destructive" /></Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete carrier?</AlertDialogTitle>
                      <AlertDialogDescription>This permanently removes {c.name} and all associated data. This cannot be undone.</AlertDialogDescription>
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
        <div className="flex flex-wrap items-center gap-2 -mt-2">
          <StatusPill status={c.status} />
          {c.blacklisted && <span className="px-2 py-0.5 rounded-full text-xs bg-destructive/15 text-destructive">Blacklisted</span>}
          {c.factoring_enabled && <span className="px-2 py-0.5 rounded-full text-xs bg-chart-3/20 text-chart-3">Factoring</span>}
          {c.safety_rating && c.safety_rating !== "none" && <span className="px-2 py-0.5 rounded-full text-xs bg-muted text-muted-foreground capitalize">Safety: {c.safety_rating}</span>}
          {c.fraud_risk && c.fraud_risk !== "low" && <span className="px-2 py-0.5 rounded-full text-xs bg-destructive/15 text-destructive">Fraud risk: {c.fraud_risk}</span>}
        </div>

        <Tabs defaultValue="general" className="w-full">
          <div className="overflow-x-auto">
            <TabsList className="flex w-max">
              <TabsTrigger value="general"><Building2 className="h-4 w-4 mr-1" />General</TabsTrigger>
              <TabsTrigger value="contacts"><Users className="h-4 w-4 mr-1" />Contacts</TabsTrigger>
              <TabsTrigger value="documents"><FileText className="h-4 w-4 mr-1" />Documents</TabsTrigger>
              <TabsTrigger value="insurance"><ShieldCheck className="h-4 w-4 mr-1" />Insurance</TabsTrigger>
              <TabsTrigger value="trucks"><Truck className="h-4 w-4 mr-1" />Trucks</TabsTrigger>
              <TabsTrigger value="drivers"><Users className="h-4 w-4 mr-1" />Drivers</TabsTrigger>
              <TabsTrigger value="accounting"><DollarSign className="h-4 w-4 mr-1" />Accounting</TabsTrigger>
              <TabsTrigger value="history"><BarChart3 className="h-4 w-4 mr-1" />History</TabsTrigger>
              <TabsTrigger value="comments"><MessageSquare className="h-4 w-4 mr-1" />Comments</TabsTrigger>
              <TabsTrigger value="compliance"><ClipboardCheck className="h-4 w-4 mr-1" />Compliance</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="general" className="mt-4"><GeneralTab carrier={c} canEdit={isSuperAdmin} /></TabsContent>
          <TabsContent value="contacts" className="mt-4"><ContactsTab carrierId={carrierId} canEdit={isSuperAdmin} /></TabsContent>
          <TabsContent value="documents" className="mt-4"><DocumentsTab carrierId={carrierId} canEdit={isSuperAdmin} userId={user?.id} /></TabsContent>
          <TabsContent value="insurance" className="mt-4"><InsuranceTab carrierId={carrierId} canEdit={isSuperAdmin} /></TabsContent>
          <TabsContent value="trucks" className="mt-4"><TrucksTab carrierId={carrierId} canEdit={isSuperAdmin} /></TabsContent>
          <TabsContent value="drivers" className="mt-4"><DriversTab carrierId={carrierId} /></TabsContent>
          <TabsContent value="accounting" className="mt-4"><AccountingTab carrierId={carrierId} canEdit={isSuperAdmin} /></TabsContent>
          <TabsContent value="history" className="mt-4"><HistoryTab carrierId={carrierId} /></TabsContent>
          <TabsContent value="comments" className="mt-4"><CommentsTab carrierId={carrierId} userId={user?.id} isSuperAdmin={isSuperAdmin} /></TabsContent>
          <TabsContent value="compliance" className="mt-4"><ComplianceTab carrierId={carrierId} canEdit={isSuperAdmin} /></TabsContent>
        </Tabs>
      </PageBody>
    </>
  );
}

/* ----------------------------- General ----------------------------- */

function GeneralTab({ carrier, canEdit }: { carrier: any; canEdit: boolean }) {
  const qc = useQueryClient();
  const [form, setForm] = useState(carrier);
  useEffect(() => setForm(carrier), [carrier]);

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        name: form.name, legal_name: form.legal_name, dba_name: form.dba_name,
        mc_number: form.mc_number, dot_number: form.dot_number, ein_number: form.ein_number,
        status: form.status, safety_rating: form.safety_rating, years_in_business: form.years_in_business,
        website: form.website, dispatch_email: form.dispatch_email, contact_name: form.contact_name,
        contact_phone: form.contact_phone, contact_email: form.contact_email, carrier_phone: form.carrier_phone,
        notes: form.notes, internal_notes: form.internal_notes, factoring_enabled: form.factoring_enabled,
      };
      const { error } = await supabase.from("carriers").update(payload).eq("id", carrier.id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["carrier", carrier.id] }); toast.success("Saved"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const auditQ = useQuery({
    queryKey: ["carrier-audit", carrier.id],
    queryFn: async () => (await supabase.from("carrier_audit_log").select("*").eq("carrier_id", carrier.id).order("created_at", { ascending: false }).limit(20)).data ?? [],
  });

  const fld = (k: string, v: any) => setForm({ ...form, [k]: v });
  const ro = !canEdit;

  return (
    <div className="grid lg:grid-cols-3 gap-4">
      <Card className="p-5 lg:col-span-2 space-y-4">
        <h3 className="font-medium">General Information</h3>
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Carrier name *"><Input value={form.name ?? ""} disabled={ro} onChange={(e) => fld("name", e.target.value)} /></Field>
          <Field label="DBA name"><Input value={form.dba_name ?? ""} disabled={ro} onChange={(e) => fld("dba_name", e.target.value)} /></Field>
          <Field label="Legal name"><Input value={form.legal_name ?? ""} disabled={ro} onChange={(e) => fld("legal_name", e.target.value)} /></Field>
          <Field label="EIN"><Input value={form.ein_number ?? ""} disabled={ro} onChange={(e) => fld("ein_number", e.target.value)} /></Field>
          <Field label="MC #"><Input value={form.mc_number ?? ""} disabled={ro} onChange={(e) => fld("mc_number", e.target.value)} /></Field>
          <Field label="DOT #"><Input value={form.dot_number ?? ""} disabled={ro} onChange={(e) => fld("dot_number", e.target.value)} /></Field>
          <Field label="Years in business"><Input type="number" value={form.years_in_business ?? ""} disabled={ro} onChange={(e) => fld("years_in_business", e.target.value ? Number(e.target.value) : null)} /></Field>
          <Field label="Website"><Input value={form.website ?? ""} disabled={ro} onChange={(e) => fld("website", e.target.value)} /></Field>
          <Field label="Status">
            <Select value={form.status} disabled={ro} onValueChange={(v) => fld("status", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="suspended">Suspended</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Safety rating">
            <Select value={form.safety_rating ?? "none"} disabled={ro} onValueChange={(v) => fld("safety_rating", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Not rated</SelectItem>
                <SelectItem value="satisfactory">Satisfactory</SelectItem>
                <SelectItem value="conditional">Conditional</SelectItem>
                <SelectItem value="unsatisfactory">Unsatisfactory</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Dispatch email"><Input value={form.dispatch_email ?? ""} disabled={ro} onChange={(e) => fld("dispatch_email", e.target.value)} /></Field>
          <Field label="Main phone"><Input value={form.carrier_phone ?? ""} disabled={ro} onChange={(e) => fld("carrier_phone", e.target.value)} /></Field>
          <Field label="Primary contact"><Input value={form.contact_name ?? ""} disabled={ro} onChange={(e) => fld("contact_name", e.target.value)} /></Field>
          <Field label="Primary contact phone"><Input value={form.contact_phone ?? ""} disabled={ro} onChange={(e) => fld("contact_phone", e.target.value)} /></Field>
          <Field label="Primary contact email"><Input value={form.contact_email ?? ""} disabled={ro} onChange={(e) => fld("contact_email", e.target.value)} /></Field>
        </div>
        <div className="flex items-center gap-2">
          <Switch checked={!!form.factoring_enabled} disabled={ro} onCheckedChange={(v) => fld("factoring_enabled", v)} />
          <Label>Uses factoring</Label>
        </div>
        <Field label="Public notes"><Textarea rows={2} value={form.notes ?? ""} disabled={ro} onChange={(e) => fld("notes", e.target.value)} /></Field>
        <Field label="Internal broker notes (private)"><Textarea rows={2} value={form.internal_notes ?? ""} disabled={ro} onChange={(e) => fld("internal_notes", e.target.value)} /></Field>
        {canEdit && (
          <div className="flex justify-end">
            <Button size="sm" onClick={() => save.mutate()} disabled={save.isPending}><Save className="h-4 w-4 mr-1" />Save changes</Button>
          </div>
        )}
      </Card>

      <Card className="p-5 space-y-3">
        <h3 className="font-medium inline-flex items-center gap-2"><History className="h-4 w-4" />Audit log</h3>
        <div className="space-y-2 text-sm">
          {(auditQ.data ?? []).length === 0 && <div className="text-muted-foreground text-xs">No audit entries yet.</div>}
          {(auditQ.data ?? []).map((a) => (
            <div key={a.id} className="border-l-2 border-border pl-3 py-1">
              <div className="text-xs text-muted-foreground">{new Date(a.created_at).toLocaleString()}</div>
              <div>
                <span className="capitalize">{a.action.replace("_", " ")}</span>
                {a.field_changed && <span className="text-muted-foreground"> · {a.field_changed}: {a.old_value} → {a.new_value}</span>}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label>{label}</Label>{children}</div>;
}

function BlacklistButton({ carrier, onConfirm }: { carrier: any; onConfirm: (reason: string) => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  if (carrier.blacklisted) {
    return <Button variant="outline" size="sm" onClick={() => onConfirm("")}><Ban className="h-4 w-4 mr-1" />Unblacklist</Button>;
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="outline" size="sm"><Ban className="h-4 w-4 mr-1 text-destructive" />Blacklist</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Blacklist {carrier.name}?</DialogTitle></DialogHeader>
        <Field label="Reason"><Textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        <DialogFooter>
          <Button variant="destructive" onClick={() => { onConfirm(reason); setOpen(false); }}>Confirm blacklist</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ----------------------------- Contacts ----------------------------- */

function ContactsTab({ carrierId, canEdit }: { carrierId: string; canEdit: boolean }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["carrier-contacts", carrierId],
    queryFn: async () => (await supabase.from("carrier_contacts").select("*").eq("carrier_id", carrierId).order("created_at")).data ?? [],
  });
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ role: "dispatcher", name: "", phone: "", extension: "", email: "" });

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("carrier_contacts").insert({ carrier_id: carrierId, ...form });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["carrier-contacts", carrierId] }); setOpen(false); setForm({ role: "dispatcher", name: "", phone: "", extension: "", email: "" }); toast.success("Contact added"); },
    onError: (e: Error) => toast.error(e.message),
  });
  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("carrier_contacts").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["carrier-contacts", carrierId] }),
  });

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-medium">Contacts</h3>
        {canEdit && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4 mr-1" />Add contact</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Add contact</DialogTitle></DialogHeader>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Role">
                  <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="dispatcher">Dispatcher</SelectItem>
                      <SelectItem value="owner">Owner</SelectItem>
                      <SelectItem value="safety">Safety manager</SelectItem>
                      <SelectItem value="billing">Billing</SelectItem>
                      <SelectItem value="after_hours">After-hours</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Name *"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
                <Field label="Phone"><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
                <Field label="Ext"><Input value={form.extension} onChange={(e) => setForm({ ...form, extension: e.target.value })} /></Field>
                <Field label="Email"><Input className="col-span-2" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
              </div>
              <DialogFooter><Button disabled={!form.name || add.isPending} onClick={() => add.mutate()}>Save</Button></DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>
      <div className="divide-y divide-border">
        {(q.data ?? []).length === 0 && <div className="text-sm text-muted-foreground py-6 text-center">No contacts yet.</div>}
        {(q.data ?? []).map((ct) => (
          <div key={ct.id} className="flex items-start justify-between py-3">
            <div>
              <div className="font-medium">{ct.name} <span className="text-xs text-muted-foreground capitalize ml-2">{(ct.role || "").replace("_", " ")}</span></div>
              <div className="text-xs text-muted-foreground flex flex-wrap gap-3 mt-0.5">
                {ct.phone && <a href={`tel:${ct.phone}`} className="hover:text-foreground"><Phone className="h-3 w-3 inline mr-1" />{ct.phone}{ct.extension && ` x${ct.extension}`}</a>}
                {ct.email && <a href={`mailto:${ct.email}`} className="hover:text-foreground"><Mail className="h-3 w-3 inline mr-1" />{ct.email}</a>}
              </div>
            </div>
            {canEdit && <Button variant="ghost" size="icon" onClick={() => del.mutate(ct.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>}
          </div>
        ))}
      </div>
    </Card>
  );
}

/* ----------------------------- Documents ----------------------------- */

const DOC_TYPES = [
  "Carrier Setup Packet", "MC Authority", "W9", "Insurance Certificate",
  "NOA", "Carrier Agreement", "Safety Documents", "CDL", "Void Check", "Other",
];

function DocumentsTab({ carrierId, canEdit, userId }: { carrierId: string; canEdit: boolean; userId?: string }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["carrier-docs", carrierId],
    queryFn: async () => (await supabase.from("carrier_documents").select("*").eq("carrier_id", carrierId).order("created_at", { ascending: false })).data ?? [],
  });
  const [type, setType] = useState("Carrier Setup Packet");
  const [expires, setExpires] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const upload = useMutation({
    mutationFn: async (file: File) => {
      const path = `${carrierId}/${Date.now()}-${file.name}`;
      const up = await supabase.storage.from("carrier-documents").upload(path, file);
      if (up.error) throw up.error;
      const { error } = await supabase.from("carrier_documents").insert({
        carrier_id: carrierId, type, file_path: path, file_name: file.name,
        expires_at: expires || null, uploaded_by: userId,
      });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["carrier-docs", carrierId] }); toast.success("File uploaded"); setExpires(""); },
    onError: (e: Error) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (d: any) => {
      await supabase.storage.from("carrier-documents").remove([d.file_path]);
      const { error } = await supabase.from("carrier_documents").delete().eq("id", d.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["carrier-docs", carrierId] }),
  });

  async function openDoc(path: string) {
    const { data } = await supabase.storage.from("carrier-documents").createSignedUrl(path, 3600);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
  }

  function handleFiles(files: FileList | null) {
    if (!files || !files[0]) return;
    upload.mutate(files[0]);
  }

  return (
    <div className="space-y-4">
      {canEdit && (
        <Card className="p-5 space-y-3">
          <h3 className="font-medium">Upload document</h3>
          <div className="grid sm:grid-cols-3 gap-3">
            <Field label="Type">
              <Select value={type} onValueChange={setType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{DOC_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Expires (optional)"><Input type="date" value={expires} onChange={(e) => setExpires(e.target.value)} /></Field>
            <div className="flex items-end"><Button onClick={() => inputRef.current?.click()} disabled={upload.isPending}><Upload className="h-4 w-4 mr-1" />Choose file</Button></div>
          </div>
          <input ref={inputRef} type="file" className="hidden" onChange={(e) => handleFiles(e.target.files)} />
          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFiles(e.dataTransfer.files); }}
            className={cn("border-2 border-dashed rounded-md p-6 text-center text-sm text-muted-foreground transition-colors", dragOver ? "border-primary bg-primary/5" : "border-border")}
          >Drag & drop a file here</div>
        </Card>
      )}
      <Card className="p-5">
        <h3 className="font-medium mb-3">Documents on file</h3>
        <div className="divide-y divide-border">
          {(q.data ?? []).length === 0 && <div className="text-sm text-muted-foreground py-6 text-center">No documents uploaded.</div>}
          {(q.data ?? []).map((d) => {
            const exp = insuranceStatus(d.expires_at);
            return (
              <div key={d.id} className="flex items-center justify-between py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                  <div className="min-w-0">
                    <div className="font-medium truncate">{d.file_name}</div>
                    <div className="text-xs text-muted-foreground">{d.type} · uploaded {new Date(d.created_at).toLocaleDateString()}{d.expires_at && ` · expires ${new Date(d.expires_at).toLocaleDateString()}`}</div>
                  </div>
                  {d.expires_at && exp === "expired" && <span className="text-xs px-2 py-0.5 rounded-full bg-destructive/15 text-destructive">Expired</span>}
                  {d.expires_at && exp === "expiring" && <span className="text-xs px-2 py-0.5 rounded-full bg-warning/15 text-warning">Expiring soon</span>}
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" onClick={() => openDoc(d.file_path)}><Download className="h-4 w-4" /></Button>
                  {canEdit && <Button variant="ghost" size="icon" onClick={() => del.mutate(d)}><Trash2 className="h-4 w-4 text-destructive" /></Button>}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

/* ----------------------------- Insurance ----------------------------- */

function InsuranceTab({ carrierId, canEdit }: { carrierId: string; canEdit: boolean }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["carrier-insurance", carrierId],
    queryFn: async () => (await supabase.from("carrier_insurance").select("*").eq("carrier_id", carrierId).order("expires_at", { ascending: false })).data ?? [],
  });
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ coverage_type: "liability", provider: "", agent_name: "", agent_phone: "", agent_email: "", policy_number: "", coverage_amount: 0, expires_at: "" });

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("carrier_insurance").insert({ carrier_id: carrierId, ...form, expires_at: form.expires_at || null });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["carrier-insurance", carrierId] }); qc.invalidateQueries({ queryKey: ["carrier-insurance-all"] }); setOpen(false); toast.success("Policy added"); },
  });
  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("carrier_insurance").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["carrier-insurance", carrierId] }); qc.invalidateQueries({ queryKey: ["carrier-insurance-all"] }); },
  });

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-medium">Insurance policies</h3>
        {canEdit && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4 mr-1" />Add policy</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Add insurance policy</DialogTitle></DialogHeader>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Type">
                  <Select value={form.coverage_type} onValueChange={(v) => setForm({ ...form, coverage_type: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="liability">Liability</SelectItem>
                      <SelectItem value="cargo">Cargo</SelectItem>
                      <SelectItem value="general">General</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Provider"><Input value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })} /></Field>
                <Field label="Agent name"><Input value={form.agent_name} onChange={(e) => setForm({ ...form, agent_name: e.target.value })} /></Field>
                <Field label="Agent phone"><Input value={form.agent_phone} onChange={(e) => setForm({ ...form, agent_phone: e.target.value })} /></Field>
                <Field label="Agent email"><Input value={form.agent_email} onChange={(e) => setForm({ ...form, agent_email: e.target.value })} /></Field>
                <Field label="Policy number"><Input value={form.policy_number} onChange={(e) => setForm({ ...form, policy_number: e.target.value })} /></Field>
                <Field label="Coverage amount ($)"><Input type="number" value={form.coverage_amount} onChange={(e) => setForm({ ...form, coverage_amount: Number(e.target.value) })} /></Field>
                <Field label="Expiration"><Input type="date" value={form.expires_at} onChange={(e) => setForm({ ...form, expires_at: e.target.value })} /></Field>
              </div>
              <DialogFooter><Button onClick={() => add.mutate()} disabled={add.isPending}>Save</Button></DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>
      <div className="divide-y divide-border">
        {(q.data ?? []).length === 0 && <div className="text-sm text-muted-foreground py-6 text-center">No insurance on file.</div>}
        {(q.data ?? []).map((p) => {
          const s = insuranceStatus(p.expires_at);
          return (
            <div key={p.id} className="py-3 flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="font-medium capitalize">{p.coverage_type} · {p.provider || "—"}</div>
                <div className="text-xs text-muted-foreground">Policy {p.policy_number || "—"} · {fmtUSD(Number(p.coverage_amount || 0))} coverage</div>
                {p.agent_name && <div className="text-xs text-muted-foreground">Agent: {p.agent_name} {p.agent_phone && `· ${p.agent_phone}`} {p.agent_email && `· ${p.agent_email}`}</div>}
              </div>
              <div className="flex items-center gap-2">
                {s === "expired" && <span className="text-xs px-2 py-0.5 rounded-full bg-destructive/15 text-destructive inline-flex items-center gap-1"><ShieldAlert className="h-3 w-3" />Expired {p.expires_at && new Date(p.expires_at).toLocaleDateString()}</span>}
                {s === "expiring" && <span className="text-xs px-2 py-0.5 rounded-full bg-warning/15 text-warning inline-flex items-center gap-1"><ShieldAlert className="h-3 w-3" />Expires {new Date(p.expires_at!).toLocaleDateString()}</span>}
                {s === "ok" && <span className="text-xs px-2 py-0.5 rounded-full bg-success/15 text-success inline-flex items-center gap-1"><ShieldCheck className="h-3 w-3" />Valid until {new Date(p.expires_at!).toLocaleDateString()}</span>}
                {s === "none" && <span className="text-xs text-muted-foreground inline-flex items-center gap-1"><ShieldOff className="h-3 w-3" />No expiry</span>}
                {canEdit && <Button variant="ghost" size="icon" onClick={() => del.mutate(p.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

/* ----------------------------- Trucks ----------------------------- */

function TrucksTab({ carrierId, canEdit }: { carrierId: string; canEdit: boolean }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["carrier-trucks", carrierId],
    queryFn: async () => (await supabase.from("carrier_trucks").select("*").eq("carrier_id", carrierId).order("created_at", { ascending: false })).data ?? [],
  });
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ truck_number: "", plate: "", vin: "", truck_type: "", trailer_type: "", max_weight: 0, driver_name: "", active: true });

  const add = useMutation({
    mutationFn: async () => { const { error } = await supabase.from("carrier_trucks").insert({ carrier_id: carrierId, ...form }); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["carrier-trucks", carrierId] }); setOpen(false); toast.success("Truck added"); },
  });
  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("carrier_trucks").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["carrier-trucks", carrierId] }),
  });

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-medium">Trucks & Equipment</h3>
        {canEdit && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4 mr-1" />Add truck</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Add truck</DialogTitle></DialogHeader>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Truck #"><Input value={form.truck_number} onChange={(e) => setForm({ ...form, truck_number: e.target.value })} /></Field>
                <Field label="Plate"><Input value={form.plate} onChange={(e) => setForm({ ...form, plate: e.target.value })} /></Field>
                <Field label="VIN"><Input value={form.vin} onChange={(e) => setForm({ ...form, vin: e.target.value })} /></Field>
                <Field label="Truck type">
                  <Select value={form.truck_type} onValueChange={(v) => setForm({ ...form, truck_type: v })}>
                    <SelectTrigger><SelectValue placeholder="Select…" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="sleeper">Sleeper</SelectItem>
                      <SelectItem value="day_cab">Day cab</SelectItem>
                      <SelectItem value="box_truck">Box truck</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Trailer type">
                  <Select value={form.trailer_type} onValueChange={(v) => setForm({ ...form, trailer_type: v })}>
                    <SelectTrigger><SelectValue placeholder="Select…" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="dry_van">Dry van</SelectItem>
                      <SelectItem value="reefer">Reefer</SelectItem>
                      <SelectItem value="flatbed">Flatbed</SelectItem>
                      <SelectItem value="stepdeck">Stepdeck</SelectItem>
                      <SelectItem value="power_only">Power only</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Max weight (lbs)"><Input type="number" value={form.max_weight} onChange={(e) => setForm({ ...form, max_weight: Number(e.target.value) })} /></Field>
                <Field label="Assigned driver"><Input value={form.driver_name} onChange={(e) => setForm({ ...form, driver_name: e.target.value })} /></Field>
              </div>
              <DialogFooter><Button onClick={() => add.mutate()} disabled={add.isPending}>Save</Button></DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>
      <div className="overflow-auto">
      <table className="w-full text-sm">
        <thead className="bg-muted/30 text-xs uppercase text-muted-foreground">
          <tr><th className="text-left px-3 py-2">Truck</th><th className="text-left">Plate</th><th className="text-left">VIN</th><th className="text-left">Type</th><th className="text-left">Trailer</th><th className="text-right">Max wt</th><th className="text-left">Driver</th><th></th></tr>
        </thead>
        <tbody>
          {(q.data ?? []).length === 0 && <tr><td colSpan={8} className="px-3 py-6 text-center text-muted-foreground">No trucks listed.</td></tr>}
          {(q.data ?? []).map((t) => (
            <tr key={t.id} className="border-t border-border">
              <td className="px-3 py-2 font-medium">{t.truck_number || "—"}</td>
              <td>{t.plate || "—"}</td>
              <td className="text-muted-foreground">{t.vin || "—"}</td>
              <td className="capitalize">{(t.truck_type || "—").replace("_", " ")}</td>
              <td className="capitalize">{(t.trailer_type || "—").replace("_", " ")}</td>
              <td className="text-right">{t.max_weight ? fmtNum(Number(t.max_weight)) : "—"}</td>
              <td>{t.driver_name || "—"}</td>
              <td className="text-right pr-3">{canEdit && <Button variant="ghost" size="icon" onClick={() => del.mutate(t.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </Card>
  );
}

/* ----------------------------- Drivers ----------------------------- */

function DriversTab({ carrierId }: { carrierId: string }) {
  const q = useQuery({
    queryKey: ["carrier-drivers", carrierId],
    queryFn: async () => (await supabase.from("drivers").select("*").eq("carrier_id", carrierId).order("name")).data ?? [],
  });
  return (
    <Card className="p-5">
      <h3 className="font-medium mb-3">Drivers</h3>
      <p className="text-xs text-muted-foreground mb-3">Drivers are managed from the Drivers page. This view is read-only.</p>
      <div className="divide-y divide-border">
        {(q.data ?? []).length === 0 && <div className="text-sm text-muted-foreground py-6 text-center">No drivers assigned to this carrier.</div>}
        {(q.data ?? []).map((d) => (
          <div key={d.id} className="flex justify-between py-3">
            <div>
              <div className="font-medium">{d.name}</div>
              <div className="text-xs text-muted-foreground">{d.license_number && `CDL ${d.license_number}`} {d.phone && `· ${d.phone}`} {d.truck_number && `· Truck ${d.truck_number}`}</div>
            </div>
            <StatusPill status={d.status} />
          </div>
        ))}
      </div>
    </Card>
  );
}

/* ----------------------------- Accounting ----------------------------- */

function AccountingTab({ carrierId, canEdit }: { carrierId: string; canEdit: boolean }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["carrier-accounting", carrierId],
    queryFn: async () => (await supabase.from("carrier_accounting").select("*").eq("carrier_id", carrierId).maybeSingle()).data,
  });
  const [form, setForm] = useState<any>({});
  useEffect(() => {
    setForm(q.data ?? { quick_pay_eligible: false, credit_limit: 0, payment_terms: "Net 30" });
  }, [q.data]);

  const save = useMutation({
    mutationFn: async () => {
      const payload = { carrier_id: carrierId, ...form, updated_at: new Date().toISOString() };
      const { error } = await supabase.from("carrier_accounting").upsert(payload, { onConflict: "carrier_id" });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["carrier-accounting", carrierId] }); toast.success("Saved"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const fld = (k: string, v: any) => setForm({ ...form, [k]: v });
  const ro = !canEdit;

  return (
    <Card className="p-5 space-y-4">
      <h3 className="font-medium">Accounting & Factoring</h3>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Factoring company"><Input value={form.factoring_company ?? ""} disabled={ro} onChange={(e) => fld("factoring_company", e.target.value)} /></Field>
        <Field label="Factoring email"><Input value={form.factoring_email ?? ""} disabled={ro} onChange={(e) => fld("factoring_email", e.target.value)} /></Field>
        <Field label="Factoring phone"><Input value={form.factoring_phone ?? ""} disabled={ro} onChange={(e) => fld("factoring_phone", e.target.value)} /></Field>
        <Field label="Payment terms"><Input value={form.payment_terms ?? ""} disabled={ro} onChange={(e) => fld("payment_terms", e.target.value)} /></Field>
        <Field label="Remittance email"><Input value={form.remittance_email ?? ""} disabled={ro} onChange={(e) => fld("remittance_email", e.target.value)} /></Field>
        <Field label="Credit limit ($)"><Input type="number" value={form.credit_limit ?? 0} disabled={ro} onChange={(e) => fld("credit_limit", Number(e.target.value))} /></Field>
        <Field label="Bank name"><Input value={form.bank_name ?? ""} disabled={ro} onChange={(e) => fld("bank_name", e.target.value)} /></Field>
        <Field label="ACH routing"><Input value={form.ach_routing ?? ""} disabled={ro} onChange={(e) => fld("ach_routing", e.target.value)} /></Field>
        <Field label="ACH account"><Input value={form.ach_account ?? ""} disabled={ro} onChange={(e) => fld("ach_account", e.target.value)} /></Field>
        <div className="flex items-center gap-2 pt-6"><Switch checked={!!form.quick_pay_eligible} disabled={ro} onCheckedChange={(v) => fld("quick_pay_eligible", v)} /><Label>QuickPay eligible</Label></div>
      </div>
      <Field label="Internal accounting notes"><Textarea rows={3} value={form.notes ?? ""} disabled={ro} onChange={(e) => fld("notes", e.target.value)} /></Field>
      {canEdit && <div className="flex justify-end"><Button size="sm" onClick={() => save.mutate()} disabled={save.isPending}><Save className="h-4 w-4 mr-1" />Save</Button></div>}
    </Card>
  );
}

/* ----------------------------- History ----------------------------- */

function HistoryTab({ carrierId }: { carrierId: string }) {
  const q = useQuery({
    queryKey: ["carrier-stats", carrierId],
    queryFn: () => fetchCarrierStats(carrierId),
  });
  if (q.isLoading || !q.data) return <Card className="p-12 text-center text-muted-foreground">Loading stats…</Card>;
  const s = q.data;
  const stats = [
    { label: "Total loads", value: fmtNum(s.total_loads) },
    { label: "Total revenue", value: fmtUSD(s.total_revenue) },
    { label: "Total miles", value: fmtNum(s.total_miles) },
    { label: "Avg RPM", value: `$${s.avg_rpm.toFixed(2)}` },
    { label: "Delivered", value: fmtNum(s.delivered_count) },
    { label: "Cancelled", value: fmtNum(s.cancelled_count) },
    { label: "Detention $", value: fmtUSD(s.detention_total) },
    { label: "Last load", value: s.last_load_date ? new Date(s.last_load_date).toLocaleDateString() : "—" },
  ];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {stats.map((x) => (
          <Card key={x.label} className="p-4">
            <div className="text-xs text-muted-foreground">{x.label}</div>
            <div className="text-lg font-semibold mt-1">{x.value}</div>
          </Card>
        ))}
      </div>
      <Card className="p-5">
        <h3 className="font-medium mb-3">Monthly revenue</h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={s.monthly}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={11} />
              <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} />
              <RTooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))" }} formatter={(v: number) => fmtUSD(v)} />
              <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
      <Card className="p-5">
        <h3 className="font-medium mb-3">Top lanes</h3>
        {s.top_lanes.length === 0 ? (
          <div className="text-sm text-muted-foreground py-3">No lane data yet.</div>
        ) : (
          <div className="space-y-2">
            {s.top_lanes.map((l) => (
              <div key={l.lane} className="flex justify-between text-sm">
                <span>{l.lane}</span>
                <span className="text-muted-foreground">{l.count} loads</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

/* ----------------------------- Comments ----------------------------- */

function CommentsTab({ carrierId, userId, isSuperAdmin }: { carrierId: string; userId?: string; isSuperAdmin: boolean }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["carrier-comments", carrierId],
    queryFn: async () => (await supabase.from("carrier_comments").select("*").eq("carrier_id", carrierId).order("pinned", { ascending: false }).order("created_at", { ascending: false })).data ?? [],
  });
  const profilesQ = useQuery({
    queryKey: ["profiles-mini"],
    queryFn: async () => (await supabase.from("profiles").select("id,full_name,email")).data ?? [],
  });
  const profileMap = useMemo(() => new Map((profilesQ.data ?? []).map((p) => [p.id, p])), [profilesQ.data]);

  const [body, setBody] = useState("");
  const [sentiment, setSentiment] = useState("neutral");
  const [tag, setTag] = useState("");

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("carrier_comments").insert({
        carrier_id: carrierId, body, sentiment, tag: tag || null, author_user_id: userId,
      });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["carrier-comments", carrierId] }); setBody(""); setTag(""); setSentiment("neutral"); toast.success("Comment added"); },
    onError: (e: Error) => toast.error(e.message),
  });
  const pin = useMutation({
    mutationFn: async (c: any) => { const { error } = await supabase.from("carrier_comments").update({ pinned: !c.pinned }).eq("id", c.id); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["carrier-comments", carrierId] }),
  });
  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("carrier_comments").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["carrier-comments", carrierId] }),
  });

  return (
    <div className="space-y-4">
      <Card className="p-5 space-y-3">
        <h3 className="font-medium">Add comment</h3>
        <Textarea rows={3} placeholder="Note something about this carrier… (e.g. @driver-name)" value={body} onChange={(e) => setBody(e.target.value)} />
        <div className="flex flex-wrap gap-3 items-end">
          <Field label="Sentiment">
            <Select value={sentiment} onValueChange={setSentiment}>
              <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="positive">Positive</SelectItem>
                <SelectItem value="neutral">Neutral</SelectItem>
                <SelectItem value="negative">Negative</SelectItem>
                <SelectItem value="incident">Safety incident</SelectItem>
                <SelectItem value="warning">Internal warning</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Tag (optional)"><Input className="w-[200px]" placeholder="late, paperwork, reefer…" value={tag} onChange={(e) => setTag(e.target.value)} /></Field>
          <Button onClick={() => add.mutate()} disabled={!body.trim() || add.isPending}>Post</Button>
        </div>
      </Card>

      <Card className="p-5">
        <h3 className="font-medium mb-3">Experience & comments</h3>
        <div className="space-y-3">
          {(q.data ?? []).length === 0 && <div className="text-sm text-muted-foreground py-6 text-center">No comments yet.</div>}
          {(q.data ?? []).map((c) => {
            const author = c.author_user_id ? profileMap.get(c.author_user_id) : null;
            const canModify = isSuperAdmin || c.author_user_id === userId;
            return (
              <div key={c.id} className={cn("rounded-md border p-3", c.pinned ? "border-primary/40 bg-primary/5" : "border-border")}>
                <div className="flex items-center justify-between mb-1">
                  <div className="text-sm font-medium inline-flex items-center gap-2">
                    {c.pinned && <Pin className="h-3 w-3 text-primary" />}
                    {author?.full_name || author?.email || "Unknown"}
                    <SentimentBadge s={c.sentiment ?? "neutral"} />
                    {c.tag && <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground">#{c.tag}</span>}
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-muted-foreground">{new Date(c.created_at).toLocaleString()}</span>
                    {isSuperAdmin && <Button variant="ghost" size="icon" onClick={() => pin.mutate(c)} title={c.pinned ? "Unpin" : "Pin"}><Pin className={cn("h-3.5 w-3.5", c.pinned && "fill-primary text-primary")} /></Button>}
                    {canModify && <Button variant="ghost" size="icon" onClick={() => del.mutate(c.id)}><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button>}
                  </div>
                </div>
                <div className="text-sm whitespace-pre-wrap">{c.body}</div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

function SentimentBadge({ s }: { s: string }) {
  if (s === "positive") return <span className="text-xs px-1.5 py-0.5 rounded-full bg-success/15 text-success inline-flex items-center gap-1"><ThumbsUp className="h-3 w-3" />Positive</span>;
  if (s === "negative") return <span className="text-xs px-1.5 py-0.5 rounded-full bg-destructive/15 text-destructive inline-flex items-center gap-1"><ThumbsDown className="h-3 w-3" />Negative</span>;
  if (s === "incident") return <span className="text-xs px-1.5 py-0.5 rounded-full bg-destructive/15 text-destructive">Incident</span>;
  if (s === "warning") return <span className="text-xs px-1.5 py-0.5 rounded-full bg-warning/15 text-warning">Warning</span>;
  return null;
}

/* ----------------------------- Compliance ----------------------------- */

function ComplianceTab({ carrierId, canEdit }: { carrierId: string; canEdit: boolean }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["carrier-compliance", carrierId],
    queryFn: async () => (await supabase.from("carrier_compliance_logs").select("*").eq("carrier_id", carrierId).order("created_at", { ascending: false })).data ?? [],
  });
  const [form, setForm] = useState({ check_type: "FMCSA", status: "ok", note: "" });

  const add = useMutation({
    mutationFn: async () => { const { error } = await supabase.from("carrier_compliance_logs").insert({ carrier_id: carrierId, ...form }); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["carrier-compliance", carrierId] }); setForm({ check_type: "FMCSA", status: "ok", note: "" }); toast.success("Logged"); },
  });

  return (
    <div className="space-y-4">
      {canEdit && (
        <Card className="p-5 space-y-3">
          <h3 className="font-medium">Log compliance check</h3>
          <div className="grid sm:grid-cols-4 gap-3">
            <Field label="Check type">
              <Select value={form.check_type} onValueChange={(v) => setForm({ ...form, check_type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="FMCSA">FMCSA verification</SelectItem>
                  <SelectItem value="insurance">Insurance verification</SelectItem>
                  <SelectItem value="safety_score">Safety score</SelectItem>
                  <SelectItem value="watchlist">Watchlist check</SelectItem>
                  <SelectItem value="fraud_flag">Fraud flag</SelectItem>
                  <SelectItem value="double_brokering">Double-brokering risk</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Status">
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ok">OK</SelectItem>
                  <SelectItem value="warning">Warning</SelectItem>
                  <SelectItem value="fail">Fail</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Note"><Input className="sm:col-span-2" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
          </div>
          <div className="flex justify-end"><Button size="sm" onClick={() => add.mutate()} disabled={add.isPending}><Plus className="h-4 w-4 mr-1" />Log</Button></div>
        </Card>
      )}
      <Card className="p-5">
        <h3 className="font-medium mb-3">Compliance history</h3>
        <div className="divide-y divide-border">
          {(q.data ?? []).length === 0 && <div className="text-sm text-muted-foreground py-6 text-center">No compliance checks logged.</div>}
          {(q.data ?? []).map((l) => (
            <div key={l.id} className="py-3 flex items-start justify-between">
              <div>
                <div className="font-medium inline-flex items-center gap-2">
                  {l.check_type}
                  <span className={cn("text-xs px-2 py-0.5 rounded-full",
                    l.status === "ok" ? "bg-success/15 text-success" :
                    l.status === "warning" ? "bg-warning/15 text-warning" :
                    "bg-destructive/15 text-destructive")}>{l.status}</span>
                </div>
                {l.note && <div className="text-xs text-muted-foreground mt-0.5">{l.note}</div>}
              </div>
              <div className="text-xs text-muted-foreground">{new Date(l.created_at).toLocaleString()}</div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
