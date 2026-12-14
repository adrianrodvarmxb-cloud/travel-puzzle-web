import { describe, expect, it } from "vitest";
import { GUARDIAN_TEXT, carriesMinor, guardianChecked, guardianRecord, guardianText, parseGuardianRecord } from "./guardian";

describe("REQ-11410 · confirmación del tutor de menores (REQ-10646)", () => {
  it("REQ-11410: la reserva lleva un menor si declara al menos un niño o un bebé", () => {
    expect(carriesMinor({ children: 0, infants: 0 })).toBe(false);
    expect(carriesMinor({ children: 1, infants: 0 })).toBe(true);
    expect(carriesMinor({ children: 0, infants: 2 })).toBe(true);
    expect(carriesMinor({ children: 0 })).toBe(false);
  });

  it("REQ-11410: el texto en español es el que eligió el PO (texto de los referentes)", () => {
    expect(GUARDIAN_TEXT.es).toBe("Confirmo que soy padre, madre o tutor del menor, o que tengo su autorización, y que lo acompañará un adulto.");
    for (const l of ["en", "pt", "fr", "de", "it"]) expect(guardianText(l).length).toBeGreaterThan(40);
    expect(guardianText("xx")).toBe(GUARDIAN_TEXT.es);
  });

  it("REQ-11410: la casilla marcada llega como «on», «1», «true» o «si»; vacía o ausente no confirma", () => {
    for (const v of ["on", "1", "true", "si", "sí"]) expect(guardianChecked(v)).toBe(true);
    for (const v of [undefined, "", "0", "no", "off"]) expect(guardianChecked(v)).toBe(false);
    expect(guardianChecked(["on"])).toBe(true);
  });

  it("REQ-11410: se guarda con la reserva: texto exacto, idioma, canal y hora; sin menor no se guarda nada", () => {
    const at = new Date("2026-12-13T20:00:00Z");
    expect(guardianRecord({ children: 0, infants: 0 }, { confirmed: true, lang: "es", channel: "reservar", at })).toBeNull();
    const r = guardianRecord({ children: 1, infants: 0 }, { confirmed: true, lang: "en", channel: "reservar", at });
    expect(r).toEqual({ v: 1, confirmed: true, at: "2026-12-13T20:00:00.000Z", lang: "en", channel: "reservar", text: GUARDIAN_TEXT.en });
    expect(guardianRecord({ children: 1 }, { confirmed: false, lang: "es", channel: "solicitud", at })).toBeNull();
  });

  it("REQ-11410: lo guardado se vuelve a leer; un registro raro se descarta (regla 8)", () => {
    const r = guardianRecord({ children: 0, infants: 1 }, { confirmed: true, lang: "es", channel: "mila", at: new Date("2026-12-13T00:00:00Z") });
    expect(parseGuardianRecord(JSON.parse(JSON.stringify(r)))).toEqual(r);
    expect(parseGuardianRecord("basura")).toBeNull();
    expect(parseGuardianRecord(null)).toBeNull();
  });
});
