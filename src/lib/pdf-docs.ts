import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const COMPANY = {
  name: "Freight Flow Pro",
  address: "Logistics Operations Center",
  phone: "(555) 123-4567",
  email: "ops@freightflowpro.com",
  remit: {
    bankName: "First National Bank",
    accountName: "Freight Flow Pro LLC",
    accountNumber: "•••• 4821",
    routingNumber: "021000021",
    swift: "FNBAUS33",
    payableTo: "Freight Flow Pro LLC",
    mailTo: "PO Box 1842, Dallas, TX 75201",
  },
};

type LoadLike = {
  load_number: string;
  customer_name?: string | null;
  origin?: string | null;
  destination?: string | null;
  pickup_address?: string | null;
  delivery_address?: string | null;
  pickup_date?: string | null;
  delivery_date?: string | null;
  pickup_time?: string | null;
  delivery_time?: string | null;
  pickup_instructions?: string | null;
  delivery_instructions?: string | null;
  commodity?: string | null;
  weight_lbs?: number | string | null;
  piece_count?: number | null;
  pallet_count?: number | null;
  total_miles?: number | string | null;
  truck_type?: string | null;
  gross_revenue?: number | string | null;
  detention?: number | string | null;
  lumper_fee?: number | string | null;
  layover?: number | string | null;
  notes?: string | null;
  driver_instructions?: string | null;
  receiver_company?: string | null;
  receiver_contact?: string | null;
  receiver_phone?: string | null;
  hazmat?: boolean | null;
  hazmat_class?: string | null;
  special_handling?: string | null;
  carriers?: { name?: string | null; mc_number?: string | null; contact_phone?: string | null } | null;
  shippers?: { name?: string | null; mc_number?: string | null } | null;
  drivers?: { name?: string | null; phone?: string | null; truck_number?: string | null; trailer_number?: string | null } | null;
};

