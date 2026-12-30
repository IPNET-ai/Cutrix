import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { Invoice } from "@/generated/prisma/client";
import { day, money, qty } from "./format";
import type { InvoiceLine } from "./services/invoices";

// The built-in PDF fonts have no glyph for the narrow spaces French formatting uses.
const t = (s: string) => s.replace(/[\u202f\u00a0]/g, " ");

const s = StyleSheet.create({
  page: { padding: 40, paddingBottom: 70, fontSize: 9, fontFamily: "Helvetica", color: "#0f172a" },
  row: { flexDirection: "row", justifyContent: "space-between" },
  bold: { fontFamily: "Helvetica-Bold" },
  title: { fontSize: 18, fontFamily: "Helvetica-Bold", color: "#3730a3", marginBottom: 6 },
  box: { border: "1pt solid #cbd5e1", borderRadius: 4, padding: 8, width: "48%" },
  tr: { flexDirection: "row", borderBottom: "0.5pt solid #e2e8f0", paddingVertical: 5 },
  th: { flexDirection: "row", backgroundColor: "#eef2ff", paddingVertical: 6, fontFamily: "Helvetica-Bold" },
  name: { width: "46%", paddingHorizontal: 4 },
  num: { width: "13.5%", textAlign: "right", paddingHorizontal: 4 },
  footer: { position: "absolute", bottom: 30, left: 40, right: 40, fontSize: 8, color: "#64748b", textAlign: "center" },
});

type Seller = { companyName: string; address: string; city: string; phone: string; email: string; taxId: string; tradeRegister: string; bankAccount: string; currency: string; invoiceFooter: string };
type Buyer = { name: string; address: string; city: string; phone: string; email: string; taxId: string };

export function InvoicePdf({ invoice, originalNumber }: { invoice: Invoice; originalNumber?: string }) {
  const seller = invoice.seller as Seller;
  const buyer = invoice.buyer as Buyer;
  const lines = invoice.lines as InvoiceLine[];
  const credit = invoice.type === "CREDIT_NOTE";
  const vat = new Map<string, number>();
  for (const l of lines) {
    const amount = Math.round(Number(l.totalHT) * Number(l.vatRate) + 1e-6) / 100;
    vat.set(l.vatRate, (vat.get(l.vatRate) ?? 0) + (credit ? -amount : amount));
  }
  const info = (...parts: string[]) => parts.filter(Boolean).map((p) => <Text key={p}>{p}</Text>);
  const total = (label: string, value: string, bold = false) => (
    <View key={label} style={[s.row, { paddingVertical: 2 }]}>
      <Text style={bold ? s.bold : {}}>{label}</Text>
      <Text style={bold ? s.bold : {}}>{t(value)}</Text>
    </View>
  );
  return (
    <Document title={invoice.number} author={seller.companyName}>
      <Page size="A4" style={s.page}>
        <View style={[s.row, { marginBottom: 20 }]}>
          <View style={{ width: "55%" }}>
            <Text style={[s.bold, { fontSize: 14, marginBottom: 4 }]}>{seller.companyName}</Text>
            {info(seller.address, seller.city, seller.phone, seller.email, seller.taxId && `ICE : ${seller.taxId}`, seller.tradeRegister && `RC : ${seller.tradeRegister}`)}
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={s.title}>{credit ? "AVOIR" : "FACTURE"}</Text>
            <Text style={s.bold}>{invoice.number}</Text>
            <Text>Date : {day(invoice.date)}</Text>
            <Text>{credit ? `Annule la facture ${originalNumber}` : `Échéance : ${day(invoice.dueDate)}`}</Text>
          </View>
        </View>
        <View style={[s.row, { justifyContent: "flex-end", marginBottom: 20 }]}>
          <View style={s.box}>
            <Text style={{ color: "#64748b", marginBottom: 3 }}>Client</Text>
            <Text style={s.bold}>{buyer.name}</Text>
            {info(buyer.address, buyer.city, buyer.taxId && `ICE : ${buyer.taxId}`)}
          </View>
        </View>
        <View style={s.th} fixed>
          <Text style={s.name}>Désignation</Text>
          {["Quantité", "Prix HT", "TVA", "Total HT"].map((h) => <Text key={h} style={s.num}>{h}</Text>)}
        </View>
        {lines.map((l, i) => (
          <View key={i} style={s.tr} wrap={false}>
            <Text style={s.name}>{l.sku} — {l.name}</Text>
            <Text style={s.num}>{t(qty(l.quantity))}</Text>
            <Text style={s.num}>{t(money(l.unitPrice))}</Text>
            <Text style={s.num}>{t(qty(l.vatRate))} %</Text>
            <Text style={s.num}>{t(money(l.totalHT))}</Text>
          </View>
        ))}
        <View style={{ marginTop: 14, marginLeft: "auto", width: "45%" }} wrap={false}>
          {total("Total HT", money(invoice.totalHT, seller.currency))}
          {[...vat].map(([rate, amount]) => total(`TVA ${qty(rate)} %`, money(amount, seller.currency)))}
          {total("Total TTC", money(invoice.totalTTC, seller.currency), true)}
        </View>
        {seller.bankAccount ? <Text style={{ marginTop: 24 }}>Règlement par virement : {seller.bankAccount}</Text> : null}
        <Text style={s.footer} fixed render={({ pageNumber, totalPages }) => `${seller.invoiceFooter}  Page ${pageNumber} / ${totalPages}`} />
      </Page>
    </Document>
  );
}
