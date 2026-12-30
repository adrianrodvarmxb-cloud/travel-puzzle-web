import { describe, expect, it } from "vitest";
import { conPasaporteMx } from "./visa-pais";

describe("REQ-11565: texto de visa propio del viaje", () => {
  it("REQ-11565: agrega que aplica a pasaporte mexicano, en el idioma de la página", () => {
    expect(conPasaporteMx(["Visa de China"], "es").at(-1)).toContain("pasaporte mexicano");
    expect(conPasaporteMx(["China visa"], "en").at(-1)).toContain("Mexican passport");
  });
  it("REQ-11565: no lo repite si el texto ya lo dice, ni inventa renglón sin texto", () => {
    expect(conPasaporteMx(["Con pasaporte mexicano no pides visa"], "es")).toHaveLength(1);
    expect(conPasaporteMx([], "es")).toEqual([]);
  });
});