const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleString() : "—");
const fmtMoney = (n?: number | string | null) =>
  `$${Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const txt = (v: unknown) => (v == null || v === "" ? "—" : String(v));

function header(doc: jsPDF, title: string, subtitle: string) {
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 28, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(COMPANY.name, 14, 14);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`${COMPANY.address}  ·  ${COMPANY.phone}  ·  ${COMPANY.email}`, 14, 21);
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text(title, 196, 14, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(subtitle, 196, 21, { align: "right" });
  doc.setTextColor(0, 0, 0);
}

function footer(doc: jsPDF) {
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(120);
    doc.text(
      `Generated ${new Date().toLocaleString()}  ·  ${COMPANY.name}  ·  Page ${i} of ${pageCount}`,
      105,
      290,
      { align: "center" },
    );
  }
}

function signatureBlocks(doc: jsPDF, startY: number, labels: string[]) {
  const colWidth = (196 - 14 - (labels.length - 1) * 8) / labels.length;
  labels.forEach((label, idx) => {
    const x = 14 + idx * (colWidth + 8);
    doc.setDrawColor(150);
    doc.line(x, startY + 18, x + colWidth, startY + 18);
    doc.setFontSize(9);
    doc.setTextColor(80);
    doc.text(label, x, startY + 24);
    doc.line(x, startY + 36, x + colWidth, startY + 36);
    doc.text("Date", x, startY + 42);
  });
}

export interface RateConSignature {
  id: string;
  name: string;
  ip: string;
  userAgent?: string;
  signedAt: string;
  timezone?: string;
}

export function generateRateCon(load: LoadLike, dispatcherName: string, signature?: RateConSignature): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  header(doc, "RATE CONFIRMATION", `Load #${load.load_number}`);

  let y = 36;
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text("Carrier", 14, y);
  doc.text("Broker / Dispatcher", 110, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(
    [
      `Name: ${txt(load.carriers?.name)}`,
      `MC #: ${txt(load.carriers?.mc_number)}`,
      `Phone: ${txt(load.carriers?.contact_phone)}`,
    ],
    14,
    y + 5,
  );
  doc.text(
    [
      `Company: ${COMPANY.name}`,
      `Dispatcher: ${dispatcherName}`,
      `Phone: ${COMPANY.phone}`,
    ],
    110,
    y + 5,
  );

  y += 26;
  autoTable(doc, {
    startY: y,
    theme: "grid",
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    head: [["Pickup", "Delivery"]],
    body: [
      [
        `${txt(load.pickup_address || load.origin)}\n${fmtDate(load.pickup_time || load.pickup_date)}\n${txt(load.pickup_instructions)}`,
        `${txt(load.delivery_address || load.destination)}\n${fmtDate(load.delivery_time || load.delivery_date)}\nReceiver: ${txt(load.receiver_company)}\n${txt(load.delivery_instructions)}`,
      ],
    ],
    styles: { fontSize: 9, cellPadding: 3, valign: "top" },
  });

  // @ts-expect-error autotable extends doc
  y = doc.lastAutoTable.finalY + 4;
  autoTable(doc, {
    startY: y,
    theme: "grid",
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    head: [["Commodity", "Weight", "Equipment", "Miles", "Pieces", "Pallets"]],
    body: [[
      txt(load.commodity),
      load.weight_lbs ? `${Number(load.weight_lbs).toLocaleString()} lbs` : "—",
      txt(load.truck_type?.replace(/_/g, " ")),
      load.total_miles ? `${Number(load.total_miles).toLocaleString()} mi` : "—",
      txt(load.piece_count),
      txt(load.pallet_count),
    ]],
    styles: { fontSize: 9, cellPadding: 3 },
  });

  // @ts-expect-error autotable extends doc
  y = doc.lastAutoTable.finalY + 4;
  const lineHaul = Number(load.gross_revenue || 0);
  const det = Number(load.detention || 0);
  const lump = Number(load.lumper_fee || 0);
  const lay = Number(load.layover || 0);
  const total = lineHaul + det + lump + lay;
  autoTable(doc, {
    startY: y,
    theme: "grid",
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    head: [["Charge", "Amount"]],
    body: [
      ["Line Haul (Agreed Rate)", fmtMoney(lineHaul)],
      ["Detention", fmtMoney(det)],
      ["Lumper", fmtMoney(lump)],
      ["Layover", fmtMoney(lay)],
      [{ content: "TOTAL", styles: { fontStyle: "bold" } }, { content: fmtMoney(total), styles: { fontStyle: "bold" } }],
    ],
    columnStyles: { 1: { halign: "right" } },
    styles: { fontSize: 9, cellPadding: 3 },
  });

  // @ts-expect-error autotable extends doc
  y = doc.lastAutoTable.finalY + 6;
  if (load.notes || load.driver_instructions) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text("Notes & Instructions", 14, y);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    const notes = [load.notes, load.driver_instructions].filter(Boolean).join("\n\n");
    const lines = doc.splitTextToSize(notes, 182);
    doc.text(lines, 14, y + 5);
    y += 5 + lines.length * 4;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("Acceptance & Signatures", 14, y + 8);

  if (signature) {
    const sy = y + 14;
    doc.setDrawColor(10, 125, 58);
    doc.setFillColor(232, 247, 238);
    doc.roundedRect(14, sy, 182, 36, 2, 2, "FD");
    doc.setTextColor(10, 125, 58);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text("ELECTRONICALLY SIGNED & ACCEPTED BY CARRIER", 18, sy + 6);
    doc.setTextColor(20);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    const sigLines = [
      `Signer Name:  ${signature.name}`,
      `Carrier:      ${txt(load.carriers?.name)}${load.carriers?.mc_number ? `  (MC# ${load.carriers.mc_number})` : ""}`,
      `Signed At:    ${new Date(signature.signedAt).toLocaleString()} (${signature.timezone || "UTC"})`,
      `IP Address:   ${signature.ip}`,
      `User Agent:   ${(signature.userAgent || "").slice(0, 90)}`,
      `Signature ID: ${signature.id}`,
    ];
    doc.text(sigLines, 18, sy + 12);
    doc.setFontSize(7);
    doc.setTextColor(100);
    doc.text(
      "This electronic signature is legally binding under the ESIGN Act (15 U.S.C. \u00a77001) and UETA.",
      18, sy + 33,
    );
    doc.setTextColor(0);
  } else {
    signatureBlocks(doc, y + 8, ["Carrier Signature", "Broker Signature"]);
  }

  footer(doc);
  return doc;
}

export interface RateConSignature {
  id: string;
  name: string;
  ip: string;
  userAgent?: string;
  signedAt: string;
  timezone?: string;
}

export function generateBOL(load: LoadLike): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  header(doc, "BILL OF LADING", `Load #${load.load_number}`);

  let y = 36;
  autoTable(doc, {
    startY: y,
    theme: "grid",
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    head: [["Shipper (From)", "Consignee / Receiver (To)"]],
    body: [[
      `${txt(load.shippers?.name || load.customer_name)}\nMC #: ${txt(load.shippers?.mc_number)}\n${txt(load.pickup_address || load.origin)}\n${fmtDate(load.pickup_time || load.pickup_date)}`,
      `${txt(load.receiver_company)}\nContact: ${txt(load.receiver_contact)}\nPhone: ${txt(load.receiver_phone)}\n${txt(load.delivery_address || load.destination)}\n${fmtDate(load.delivery_time || load.delivery_date)}`,
    ]],
    styles: { fontSize: 9, cellPadding: 3, valign: "top" },
  });

  // @ts-expect-error autotable extends doc
  y = doc.lastAutoTable.finalY + 4;
  autoTable(doc, {
    startY: y,
    theme: "grid",
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    head: [["Carrier", "Driver", "Equipment"]],
    body: [[
      `${txt(load.carriers?.name)}\nMC #: ${txt(load.carriers?.mc_number)}\nPhone: ${txt(load.carriers?.contact_phone)}`,
      `${txt(load.drivers?.name)}\nPhone: ${txt(load.drivers?.phone)}`,
      `Truck #: ${txt(load.drivers?.truck_number)}\nTrailer #: ${txt(load.drivers?.trailer_number)}\nType: ${txt(load.truck_type?.replace(/_/g, " "))}`,
    ]],
    styles: { fontSize: 9, cellPadding: 3, valign: "top" },
  });

  // @ts-expect-error autotable extends doc
  y = doc.lastAutoTable.finalY + 4;
  autoTable(doc, {
    startY: y,
    theme: "grid",
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    head: [["Reference #", "Commodity", "Weight", "Pieces", "Pallets", "Hazmat"]],
    body: [[
      txt(load.load_number),
      txt(load.commodity),
      load.weight_lbs ? `${Number(load.weight_lbs).toLocaleString()} lbs` : "—",
      txt(load.piece_count),
      txt(load.pallet_count),
      load.hazmat ? txt(load.hazmat_class || "Yes") : "No",
    ]],
    styles: { fontSize: 9, cellPadding: 3 },
  });

  // @ts-expect-error autotable extends doc
  y = doc.lastAutoTable.finalY + 6;
  const special = [load.special_handling, load.driver_instructions, load.pickup_instructions, load.delivery_instructions]
    .filter(Boolean).join("\n");
  if (special) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text("Special Instructions", 14, y);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    const lines = doc.splitTextToSize(special, 182);
    doc.text(lines, 14, y + 5);
    y += 5 + lines.length * 4;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("Signatures", 14, y + 8);
  signatureBlocks(doc, y + 8, ["Shipper", "Driver", "Receiver"]);

  footer(doc);
  return doc;
}

