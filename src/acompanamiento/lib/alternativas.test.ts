import { describe, it, expect } from "vitest";
import { bloqueAlternativas, elegirAlternativas, sinCobro } from "./alternativas";

const site = "https://travelpuzzle.com.mx";
describe("REQ-11360: alternativas de la misma ciudad en el correo de «no hubo lugar»", () => {
  it("REQ-11360: hasta 3, sin la ficha reservada, sin repetidas y sin FREETOUR", () => {
    const a = elegirAlternativas([
      { titulo: "Tour reservado", url: "/tours/t1" }, { titulo: "Free tour", url: "/tours/f1", proveedor: "freetour" },
      { titulo: "Delta del Tigre", url: "/tours/t2", proveedor: "tangol" }, { titulo: "Delta del Tigre", url: "/tours/t2" },
      { titulo: "Tango show", url: "/tours/t3" }, { titulo: "Viaje propio", url: "/viajes/argentina/x" }, { titulo: "Cuarta", url: "/tours/t9" },
    ], { site, excluir: ["/tours/t1"] });
    expect(a).toEqual([
      { titulo: "Delta del Tigre", url: `${site}/tours/t2` }, { titulo: "Tango show", url: `${site}/tours/t3` }, { titulo: "Viaje propio", url: `${site}/viajes/argentina/x` },
    ]);
  });
  it("REQ-11360: el bloque lleva el calendario de la misma ficha y las alternativas; vacío si no hay nada", () => {
    const b = bloqueAlternativas({ alternativas: [{ titulo: "Tango show", url: `${site}/tours/t3` }], calendarioUrl: `${site}/reservar/city-tour` }, "es");
    expect(b.html).toContain("data-alternativas");
    expect(b.text).toEqual(["Ver otras fechas de este mismo tour: https://travelpuzzle.com.mx/reservar/city-tour", "Otras opciones en la misma ciudad", "- Tango show: https://travelpuzzle.com.mx/tours/t3"]);
    expect(bloqueAlternativas(null)).toEqual({ html: "", text: [] });
    expect(sinCobro("es")).toBe("No se te cobró nada.");
  });
});
