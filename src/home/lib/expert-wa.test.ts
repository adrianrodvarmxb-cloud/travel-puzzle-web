// REQ-11238: el botón «armar mi viaje» manda un mensaje completo a Mila (antes terminaba en «Voy a: » y llegaba a medias).
import { describe, it, expect } from "vitest";
import { homeCopy } from "./copy";

const textos = (): string[] => ["es", "en", "pt", "de"].map((l) => homeCopy(l).expertWa);

describe("REQ-11238: mensaje del botón de WhatsApp para armar el viaje", () => {
  it("REQ-11238: en todos los idiomas es una oración completa, sin «Voy a:» ni dos puntos al final", () => {
    const t = textos();
    expect(t.length).toBeGreaterThanOrEqual(2);
    for (const s of t) { expect(s).toMatch(/\.$/); expect(s).not.toMatch(/:\s*$/); }
    expect(t).toContain("Hola Travel Puzzle, quiero ayuda para armar mi viaje.");
  });
});
