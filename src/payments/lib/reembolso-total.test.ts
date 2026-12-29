// REQ-11403 (PO, 13-12-2026 20:21 UTC, opción A «Todo lo que pagó, en pesos»; hallazgo REQ-11391): la cancelación en plazo
// sin cargo promete «reembolso total de lo que pagaste, en pesos» en ficha, voucher, correos y Mi cuenta; sin plazos de devolución.
// npx vitest run src/payments/lib/reembolso-total.test.ts
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { reembolsoTotal } from "./reembolso-total";
import { conditionsView } from "@/ficha/lib/conditions-view";
import { PROVIDER_GUARANTEES } from "@/ficha/lib/provider-guarantees";
import { voucherTangol, type VoucherTangolInput } from "@/tangol/lib/voucher";
import { correoRecordatorio, type RecordatorioInput } from "@/acompanamiento/lib/correo-recordatorio";
import { buildCancelCustomerEmail, buildTicketEmail } from "@/octo/lib/ticket-email";
import { correoCancelacionTangol } from "@/tangol/lib/cancel-email";
import { selfCancelMessage } from "@/accounts/lib/self-cancel";

const TOTAL = /total de lo que pagaste, en pesos/;
const TOTAL_EN = /everything you paid, in Mexican pesos/;
// Nada de plazos de devolución inventados ni de «solo lo que devuelva el operador» en la promesa en plazo.
const SIN_PLAZO = /\b\d+\s*(días|days)\b.*reembols|reembols.*\b\d+\s*(días|days)\b|solo lo que devuelva|por el monto que regrese/i;

const voucher: VoucherTangolInput = {
  lang: "es", ref: "SOL-1", firstName: "Ana", tourTitle: "City tour", optionName: null, date: "2027-01-10", time: "09:00",
  adults: 2, children: 0, infants: 0, bookingConfirmation: "OX1", pickUpLocation: null, pickUpTime: null, centavos: 250_000,
  hoursCancelation: 48, logoUrl: "https://x/logo.png", siteUrl: "https://travelpuzzle.com.mx",
};
const recordatorio: RecordatorioInput = {
  lang: "es", variante: "reminder48", ref: "SOL-1", firstName: "Ana", tourTitle: "City tour", optionName: null, fecha: "2027-01-10", hora: "09:00",
  proveedor: "tangol", confirmacion: "OX1", puntoEncuentro: null, mapsUrl: null, recogida: null, duracion: null, queLlevar: [], horasCancelacion: 48, logoUrl: "https://x/logo.png",
};

describe("REQ-11403: «reembolso total de lo que pagaste, en pesos» en plazo sin cargo", () => {
  it("REQ-11403: una sola fuente del texto, es/en, sin plazo de devolución", () => {
    for (const k of ["enPlazo", "ahora", "cancelada"] as const) {
      expect(reembolsoTotal(k, "es")).toMatch(TOTAL);
      expect(reembolsoTotal(k, "en")).toMatch(TOTAL_EN);
      // REQ-11427: pt/fr/de/it ya tienen su texto (antes caían al español); un idioma desconocido sigue cayendo al español.
      expect(reembolsoTotal(k, "pt")).toMatch(/tudo o que você pagou, em pesos mexicanos/);
      expect(reembolsoTotal(k, "xx")).toBe(reembolsoTotal(k, "es"));
      expect(reembolsoTotal(k, "es")).not.toMatch(SIN_PLAZO);
    }
  });
  it("REQ-11403: ficha: la condición lo dice si cobra Travel Puzzle; FREETOUR (cobra FREETOUR) y sin plazo, no", () => {
    const how = { title: "Cómo funciona", steps: [] };
    expect(conditionsView({ hours: 48, text: null }, "es", how, { reembolsoTotal: true }).cancellation).toBe(`Cancelación sin cargo hasta 48 h antes de la salida. ${reembolsoTotal("enPlazo", "es")}`);
    expect(conditionsView({ hours: 48, text: null }, "en", how, { reembolsoTotal: true }).cancellation).toMatch(TOTAL_EN);
    expect(conditionsView({ hours: 48, text: null }, "es", how).cancellation).toBe("Cancelación sin cargo hasta 48 h antes de la salida.");
    expect(conditionsView({ hours: null, text: "Según el operador" }, "es", how, { reembolsoTotal: true }).cancellation).toBe("Según el operador");
    expect(readFileSync("src/ficha/lib/page-views.ts", "utf8")).toMatch(/conditionsView\([^;]*\{ reembolsoTotal: cobroStripeDe\(f\) \}\)/);
  });
  it("REQ-11403: garantía de Big Bus en la ficha: total, en pesos, al regresar el pago el operador", () => {
    const bb = PROVIDER_GUARANTEES["cmw1i6ny60000psp7qpewtc21"].find((g) => g.id === "reembolso")!;
    expect(bb.text.es).toMatch(TOTAL);
    expect(bb.text.en).toMatch(TOTAL_EN);
    expect(bb.text.es).not.toMatch(/igual que el operador nos lo devuelve/);
  });
  it("REQ-11403: voucher de Tangol y recordatorio: con plazo lo dicen; sin plazo no prometen", () => {
    expect(voucherTangol(voucher).text).toMatch(TOTAL);
    expect(voucherTangol({ ...voucher, lang: "en" }).text).toMatch(TOTAL_EN);
    expect(voucherTangol({ ...voucher, hoursCancelation: null }).text).not.toMatch(TOTAL);
    expect(correoRecordatorio(recordatorio).text).toMatch(TOTAL);
    expect(correoRecordatorio({ ...recordatorio, lang: "en" }).text).toMatch(TOTAL_EN);
    expect(correoRecordatorio({ ...recordatorio, horasCancelacion: null }).text).not.toMatch(TOTAL);
  });
  it("REQ-11403: Big Bus: boleto y correo de cancelación (solo se cancela dentro del plazo del operador)", () => {
    const info = { ref: "SOL-1", title: "Big Bus", firstName: "Ana", date: "2027-01-10", pax: "2 Adult", logoUrl: "https://x/l.png" };
    const d = { supplierReference: "BB-1", items: [{ kind: "voucher" as const, qr: "BB-1", pdfUrl: null }] };
    expect(buildTicketEmail(info, d).text).toMatch(TOTAL);
    expect(buildTicketEmail({ ...info, lang: "en" }, d).text).toMatch(TOTAL_EN);
    const c = buildCancelCustomerEmail({ ref: "SOL-1", title: "Big Bus", firstName: "Ana", logoUrl: "https://x/l.png" });
    expect(c.text).toMatch(TOTAL);
    expect(c.text).not.toMatch(SIN_PLAZO);
  });
  it("REQ-11403: Tangol: correo de cancelación y Mi cuenta", () => {
    const base = { ref: "SOL-1", bookingConfirmation: "OX1", tripTitle: "City tour", date: "2027-01-10", firstName: "Ana", logoUrl: "https://x/l.png" };
    expect(correoCancelacionTangol({ ...base, language: "es" }).text).toMatch(TOTAL);
    expect(correoCancelacionTangol({ ...base, language: "en" }).text).toMatch(TOTAL_EN);
    expect(selfCancelMessage("ok")).toMatch(TOTAL);
    expect(readFileSync("src/app/mi-cuenta/reservas/[ref]/cancelar/page.tsx", "utf8")).toMatch(/reembolsoTotal\('ahora', 'es'\)[\s\S]*\{REEMBOLSO_TOTAL\}/);
  });
});
