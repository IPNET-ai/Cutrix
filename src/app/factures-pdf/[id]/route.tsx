import { renderToBuffer } from "@react-pdf/renderer";
import { currentAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { InvoicePdf } from "@/lib/invoice-pdf";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await currentAdmin())) return new Response("Non autorisé", { status: 401 });
  const invoice = await db.invoice.findUnique({ where: { id: Number((await params).id) || 0 }, include: { original: true } });
  if (!invoice) return new Response("Introuvable", { status: 404 });
  const pdf = await renderToBuffer(<InvoicePdf invoice={invoice} originalNumber={invoice.original?.number} />);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="${invoice.number}.pdf"`,
      "cache-control": "private, no-store",
    },
  });
}
