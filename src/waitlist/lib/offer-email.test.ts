import { describe, expect, it } from "vitest";
import { buildOfferEmail, vence } from "./offer-email";

const base = { to: "ana@x.mx", nombre: "Ana", titulo: "Free tour por el Centro", fecha: "2027-01-20", hora: "10:00", personas: 2, idioma: "es" as const,
  expiresAt: "2027-01-10T14:00:00.000Z", reservarUrl: "https://travelpuzzle.com.mx/lista-de-espera/TOK", bajaUrl: "https://travelpuzzle.com.mx/lista-de-espera/TOK?baja=1",
  logoUrl: "https://travelpuzzle.com.mx/brand/logo-tp-oscuro.png", siteUrl: "https://travelpuzzle.com.mx" };

describe("REQ-11409: correo «Se liberó un lugar»", () => {
  it("REQ-11409: dice el tour, la fecha, las personas, las 2 horas con su hora límite en CDMX, y lleva los dos enlaces", () => {
    const m = buildOfferEmail(base);
    expect(m.to).toBe("ana@x.mx");
    expect(m.subject).toBe("Se liberó un lugar: Free tour por el Centro");
    expect(m.text).toContain("2 personas en Free tour por el Centro, el miércoles, 20 de enero de 2027, 10:00");
    expect(m.text).toContain("por 2 horas, hasta el 10 de enero a las 8:00 a.m. (hora del centro de México)");
    expect(m.text).toContain("Reservar ahora: https://travelpuzzle.com.mx/lista-de-espera/TOK");
    expect(m.text).toContain("?baja=1");
    expect(m.html).toContain("data-pie-legal");
    expect(m.html).toContain('href="https://travelpuzzle.com.mx/lista-de-espera/TOK"');
  });
  it("REQ-11409: en inglés si el cliente se anotó en inglés; el nombre del cliente se escapa en el HTML", () => {
    const m = buildOfferEmail({ ...base, idioma: "en", personas: 1, nombre: "<b>Ann</b>" });
    expect(m.subject).toBe("A spot opened up: Free tour por el Centro");
    expect(m.text).toContain("for 1 person");
    expect(vence(base.expiresAt, "en")).toBe("January 10 at 8:00 AM (Mexico City time)");
    expect(m.html).not.toContain("<b>Ann</b>");
  });
  it("REQ-11673: en portugués, francés, alemán e italiano si el cliente se anotó en ese idioma", () => {
    const pt = buildOfferEmail({ ...base, idioma: "pt" });
    expect(pt.subject).toBe("Abriu uma vaga: Free tour por el Centro");
    expect(pt.text).toContain("Reservar agora: https://travelpuzzle.com.mx/lista-de-espera/TOK");
    expect(pt.text).toContain("(horário da Cidade do México)");
    expect(buildOfferEmail({ ...base, idioma: "fr" }).subject).toBe("Une place s'est libérée : Free tour por el Centro");
    const de = buildOfferEmail({ ...base, idioma: "de", personas: 1 });
    expect(de.subject).toBe("Ein Platz ist frei geworden: Free tour por el Centro");
    expect(de.text).toContain("für 1 Person");
    expect(de.html).toContain('lang="de"');
    expect(buildOfferEmail({ ...base, idioma: "it" }).text).toContain("Prenota ora:");
  });
});
