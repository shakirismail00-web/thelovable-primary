import {
  Body, Button, Container, Head, Heading, Hr, Html, Link, Preview, Section, Text,
} from "@react-email/components";
import type { TemplateEntry } from "./registry";

const SITE_NAME = "Stellarship Logistics";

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
      <Container style={container}>
        <Heading style={h1}>Rate Confirmation</Heading>
        <Text style={text}>
          {carrierName ? `Hello ${carrierName} team,` : "Hello,"}
        </Text>
        <Text style={text}>
          Please find attached the rate confirmation for the load detailed below.
          Review, sign, and return at your earliest convenience to confirm acceptance.
        </Text>

        {message ? (
          <Section style={messageBox}>
            <Text style={messageText}>{message}</Text>
          </Section>
        ) : null}

        <Section style={card}>
          <Row label="Load #" value={loadNumber} />
          <Row label="Origin" value={origin} />
          <Row label="Destination" value={destination} />
          <Row label="Pickup" value={pickupDate} />
          <Row label="Delivery" value={deliveryDate} />
          <Row label="Equipment" value={equipment} />
          <Row label="Commodity" value={commodity} />
          <Row label="Weight" value={weight} />
          <Row label="Agreed Rate" value={rate} highlight />
        </Section>

        {signUrl ? (
          <Section style={{ textAlign: "center", margin: "28px 0 12px" }}>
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
          <Section style={{ textAlign: "center", margin: "8px 0 28px" }}>
            <Button style={btn} href={downloadUrl}>
              Download Rate Confirmation PDF
            </Button>
            <Text style={small}>
              Or open the link directly:{" "}
              <Link href={downloadUrl} style={linkStyle}>{downloadUrl}</Link>
            </Text>
          </Section>
        ) : null}

        <Hr style={hr} />
        <Text style={text}>
          Sign and return the attached document to confirm this load. Reply to this
          email if you have any questions.
        </Text>
        <Text style={footer}>
          {dispatcherName ? `${dispatcherName} · ` : ""}{SITE_NAME} Dispatch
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
  component: RateConfirmationEmail,
  subject: (data: Record<string, any>) =>
    `Rate Confirmation — Load ${data?.loadNumber ?? ""}`.trim(),
  displayName: "Rate Confirmation to Carrier",
  previewData: {
    carrierName: "Acme Trucking",
    loadNumber: "LD-1042",
    origin: "Dallas, TX",
    destination: "Atlanta, GA",
    pickupDate: "May 22, 2026 08:00",
    deliveryDate: "May 24, 2026 14:00",
    rate: "$2,450.00",
    equipment: "53' Dry Van",
    commodity: "General freight",
    weight: "42,000 lbs",
    dispatcherName: "Jane Doe",
    message: "Please sign and return today. Driver must check in 30 min before pickup.",
    downloadUrl: "https://example.com/ratecon.pdf",
  },
} satisfies TemplateEntry;

const main = { backgroundColor: "#ffffff", fontFamily: "Arial, sans-serif" };
const container = { padding: "24px 28px", maxWidth: "600px" };
const h1 = { fontSize: "22px", fontWeight: "bold", color: "#0d0d0d", margin: "0 0 16px" };
const text = { fontSize: "14px", color: "#3b3b3f", lineHeight: "1.6", margin: "0 0 14px" };
const small = { fontSize: "12px", color: "#777", margin: "12px 0 0", wordBreak: "break-all" as const };
const messageBox = { backgroundColor: "#fff8e1", padding: "12px 14px", borderLeft: "3px solid #f5a623", margin: "12px 0 18px" };
const messageText = { fontSize: "13px", color: "#5a4500", margin: 0, lineHeight: "1.5", whiteSpace: "pre-wrap" as const };
const card = { border: "1px solid #e6e6ea", borderRadius: "6px", padding: "8px 14px", margin: "12px 0" };
const rowLabel = { padding: "8px 0", color: "#6b6b70", fontSize: "12px", textTransform: "uppercase" as const, letterSpacing: "0.04em", width: "40%" };
const rowValue = { padding: "8px 0", color: "#0d0d0d", fontSize: "14px", fontWeight: 500 };
const rowValueHighlight = { ...rowValue, color: "#0a7d3a", fontWeight: 700, fontSize: "15px" };
const btn = { backgroundColor: "#0d0d0d", color: "#ffffff", padding: "12px 22px", borderRadius: "6px", textDecoration: "none", fontWeight: 600, fontSize: "14px" };
const signBtn = { backgroundColor: "#0a7d3a", color: "#ffffff", padding: "14px 26px", borderRadius: "6px", textDecoration: "none", fontWeight: 700, fontSize: "15px" };
const linkStyle = { color: "#2563eb", textDecoration: "underline" };
const hr = { borderColor: "#e6e6ea", margin: "22px 0" };
const footer = { fontSize: "12px", color: "#999", margin: "18px 0 0" };
