import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

const SITE_NAME = "freight-buddy-68";
const SENDER_DOMAIN = "notify.stellarshiplogistics.com";
const FROM_DOMAIN = "stellarshiplogistics.com";

function generateToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function getAdmin() {
  const url = import.meta.env.VITE_SUPABASE_URL as string;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY as string;
  return createClient(url, key);
}

function getClientIp(request: Request): string {
  return (
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}

async function enqueueEmail(
  admin: ReturnType<typeof getAdmin>,
  params: { to: string; templateName: string; templateData: Record<string, any>; subject: string; html: string; text: string; idempotencyKey: string },
) {
  const messageId = crypto.randomUUID();
  await admin.from("email_send_log").insert({
    message_id: messageId,
    template_name: params.templateName,
    recipient_email: params.to,
    status: "pending",
  });
  let unsubscribeToken: string;
  const norm = params.to.toLowerCase();
  const { data: existing } = await admin
    .from("email_unsubscribe_tokens").select("token, used_at").eq("email", norm).maybeSingle();
  if (existing && !existing.used_at) {
    unsubscribeToken = existing.token;
  } else {
    unsubscribeToken = generateToken();
    await admin.from("email_unsubscribe_tokens").upsert(
      { token: unsubscribeToken, email: norm },
      { onConflict: "email", ignoreDuplicates: true },
    );
    const { data: re } = await admin.from("email_unsubscribe_tokens").select("token").eq("email", norm).maybeSingle();
    if (re?.token) unsubscribeToken = re.token;
  }
  await admin.rpc("enqueue_email", {
    queue_name: "transactional_emails",
    payload: {
      message_id: messageId,
      to: params.to,
      from: `${SITE_NAME} <noreply@${FROM_DOMAIN}>`,
      sender_domain: SENDER_DOMAIN,
      subject: params.subject,
      html: params.html,
      text: params.text,
      purpose: "transactional",
      label: params.templateName,
      idempotency_key: params.idempotencyKey,
      unsubscribe_token: unsubscribeToken,
      queued_at: new Date().toISOString(),
    },
  });
}

export const Route = createFileRoute("/api/public/ratecon/sign")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const token = url.searchParams.get("token");
        if (!token) return Response.json({ error: "Missing token" }, { status: 400 });
        const admin = getAdmin();
        const { data: sig } = await admin
          .from("ratecon_signatures")
          .select("*, loads:load_id (load_number, origin, destination, pickup_date, delivery_date, pickup_time, delivery_time, carrier_pay, commodity, weight_lbs, truck_type, carriers:carrier_id (name, mc_number))")
          .eq("token", token)
          .maybeSingle();
        if (!sig) return Response.json({ valid: false, reason: "not_found" }, { status: 404 });
        if (new Date(sig.expires_at) < new Date()) return Response.json({ valid: false, reason: "expired" });
        return Response.json({
          valid: true,
          alreadySigned: !!sig.signed_at,
          signedAt: sig.signed_at,
          signerName: sig.signer_name,
          recipientEmail: sig.recipient_email,
          load: sig.loads,
        });
      },
      POST: async ({ request }) => {
        let body: any;
        try { body = await request.json(); } catch { return Response.json({ error: "Bad JSON" }, { status: 400 }); }
        const token = String(body?.token || "");
        const signerName = String(body?.signerName || "").trim();
        if (!token || !signerName) return Response.json({ error: "Missing token or name" }, { status: 400 });
        if (signerName.length < 2 || signerName.length > 120) return Response.json({ error: "Invalid name" }, { status: 400 });

        const admin = getAdmin();
        const { data: sig } = await admin
          .from("ratecon_signatures").select("*").eq("token", token).maybeSingle();
        if (!sig) return Response.json({ error: "Invalid token" }, { status: 404 });
        if (sig.signed_at) return Response.json({ error: "Already signed" }, { status: 409 });
        if (new Date(sig.expires_at) < new Date()) return Response.json({ error: "Expired" }, { status: 410 });

        const ip = getClientIp(request);
        const userAgent = request.headers.get("user-agent") || "";
        const signedAt = new Date().toISOString();
        const sigId = sig.id as string;

        // Fetch load with relations for PDF
        const { data: load } = await admin
          .from("loads")
          .select("*, carriers:carrier_id (name, mc_number, contact_phone, dispatch_email, contact_email), shippers:shipper_id (name, mc_number), drivers:driver_id (name, phone, truck_number, trailer_number)")
          .eq("id", sig.load_id).maybeSingle();
        if (!load) return Response.json({ error: "Load not found" }, { status: 404 });

        // Generate signed PDF
        const { generateRateCon } = await import("@/lib/pdf-docs");
        // Dispatcher name
        const { data: dispProfile } = await admin
          .from("profiles").select("full_name, email").eq("id", sig.assigned_dispatcher_id).maybeSingle();
        const dispatcherName = dispProfile?.full_name || dispProfile?.email || "Dispatcher";

        const doc = generateRateCon(load as any, dispatcherName, {
          id: sigId,
          name: signerName,
          ip,
          userAgent,
          signedAt,
          timezone: "UTC",
        });
        const ab = doc.output("arraybuffer");
        const signedPath = `${sig.assigned_dispatcher_id}/${sig.load_id}/RateCon-${load.load_number}-SIGNED-${Date.now()}.pdf`;
        const { error: upErr } = await admin.storage
          .from("load-documents")
          .upload(signedPath, new Uint8Array(ab), { contentType: "application/pdf", upsert: false });
        if (upErr) return Response.json({ error: `Upload failed: ${upErr.message}` }, { status: 500 });

        // Insert as load_document
        await admin.from("load_documents").insert({
          load_id: sig.load_id,
          assigned_dispatcher_id: sig.assigned_dispatcher_id,
          type: "rate_confirmation",
          file_name: `RateCon-${load.load_number}-SIGNED.pdf`,
          file_path: signedPath,
        });

        // Update signature row
        await admin.from("ratecon_signatures").update({
          signed_at: signedAt,
          signer_name: signerName,
          signer_ip: ip,
          signer_user_agent: userAgent,
          signed_pdf_path: signedPath,
        }).eq("id", sigId);

        // Activity log
        await admin.from("load_activity_log").insert({
          load_id: sig.load_id,
          assigned_dispatcher_id: sig.assigned_dispatcher_id,
          action: "ratecon_signed",
          new_value: `${signerName} (${ip})`,
        });

        // Signed URL (30 days)
        const { data: signed } = await admin.storage.from("load-documents").createSignedUrl(signedPath, 60 * 60 * 24 * 30);
        const downloadUrl = signed?.signedUrl;

        // Render emails for broker + carrier
        const React = await import("react");
        const { render } = await import("@react-email/components");
        const { TEMPLATES } = await import("@/lib/email-templates/registry");
        const tmpl = TEMPLATES["rate-confirmation-signed"];

        const lane = `${load.origin || ""} → ${load.destination || ""}`;
        const rateStr = `$${Number(load.carrier_pay || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        const signedAtFormatted = new Date(signedAt).toUTCString();

        const sendCopy = async (to: string, recipientLabel: string) => {
          const data = {
            recipientLabel,
            loadNumber: load.load_number,
            carrierName: (load as any).carriers?.name || "Carrier",
            signerName,
            signerIp: ip,
            signedAt: signedAtFormatted,
            origin: load.origin || "",
            destination: load.destination || "",
            rate: rateStr,
            downloadUrl,
          };
          const el = React.createElement(tmpl.component, data);
          const html = await render(el);
          const text = await render(el, { plainText: true });
          const subject = typeof tmpl.subject === "function" ? tmpl.subject(data) : tmpl.subject;
          await enqueueEmail(admin, {
            to, templateName: "rate-confirmation-signed", templateData: data,
            subject, html, text,
            idempotencyKey: `ratecon-signed-${sigId}-${to}`,
          });
        };

        // Broker copy
        const brokerEmail = dispProfile?.email;
        if (brokerEmail) {
          await sendCopy(brokerEmail, dispatcherName);
          await admin.from("ratecon_signatures").update({ dispatcher_copy_sent_at: new Date().toISOString() }).eq("id", sigId);
        }
        // Carrier copy
        await sendCopy(sig.recipient_email, (load as any).carriers?.name || "Carrier");
        await admin.from("ratecon_signatures").update({ carrier_copy_sent_at: new Date().toISOString() }).eq("id", sigId);

        return Response.json({ success: true, downloadUrl });
      },
    },
  },
});
