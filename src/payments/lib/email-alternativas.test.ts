import { describe, it, expect } from "vitest";
import { buildReleasedCustomerEmail } from "./email";

const i = { ref: "SOL-1", tripTitle: "City tour", firstName: "Ana", kind: "total" as const, centavos: 150000, logoUrl: "https://tp.test/l.png" };
describe("REQ-11360: «Liberamos tu tarjeta» con alternativas y «no se te cobró»", () => {
  it("REQ-11360: dice «No se te cobró nada», enlaza el calendario de la misma ficha y 2-3 alternativas; ya no dice «tu asesor»", () => {
    const m = buildReleasedCustomerEmail(i, { calendarioUrl: "https://tp.test/reservar/city-tour", alternativas: [{ titulo: "Delta del Tigre", url: "https://tp.test/tours/t2" }, { titulo: "Tango show", url: "https://tp.test/tours/t3" }] });
    expect(m.text).toContain("No se te cobró nada.");
    expect(m.text).toContain("Ver otras fechas de este mismo tour: https://tp.test/reservar/city-tour");
    expect(m.text).toContain("- Delta del Tigre: https://tp.test/tours/t2");
    expect(m.html).toContain("data-alternativas");
    expect(m.text).not.toContain("tu asesor");
  });
  it("REQ-11360: sin alternativas, sigue diciendo «no se te cobró» y ofrece ayuda", () => {
    const m = buildReleasedCustomerEmail(i);
    expect(m.text).toContain("No se te cobró nada. Si quieres, escríbenos");
    expect(m.html).not.toContain("data-alternativas");
  });
});
