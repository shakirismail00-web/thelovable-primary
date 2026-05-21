import {
  Body, Button, Container, Head, Heading, Hr, Html, Img, Link, Preview, Section, Text,
} from "@react-email/components";
import type { TemplateEntry } from "./registry";

const SITE_NAME = "Stellarship Logistics";
const SUPPORT_EMAIL = "support@stellarship.com";
const LOGO_URL = "https://kjrtwvylfnsmwyycjipp.supabase.co/storage/v1/object/public/brand-assets/stellarship-logo-v1.png";

interface RateConfirmationEmailProps {
  carrierName?: string;
  loadNumber?: string;
  origin?: string;
  destination?: string;
  pickupDate?: string;
  deliveryDate?: string;
  rate?: string;
  equipment?: string;
  commodity?: string;
  weight?: string;
  dispatcherName?: string;
  message?: string;
  downloadUrl?: string;
  signUrl?: string;
}

const RateConfirmationEmail = ({
  carrierName,
  loadNumber,
  origin,
  destination,
  pickupDate,
  deliveryDate,
  rate,
  equipment,
  commodity,
  weight,
  dispatcherName,
  message,
  downloadUrl,
  signUrl,
}: RateConfirmationEmailProps) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>{`Rate Confirmation — Load ${loadNumber ?? ""}`.trim()}</Preview>
    <Body style={main}>
      <Container style={outer}>
        {/* Brand header */}
        <Section style={brandHeader}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <tbody>
              <tr>
                <td style={{ verticalAlign: "middle" }}>
                  <table style={{ borderCollapse: "collapse" }}>
                    <tbody>
                      <tr>
                        <td style={logoBox}>
                          <Img src={LOGO_URL} alt="Stellarship Logistics" width="32" height="32" style={{ display: "block", border: 0 }} />
                        </td>
                        <td style={{ paddingLeft: 12, verticalAlign: "middle" }}>
                          <div style={brandName}>{SITE_NAME}</div>
                          <div style={brandTag}>Transportation Management</div>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </td>
                <td style={{ textAlign: "right", verticalAlign: "middle" }}>
                  <span style={badge}>Rate Confirmation</span>
                </td>
              </tr>
            </tbody>
          </table>
        </Section>

        {/* Card */}
        <Section style={card}>
          <Text style={subtitle}>
            {SITE_NAME} has sent you this rate confirmation.
          </Text>
          <Heading style={h1}>Load Rate Confirmation</Heading>
          <Text style={intro}>
            {carrierName ? `Hello ${carrierName} team — please ` : "Please "}
            review and sign the rate confirmation for the shipment detailed below.
          </Text>

          {/* Alert banner */}
          <Section style={alertBox}>
            <table style={{ borderCollapse: "collapse", width: "100%" }}>
              <tbody>
                <tr>
                  <td style={alertIcon}>✓</td>
                  <td style={{ paddingLeft: 12 }}>
                    <Text style={alertTitle}>Action required</Text>
                    <Text style={alertText}>
                      Driver must check in <strong>30 minutes before pickup</strong>.
                    </Text>
                    <Text style={alertText}>
                      Please review, sign, and return the signed rate confirmation ASAP.
                    </Text>
                    {message ? (
                      <Text style={{ ...alertText, marginTop: 8, fontStyle: "italic" }}>
                        “{message}”
                      </Text>
                    ) : null}
                  </td>
                </tr>
              </tbody>
            </table>
          </Section>

          {/* Route summary */}
          <Section style={routeBox}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <tbody>
                <tr>
                  <td style={routeCol}>
                    <div style={routeLabel}>📍 Origin</div>
                    <div style={routeValue}>{origin || "—"}</div>
                    <div style={routeSub}>{pickupDate || "—"}</div>
                  </td>
                  <td style={routeArrow}>→</td>
                  <td style={routeCol}>
                    <div style={routeLabel}>🏁 Destination</div>
                    <div style={routeValue}>{destination || "—"}</div>
                    <div style={routeSub}>{deliveryDate || "—"}</div>
                  </td>
                </tr>
              </tbody>
            </table>
          </Section>

          {/* Detail grid */}
          <Section style={detailGrid}>
            <DetailRow label="Load Number" value={loadNumber} icon="🆔" />
            <DetailRow label="Equipment" value={equipment} icon="🚛" />
            <DetailRow label="Commodity" value={commodity} icon="📦" />
            <DetailRow label="Weight" value={weight} icon="⚖️" />
          </Section>

          {/* Rate highlight */}
          <Section style={ratePanel}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <tbody>
                <tr>
                  <td>
                    <div style={rateLabel}>AGREED RATE</div>
                    <div style={rateValue}>{rate || "—"}</div>
                  </td>
                  <td style={{ textAlign: "right", verticalAlign: "middle" }}>
                    <span style={ratePill}>Confirmed</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </Section>

          {/* CTA */}
          {signUrl ? (
            <Section style={{ textAlign: "center", margin: "28px 0 8px" }}>
              <Button style={signBtn} href={signUrl}>
                Sign &amp; Accept Rate Confirmation
              </Button>
              <Text style={small}>
                Type your name to electronically sign. Your IP address and timestamp
                will be recorded for legal binding under the ESIGN Act.
              </Text>
            </Section>
          ) : null}

          {downloadUrl ? (
            <Section style={{ textAlign: "center", margin: "4px 0 16px" }}>
              <Link href={downloadUrl} style={secondaryLink}>
                ⬇ Download Rate Confirmation PDF
              </Link>
            </Section>
          ) : null}

          <Hr style={hr} />
          <Text style={signoff}>
            Reply to this email if you have any questions.
          </Text>
          <Text style={dispatchLine}>
            {dispatcherName ? `${dispatcherName} · ` : ""}{SITE_NAME} Dispatch
          </Text>
        </Section>

        {/* Footer */}
        <Section style={footerWrap}>
          <Text style={footerBrand}>{SITE_NAME}</Text>
          <Text style={footerLine}>
            Need help? Email{" "}
            <Link href={`mailto:${SUPPORT_EMAIL}`} style={footerLink}>
              {SUPPORT_EMAIL}
            </Link>
          </Text>
          <Text style={footerSmall}>
            This message and any attachments are confidential and intended solely
            for the addressed recipient. If you received this in error, please
            notify the sender and delete the message.
          </Text>
          <Text style={footerSocial}>
            <Link href="#" style={footerLink}>LinkedIn</Link>
            {"  ·  "}
            <Link href="#" style={footerLink}>Twitter</Link>
            {"  ·  "}
            <Link href="#" style={footerLink}>Web</Link>
          </Text>
        </Section>
      </Container>
    </Body>
  </Html>
);

