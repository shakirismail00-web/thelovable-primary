import {
  Body, Button, Container, Head, Heading, Hr, Html, Link, Preview, Section, Text,
} from "@react-email/components";
import type { TemplateEntry } from "./registry";

const SITE_NAME = "Stellarship Logistics";

interface Props {
  recipientLabel?: string;
  loadNumber?: string;
  carrierName?: string;
  signerName?: string;
  signerIp?: string;
  signedAt?: string;
  origin?: string;
  destination?: string;
  rate?: string;
  downloadUrl?: string;
}

const SignedRateConfirmationEmail = ({
  recipientLabel,
  loadNumber,
  carrierName,
  signerName,
  signerIp,
  signedAt,
  origin,
  destination,
  rate,
  downloadUrl,
}: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>{`Signed Rate Confirmation — Load ${loadNumber ?? ""}`.trim()}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Rate Confirmation Signed</Heading>
        <Text style={text}>
          {recipientLabel ? `Hello ${recipientLabel},` : "Hello,"}
        </Text>
        <Text style={text}>
          Load <strong>{loadNumber}</strong> has been electronically signed and accepted
          by <strong>{carrierName}</strong>. A copy of the fully-executed PDF is attached
          via the secure link below for your records.
        </Text>

        <Section style={card}>
          <Row label="Load #" value={loadNumber} />
          <Row label="Lane" value={origin && destination ? `${origin} → ${destination}` : undefined} />
          <Row label="Agreed Rate" value={rate} highlight />
          <Row label="Signer" value={signerName} />
          <Row label="Signed At" value={signedAt} />
          <Row label="IP Address" value={signerIp} />
        </Section>

        {downloadUrl ? (
          <Section style={{ textAlign: "center", margin: "28px 0" }}>
            <Button style={btn} href={downloadUrl}>Download Signed PDF</Button>
            <Text style={small}>
              Or open the link directly:{" "}
              <Link href={downloadUrl} style={linkStyle}>{downloadUrl}</Link>
            </Text>
          </Section>
        ) : null}

        <Hr style={hr} />
        <Text style={footer}>
          This electronic signature is legally binding under the ESIGN Act (15 U.S.C. §7001) and UETA.
          {" "}{SITE_NAME} Dispatch
        </Text>
      </Container>
    </Body>
  </Html>
);

const Row = ({ label, value, highlight }: { label: string; value?: string; highlight?: boolean }) => (
  <table style={{ width: "100%", borderCollapse: "collapse" }}>
    <tbody>
      <tr>
        <td style={rowLabel}>{label}</td>
        <td style={highlight ? rowValueHighlight : rowValue}>{value || "—"}</td>
      </tr>
    </tbody>
  </table>
);

export const template = {
  component: SignedRateConfirmationEmail,
  subject: (data: Record<string, any>) =>
    `Signed Rate Confirmation — Load ${data?.loadNumber ?? ""}`.trim(),
  displayName: "Rate Confirmation Signed Copy",
  previewData: {
    recipientLabel: "Dispatch",
    loadNumber: "LD-1042",
    carrierName: "Acme Trucking",
    signerName: "John Smith",
    signerIp: "203.0.113.42",
    signedAt: "May 22, 2026 09:14 AM",
    origin: "Dallas, TX",
    destination: "Atlanta, GA",
    rate: "$2,450.00",
    downloadUrl: "https://example.com/ratecon-signed.pdf",
  },
} satisfies TemplateEntry;

const main = { backgroundColor: "#ffffff", fontFamily: "Arial, sans-serif" };
const container = { padding: "24px 28px", maxWidth: "600px" };
const h1 = { fontSize: "22px", fontWeight: "bold", color: "#0a7d3a", margin: "0 0 16px" };
const text = { fontSize: "14px", color: "#3b3b3f", lineHeight: "1.6", margin: "0 0 14px" };
const small = { fontSize: "12px", color: "#777", margin: "12px 0 0", wordBreak: "break-all" as const };
const card = { border: "1px solid #e6e6ea", borderRadius: "6px", padding: "8px 14px", margin: "12px 0" };
const rowLabel = { padding: "8px 0", color: "#6b6b70", fontSize: "12px", textTransform: "uppercase" as const, letterSpacing: "0.04em", width: "40%" };
const rowValue = { padding: "8px 0", color: "#0d0d0d", fontSize: "14px", fontWeight: 500 };
const rowValueHighlight = { ...rowValue, color: "#0a7d3a", fontWeight: 700, fontSize: "15px" };
const btn = { backgroundColor: "#0a7d3a", color: "#ffffff", padding: "12px 22px", borderRadius: "6px", textDecoration: "none", fontWeight: 600, fontSize: "14px" };
const linkStyle = { color: "#2563eb", textDecoration: "underline" };
const hr = { borderColor: "#e6e6ea", margin: "22px 0" };
const footer = { fontSize: "11px", color: "#999", margin: "18px 0 0", lineHeight: "1.5" };
