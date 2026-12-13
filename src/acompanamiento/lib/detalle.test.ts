import { describe, it, expect } from "vitest";
import { detalleDeFicha, duracionTexto, mapsUrl, type FichaParaDetalle } from "./detalle";

const ficha: FichaParaDetalle = {
  provider: "tangol", city: { name: "Buenos Aires" }, country: { code: "AR", name: "Argentina" },
  meeting: { kind: "none", title: "Florida 165, Galería Güemes" }, meetingText: null,
  facts: { durationMinutes: 210, durationText: null, languages: ["es", "en"] },
  whatToBring: ["Calzado cómodo", " ", "Protector solar"], cancellation: { hours: 48, text: null },
  options: [{ id: "68", transferIncluded: false }, { id: "69", transferIncluded: true }],
};

describe("REQ-11357: datos de la ficha para el voucher y el recordatorio", () => {
  it("REQ-11357: punto de encuentro, Maps por texto + ciudad, duración, idiomas, qué llevar y plazo", () => {
    const d = detalleDeFicha(ficha, "68", "es");
    expect(d.puntoEncuentro).toBe("Florida 165, Galería Güemes");
    expect(d.mapsUrl).toContain("https://www.google.com/maps/search/?api=1&query=Florida+165");
    expect(new URL(d.mapsUrl!).searchParams.get("query")).toBe("Florida 165, Galería Güemes, Buenos Aires");
    expect(d.duracion).toBe("3 h 30 min");
    expect(d.idiomas).toBe("Español, Inglés");
    expect(d.queLlevar).toEqual(["Calzado cómodo", "Protector solar"]);
    expect(d.horasCancelacion).toBe(48);
    expect(d.recogida).toBe(false);
    expect(detalleDeFicha(ficha, "69", "en").recogida).toBe(true);
    expect(detalleDeFicha(ficha, "69", "en").idiomas).toBe("Spanish, English");
  });
  it("REQ-11357: con coordenadas exactas, Maps apunta al punto; sin punto, null", () => {
    expect(mapsUrl({ kind: "exact", lat: -34.6, lng: -58.38, title: "Obelisco" }, "Obelisco", "Buenos Aires")).toBe("https://www.google.com/maps/search/?api=1&query=-34.6%2C-58.38");
    expect(mapsUrl({ kind: "none", title: null }, null, "Lima")).toBeNull();
  });
  it("REQ-11357: la duración en palabras del proveedor manda; minutos → texto", () => {
    expect(detalleDeFicha({ ...ficha, facts: { ...ficha.facts, durationText: "24–48 h" } }, null, "es").duracion).toBe("24–48 h");
    expect(duracionTexto(45, "es")).toBe("45 min");
    expect(duracionTexto(1440, "en")).toBe("1 day");
    expect(duracionTexto(null, "es")).toBeNull();
  });
});