const DetailRow = ({ label, value, icon }: { label: string; value?: string; icon?: string }) => (
  <table style={{ width: "100%", borderCollapse: "collapse" }}>
    <tbody>
      <tr>
        <td style={detailLabelCell}>
          <span style={{ marginRight: 8 }}>{icon}</span>{label}
        </td>
        <td style={detailValueCell}>{value || "—"}</td>
      </tr>
    </tbody>
  </table>
);

export const template = {
  component: RateConfirmationEmail,
  subject: (data: Record<string, any>) =>
    `Rate Confirmation — Load ${data?.loadNumber ?? ""}`.trim(),
  displayName: "Rate Confirmation to Carrier",
  previewData: {
    carrierName: "Acme Trucking",
    loadNumber: "LD-175327",
    origin: "Dallas, TX",
    destination: "Atlanta, GA",
    pickupDate: "May 22, 2026 · 08:00 AM",
    deliveryDate: "May 24, 2026 · 02:00 PM",
    rate: "$2,450.00",
    equipment: "53' Dry Van",
    commodity: "General freight",
    weight: "42,000 lbs",
    dispatcherName: "Jane Doe",
    message: "Please sign and return today.",
    downloadUrl: "https://example.com/ratecon.pdf",
    signUrl: "https://example.com/sign",
  },
} satisfies TemplateEntry;

/* ===== Styles ===== */
const GREEN = "#f5a623";
const GREEN_DARK = "#b8770f";
const GREEN_SOFT = "#fdf3e0";
const GREEN_BORDER = "#f1d9a8";
const INK = "#0d0d0d";
const TEXT = "#3b3b3f";
const MUTED = "#6b6b70";
const LINE = "#ececef";
const BG = "#f5f5f4";

const main = { backgroundColor: BG, fontFamily: "-apple-system, 'Segoe UI', Roboto, Arial, sans-serif", padding: "24px 0" };
const outer = { maxWidth: "880px", width: "100%", margin: "0 auto", padding: "0 16px" };

const brandHeader = {
  backgroundColor: "#ffffff",
  borderRadius: "14px 14px 0 0",
  padding: "20px 24px",
  borderBottom: `3px solid ${GREEN}`,
};
const logoBox = {
  width: 44, height: 44,
  backgroundColor: GREEN_SOFT,
  border: `1px solid ${GREEN_BORDER}`,
  borderRadius: 10,
  textAlign: "center" as const,
  verticalAlign: "middle" as const,
  fontSize: 22,
  lineHeight: "44px",
};
const brandName = { fontSize: 16, fontWeight: 700, color: INK, letterSpacing: "-0.01em" };
const brandTag = { fontSize: 11, color: MUTED, textTransform: "uppercase" as const, letterSpacing: "0.12em", marginTop: 2 };
const badge = {
  display: "inline-block",
  backgroundColor: GREEN_SOFT,
  color: GREEN_DARK,
  border: `1px solid ${GREEN_BORDER}`,
  borderRadius: 999,
  padding: "6px 12px",
  fontSize: 11,
  fontWeight: 600,
  letterSpacing: "0.06em",
  textTransform: "uppercase" as const,
};

const card = {
  backgroundColor: "#ffffff",
  borderRadius: "0 0 14px 14px",
  padding: "28px 28px 24px",
  boxShadow: "0 6px 24px rgba(13,13,13,0.04)",
};

