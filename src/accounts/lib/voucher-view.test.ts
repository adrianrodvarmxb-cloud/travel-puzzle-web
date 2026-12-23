import { describe, it, expect } from "vitest";
import { accountVoucher, type AccountVoucherRequest } from "./voucher-view";

const marca = { logoUrl: "https://tp/logo.png", siteUrl: "https://tp", whatsapp: "5215536490320" };
const request: AccountVoucherRequest = {
  ref: "SOL-20261212-106D", tripTitle: "Minitrekking", optionName: "Con traslado", date: "2026-12-20", time: "07:30", hotel: "Hotel Mirador",
  language: "es", firstName: "Adri", adults: 2, children: 0, infants: 0,
};

describe("REQ-11365: volver a ver el voucher desde Mi cuenta", () => {
  it("REQ-11365: Tangol confirmada y cobrada → voucher con el número de Tangol, la hora y la recogida", () => {
    const v = accountVoucher({ request, booking: { provider: "tangol", status: "CONFIRMED", supplierReference: "OX2528", delivery: null }, centavos: 250000, marca });
    expect(v).not.toBeNull();
    expect(v!.html).toContain("OX2528");
    expect(v!.html).toContain("07:30");
    expect(v!.html).toContain("Hotel Mirador");
    expect(v!.html).toContain("domingo 20 de diciembre de 2026");
  });
  it("REQ-11365: en inglés si la solicitud fue en inglés", () => {
    const v = accountVoucher({ request: { ...request, language: "en" }, booking: { provider: "tangol", status: "CONFIRMED", supplierReference: "OX2528", delivery: null }, centavos: 250000, marca });
    expect(v!.html).toContain("Your booking is confirmed");
  });
  it("REQ-11365: Big Bus confirmada → boleto con sus códigos", () => {
    const delivery = JSON.stringify({ supplierReference: "BB-777", items: [{ kind: "ticket", qr: "QR-1", pdfUrl: "https://x/t1.pdf" }] });
    const v = accountVoucher({ request, booking: { provider: "bigbus-octo", status: "CONFIRMED", supplierReference: "BB-777", delivery }, centavos: 100000, marca });
    expect(v!.html).toContain("QR-1");
    expect(v!.html).toContain("https://x/t1.pdf");
  });
  it("REQ-11622: el boleto de Mi cuenta nombra al operador, como el del correo", () => {
    const delivery = JSON.stringify({ items: [{ kind: "ticket", qr: "QR-1", pdfUrl: "https://x/t1.pdf" }] });
    const v = accountVoucher({ request, booking: { provider: "bigbus-octo", status: "CONFIRMED", supplierReference: "B", delivery }, centavos: 1, marca: { ...marca, operador: "Big Bus Tours" } });
    expect(v!.html).toContain("Servicio operado en destino por");
    expect(v!.html).toContain("Big Bus Tours");
  });
  it("REQ-11365: sin confirmar, sin cobro o con delivery roto no hay voucher", () => {
    expect(accountVoucher({ request, booking: { provider: "tangol", status: "PENDING_REVIEW", supplierReference: null, delivery: null }, centavos: 1, marca })).toBeNull();
    expect(accountVoucher({ request, booking: { provider: "tangol", status: "CONFIRMED", supplierReference: "OX1", delivery: null }, centavos: null, marca })).toBeNull();
    expect(accountVoucher({ request, booking: { provider: "bigbus-octo", status: "CONFIRMED", supplierReference: "B", delivery: "{x" }, centavos: 1, marca })).toBeNull();
    expect(accountVoucher({ request, booking: { provider: "otro", status: "CONFIRMED", supplierReference: "B", delivery: null }, centavos: 1, marca })).toBeNull();
  });
});
