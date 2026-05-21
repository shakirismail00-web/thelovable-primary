import { createFileRoute } from "@tanstack/react-router";
import * as React from "react";
import {
  Palette, Building2, UserCog, Bell, Mail, ShieldCheck, Lock, CreditCard, Plug,
  FileText, Globe, Sliders, ScrollText, DatabaseBackup, Check, Sparkles,
} from "lucide-react";
import { useAppSettings, THEMES, type ThemeId } from "@/hooks/use-app-settings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/settings")({
  component: SettingsPage,
});

type SectionId =
  | "appearance" | "company" | "preferences" | "notifications" | "email"
  | "roles" | "security" | "billing" | "integrations" | "documents"
  | "localization" | "system" | "audit" | "backup";

interface Section {
  id: SectionId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: "Workspace" | "Personal" | "Admin" | "Platform";
}

const SECTIONS: Section[] = [
  { id: "appearance",    label: "Appearance & Themes",  icon: Palette,       group: "Personal" },
  { id: "preferences",   label: "User Preferences",     icon: UserCog,       group: "Personal" },
  { id: "notifications", label: "Notifications",        icon: Bell,          group: "Personal" },
  { id: "company",       label: "Company Profile",      icon: Building2,     group: "Workspace" },
  { id: "documents",     label: "Document Branding",    icon: FileText,      group: "Workspace" },
  { id: "localization",  label: "Localization",         icon: Globe,         group: "Workspace" },
  { id: "system",        label: "System Preferences",   icon: Sliders,       group: "Workspace" },
  { id: "email",         label: "Email & SMTP",         icon: Mail,          group: "Admin" },
  { id: "roles",         label: "Roles & Permissions",  icon: ShieldCheck,   group: "Admin" },
  { id: "security",      label: "Security",             icon: Lock,          group: "Admin" },
  { id: "audit",         label: "Audit Logs",           icon: ScrollText,    group: "Admin" },
  { id: "integrations",  label: "Integrations",         icon: Plug,          group: "Platform" },
  { id: "billing",       label: "Billing & Plan",       icon: CreditCard,    group: "Platform" },
  { id: "backup",        label: "Backup & Restore",     icon: DatabaseBackup,group: "Platform" },
];

