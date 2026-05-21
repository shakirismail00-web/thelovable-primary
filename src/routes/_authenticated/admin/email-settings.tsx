import { createFileRoute, redirect } from "@tanstack/react-router";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Save, RefreshCw, CheckCircle2, XCircle, Clock, Copy, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/admin/email-settings")({
  beforeLoad: ({ context }) => {
    const ctx = context as { auth?: { isSuperAdmin?: boolean } };
    if (ctx.auth && ctx.auth.isSuperAdmin === false) {
      throw redirect({ to: "/dashboard" });
    }
  },
  component: EmailSettingsPage,
});

const SETTINGS_KEY = ["company_email_settings"] as const;
const RECORDS_KEY = ["email_domain_records"] as const;

type Settings = {
  provider: string;
  from_name: string | null;
  from_email: string | null;
  reply_to: string | null;
  signature_html: string | null;
  sender_domain: string | null;
  smtp_host: string | null;
  smtp_port: number | null;
  smtp_username: string | null;
  smtp_secure: boolean;
  credential_secret_name: string | null;
  updated_at: string;
};

type DomainRecord = {
  id: string;
  domain: string;
  record_type: string;
  host: string;
  expected_value: string;
  status: string;
  last_checked_at: string | null;
  notes: string | null;
};

function EmailSettingsPage() {
  const { isSuperAdmin } = useAuth();
  const qc = useQueryClient();

  const settingsQ = useQuery({
    queryKey: SETTINGS_KEY,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("company_email_settings" as never)
        .select("*")
        .maybeSingle();
      if (error) throw error;
      return data as Settings | null;
    },
  });

  const recordsQ = useQuery({
    queryKey: RECORDS_KEY,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("email_domain_records" as never)
        .select("*")
        .order("record_type");
      if (error) throw error;
      return (data ?? []) as DomainRecord[];
    },
  });

  const [form, setForm] = useState<Settings | null>(null);
  useEffect(() => {
    if (settingsQ.data) setForm(settingsQ.data);
  }, [settingsQ.data]);

  const save = useMutation({
    mutationFn: async () => {
      if (!form) return;
      const { error } = await supabase
        .from("company_email_settings" as never)
        .update({
          provider: form.provider,
          from_name: form.from_name,
          from_email: form.from_email,
          reply_to: form.reply_to,
          signature_html: form.signature_html,
          sender_domain: form.sender_domain,
          smtp_host: form.smtp_host,
          smtp_port: form.smtp_port,
          smtp_username: form.smtp_username,
          smtp_secure: form.smtp_secure,
          credential_secret_name: form.credential_secret_name,
        } as never)
        .eq("id", true);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: SETTINGS_KEY });
      toast.success("Email settings saved");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const addRecord = useMutation({
    mutationFn: async (payload: Partial<DomainRecord>) => {
      const { error } = await supabase
        .from("email_domain_records" as never)
        .insert(payload as never);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: RECORDS_KEY });
      toast.success("DNS record added");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateRecord = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<DomainRecord> }) => {
      const { error } = await supabase
        .from("email_domain_records" as never)
        .update(patch as never)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: RECORDS_KEY }),
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteRecord = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("email_domain_records" as never)
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: RECORDS_KEY });
      toast.success("Record removed");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const verifiedCount = useMemo(
    () => (recordsQ.data ?? []).filter((r) => r.status === "verified").length,
    [recordsQ.data],
  );
  const totalRecords = recordsQ.data?.length ?? 0;
  const domainReady = totalRecords > 0 && verifiedCount === totalRecords;

  if (!isSuperAdmin) {
    return (
      <>
        <PageHeader title="Email Settings" subtitle="Admin only" />
        <PageBody>
          <Card>
            <CardContent className="p-6 text-muted-foreground">
              You don't have access to this page.
            </CardContent>
          </Card>
        </PageBody>
      </>
    );
  }

  if (!form) {
    return (
      <>
        <PageHeader title="Email Settings" subtitle="Loading…" />
        <PageBody>
          <Card>
            <CardContent className="p-6 text-muted-foreground">Loading settings…</CardContent>
          </Card>
        </PageBody>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Email Settings"
        subtitle="Configure the company sender identity, provider credentials, and verify your sending domain"
      />
      <PageBody>
        <div className="grid gap-6 max-w-4xl">
          {/* Provider */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Provider</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="max-w-sm">
                <Label>Email provider</Label>
                <Select
                  value={form.provider}
                  onValueChange={(v) => setForm({ ...form, provider: v })}
                >
                  <SelectTrigger className="mt-2">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="lovable">Lovable Email (built-in)</SelectItem>
                    <SelectItem value="smtp">Custom SMTP</SelectItem>
                    <SelectItem value="sendgrid">SendGrid</SelectItem>
                    <SelectItem value="mailgun">Mailgun</SelectItem>
                    <SelectItem value="ses">Amazon SES</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground mt-2">
                  Lovable Email is recommended — it handles deliverability and DKIM automatically.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* From identity */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">From address &amp; signature</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <div>
                <Label>From name</Label>
                <Input
                  className="mt-2"
                  placeholder="Acme Logistics"
                  value={form.from_name ?? ""}
                  onChange={(e) => setForm({ ...form, from_name: e.target.value })}
                />
              </div>
              <div>
                <Label>From email</Label>
                <Input
                  className="mt-2"
                  type="email"
                  placeholder="dispatch@yourdomain.com"
                  value={form.from_email ?? ""}
                  onChange={(e) => setForm({ ...form, from_email: e.target.value })}
                />
              </div>
              <div>
                <Label>Reply-to</Label>
                <Input
                  className="mt-2"
                  type="email"
                  placeholder="ops@yourdomain.com"
                  value={form.reply_to ?? ""}
                  onChange={(e) => setForm({ ...form, reply_to: e.target.value })}
                />
              </div>
              <div>
                <Label>Sender domain</Label>
                <Input
                  className="mt-2"
                  placeholder="notify.yourdomain.com"
                  value={form.sender_domain ?? ""}
                  onChange={(e) => setForm({ ...form, sender_domain: e.target.value })}
                />
              </div>
              <div className="md:col-span-2">
                <Label>Signature (HTML allowed)</Label>
                <Textarea
                  className="mt-2 min-h-[140px] font-mono text-xs"
                  placeholder={"<p>Best regards,<br/>The Acme Logistics Team<br/>+1 (555) 555-0100</p>"}
                  value={form.signature_html ?? ""}
                  onChange={(e) => setForm({ ...form, signature_html: e.target.value })}
                />
                <p className="text-xs text-muted-foreground mt-2">
                  Appended to outgoing rate confirmations, invoices, and notifications.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* SMTP / provider credentials */}
          {form.provider !== "lovable" && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  {form.provider === "smtp" ? "SMTP credentials" : "Provider credentials"}
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 md:grid-cols-2">
                {form.provider === "smtp" && (
                  <>
                    <div>
                      <Label>SMTP host</Label>
                      <Input
                        className="mt-2"
                        placeholder="smtp.yourprovider.com"
                        value={form.smtp_host ?? ""}
                        onChange={(e) => setForm({ ...form, smtp_host: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label>SMTP port</Label>
                      <Input
                        className="mt-2"
                        type="number"
                        placeholder="587"
                        value={form.smtp_port ?? ""}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            smtp_port: e.target.value ? Number(e.target.value) : null,
                          })
                        }
                      />
                    </div>
                    <div>
                      <Label>SMTP username</Label>
                      <Input
                        className="mt-2"
                        placeholder="apikey or user@domain.com"
                        value={form.smtp_username ?? ""}
                        onChange={(e) => setForm({ ...form, smtp_username: e.target.value })}
                      />
                    </div>
                    <div className="flex items-center gap-3 mt-7">
                      <Switch
                        checked={form.smtp_secure}
                        onCheckedChange={(v) => setForm({ ...form, smtp_secure: v })}
                      />
                      <Label>Use TLS / SSL</Label>
                    </div>
                  </>
                )}
                <div className="md:col-span-2">
                  <Label>Credential secret name</Label>
                  <Input
                    className="mt-2"
                    placeholder="SMTP_PASSWORD or SENDGRID_API_KEY"
                    value={form.credential_secret_name ?? ""}
                    onChange={(e) => setForm({ ...form, credential_secret_name: e.target.value })}
                  />
                  <p className="text-xs text-muted-foreground mt-2">
                    Store the actual password / API key as a backend secret with this name. The value
                    is never saved in the database — only the reference is.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Domain verification */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center justify-between">
                <span>Sender domain verification</span>
                {totalRecords > 0 && (
                  <Badge variant={domainReady ? "default" : "secondary"}>
                    {verifiedCount}/{totalRecords} verified
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-xs text-muted-foreground">
                Add the DNS records below at your domain registrar. Once they propagate, mark each as
                verified.
              </p>

              <div className="border border-border rounded-md divide-y divide-border">
                {(recordsQ.data ?? []).length === 0 && (
                  <div className="p-4 text-sm text-muted-foreground">
                    No DNS records yet — add SPF, DKIM, and DMARC records below.
                  </div>
                )}
                {(recordsQ.data ?? []).map((r) => (
                  <div key={r.id} className="p-3 grid gap-2 md:grid-cols-[100px_1fr_1fr_auto_auto] items-center">
                    <Badge variant="outline" className="uppercase justify-center">{r.record_type}</Badge>
                    <div className="text-xs">
                      <div className="text-muted-foreground">Host</div>
                      <div className="font-mono break-all flex items-center gap-2">
                        {r.host}
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(r.host);
                            toast.success("Copied");
                          }}
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <Copy className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    <div className="text-xs">
                      <div className="text-muted-foreground">Value</div>
                      <div className="font-mono break-all flex items-center gap-2">
                        {r.expected_value}
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(r.expected_value);
                            toast.success("Copied");
                          }}
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <Copy className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    <StatusPill status={r.status} />
                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          updateRecord.mutate({
                            id: r.id,
                            patch: {
                              status: r.status === "verified" ? "pending" : "verified",
                              last_checked_at: new Date().toISOString(),
                            },
                          })
                        }
                      >
                        <RefreshCw className="h-3 w-3 mr-1" />
                        {r.status === "verified" ? "Reset" : "Mark verified"}
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => deleteRecord.mutate(r.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              <AddRecordForm
                defaultDomain={form.sender_domain ?? ""}
                onAdd={(payload) => addRecord.mutate(payload)}
              />
            </CardContent>
          </Card>

          <div className="flex items-center gap-2">
            <Button onClick={() => save.mutate()} disabled={save.isPending}>
              <Save className="h-4 w-4 mr-1" />
              {save.isPending ? "Saving…" : "Save settings"}
            </Button>
            <span className="text-xs text-muted-foreground">
              Last updated {new Date(form.updated_at).toLocaleString()}
            </span>
          </div>
        </div>
      </PageBody>
    </>
  );
}

function StatusPill({ status }: { status: string }) {
  if (status === "verified") {
    return (
      <span className="text-xs inline-flex items-center gap-1 text-green-600">
        <CheckCircle2 className="h-3.5 w-3.5" /> Verified
      </span>
    );
  }
  if (status === "failed") {
    return (
      <span className="text-xs inline-flex items-center gap-1 text-destructive">
        <XCircle className="h-3.5 w-3.5" /> Failed
      </span>
    );
  }
  return (
    <span className="text-xs inline-flex items-center gap-1 text-muted-foreground">
      <Clock className="h-3.5 w-3.5" /> Pending
    </span>
  );
}

function AddRecordForm({
  defaultDomain,
  onAdd,
}: {
  defaultDomain: string;
  onAdd: (r: Partial<DomainRecord>) => void;
}) {
  const [type, setType] = useState("spf");
  const [host, setHost] = useState("@");
  const [value, setValue] = useState("");

  return (
    <div className="border border-dashed border-border rounded-md p-3 grid gap-2 md:grid-cols-[110px_1fr_2fr_auto] items-end">
      <div>
        <Label className="text-xs">Type</Label>
        <Select value={type} onValueChange={setType}>
          <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="spf">SPF</SelectItem>
            <SelectItem value="dkim">DKIM</SelectItem>
            <SelectItem value="dmarc">DMARC</SelectItem>
            <SelectItem value="mx">MX</SelectItem>
            <SelectItem value="cname">CNAME</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label className="text-xs">Host</Label>
        <Input className="mt-1" value={host} onChange={(e) => setHost(e.target.value)} />
      </div>
      <div>
        <Label className="text-xs">Expected value</Label>
        <Input
          className="mt-1 font-mono text-xs"
          placeholder="v=spf1 include:_spf.provider.com ~all"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </div>
      <Button
        size="sm"
        disabled={!defaultDomain || !host || !value}
        onClick={() => {
          onAdd({
            domain: defaultDomain,
            record_type: type,
            host,
            expected_value: value,
            status: "pending",
          });
          setValue("");
        }}
      >
        <Plus className="h-4 w-4 mr-1" /> Add
      </Button>
    </div>
  );
}
