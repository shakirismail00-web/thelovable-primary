import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

const SITE_NAME = "freight-buddy-68";
const SENDER_DOMAIN = "notify.stellarshiplogistics.com";
const FROM_DOMAIN = "stellarshiplogistics.com";

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDate(value: unknown): string {
  if (!value) return "—";
  try {
    return new Date(String(value)).toLocaleString("en-US", { timeZone: "UTC", timeZoneName: "short" });
  } catch {
    return String(value);
  }
}

function renderSignPage(params: { token: string; sig: any }): Response {
  const load = params.sig.loads || {};
  const carrier = load.carriers || {};
  const isSigned = !!params.sig.signed_at;
  const isExpired = new Date(params.sig.expires_at) < new Date();
  const loadNumber = escapeHtml(load.load_number || "");
  const carrierName = escapeHtml(carrier.name || "Carrier");
  const rate = Number(load.carrier_pay || 0).toLocaleString("en-US", { style: "currency", currency: "USD" });
  const disabled = isSigned || isExpired;
  const statusHtml = isSigned
    ? `<div class="status success">Already signed by ${escapeHtml(params.sig.signer_name)} on ${escapeHtml(formatDate(params.sig.signed_at))}.</div>`
    : isExpired
      ? `<div class="status error">This signature link has expired. Please ask the dispatcher to resend the Rate Confirmation.</div>`
      : "";

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Sign Rate Confirmation ${loadNumber}</title>
  <style>
    :root { color-scheme: light; font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
    body { margin: 0; min-height: 100vh; background: #f6f7f9; color: #111827; display: grid; place-items: center; padding: 24px; box-sizing: border-box; }
    main { width: min(100%, 620px); background: #ffffff; border: 1px solid #d7dce2; border-radius: 12px; padding: 28px; box-shadow: 0 18px 45px rgba(15, 23, 42, 0.10); box-sizing: border-box; }
    .eyebrow { margin: 0 0 6px; color: #64748b; font-size: 12px; letter-spacing: .08em; text-transform: uppercase; font-weight: 700; }
    h1 { margin: 0; font-size: 28px; line-height: 1.15; }
    .sub { margin: 8px 0 22px; color: #475569; font-size: 14px; }
    .details { border: 1px solid #e2e8f0; background: #f8fafc; border-radius: 10px; padding: 16px; margin-bottom: 22px; }
    .row { display: flex; justify-content: space-between; gap: 18px; padding: 7px 0; border-bottom: 1px solid #e8edf3; font-size: 14px; }
    .row:last-child { border-bottom: 0; }
    .label { color: #64748b; font-size: 11px; letter-spacing: .05em; text-transform: uppercase; font-weight: 700; }
    .value { text-align: right; font-weight: 650; }
    .rate { color: #047857; font-weight: 800; }
    .signature { border: 1px solid #d7dce2; border-radius: 10px; padding: 18px; }
    h2 { margin: 0 0 8px; font-size: 18px; }
    p { line-height: 1.5; }
    .legal { margin: 0 0 16px; color: #64748b; font-size: 12px; }
    label { display: block; color: #334155; font-size: 13px; font-weight: 700; margin-bottom: 6px; }
    input[type="text"] { width: 100%; border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; font: inherit; box-sizing: border-box; }
    .check { display: flex; align-items: flex-start; gap: 10px; margin: 14px 0; color: #475569; font-size: 13px; }
    .check input { margin-top: 2px; }
    button { width: 100%; border: 0; border-radius: 8px; padding: 13px 16px; font: inherit; font-weight: 800; color: #fff; background: #111827; cursor: pointer; }
    button:disabled { opacity: .55; cursor: not-allowed; }
    .status { border-radius: 8px; padding: 12px; margin: 14px 0; font-size: 14px; font-weight: 700; }
    .success { background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; }
    .error { background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; }
    .download { display: inline-flex; margin-top: 12px; color: #111827; font-weight: 800; }
  </style>
</head>
<body>
  <main>
    <p class="eyebrow">Rate Confirmation</p>
    <h1>Load #${loadNumber}</h1>
    <p class="sub">Carrier: ${carrierName}${carrier.mc_number ? ` (MC# ${escapeHtml(carrier.mc_number)})` : ""}</p>
    <section class="details" aria-label="Load details">
      <div class="row"><span class="label">Origin</span><span class="value">${escapeHtml(load.origin || "—")}</span></div>
      <div class="row"><span class="label">Destination</span><span class="value">${escapeHtml(load.destination || "—")}</span></div>
      <div class="row"><span class="label">Pickup</span><span class="value">${escapeHtml(formatDate(load.pickup_time || load.pickup_date))}</span></div>
      <div class="row"><span class="label">Delivery</span><span class="value">${escapeHtml(formatDate(load.delivery_time || load.delivery_date))}</span></div>
      <div class="row"><span class="label">Commodity</span><span class="value">${escapeHtml(load.commodity || "—")}</span></div>
      <div class="row"><span class="label">Weight</span><span class="value">${load.weight_lbs ? `${Number(load.weight_lbs).toLocaleString()} lbs` : "—"}</span></div>
      <div class="row"><span class="label">Agreed Rate</span><span class="value rate">${escapeHtml(rate)}</span></div>
    </section>
    <section class="signature">
      <h2>Electronic Signature</h2>
      <p class="legal">By typing your name and clicking “Sign &amp; Accept”, you agree this Rate Confirmation is legally binding. Your IP address, browser, and timestamp will be recorded under the ESIGN Act (15 U.S.C. §7001) and UETA.</p>
      ${statusHtml}
      <form id="signForm">
        <label for="signerName">Type your full legal name</label>
        <input id="signerName" name="signerName" type="text" autocomplete="name" minlength="2" maxlength="120" ${disabled ? "disabled" : "required"} />
        <label class="check"><input id="agree" type="checkbox" ${disabled ? "disabled" : "required"} /> <span>I am authorized to sign on behalf of ${carrierName} and accept the terms above.</span></label>
        <button id="submitBtn" type="submit" ${disabled ? "disabled" : ""}>Sign &amp; Accept Rate Confirmation</button>
      </form>
      <div id="result"></div>
    </section>
  </main>
  <script>
    const form = document.getElementById('signForm');
    const result = document.getElementById('result');
    const btn = document.getElementById('submitBtn');
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      result.innerHTML = '';
      btn.disabled = true;
      btn.textContent = 'Signing…';
      try {
        const response = await fetch('/api/public/ratecon/sign', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: ${JSON.stringify(params.token)}, signerName: document.getElementById('signerName').value.trim() })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Failed to sign');
        result.innerHTML = '<div class="status success">Rate Confirmation signed. A signed copy has been emailed to you and the dispatcher.</div>' + (data.downloadUrl ? '<a class="download" href="' + data.downloadUrl + '" target="_blank" rel="noreferrer">Download Signed PDF</a>' : '');
        form.style.display = 'none';
      } catch (error) {
        result.innerHTML = '<div class="status error">' + error.message + '</div>';
        btn.disabled = false;
        btn.textContent = 'Sign & Accept Rate Confirmation';
      }
    });
  </script>
</body>
</html>`;

  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}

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
        const acceptsHtml = request.headers.get("accept")?.includes("text/html");
        if (acceptsHtml) return renderSignPage({ token, sig });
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
