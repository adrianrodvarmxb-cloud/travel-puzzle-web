// REQ-12443: la nota de cada adicional y el desayuno en portugués salen en el idioma de la visita.
// npx vitest run src/ficha/lib/notas-adicionales.test.ts
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { corregirTexto } from "./correccion-agencia";
import { notaAdicional } from "./notas-adicionales";
import { tripAddons } from "./trip-addons";

const notas = new Set<string>(
  readdirSync("imports").filter((f) => f.endsWith(".json")).flatMap((f) => {
    const d = JSON.parse(readFileSync(`imports/${f}`, "utf8")) as { trips?: { trip?: { extras?: { note?: string }[] } }[] };
    return (d.trips ?? []).flatMap((t) => (t.trip?.extras ?? []).flatMap((x) => (x.note ? [x.note] : [])));
  }),
);

describe("REQ-12443: notas de adicionales en 6 idiomas", () => {
  it("REQ-12443: toda nota cargada en imports tiene traducción en en, pt, fr, de e it", () => {
    expect(notas.size).toBeGreaterThan(0);
    for (const nota of notas)
      for (const lang of ["en", "pt", "fr", "de", "it"] as const) expect(notaAdicional(nota, lang), `${lang}: ${nota}`).not.toBe(nota);
  });
  it("REQ-12443: en español y para una nota desconocida queda igual", () => {
    for (const nota of notas) expect(notaAdicional(nota, "es")).toBe(nota);
    expect(notaAdicional("Otra nota.", "en")).toBe("Otra nota.");
  });
  it("REQ-12443: el adicional de la ficha lleva la nota en el idioma pedido", () => {
    const extras = [{ name: "Single room", price: 10, note: "Precio según hotel y temporada." }];
    const texts = [{ note: notaAdicional(extras[0].note, "en") }];
    expect(tripAddons(extras, { currency: "USD", texts })[0].note).toBe("Price depends on hotel and season.");
  });
  it("REQ-12443: «Desayuno Buffet» sale en portugués", () => {
    expect(corregirTexto("Desayuno Buffet. Hoje visitaremos o museu.", "pt")).toBe("Café da manhã buffet. Hoje visitaremos o museu.");
  });
});
