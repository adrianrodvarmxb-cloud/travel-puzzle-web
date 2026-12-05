import { describe, it, expect } from "vitest";
import { confirmationOperator, OPERATOR_LABEL } from "./operator";
import { buildHeldCustomerEmail, buildPaidCustomerEmail, buildPaymentLinkEmail, buildReleasedCustomerEmail, type PayMailInput } from "./email";
import { buildTicketEmail } from "@/octo/lib/ticket-email";

const base: PayMailInput = { ref: "TP-TEST-1", tripTitle: "Navegación Canal Beagle e Isla de los Lobos", firstName: "Ana", kind: "total", centavos: 250000, logoUrl: "https://example.test/logo.png" };

describe("REQ-11087: L4 operador en la confirmación (dictamen legal del sitio)", () => {
  it("REQ-11087: viaje de agencia → nombre de la agencia; viaje propio → null (lo opera Travel Puzzle, que ya firma el correo)", () => {
    expect(confirmationOperator({ trip: { agencyId: "ag-fch", agencyName: "Fantástica China" } })).toBe("Fantástica China");
    expect(confirmationOperator({ trip: { agencyId: null, agencyName: null } })).toBeNull();
    expect(confirmationOperator({ trip: { agencyId: "ag-x", agencyName: "  " } })).toBeNull();
  });

  it("REQ-11087: experiencia de Tangol → su operador en destino (cláusula 1.3, «Opera en destino: …»); nunca FREETOUR (marca blanca)", () => {
    expect(confirmationOperator({ tour: { providerId: "tangol", providerTitle: "Tolkeyen Patagonia Turismo" } })).toBe("Tolkeyen Patagonia Turismo");
    expect(confirmationOperator({ tour: { providerId: "freetour", providerTitle: "FREETOUR.com" } })).toBeNull();
    expect(confirmationOperator({ tour: { providerId: "freetour", providerTitle: "Walkative! Madrid" } })).toBe("Walkative! Madrid");
    expect(confirmationOperator(null)).toBeNull();
    expect(OPERATOR_LABEL).toBe("Opera en destino");
  });

  it("REQ-11087: los correos al cliente (enlace de pago, pago recibido, retenida, liberada) llevan «Opera en destino: …» cuando hay operador; sin operador, no se inventa", () => {
    const op = { ...base, operator: "Tolkeyen Patagonia Turismo" };
    for (const m of [buildPaymentLinkEmail(op, "https://checkout.stripe.com/c/pay/cs_test_x"), buildPaidCustomerEmail(op), buildHeldCustomerEmail(op), buildReleasedCustomerEmail(op)]) {
      expect(m.html).toContain("Opera en destino");
      expect(m.html).toContain("Tolkeyen Patagonia Turismo");
      expect(m.text).toContain("Opera en destino: Tolkeyen Patagonia Turismo");
    }
    const sin = buildPaidCustomerEmail(base);
    expect(sin.text).not.toContain("Opera en destino");
  });

  it("REQ-11087: el boleto de compra directa (Big Bus) nombra al operador; nunca otra marca", () => {
    const m = buildTicketEmail({ ref: "TP-BB-1", title: "Bus turístico hop-on hop-off en Londres", date: "2027-01-10", pax: "2 adultos", firstName: "Ana", logoUrl: "https://example.test/l.png", operator: "Big Bus Tours" }, { supplierReference: "BB-1", items: [{ kind: "voucher", qr: "BB-1", pdfUrl: null }] });
    expect(m.text).toContain("Opera en destino: Big Bus Tours");
    const sin = buildTicketEmail({ ref: "TP-BB-1", title: "x", date: "2027-01-10", pax: "1 adulto", firstName: "Ana", logoUrl: "https://example.test/l.png" }, { supplierReference: "BB-1", items: [] });
    expect(sin.text).not.toContain("Opera en destino");
  });
});
