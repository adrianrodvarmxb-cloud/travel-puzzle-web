import { describe, expect, it } from "vitest";
import {
  CONSENT_VERSION, CONSENT_COPY, consentToRecord, freetourPostTourAllowed, isUnsubscribeToken, unsubscribeLinks,
} from "./consent";

const pref = (o: Partial<{ consentAt: string | null; optOutAt: string | null }> = {}) => ({ consentAt: "2026-12-11T00:00:00.000Z", optOutAt: null, ...o });

describe("REQ-11202: consentimiento de recomendaciones guardado al reservar", () => {
  it("REQ-11202: solo hay consentimiento con la casilla en true exacto y la bandera encendida (casilla sin marcar por omisión)", () => {
    expect(consentToRecord(true, true)).toBe(true);
    for (const v of [undefined, null, false, "true", "on", 1]) expect(consentToRecord(v, true)).toBe(false);
    expect(consentToRecord(true, false)).toBe(false);
  });
  it("REQ-11202: el texto es separado, opcional, dice que no condiciona la reserva y que la baja es en un clic; versión fechada", () => {
    expect(CONSENT_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(CONSENT_COPY.es.label).toContain("recomendaciones de experiencias");
    expect(CONSENT_COPY.es.hint).toContain("no afecta tu reserva");
    expect(CONSENT_COPY.es.hint).toContain("un clic");
    expect(CONSENT_COPY.en.hint).toContain("one click");
    expect(JSON.stringify(CONSENT_COPY)).not.toMatch(/freetour/i);
  });
});

describe("REQ-11204: «Más planes» con FREETOUR solo después del tour, con consentimiento y sin baja", () => {
  it("REQ-11204: bandera encendida + correo de después del tour + consentimiento vigente = sí", () => {
    expect(freetourPostTourAllowed({ flag: true, kind: "review", pref: pref(), noPublicidad: false })).toBe(true);
  });
  it("REQ-11204: cualquier pieza que falte = no (falla cerrada)", () => {
    expect(freetourPostTourAllowed({ flag: false, kind: "review", pref: pref(), noPublicidad: false })).toBe(false);
    for (const kind of ["confirmation", "reminder48", "dayOf", "modified", "canceled"] as const) expect(freetourPostTourAllowed({ flag: true, kind, pref: pref(), noPublicidad: false })).toBe(false);
    expect(freetourPostTourAllowed({ flag: true, kind: "review", pref: null, noPublicidad: false })).toBe(false);
    expect(freetourPostTourAllowed({ flag: true, kind: "review", pref: pref({ consentAt: null }), noPublicidad: false })).toBe(false);
    expect(freetourPostTourAllowed({ flag: true, kind: "review", pref: pref({ optOutAt: "2026-12-12T00:00:00.000Z" }), noPublicidad: false })).toBe(false);
    expect(freetourPostTourAllowed({ flag: true, kind: "review", pref: pref(), noPublicidad: true })).toBe(false); // REQ-267
  });
  it("REQ-11204: sin la lista «No publicidad» manda el consentimiento guardado (REQ-267: el PO no exige la lista)", () => {
    expect(freetourPostTourAllowed({ flag: true, kind: "review", pref: pref(), noPublicidad: undefined })).toBe(true);
  });
});

describe("REQ-11203: baja en un clic", () => {
  it("REQ-11203: enlace visible y cabeceras List-Unsubscribe y List-Unsubscribe-Post (RFC 8058)", () => {
    const t = "a".repeat(43);
    expect(unsubscribeLinks("https://travelpuzzle.com.mx/", t)).toEqual({
      url: `https://travelpuzzle.com.mx/baja/${t}`,
      headers: { "List-Unsubscribe": `<https://travelpuzzle.com.mx/api/baja/${t}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    });
  });
  it("REQ-11203: solo acepta tokens con el formato que se genera (base64url de 32 bytes)", () => {
    expect(isUnsubscribeToken("A_b-".repeat(10) + "abc")).toBe(true);
    expect(isUnsubscribeToken("corto")).toBe(false);
    expect(isUnsubscribeToken("a".repeat(42) + "/")).toBe(false);
    expect(isUnsubscribeToken(undefined)).toBe(false);
  });
});

describe("REQ-11203: token de baja", () => {
  it("REQ-11203: 32 bytes en base64url, válido para isUnsubscribeToken", async () => {
    const { newUnsubscribeToken } = await import("./consent");
    const t = newUnsubscribeToken(() => new Uint8Array(32).fill(255));
    expect(t).toBe("_".repeat(42) + "8");
    expect(isUnsubscribeToken(newUnsubscribeToken())).toBe(true);
  });
});

describe("REQ-11202: campo de la casilla en el cuerpo de la reserva", () => {
  it("REQ-11202: con la bandera apagada no viaja nada; encendida viaja tal cual (sin marcar = false)", async () => {
    const { consentField } = await import("./consent");
    expect(consentField(false, true)).toEqual({});
    expect(consentField(true, false)).toEqual({ marketingConsent: false });
    expect(consentField(true, true)).toEqual({ marketingConsent: true });
  });
});
