import { describe, expect, it } from "vitest";
import { buildHeldCustomerEmail, buildHeldTeamEmail, buildReleasedCustomerEmail, buildReleasedTeamEmail, buildPaidCustomerEmail, buildPaidTeamEmail, buildPaymentLinkEmail, constanciaContratacion, type PayMailInput } from "./email";

const LOGO = "https://travelpuzzle.com.mx/brand/logo-tp-oscuro.png";
const info: PayMailInput = { ref: "TP-0001", tripTitle: "Lima <virreinal>", firstName: "Ana", kind: "anticipo", centavos: 150000, logoUrl: LOGO };

describe("REQ-10794: el operador en el comprobante de pago", () => {
  it("REQ-10794: «Pago recibido» y «retenida» nombran al operador; sin él, no se inventa", () => {
    const op = { ...info, operador: "Fantástica China" };
    expect(buildPaidCustomerEmail(op).text).toContain("Servicio operado en destino por: Fantástica China");
    expect(buildPaidCustomerEmail(op).html).toContain("Servicio operado en destino por");
    expect(buildHeldCustomerEmail(op).text).toContain("Servicio operado en destino por: Fantástica China");
    expect(buildPaidCustomerEmail(info).text).not.toContain("Servicio operado en destino por");
    expect(buildHeldCustomerEmail(info).text).not.toContain("Servicio operado en destino por");
  });

  it("REQ-10794: con constancia, el operador va en la constancia y no se repite en el resumen", () => {
    const m = buildPaidCustomerEmail({ ...info, operador: "Fantástica China", empresa: "Travel Puzzle S.A. de C.V." });
    expect(m.text.split("Servicio operado en destino por: Fantástica China").length - 1).toBe(1);
    const c = constanciaContratacion({ ...info, operador: "Fantástica China", empresa: "Travel Puzzle S.A. de C.V." })!;
    expect(c.text).toContain("Servicio operado en destino por: Fantástica China");
    expect(constanciaContratacion({ ...info, empresa: "Travel Puzzle S.A. de C.V." })!.text.join("\n")).not.toContain("Servicio operado en destino por");
  });
});

describe("Correos de pago con el encabezado de Travel Puzzle", () => {
  it.each([
    ["enlace de pago", buildPaymentLinkEmail(info, "https://checkout.stripe.com/x").html],
    ["pago recibido (cliente)", buildPaidCustomerEmail(info).html],
    ["pago recibido (equipo)", buildPaidTeamEmail(info, "https://travelpuzzle.com.mx/admin/solicitudes").html],
  ])("REQ-302: %s lleva el logo de Travel Puzzle en el encabezado", (_n, html) => {
    expect(html).toContain(`src="${LOGO}"`);
    expect(html).toMatch(/^<!doctype html>/);
  });

  it("REQ-302: el aviso al equipo escapa el texto y conserva folio, monto y panel", () => {
    const m = buildPaidTeamEmail(info, "https://travelpuzzle.com.mx/admin/solicitudes");
    expect(m.html).toContain("Lima &lt;virreinal&gt;");
    expect(m.html).not.toContain("Lima <virreinal>");
    expect(m.text).toContain("Folio: TP-0001");
    expect(m.text).toContain("Panel: https://travelpuzzle.com.mx/admin/solicitudes");
    expect(m.html).toContain("Aviso interno");
  });
});

describe("Correos de retención (REQ-3482)", () => {
  const held: PayMailInput = { ...info, kind: "total" };
  it("REQ-3482: el correo al cliente dice que la tarjeta está retenida, que no se ha cobrado y que se libera si no hay lugar", () => {
    const m = buildHeldCustomerEmail(held);
    expect(m.subject).toContain("TP-0001");
    expect(m.subject).not.toContain("Recibimos tu pago");
    expect(m.text).toContain("retuvimos");
    expect(m.text).toContain("no se cobra");
    expect(m.text).toContain("libera");
    expect(m.text).toContain("MXN $1,500");
    expect(m.html).toContain("Lima &lt;virreinal&gt;");
  });
  it("REQ-3482: el aviso al equipo trae folio, monto y que falta confirmar con el proveedor", () => {
    const m = buildHeldTeamEmail(held, "https://travelpuzzle.com.mx/admin/solicitudes");
    expect(m.subject).toContain("TP-0001");
    expect(m.subject).toContain("retenida");
    expect(m.text).toContain("confirmar con el proveedor");
    expect(m.text).toContain("/admin/solicitudes");
  });
});

describe("Correos de liberación (REQ-3483)", () => {
  const rel: PayMailInput = { ...info, kind: "total" };
  it("REQ-3483: el cliente sabe que su tarjeta quedó libre y que no se le cobró nada", () => {
    const m = buildReleasedCustomerEmail(rel);
    expect(m.subject).toContain("TP-0001");
    expect(m.text).toContain("sin cargo");
    expect(m.text).toContain("MXN $1,500");
  });
  it("REQ-3483: el equipo ve el motivo de la liberación", () => {
    const m = buildReleasedTeamEmail(rel, "https://travelpuzzle.com.mx/admin/solicitudes", "sin lugar");
    expect(m.subject).toContain("liberada");
    expect(m.text).toContain("sin lugar");
  });
});

describe("buildHoldNoticeTeamEmail", () => {
  it("REQ-3484: dice el folio, el monto y los días que quedan", async () => {
    const { buildHoldNoticeTeamEmail } = await import("./email");
    const m = buildHoldNoticeTeamEmail({ ref: "TP-1", tripTitle: "Tour", firstName: "Ana", kind: "total", centavos: 150000, logoUrl: "https://x/l.png" }, "https://tp.test/admin/solicitudes", 2);
    expect(m.subject).toContain("TP-1");
    expect(m.subject).toContain("2 días");
    expect(m.text).toContain("MXN $1,500");
    expect(m.text).toContain("se libera sola");
  });
});

import { buildPaidCustomerEmail as pagado } from "./email";
describe("REQ-3523: constancia de contratación en el correo de pago (implementa REQ-3388)", () => {
  const base = { ref: "TP-ABC123", tripTitle: "Cusco mágico", firstName: "Ana", kind: "anticipo" as const, centavos: 2600000, logoUrl: "https://x/logo.png" };
  it("REQ-3523: con los datos de la empresa, el correo trae la constancia: agencia con RNT, folio, viaje, fecha, personas, monto y ligas al contrato y al aviso", () => {
    const m = pagado({ ...base, fecha: "2027-04-01", personas: "2 adultos", empresa: "CLAUDIA LETICIA RODRÍGUEZ LAVEAGA, con nombre comercial TRAVEL PUZZLE. Registro Nacional de Turismo No. 04100050179.", siteUrl: "https://travelpuzzle.com.mx" });
    for (const s of ["Constancia de contratación", "Registro Nacional de Turismo No. 04100050179", "TP-ABC123", "Cusco mágico", "2027-04-01", "2 adultos", "MXN $26,000",
      "https://travelpuzzle.com.mx/terminos", "https://travelpuzzle.com.mx/privacidad", "confirmación del prestador final",
      "Contrato de adhesión registrado ante Profeco No. 6635-2023: https://travelpuzzle.com.mx/contrato-de-adhesion"]) expect(m.text).toContain(s); // REQ-11242
    expect(m.html).toContain("Constancia de contratación");
  });
  it("REQ-3523: sin datos de la empresa, el correo queda como antes (LSP)", () => {
    expect(pagado(base).text).not.toContain("Constancia");
  });
});
