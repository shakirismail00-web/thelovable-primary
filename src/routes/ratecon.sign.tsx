import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";

export const Route = createFileRoute("/ratecon/sign")({
  validateSearch: (s: Record<string, unknown>) => ({
    token: typeof s.token === "string" ? s.token : "",
  }),
  component: SignPage,
});

type Info = {
  valid: boolean;
  alreadySigned?: boolean;
  signedAt?: string;
  signerName?: string;
  recipientEmail?: string;
  reason?: string;
  load?: any;
};

function SignPage() {
  const { token } = Route.useSearch();
  const [info, setInfo] = useState<Info | null>(null);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [agree, setAgree] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ downloadUrl?: string } | null>(null);

  useEffect(() => {
    if (!token) { setLoading(false); return; }
    fetch(`/api/public/ratecon/sign?token=${encodeURIComponent(token)}`)
      .then((r) => r.json())
      .then((d) => setInfo(d))
      .catch(() => setInfo({ valid: false, reason: "error" }))
      .finally(() => setLoading(false));
  }, [token]);

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const r = await fetch("/api/public/ratecon/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, signerName: name.trim() }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d?.error || "Failed to sign");
      setDone({ downloadUrl: d.downloadUrl });
    } catch (e: any) {
      setError(e?.message || "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <Shell><p className="text-muted-foreground text-center">Loading…</p></Shell>;
  }

  if (!token || !info?.valid) {
    return (
      <Shell>
        <h1 className="text-2xl font-semibold">Invalid or expired link</h1>
        <p className="text-muted-foreground mt-2">
          This signature link is no longer valid. Please ask the dispatcher to resend the Rate Confirmation.
        </p>
      </Shell>
    );
  }

  if (done || info.alreadySigned) {
    return (
      <Shell>
        <div className="text-center space-y-3">
          <div className="text-success text-5xl">✓</div>
          <h1 className="text-2xl font-semibold">Rate Confirmation Signed</h1>
          <p className="text-muted-foreground">
            {info.alreadySigned
              ? `Signed by ${info.signerName} on ${info.signedAt ? new Date(info.signedAt).toLocaleString() : ""}.`
              : "A signed copy has been emailed to you and to the dispatcher."}
          </p>
          {done?.downloadUrl && (
            <a href={done.downloadUrl} target="_blank" rel="noreferrer">
              <Button className="mt-3">Download Signed PDF</Button>
            </a>
          )}
        </div>
      </Shell>
    );
  }

  const load = info.load || {};
  const carrier = load.carriers || {};
  const rate = Number(load.carrier_pay || 0).toLocaleString("en-US", { style: "currency", currency: "USD" });

  return (
    <Shell>
      <div className="space-y-5">
        <div>
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Rate Confirmation</p>
          <h1 className="text-2xl font-semibold mt-1">Load #{load.load_number}</h1>
          <p className="text-sm text-muted-foreground">Carrier: {carrier.name}{carrier.mc_number ? ` (MC# ${carrier.mc_number})` : ""}</p>
        </div>

        <div className="rounded-lg border border-border bg-muted/30 p-4 text-sm space-y-1.5">
          <Row label="Origin" value={load.origin} />
          <Row label="Destination" value={load.destination} />
          <Row label="Pickup" value={load.pickup_time || load.pickup_date} date />
          <Row label="Delivery" value={load.delivery_time || load.delivery_date} date />
          <Row label="Commodity" value={load.commodity} />
          <Row label="Weight" value={load.weight_lbs ? `${Number(load.weight_lbs).toLocaleString()} lbs` : "—"} />
          <Row label="Agreed Rate" value={rate} highlight />
        </div>

        <div className="rounded-lg border border-border p-4 space-y-3">
          <h2 className="font-semibold">Electronic Signature</h2>
          <p className="text-xs text-muted-foreground">
            By typing your name and clicking "Sign &amp; Accept", you agree this Rate Confirmation is
            legally binding. Your IP address, browser, and timestamp will be recorded under the ESIGN
            Act (15 U.S.C. §7001) and UETA.
          </p>
          <div>
            <Label className="text-xs">Type your full legal name</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="John Smith"
              autoComplete="name"
              className="mt-1"
            />
            {name.trim().length >= 2 && (
              <p className="mt-2 text-2xl font-signature italic" style={{ fontFamily: "'Brush Script MT', cursive" }}>
                {name}
              </p>
            )}
          </div>
          <label className="flex items-start gap-2 text-xs text-muted-foreground cursor-pointer">
            <Checkbox checked={agree} onCheckedChange={(v) => setAgree(!!v)} className="mt-0.5" />
            <span>I am authorized to sign on behalf of {carrier.name || "the carrier"} and accept the terms above.</span>
          </label>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button
            onClick={submit}
            disabled={submitting || !agree || name.trim().length < 2}
            className="w-full"
          >
            {submitting ? "Signing…" : "Sign & Accept Rate Confirmation"}
          </Button>
        </div>
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background py-10 px-4">
      <div className="max-w-xl mx-auto bg-card border border-border rounded-xl p-6 shadow-sm">
        {children}
      </div>
    </div>
  );
}

function Row({ label, value, highlight, date }: { label: string; value?: any; highlight?: boolean; date?: boolean }) {
  let v: string = value ?? "—";
  if (date && value) {
    try { v = new Date(value).toLocaleString(); } catch { /* noop */ }
  }
  return (
    <div className="flex justify-between gap-3">
      <span className="text-muted-foreground uppercase text-[10px] tracking-wider mt-1">{label}</span>
      <span className={highlight ? "font-bold text-success" : "font-medium"}>{v}</span>
    </div>
  );
}
