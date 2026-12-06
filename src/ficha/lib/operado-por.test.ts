import { describe, it, expect } from "vitest";
import { operatedByLabel } from "./operator";
import { experienceCard } from "@/tours/lib/experience-card";
import { importantInfoView } from "./conditions-view";

const card = (over: Record<string, unknown>, lang = "es") => experienceCard({ key: "k", href: "/x", title: "T", image: null, city: null, duration: null, formato: null, rating: null, reviews: 0, provider: null, price: null, ...over }, lang);

describe("REQ-11118: «Operado por {operador}» en tarjetas y fichas de proveedores no FREETOUR (es/en)", () => {
  it("REQ-11118: la etiqueta en español e inglés; sin nombre o si nombra a FREETOUR, nada", () => {
    expect(operatedByLabel("Tangol Tours", "es")).toBe("Operado por Tangol Tours");
    expect(operatedByLabel("Tangol Tours", "en")).toBe("Operated by Tangol Tours");
    expect(operatedByLabel("  ", "es")).toBeNull();
    expect(operatedByLabel("FREETOUR.com", "es")).toBeNull();
  });
  it("REQ-11118: tarjeta de un tour no FREETOUR dice «Operado por …» (es) / «Operated by …» (en)", () => {
    expect(card({ providerId: "tangol", provider: "Tangol Tours" }).provider).toBe("Operado por Tangol Tours");
    expect(card({ providerId: "tangol", provider: "Tangol Tours" }, "en").provider).toBe("Operated by Tangol Tours");
    expect(card({ operated: true, provider: "Big Bus" }).provider).toBe("Operado por Big Bus");
  });
  it("REQ-11118: la tarjeta de FREETOUR no cambia: sin «Operado por» y FREETOUR nunca se nombra", () => {
    expect(card({ providerId: "freetour", provider: "Ana" }).provider).toBe("Ana");
    expect(card({ provider: "Ana" }).provider).toBe("Ana");
    expect(card({ providerId: "freetour", provider: "FREETOUR.com" }).provider).toBeNull();
  });
  it("REQ-11118: ficha (bloque 15): «Operado por X» / «Operated by X» en una sola línea (REQ-10895: una sola mención)", () => {
    expect(importantInfoView(["Operado por Tangol Tours."], "Tangol Tours", "es")?.operatorLine).toBe("Operado por Tangol Tours");
    expect(importantInfoView([], "Tangol Tours", "en")?.operatorLine).toBe("Operated by Tangol Tours");
    expect(importantInfoView(["Operado por Tangol Tours."], "Tangol Tours", "es")?.notes).toEqual([]);
  });
  it("REQ-11118: ficha de FREETOUR: el modelo manda operator null (operatorLine) y no sale la línea", () => {
    expect(importantInfoView([], null, "es")).toBeNull();
  });
});