export interface InvoiceMeta {
  invoiceNumber: string;
  invoiceDate: Date;
  dueDate: Date;
  paymentTerms: string; // e.g. "Net 30"
}

export function generateInvoice(load: LoadLike, meta: InvoiceMeta): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  header(doc, "INVOICE", `# ${meta.invoiceNumber}`);

  let y = 36;
  // Bill To / Invoice meta
  autoTable(doc, {
    startY: y,
    theme: "grid",
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    head: [["Bill To", "Invoice Details"]],
    body: [[
      `${txt(load.shippers?.name || load.customer_name)}\nMC #: ${txt(load.shippers?.mc_number)}\nAttn: Accounts Payable`,
      `Invoice #: ${meta.invoiceNumber}\nInvoice Date: ${meta.invoiceDate.toLocaleDateString()}\nDue Date: ${meta.dueDate.toLocaleDateString()}\nTerms: ${meta.paymentTerms}\nLoad Ref #: ${txt(load.load_number)}`,
    ]],
    styles: { fontSize: 9, cellPadding: 3, valign: "top" },
  });

  // @ts-expect-error autotable extends doc
  y = doc.lastAutoTable.finalY + 4;
  autoTable(doc, {
    startY: y,
    theme: "grid",
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    head: [["Service Summary"]],
    body: [[
      `Origin: ${txt(load.pickup_address || load.origin)}\nPickup: ${fmtDate(load.pickup_time || load.pickup_date)}\n` +
      `Destination: ${txt(load.delivery_address || load.destination)}\nDelivery: ${fmtDate(load.delivery_time || load.delivery_date)}\n` +
      `Commodity: ${txt(load.commodity)}   Equipment: ${txt(load.truck_type?.replace(/_/g, " "))}   Miles: ${load.total_miles ? Number(load.total_miles).toLocaleString() : "—"}\n` +
      `Carrier: ${txt(load.carriers?.name)}`,
    ]],
    styles: { fontSize: 9, cellPadding: 3, valign: "top" },
  });

  // Charges (customer-facing only — no profit/factoring/quick pay)
  // @ts-expect-error autotable extends doc
  y = doc.lastAutoTable.finalY + 4;
  const lineHaul = Number(load.gross_revenue || 0);
  const det = Number(load.detention || 0);
  const lump = Number(load.lumper_fee || 0);
  const lay = Number(load.layover || 0);
  const total = lineHaul + det + lump + lay;
  autoTable(doc, {
    startY: y,
    theme: "grid",
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    head: [["Description", "Amount"]],
    body: [
      ["Line Haul / Freight Charges", fmtMoney(lineHaul)],
      ...(det > 0 ? [["Detention", fmtMoney(det)]] : []),
      ...(lump > 0 ? [["Lumper", fmtMoney(lump)]] : []),
      ...(lay > 0 ? [["Layover", fmtMoney(lay)]] : []),
      [
        { content: "TOTAL AMOUNT DUE", styles: { fontStyle: "bold", fillColor: [241, 245, 249] } },
        { content: fmtMoney(total), styles: { fontStyle: "bold", halign: "right", fillColor: [241, 245, 249] } },
      ],
    ],
    columnStyles: { 1: { halign: "right", cellWidth: 50 } },
    styles: { fontSize: 9, cellPadding: 3 },
  });

  // Payment instructions
  // @ts-expect-error autotable extends doc
  y = doc.lastAutoTable.finalY + 6;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("Payment Instructions", 14, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const r = COMPANY.remit;
  const payLines = [
    `Make payable to: ${r.payableTo}`,
    `Bank: ${r.bankName}    Account: ${r.accountNumber}    Routing: ${r.routingNumber}    SWIFT: ${r.swift}`,
    `Mail check to: ${r.mailTo}`,
    `Remit reference: Invoice ${meta.invoiceNumber} / Load ${load.load_number}`,
  ];
  doc.text(payLines, 14, y + 5);
  y += 5 + payLines.length * 4 + 3;

  doc.setFont("helvetica", "bold");
  doc.text("Terms & Conditions", 14, y);
  doc.setFont("helvetica", "normal");
  const terms = doc.splitTextToSize(
    `Payment due within ${meta.paymentTerms.replace(/^net\s*/i, "")} days of invoice date. ` +
    `A 1.5% monthly service charge will be applied to past-due balances. ` +
    `All disputes must be reported within 7 days of invoice receipt. ` +
    `Please reference the invoice number on all payments.`,
    182,
  );
  doc.text(terms, 14, y + 5);

  footer(doc);
  return doc;
}

export function generateInvoiceNumber(loadNumber: string): string {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const rand = Math.floor(Math.random() * 900 + 100);
  return `INV-${ymd}-${loadNumber}-${rand}`;
}