const subtitle = { fontSize: 12, color: MUTED, margin: "0 0 6px", textTransform: "uppercase" as const, letterSpacing: "0.1em" };
const h1 = { fontSize: 26, fontWeight: 700, color: INK, margin: "0 0 10px", letterSpacing: "-0.02em" };
const intro = { fontSize: 14, color: TEXT, lineHeight: "1.6", margin: "0 0 20px" };

const alertBox = {
  backgroundColor: GREEN_SOFT,
  border: `1px solid ${GREEN_BORDER}`,
  borderLeft: `4px solid ${GREEN}`,
  borderRadius: 10,
  padding: "14px 16px",
  margin: "0 0 22px",
};
const alertIcon = {
  width: 28, height: 28,
  backgroundColor: GREEN,
  color: "#ffffff",
  borderRadius: 999,
  textAlign: "center" as const,
  verticalAlign: "top" as const,
  fontSize: 14,
  fontWeight: 700,
  lineHeight: "28px",
};
const alertTitle = { fontSize: 13, fontWeight: 700, color: GREEN_DARK, margin: "0 0 4px", textTransform: "uppercase" as const, letterSpacing: "0.06em" };
const alertText = { fontSize: 13, color: "#3a2a14", margin: "2px 0", lineHeight: "1.5" };

const routeBox = {
  backgroundColor: "#fafbfa",
  border: `1px solid ${LINE}`,
  borderRadius: 12,
  padding: "16px 18px",
  margin: "0 0 18px",
};
const routeCol = { width: "44%", verticalAlign: "top" as const };
const routeArrow = { width: "12%", textAlign: "center" as const, color: GREEN, fontSize: 22, fontWeight: 700, verticalAlign: "middle" as const };
const routeLabel = { fontSize: 11, color: MUTED, textTransform: "uppercase" as const, letterSpacing: "0.1em", marginBottom: 4 };
const routeValue = { fontSize: 15, color: INK, fontWeight: 600, marginBottom: 2 };
const routeSub = { fontSize: 12, color: MUTED };

const detailGrid = {
  border: `1px solid ${LINE}`,
  borderRadius: 12,
  padding: "4px 16px",
  margin: "0 0 18px",
};
const detailLabelCell = { padding: "12px 0", borderBottom: `1px solid ${LINE}`, color: MUTED, fontSize: 13, width: "45%" };
const detailValueCell = { padding: "12px 0", borderBottom: `1px solid ${LINE}`, color: INK, fontSize: 14, fontWeight: 600, textAlign: "right" as const };

const ratePanel = {
  background: `linear-gradient(135deg, ${GREEN_SOFT} 0%, #ffffff 100%)`,
  border: `1px solid ${GREEN_BORDER}`,
  borderRadius: 12,
  padding: "18px 20px",
  margin: "0 0 24px",
};
const rateLabel = { fontSize: 11, color: GREEN_DARK, fontWeight: 700, letterSpacing: "0.12em" };
const rateValue = { fontSize: 30, color: GREEN_DARK, fontWeight: 800, letterSpacing: "-0.02em", marginTop: 4 };
const ratePill = {
  display: "inline-block",
  backgroundColor: GREEN,
  color: "#ffffff",
  borderRadius: 999,
  padding: "6px 12px",
  fontSize: 11,
  fontWeight: 700,
  textTransform: "uppercase" as const,
  letterSpacing: "0.08em",
};

const signBtn = {
  backgroundColor: GREEN,
  backgroundImage: `linear-gradient(180deg, ${GREEN} 0%, ${GREEN_DARK} 100%)`,
  color: "#ffffff",
  padding: "16px 32px",
  borderRadius: 10,
  textDecoration: "none",
  fontWeight: 700,
  fontSize: 15,
  letterSpacing: "0.01em",
  boxShadow: "0 6px 18px rgba(245,166,35,0.32)",
  display: "inline-block",
};
const secondaryLink = { color: GREEN_DARK, fontSize: 13, fontWeight: 600, textDecoration: "none" };
const small = { fontSize: 11, color: MUTED, margin: "12px 0 0", lineHeight: "1.5" };

const hr = { borderColor: LINE, margin: "20px 0 14px" };
const signoff = { fontSize: 13, color: TEXT, margin: "0 0 6px" };
const dispatchLine = { fontSize: 12, color: MUTED, margin: 0 };

const footerWrap = { padding: "20px 12px 8px", textAlign: "center" as const };
const footerBrand = { fontSize: 13, fontWeight: 700, color: INK, margin: "0 0 4px" };
const footerLine = { fontSize: 12, color: MUTED, margin: "0 0 10px" };
const footerLink = { color: GREEN_DARK, textDecoration: "none", fontWeight: 600 };
const footerSmall = { fontSize: 11, color: "#9a9aa0", lineHeight: "1.5", margin: "0 0 10px" };
const footerSocial = { fontSize: 12, color: MUTED, margin: 0 };
