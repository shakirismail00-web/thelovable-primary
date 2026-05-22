import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Truck, ArrowRight, Radar, Route as RouteIcon, BarChart3, Sparkles, ShieldCheck, Mail, Lock,
} from "lucide-react";
import { StellarshipMark } from "@/components/brand/StellarshipLogo";
import { toast } from "sonner";

type Search = { redirect?: string };

function cleanRedirectPath(value?: string) {
  if (!value) return undefined;
  try {
    const base = typeof window !== "undefined" ? window.location.origin : "https://app.local";
    const url = new URL(value, base);
    url.searchParams.delete("__lovable_sha");
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return value.replace(/[?&]__lovable_sha=[^&]+/, "");
  }
}

export const Route = createFileRoute("/login")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    redirect: typeof s.redirect === "string" ? s.redirect : undefined,
  }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const { redirect } = useSearch({ from: "/login" });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Welcome back");
    navigate({ to: cleanRedirectPath(redirect) ?? "/dashboard" });
  }

  const features = [
    { icon: Radar, title: "Real-time fleet tracking", desc: "Live GPS visibility across every active load." },
    { icon: RouteIcon, title: "Smart dispatch", desc: "Assign, route and confirm in seconds." },
    { icon: BarChart3, title: "Financial analytics", desc: "Margin, settlement, and aging at a glance." },
    { icon: Sparkles, title: "AI-powered operations", desc: "Auto-fill rate cons and surface exceptions." },
  ];

  return (
    <div className="min-h-screen w-full bg-[#050505] text-foreground relative overflow-hidden">
      {/* Atmospheric background */}
      <div aria-hidden className="absolute inset-0 login-bg" />
      <div aria-hidden className="absolute inset-0 login-grid" />
      <div aria-hidden className="absolute inset-0 login-noise" />
      <div aria-hidden className="absolute -top-40 -left-40 h-[520px] w-[520px] rounded-full bg-primary/15 blur-[160px]" />
      <div aria-hidden className="absolute -bottom-40 right-[-10%] h-[560px] w-[560px] rounded-full bg-primary/10 blur-[180px]" />
      <div aria-hidden className="absolute inset-0 pointer-events-none [background:radial-gradient(ellipse_at_center,transparent_45%,#000_100%)]" />

      <div className="relative grid lg:grid-cols-2 min-h-screen">
        {/* LEFT — brand / story */}
        <section className="hidden lg:flex flex-col justify-between p-12 xl:p-16 relative">
          <div className="flex items-center gap-3 animate-fade-in">
            <StellarshipMark size={40} />
            <div className="leading-tight">
              <div className="text-[15px] font-semibold tracking-[0.18em] text-white" style={{ fontFamily: "'Exo 2', system-ui, sans-serif" }}>
                STELLARSHIP
              </div>
              <div className="text-[10px] uppercase tracking-[0.38em] text-primary/80" style={{ fontFamily: "'Exo 2', system-ui, sans-serif" }}>
                Logistics
              </div>
            </div>
          </div>

          <div className="max-w-xl space-y-10 animate-fade-in" style={{ animationDelay: "120ms", animationFillMode: "both" }}>
            <div className="space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-[11px] tracking-wide text-white/60 backdrop-blur">
                <span className="h-1.5 w-1.5 rounded-full bg-primary shadow-[0_0_8px_var(--primary)]" />
                Enterprise Logistics Command Center
              </div>
              <h1 className="text-[44px] xl:text-[56px] leading-[1.02] font-semibold tracking-[-0.03em] text-white">
                Powering modern <br />
                <span className="bg-gradient-to-r from-primary via-primary/80 to-primary/50 bg-clip-text text-transparent">freight operations.</span>
              </h1>
              <p className="text-[15px] text-white/55 leading-relaxed max-w-md">
                Built for elite dispatch teams. One operating system for loads, drivers, carriers, billing and intelligence.
              </p>
            </div>

            <ul className="grid grid-cols-2 gap-3 max-w-lg">
              {features.map((f, i) => (
                <li
                  key={f.title}
                  className="group rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 backdrop-blur-sm transition-all duration-300 hover:border-primary/30 hover:bg-white/[0.04] hover:-translate-y-0.5 animate-fade-in"
                  style={{ animationDelay: `${200 + i * 80}ms`, animationFillMode: "both" }}
                >
                  <div className="flex items-center gap-2.5 mb-1.5">
                    <div className="h-7 w-7 rounded-md bg-primary/10 border border-primary/20 flex items-center justify-center text-primary transition group-hover:bg-primary/15">
                      <f.icon className="h-3.5 w-3.5" strokeWidth={2} />
                    </div>
                    <span className="text-[13px] font-medium text-white/90">{f.title}</span>
                  </div>
                  <p className="text-[11.5px] text-white/45 leading-snug pl-[38px]">{f.desc}</p>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex items-center justify-between text-[11px] text-white/40 animate-fade-in" style={{ animationDelay: "600ms", animationFillMode: "both" }}>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-3.5 w-3.5 text-primary/70" />
              SOC2 · Encrypted · 99.99% uptime
            </div>
            <div>© {new Date().getFullYear()} Stellarship</div>
          </div>
        </section>

        {/* RIGHT — auth panel */}
        <section className="flex items-center justify-center p-6 sm:p-10 relative">
          <div className="w-full max-w-[420px] animate-fade-in" style={{ animationDelay: "150ms", animationFillMode: "both" }}>
            {/* Mobile brand */}
            <div className="lg:hidden flex items-center justify-center gap-2.5 mb-8">
              <StellarshipMark size={36} />
              <span className="text-[15px] font-semibold tracking-[0.18em] text-white" style={{ fontFamily: "'Exo 2', system-ui, sans-serif" }}>
                STELLARSHIP
              </span>
            </div>

            <div className="relative">
              {/* glow */}
              <div aria-hidden className="absolute -inset-px rounded-2xl bg-gradient-to-b from-primary/25 via-white/5 to-transparent blur-[2px] opacity-60" />
              <div className="relative rounded-2xl border border-white/[0.08] bg-white/[0.03] backdrop-blur-2xl p-8 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.7)]">
                <div className="mb-7">
                  <h2 className="text-[22px] font-semibold tracking-tight text-white">Welcome back</h2>
                  <p className="text-[13px] text-white/50 mt-1">Sign in to your dispatch command center.</p>
                </div>

                <form onSubmit={onSubmit} className="space-y-5">
                  <FieldEmail id="email" label="Email" value={email} onChange={setEmail} />
                  <FieldPassword id="password" label="Password" value={password} onChange={setPassword} />

                  <div className="flex items-center justify-between pt-1">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <Checkbox
                        checked={remember}
                        onCheckedChange={(v) => setRemember(!!v)}
                        className="h-4 w-4 border-white/20 data-[state=checked]:bg-primary data-[state=checked]:border-primary data-[state=checked]:text-primary-foreground"
                      />
                      <span className="text-[12.5px] text-white/60">Remember me</span>
                    </label>
                    <Link to="/login" className="text-[12.5px] text-white/60 hover:text-primary transition-colors">
                      Forgot password?
                    </Link>
                  </div>

                  <Button
                    type="submit"
                    disabled={loading}
                    className="group w-full h-11 rounded-lg font-medium tracking-tight bg-primary text-primary-foreground hover:bg-primary/90 shadow-[0_8px_30px_-8px_var(--primary)] transition-all duration-200 hover:shadow-[0_12px_40px_-8px_var(--primary)]"
                  >
                    {loading ? "Signing in…" : (
                      <span className="flex items-center justify-center gap-2">
                        Sign in
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    )}
                  </Button>
                </form>

                <div className="my-6 flex items-center gap-3 text-[11px] uppercase tracking-[0.16em] text-white/30">
                  <div className="h-px flex-1 bg-white/10" />
                  <span>New here</span>
                  <div className="h-px flex-1 bg-white/10" />
                </div>

                <Link
                  to="/signup"
                  className="block w-full h-11 leading-[2.6rem] text-center rounded-lg border border-white/10 bg-white/[0.02] text-[13.5px] text-white/80 hover:bg-white/[0.05] hover:border-white/20 transition-all"
                >
                  Create a new workspace
                </Link>
              </div>
            </div>

            <p className="mt-5 text-[11px] text-center text-white/35">
              The first registered user becomes the Super Admin.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

function FieldEmail({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-[11.5px] uppercase tracking-[0.12em] text-white/45 font-medium">{label}</Label>
      <div className="relative group">
        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/30 group-focus-within:text-primary transition-colors" />
        <Input
          id={id}
          type="email"
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="you@company.com"
          className="h-11 pl-10 bg-white/[0.03] border-white/10 text-white placeholder:text-white/25 focus-visible:ring-1 focus-visible:ring-primary/60 focus-visible:border-primary/40 transition-all"
        />
      </div>
    </div>
  );
}

function FieldPassword({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-[11.5px] uppercase tracking-[0.12em] text-white/45 font-medium">{label}</Label>
      <div className="relative group">
        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/30 group-focus-within:text-primary transition-colors" />
        <Input
          id={id}
          type="password"
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="••••••••••"
          className="h-11 pl-10 bg-white/[0.03] border-white/10 text-white placeholder:text-white/25 focus-visible:ring-1 focus-visible:ring-primary/60 focus-visible:border-primary/40 transition-all"
        />
      </div>
    </div>
  );
}
