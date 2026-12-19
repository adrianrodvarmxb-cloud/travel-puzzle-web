import { describe, it, expect } from "vitest";
import { tieneVueloInterno, reclamoVuelo } from "./reclamo-vuelo";
import { buildHeldCustomerEmail, buildPaidCustomerEmail } from "./email";

const base = { ref: "TP-1", tripTitle: "China 10 días", firstName: "Ana", kind: "anticipo" as const, centavos: 100000, logoUrl: "https://x/logo.png" };

describe("REQ-11553: AirHelp solo después de comprar, en los viajes con vuelo interno", () => {
  it("REQ-11553: detecta el vuelo interno en los extras del viaje y tolera datos malos", () => {
    expect(tieneVueloInterno([{ kind: "transfer" }, { kind: "internal-flight" }])).toBe(true);
    expect(tieneVueloInterno([{ kind: "transfer" }])).toBe(false);
    expect(tieneVueloInterno(null)).toBe(false);
    expect(tieneVueloInterno("internal-flight")).toBe(false);
  });
  it("REQ-11553: la liga va por Travelpayouts (p=9139, campaign_id=120) en el idioma del cliente y no promete compensación", () => {
    const en = reclamoVuelo("en");
    expect(en.url).toContain("p=9139");
    expect(en.url).toContain("campaign_id=120");
    expect(decodeURIComponent(en.url)).toContain("airhelp.com/en/");
    expect(reclamoVuelo("xx").label).toContain("AirHelp");
    expect(reclamoVuelo("es").label).toMatch(/si te corresponde/);
  });
  it("REQ-11553: el correo de la retención la trae con vuelo interno, en su idioma, y sin vuelo no", () => {
    const con = buildHeldCustomerEmail({ ...base, idioma: "en", vueloInterno: true });
    expect(con.html).toContain("data-reclamo");
    expect(con.html).toContain('rel="sponsored');
    expect(con.text).toContain("AirHelp");
    expect(con.html).toContain("Flight delayed or cancelled?");
    expect(buildHeldCustomerEmail({ ...base, idioma: "en" }).html).not.toContain("data-reclamo");
  });
  it("REQ-11553: el correo de pago recibido la trae con vuelo interno y sin vuelo no", () => {
    expect(buildPaidCustomerEmail({ ...base, vueloInterno: true }).html).toContain("data-reclamo");
    expect(buildPaidCustomerEmail({ ...base, vueloInterno: true }).text).toContain("AirHelp");
    expect(buildPaidCustomerEmail(base).html).not.toContain("data-reclamo");
  });
});