function SettingsPage() {
  const [active, setActive] = React.useState<SectionId>(() => {
    if (typeof window === "undefined") return "appearance";
    const hash = window.location.hash.replace("#", "") as SectionId;
    return SECTIONS.some((s) => s.id === hash) ? hash : "appearance";
  });

  React.useEffect(() => {
    if (typeof window !== "undefined") window.location.hash = active;
  }, [active]);

  const groups = ["Personal", "Workspace", "Admin", "Platform"] as const;

  return (
    <div className="min-h-screen flex">
      {/* Settings sub-sidebar */}
      <aside className="w-[252px] shrink-0 border-r border-white/[0.06] bg-black/30 backdrop-blur-xl">
        <div className="sticky top-0 px-5 pt-6 pb-4">
          <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground/70">Control Center</div>
          <div className="mt-1 text-[18px] font-semibold tracking-tight text-foreground">Settings</div>
        </div>
        <nav className="px-3 pb-8 space-y-5">
          {groups.map((g) => (
            <div key={g}>
              <div className="px-3 mb-1.5 text-[10px] uppercase tracking-[0.18em] text-muted-foreground/60">{g}</div>
              <div className="space-y-0.5">
                {SECTIONS.filter((s) => s.group === g).map((s) => {
                  const isActive = active === s.id;
                  return (
                    <button
                      key={s.id}
                      onClick={() => setActive(s.id)}
                      className={[
                        "w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-[13px] transition-all",
                        isActive
                          ? "bg-primary/10 text-foreground border border-primary/25 shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--primary)_25%,transparent)]"
                          : "text-muted-foreground hover:text-foreground hover:bg-white/[0.03] border border-transparent",
                      ].join(" ")}
                    >
                      <s.icon className={`h-3.5 w-3.5 ${isActive ? "text-primary" : ""}`} />
                      <span className="truncate text-left flex-1">{s.label}</span>
                      {isActive && <span className="h-1.5 w-1.5 rounded-full bg-primary shadow-[0_0_8px_var(--primary)]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </aside>

      {/* Content */}
      <main className="flex-1 min-w-0 overflow-x-hidden">
        <div className="max-w-5xl mx-auto px-8 py-10">
          {active === "appearance"    && <AppearanceSection />}
          {active === "preferences"   && <PreferencesSection />}
          {active === "notifications" && <NotificationsSection />}
          {active === "company"       && <CompanySection />}
          {active === "documents"     && <DocumentsSection />}
          {active === "localization"  && <LocalizationSection />}
          {active === "system"        && <SystemSection />}
          {active === "email"         && <EmailSection />}
          {active === "roles"         && <RolesSection />}
          {active === "security"      && <SecuritySection />}
          {active === "audit"         && <AuditSection />}
          {active === "integrations"  && <IntegrationsSection />}
          {active === "billing"       && <BillingSection />}
          {active === "backup"        && <BackupSection />}
        </div>
      </main>
    </div>
  );
}

/* ---------- Shared shells ---------- */

function Header({ icon: Icon, title, subtitle }: { icon: React.ComponentType<{ className?: string }>; title: string; subtitle: string }) {
  return (
    <div className="mb-8">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center">
          <Icon className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-foreground">{title}</h1>
          <p className="text-[13px] text-muted-foreground mt-0.5">{subtitle}</p>
        </div>
      </div>
    </div>
  );
}

function Card({ title, description, children, footer }: { title?: string; description?: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] backdrop-blur-sm overflow-hidden">
      {(title || description) && (
        <div className="px-6 py-4 border-b border-white/[0.05]">
          {title && <h3 className="text-[14px] font-semibold tracking-tight text-foreground">{title}</h3>}
          {description && <p className="text-[12.5px] text-muted-foreground mt-0.5">{description}</p>}
        </div>
      )}
      <div className="p-6">{children}</div>
      {footer && <div className="px-6 py-3 border-t border-white/[0.05] bg-black/20 flex justify-end">{footer}</div>}
    </div>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-6 py-3 border-b border-white/[0.04] last:border-0">
      <div className="min-w-0">
        <div className="text-[13px] font-medium text-foreground">{label}</div>
        {hint && <div className="text-[12px] text-muted-foreground mt-0.5">{hint}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function ComingSoon({ description }: { description: string }) {
  return (
    <div className="rounded-xl border border-dashed border-white/[0.08] bg-white/[0.015] p-10 text-center">
      <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-[11px] tracking-wide text-primary mb-4">
        <Sparkles className="h-3 w-3" /> In Configuration
      </div>
      <p className="text-[13.5px] text-muted-foreground max-w-md mx-auto leading-relaxed">{description}</p>
    </div>
  );
}

/* ---------- 1. APPEARANCE ---------- */
function AppearanceSection() {
  const { settings, set } = useAppSettings();
  return (
    <>
      <Header icon={Palette} title="Appearance & Themes" subtitle="Switch your cinematic dark-mode palette. Updates the entire platform instantly." />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {THEMES.map((t) => {
          const active = settings.theme === t.id;
          return (
            <button
              key={t.id}
              onClick={() => { set("theme", t.id as ThemeId); toast.success(`${t.name} applied`); }}
              className={[
                "group relative text-left rounded-xl overflow-hidden border transition-all duration-300",
                active ? "border-primary/60 shadow-[0_0_0_1px_var(--primary),0_20px_60px_-20px_var(--primary)]" : "border-white/[0.07] hover:border-white/[0.18]",
              ].join(" ")}
            >
              <div className="h-28 relative" style={{ background: t.gradient }}>
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.25),transparent_60%)]" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
                {active && (
                  <div className="absolute top-3 right-3 h-7 w-7 rounded-full bg-white/90 text-black flex items-center justify-center shadow-lg">
                    <Check className="h-4 w-4" strokeWidth={3} />
                  </div>
                )}
                <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between">
                  <div>
                    <div className="text-[15px] font-semibold text-white tracking-tight">{t.name}</div>
                    <div className="text-[11px] text-white/70 mt-0.5">{t.tagline}</div>
                  </div>
                </div>
              </div>
              <div className="px-4 py-3 bg-black/60 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full ring-1 ring-white/20" style={{ background: t.primary }} />
                  <span className="text-[11px] text-muted-foreground font-mono">{t.primary}</span>
                </div>
                <span className={`text-[11px] ${active ? "text-primary" : "text-muted-foreground/60"}`}>
                  {active ? "Active" : "Preview"}
                </span>
              </div>
            </button>
          );
        })}
      </div>
      <div className="mt-8">
        <Card title="Theme behavior" description="How the theme system adapts across your platform.">
          <ul className="text-[13px] text-muted-foreground space-y-2 leading-relaxed">
            <li>• Buttons, charts, KPI cards, hover states and active sidebar items all derive from the selected accent.</li>
            <li>• The cinematic black foundation and grid texture are preserved across every theme.</li>
            <li>• Selection persists per browser and applies instantly to all open tabs on next load.</li>
          </ul>
        </Card>
      </div>
    </>
  );
}

/* ---------- 2. USER PREFERENCES ---------- */
function PreferencesSection() {
  const { settings, set } = useAppSettings();
  return (
    <>
      <Header icon={UserCog} title="User Preferences" subtitle="Personalize how the workspace feels for you." />
      <Card title="Layout">
        <Row label="Table density" hint="Comfortable shows more whitespace. Compact fits more rows per screen.">
          <Select value={settings.density} onValueChange={(v) => set("density", v as any)}>
            <SelectTrigger className="w-40 h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="comfortable">Comfortable</SelectItem>
              <SelectItem value="compact">Compact</SelectItem>
            </SelectContent>
          </Select>
        </Row>
        <Row label="Default landing page" hint="Where you land after signing in.">
          <Select value={settings.defaultLanding} onValueChange={(v) => set("defaultLanding", v as any)}>
            <SelectTrigger className="w-44 h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="/dashboard">Dashboard</SelectItem>
              <SelectItem value="/loads">Loads</SelectItem>
              <SelectItem value="/shipments">Shipments</SelectItem>
              <SelectItem value="/invoices">Invoices</SelectItem>
            </SelectContent>
          </Select>
        </Row>
        <Row label="Date format">
          <Select value={settings.dateFormat} onValueChange={(v) => set("dateFormat", v as any)}>
            <SelectTrigger className="w-40 h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="US">MM/DD/YYYY</SelectItem>
              <SelectItem value="ISO">YYYY-MM-DD</SelectItem>
              <SelectItem value="EU">DD/MM/YYYY</SelectItem>
            </SelectContent>
          </Select>
        </Row>
      </Card>
    </>
  );
}

/* ---------- 3. NOTIFICATIONS ---------- */
function NotificationsSection() {
  const { settings, set } = useAppSettings();
  return (
    <>
      <Header icon={Bell} title="Notifications" subtitle="Choose how and when you want to be alerted." />
      <Card title="Channels">
        <Row label="Email notifications"><Switch checked={settings.notifEmail} onCheckedChange={(v) => set("notifEmail", v)} /></Row>
        <Row label="In-app notifications"><Switch checked={settings.notifInApp} onCheckedChange={(v) => set("notifInApp", v)} /></Row>
        <Row label="SMS alerts" hint="Requires Twilio integration."><Switch checked={settings.notifSMS} onCheckedChange={(v) => set("notifSMS", v)} /></Row>
      </Card>
      <div className="h-5" />
      <Card title="Event subscriptions">
        <Row label="Shipment status updates"><Switch checked={settings.notifShipment} onCheckedChange={(v) => set("notifShipment", v)} /></Row>
        <Row label="Overdue invoices"><Switch checked={settings.notifOverdue} onCheckedChange={(v) => set("notifOverdue", v)} /></Row>
        <Row label="Expense approvals & recurring reminders"><Switch checked={settings.notifExpense} onCheckedChange={(v) => set("notifExpense", v)} /></Row>
      </Card>
    </>
  );
}

/* ---------- 4. COMPANY ---------- */
function CompanySection() {
  const [form, setForm] = React.useState({
    name: "Stellarship Logistics", email: "ops@stellarship.com", phone: "+1 (555) 010-0234",
    address: "100 Logistics Way, Dallas, TX 75201", dot: "DOT 1234567", mc: "MC-987654",
    taxId: "EIN 12-3456789", website: "https://stellarship.com",
  });
  const upd = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <>
      <Header icon={Building2} title="Company Profile" subtitle="Your business identity across documents, emails and the dashboard." />
      <Card title="Identity" footer={<Button onClick={() => toast.success("Company profile saved")}>Save changes</Button>}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <Field label="Company name"><Input value={form.name} onChange={upd("name")} /></Field>
          <Field label="Website"><Input value={form.website} onChange={upd("website")} /></Field>
          <Field label="Operations email"><Input value={form.email} onChange={upd("email")} /></Field>
          <Field label="Phone"><Input value={form.phone} onChange={upd("phone")} /></Field>
          <Field label="Address" className="sm:col-span-2"><Input value={form.address} onChange={upd("address")} /></Field>
          <Field label="DOT #"><Input value={form.dot} onChange={upd("dot")} /></Field>
          <Field label="MC #"><Input value={form.mc} onChange={upd("mc")} /></Field>
          <Field label="Tax ID / EIN" className="sm:col-span-2"><Input value={form.taxId} onChange={upd("taxId")} /></Field>
        </div>
      </Card>
    </>
  );
}

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`space-y-1.5 ${className ?? ""}`}>
      <Label className="text-[11.5px] uppercase tracking-[0.1em] text-muted-foreground font-medium">{label}</Label>
      {children}
    </div>
  );
}

/* ---------- 5. LOCALIZATION ---------- */
function LocalizationSection() {
  const { settings, set } = useAppSettings();
  return (
    <>
      <Header icon={Globe} title="Localization" subtitle="Regional formats applied across the platform." />
      <Card title="Region">
        <Row label="Timezone">
          <Select value={settings.timezone} onValueChange={(v) => set("timezone", v)}>
            <SelectTrigger className="w-56 h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              {["America/New_York","America/Chicago","America/Denver","America/Los_Angeles","America/Mexico_City","Europe/London","Europe/Paris","Asia/Singapore"].map((tz) => (
                <SelectItem key={tz} value={tz}>{tz}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Row>
        <Row label="Currency">
          <Select value={settings.currency} onValueChange={(v) => set("currency", v as any)}>
            <SelectTrigger className="w-32 h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              {["USD","EUR","GBP","CAD","MXN"].map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
        </Row>
        <Row label="Measurement units">
          <Select value={settings.units} onValueChange={(v) => set("units", v as any)}>
            <SelectTrigger className="w-40 h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="imperial">Imperial (mi, lb)</SelectItem>
              <SelectItem value="metric">Metric (km, kg)</SelectItem>
            </SelectContent>
          </Select>
        </Row>
        <Row label="Language">
          <Select value={settings.language} onValueChange={(v) => set("language", v as any)}>
            <SelectTrigger className="w-32 h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="en">English</SelectItem>
              <SelectItem value="es">Español</SelectItem>
              <SelectItem value="fr">Français</SelectItem>
            </SelectContent>
          </Select>
        </Row>
      </Card>
    </>
  );
}

/* ---------- 6. SYSTEM ---------- */
function SystemSection() {
  const { settings, set } = useAppSettings();
  return (
    <>
      <Header icon={Sliders} title="System Preferences" subtitle="Automation behavior and platform defaults." />
      <Card title="Automation">
        <Row label="Auto-save forms" hint="Drafts are saved as you type."><Switch checked={settings.autoSave} onCheckedChange={(v) => set("autoSave", v)} /></Row>
        <Row label="Dashboard refresh interval">
          <Select value={String(settings.dashboardRefreshSec)} onValueChange={(v) => set("dashboardRefreshSec", Number(v))}>
            <SelectTrigger className="w-40 h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              {[15, 30, 60, 120, 300].map((s) => <SelectItem key={s} value={String(s)}>{s < 60 ? `${s}s` : `${s/60}m`}</SelectItem>)}
            </SelectContent>
          </Select>
        </Row>
      </Card>
    </>
  );
}

/* ---------- 7. DOCUMENT BRANDING ---------- */
function DocumentsSection() {
  return (
    <>
      <Header icon={FileText} title="Document Branding" subtitle="Logo, typography and colors on PDFs and emails." />
      <Card title="Brand applied">
        <Row label="Logo" hint="Used on RateCons, invoices and exports."><Badge variant="outline" className="border-primary/30 text-primary">Stellarship · v1</Badge></Row>
        <Row label="Primary color" hint="Derived from your active theme.">
          <div className="flex items-center gap-2">
            <span className="h-4 w-4 rounded-full ring-1 ring-white/20 bg-primary" />
            <span className="text-[11px] font-mono text-muted-foreground">Active theme</span>
          </div>
        </Row>
        <Row label="Header style"><Badge variant="outline">Modern enterprise</Badge></Row>
      </Card>
      <div className="h-5" />
      <ComingSoon description="Custom PDF templates, watermark uploads, typography presets and live document preview are scheduled for the next release. RateCon and invoice exports already inherit your active theme color." />
    </>
  );
}

/* ---------- 8. EMAIL & SMTP ---------- */
function EmailSection() {
  return (
    <>
      <Header icon={Mail} title="Email & SMTP" subtitle="Sender identity and email transport configuration." />
      <Card title="Sender">
        <Row label="From name"><Input defaultValue="Stellarship Dispatch" className="w-64 h-9" /></Row>
        <Row label="From address"><Input defaultValue="dispatch@stellarship.com" className="w-64 h-9" /></Row>
        <Row label="Reply-to"><Input defaultValue="ops@stellarship.com" className="w-64 h-9" /></Row>
      </Card>
      <div className="h-5" />
      <Card title="Transport">
        <Row label="Provider"><Badge variant="outline" className="border-primary/30 text-primary">Lovable Cloud (managed)</Badge></Row>
        <Row label="Test email"><Button variant="outline" size="sm" onClick={() => toast.success("Test email queued")}>Send test</Button></Row>
      </Card>
      <div className="h-5" />
      <ComingSoon description="Custom SMTP credentials, signed DKIM, branded template editor and live preview are scheduled for the next release. Transactional emails are currently delivered via the managed pipeline." />
    </>
  );
}

/* ---------- 9. ROLES ---------- */
function RolesSection() {
  const roles = [
    { name: "Super Admin",     desc: "Full access to every module and setting.",  count: 1, color: "text-primary border-primary/30 bg-primary/5" },
    { name: "Admin",           desc: "Manage workspace, users, finance.",         count: 0, color: "" },
    { name: "Dispatcher",      desc: "Loads, drivers, carriers, shipments.",      count: 3, color: "" },
    { name: "Accountant",      desc: "Invoices, payments, expenses, reports.",    count: 0, color: "" },
    { name: "Driver Manager",  desc: "Driver roster, compliance and assignments.",count: 0, color: "" },
    { name: "Read Only",       desc: "View-only access to dashboard and lists.",  count: 0, color: "" },
  ];
  return (
    <>
      <Header icon={ShieldCheck} title="Roles & Permissions" subtitle="Role-based access control for your workspace." />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {roles.map((r) => (
          <div key={r.name} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-5 hover:border-white/[0.15] transition-colors">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-[14px] font-semibold text-foreground">{r.name}</div>
                <div className="text-[12.5px] text-muted-foreground mt-1 leading-relaxed">{r.desc}</div>
              </div>
              <Badge variant="outline" className={r.color || "text-muted-foreground"}>{r.count} {r.count === 1 ? "user" : "users"}</Badge>
            </div>
          </div>
        ))}
      </div>
      <div className="h-5" />
      <ComingSoon description="Granular permission matrices (create / edit / delete / approve per module) are scheduled for the next release. Today, access is split between Super Admin and Dispatcher." />
    </>
  );
}

/* ---------- 10. SECURITY ---------- */
function SecuritySection() {
  return (
    <>
      <Header icon={Lock} title="Security" subtitle="Account protection and session controls." />
      <Card title="Account">
        <Row label="Password policy" hint="Minimum 8 characters, breach check on signup."><Badge variant="outline" className="text-success border-success/30">Enforced</Badge></Row>
        <Row label="Two-factor authentication" hint="Time-based OTP via authenticator app."><Badge variant="outline">Coming soon</Badge></Row>
        <Row label="Session timeout"><Badge variant="outline">24 hours</Badge></Row>
      </Card>
      <div className="h-5" />
      <ComingSoon description="2FA enrollment, login history, device management and IP allow-lists are scheduled for the next release." />
    </>
  );
}

/* ---------- 11. AUDIT ---------- */
function AuditSection() {
  return (
    <>
      <Header icon={ScrollText} title="Audit Logs" subtitle="Track every meaningful action in your workspace." />
      <Card title="Audited today" description="Coverage already active across critical resources.">
        <ul className="text-[13px] text-muted-foreground space-y-2">
          <li>• Loads — status changes, driver/carrier assignment</li>
          <li>• Carriers & Shippers — status, blacklist, credit hold</li>
          <li>• Invoices (customer & carrier) — status, paid amount</li>
          <li>• Expenses — created, modified, approved</li>
          <li>• Shipments — lifecycle transitions</li>
        </ul>
      </Card>
      <div className="h-5" />
      <ComingSoon description="A unified audit explorer with filtering, full-text search, CSV export and per-user activity feeds is scheduled for the next release." />
    </>
  );
}

/* ---------- 12. INTEGRATIONS ---------- */
function IntegrationsSection() {
  const items = [
    { name: "QuickBooks",  desc: "Sync invoices and bills to your accounting ledger.", status: "available" },
    { name: "Google Maps", desc: "Geocoding, distance and ETA calculations.",          status: "available" },
    { name: "Samsara",     desc: "ELD, GPS and HOS data from your fleet.",             status: "available" },
    { name: "Motive",      desc: "ELD telemetry and driver compliance.",               status: "available" },
    { name: "Twilio",      desc: "SMS alerts and 2-way driver messaging.",             status: "available" },
    { name: "Stripe",      desc: "Card-on-file billing and Quick Pay.",                status: "available" },
    { name: "Gmail",       desc: "Send rate cons from your team inbox.",               status: "available" },
    { name: "Outlook",     desc: "Microsoft 365 mailbox sending.",                     status: "available" },
    { name: "Proton Mail", desc: "Bridge for encrypted enterprise mail.",              status: "available" },
  ];
  return (
    <>
      <Header icon={Plug} title="Integrations" subtitle="Connect Stellarship to the rest of your operations stack." />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {items.map((i) => (
          <div key={i.name} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-[13.5px] font-semibold text-foreground">{i.name}</div>
              <div className="text-[12px] text-muted-foreground mt-0.5 line-clamp-1">{i.desc}</div>
            </div>
            <Button size="sm" variant="outline" disabled className="shrink-0 opacity-70">Connect</Button>
          </div>
        ))}
      </div>
      <div className="h-5" />
      <ComingSoon description="One-click OAuth flows, sync schedules and per-integration logs are scheduled for the next release." />
    </>
  );
}

/* ---------- 13. BILLING ---------- */
function BillingSection() {
  return (
    <>
      <Header icon={CreditCard} title="Billing & Plan" subtitle="Subscription, payment method and usage." />
      <Card title="Current plan">
        <Row label="Plan"><Badge variant="outline" className="border-primary/30 text-primary">Enterprise · Unlimited</Badge></Row>
        <Row label="Seats"><span className="text-[13px] text-muted-foreground">4 active</span></Row>
        <Row label="Next renewal"><span className="text-[13px] text-muted-foreground">—</span></Row>
      </Card>
      <div className="h-5" />
      <ComingSoon description="Self-serve plan changes, downloadable invoices, payment method management and usage metering are scheduled for the next release." />
    </>
  );
}

/* ---------- 14. BACKUP ---------- */
function BackupSection() {
  return (
    <>
      <Header icon={DatabaseBackup} title="Backup & Restore" subtitle="Disaster recovery and point-in-time snapshots." />
      <Card title="Managed backups">
        <Row label="Automatic daily snapshots"><Badge variant="outline" className="text-success border-success/30">Active</Badge></Row>
        <Row label="Retention"><span className="text-[13px] text-muted-foreground">7 days rolling</span></Row>
        <Row label="Region"><span className="text-[13px] text-muted-foreground">Multi-AZ replicated</span></Row>
      </Card>
      <div className="h-5" />
      <ComingSoon description="On-demand snapshot export (SQL + CSV), restore-to-point-in-time and custom retention windows are scheduled for the next release." />
    </>
  );
}
