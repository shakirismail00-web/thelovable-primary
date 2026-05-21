import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { generateRateCon } from "@/lib/pdf-docs";
import { sendTransactionalEmail } from "@/lib/email/send";
import { fmtUSD } from "@/lib/format";

type Props = {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  load: any;
  dispatcherName: string;
  userId: string;
  onSent?: () => void;
};

export function SendToCarrierDialog({ open, onOpenChange, load, dispatcherName, userId, onSent }: Props) {
  const defaultEmail = load?.carriers?.dispatch_email || load?.carriers?.contact_email || "";
  const carrierName = load?.carriers?.name || "Carrier";
  const loadNumber = load?.load_number ?? "";

  const [to, setTo] = useState(defaultEmail);
  const [subject, setSubject] = useState(`Rate Confirmation — Load ${loadNumber}`);
  const [message, setMessage] = useState(
    `Please review, sign, and return the attached rate confirmation for load ${loadNumber}.\n\nDriver must check in 30 minutes before pickup. Reply with the signed copy ASAP.`
  );
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (open) {
      setTo(defaultEmail);
      setSubject(`Rate Confirmation — Load ${loadNumber}`);
    }
  }, [open, defaultEmail, loadNumber]);

  const summary = useMemo(() => ({
    pickup: load?.pickup_time ? new Date(load.pickup_time).toLocaleString() : (load?.pickup_date ? new Date(load.pickup_date).toLocaleDateString() : "—"),
    delivery: load?.delivery_time ? new Date(load.delivery_time).toLocaleString() : (load?.delivery_date ? new Date(load.delivery_date).toLocaleDateString() : "—"),
    origin: load?.origin || load?.pickup_address || "—",
    destination: load?.destination || load?.delivery_address || "—",
    rate: fmtUSD(Number(load?.carrier_pay ?? 0)),
    equipment: load?.equipment_notes || "—",
    commodity: load?.commodity || "—",
    weight: load?.weight_lbs ? `${Number(load.weight_lbs).toLocaleString()} lbs` : "—",
  }), [load]);

  const handleSend = async () => {
    if (!to) return toast.error("Recipient email is required");
    setSending(true);
    try {
      // 1. Generate PDF + upload to load-documents bucket
      const doc = generateRateCon(load, dispatcherName);
      const blob = doc.output("blob");
      const fileName = `RateCon-${loadNumber}-${Date.now()}.pdf`;
      const path = `${userId}/${load.id}/${fileName}`;
      const { error: upErr } = await supabase.storage
        .from("load-documents")
        .upload(path, blob, { contentType: "application/pdf", upsert: false });
      if (upErr) throw upErr;

      // 2. Insert doc record
      await supabase.from("load_documents").insert({
        load_id: load.id,
        assigned_dispatcher_id: load.assigned_dispatcher_id,
        type: "rate_confirmation",
        file_name: fileName,
        file_path: path,
        uploaded_by: userId,
      });

      // 3. Signed URL (7 days)
      const { data: signed, error: signErr } = await supabase.storage
        .from("load-documents")
        .createSignedUrl(path, 60 * 60 * 24 * 7);
      if (signErr || !signed) throw signErr || new Error("Could not create signed URL");

      // 3b. Create signature token for e-sign
      const sigToken = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
      const { error: sigErr } = await supabase.from("ratecon_signatures").insert({
        load_id: load.id,
        assigned_dispatcher_id: load.assigned_dispatcher_id,
        token: sigToken,
        recipient_email: to,
        carrier_id: load.carrier_id ?? null,
        original_pdf_path: path,
        created_by: userId,
      });
      if (sigErr) throw sigErr;
      // Use a public API URL for the carrier-facing signature flow. Editor/preview
      // app URLs can require a Lovable login, while /api/public routes are external-safe.
      const PROJECT_ID = "0875e788-d4e0-4e63-a6d4-34f3e0648c0b";
      const host = window.location.hostname;
      const isStableLovableHost = host.startsWith("project--") && host.endsWith(".lovable.app");
      const isCustomPublicHost =
        !host.includes("lovable") &&
        host !== "localhost" &&
        host !== "127.0.0.1";
      const publicOrigin =
        isStableLovableHost || isCustomPublicHost
          ? window.location.origin
          : `https://project--${PROJECT_ID}-dev.lovable.app`;
      const signUrl = `${publicOrigin}/api/public/ratecon/sign?token=${sigToken}`;

      // 4. Log pending activity
      await supabase.from("load_activity_log").insert({
        load_id: load.id,
        actor_user_id: userId,
        assigned_dispatcher_id: load.assigned_dispatcher_id,
        action: "ratecon_email_pending",
        new_value: to,
      });

      // 5. Send email
      await sendTransactionalEmail({
        templateName: "rate-confirmation",
        recipientEmail: to,
        idempotencyKey: `ratecon-${load.id}-${Date.now()}`,
        templateData: {
          carrierName,
          loadNumber,
          origin: summary.origin,
          destination: summary.destination,
          pickupDate: summary.pickup,
          deliveryDate: summary.delivery,
          rate: summary.rate,
          equipment: summary.equipment,
          commodity: summary.commodity,
          weight: summary.weight,
          dispatcherName,
          message,
          downloadUrl: signed.signedUrl,
          signUrl,
        },
      });

      // 6. Log sent activity
      await supabase.from("load_activity_log").insert({
        load_id: load.id,
        actor_user_id: userId,
        assigned_dispatcher_id: load.assigned_dispatcher_id,
        action: "ratecon_email_sent",
        new_value: to,
      });

      toast.success(`Rate confirmation sent to ${to}`);
      onSent?.();
      onOpenChange(false);
    } catch (e: any) {
      await supabase.from("load_activity_log").insert({
        load_id: load.id,
        actor_user_id: userId,
        assigned_dispatcher_id: load.assigned_dispatcher_id,
        action: "ratecon_email_failed",
        new_value: `${to}: ${e?.message ?? "Unknown error"}`.slice(0, 500),
      });
      toast.error(e?.message || "Failed to send rate confirmation");
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Send Rate Confirmation</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label className="text-xs">To · {carrierName}</Label>
            <Input value={to} onChange={(e) => setTo(e.target.value)} placeholder="carrier@example.com" />
          </div>
          <div>
            <Label className="text-xs">Subject</Label>
            <Input value={subject} onChange={(e) => setSubject(e.target.value)} />
          </div>
          <div>
            <Label className="text-xs">Message</Label>
            <Textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={5} />
          </div>
          <div className="rounded-md border border-border bg-muted/30 p-3 text-xs space-y-1">
            <div className="font-semibold uppercase tracking-wider text-muted-foreground">Load summary (in email)</div>
            <div>Load #{loadNumber} · {summary.origin} → {summary.destination}</div>
            <div>Pickup {summary.pickup} · Delivery {summary.delivery}</div>
            <div>Rate {summary.rate} · {summary.equipment}</div>
            <div className="text-muted-foreground pt-1">The email includes a secure PDF download and a "Sign &amp; Accept" link. The carrier types their name to e-sign; a fully-executed copy is automatically emailed to you and the carrier.</div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={sending}>Cancel</Button>
          <Button onClick={handleSend} disabled={sending || !to}>
            <Send className="h-4 w-4 mr-1" />
            {sending ? "Sending…" : "Send to Carrier"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
