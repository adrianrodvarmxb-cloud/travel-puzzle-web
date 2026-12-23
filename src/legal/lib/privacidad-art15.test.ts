import { describe, it, expect } from "vitest";
import { PRIVACIDAD_INTEGRAL, PRIVACIDAD_SIMPLIFICADO } from "./privacidad";

// REQ-12249
const NECESARIAS = (t: string) => t.slice(0, t.search(/El envío de publicidad/));

describe("Aviso de privacidad · art. 15 de la LFPDPPP", () => {
  it("REQ-12249: identifica los datos sensibles en el integral y en el simplificado", () => {
    for (const t of [PRIVACIDAD_INTEGRAL, PRIVACIDAD_SIMPLIFICADO]) expect(t).toContain("son datos personales sensibles; los tratamos solo con su consentimiento expreso");
  });
  it("REQ-12249: publicidad y productos nuevos no están entre las finalidades necesarias", () => {
    expect(NECESARIAS(PRIVACIDAD_INTEGRAL)).not.toMatch(/publicidad relevante|nuevos productos/i);
    expect(NECESARIAS(PRIVACIDAD_INTEGRAL)).toContain("Informar sobre cambios en el servicio contratado.");
    for (const t of [PRIVACIDAD_INTEGRAL, PRIVACIDAD_SIMPLIFICADO]) expect(t).toMatch(/nuevos productos y servicios[^.]*no son necesarias/);
  });
  it("REQ-12249: menciona menores y Google Analytics solo con «Aceptar»", () => {
    expect(PRIVACIDAD_INTEGRAL).toContain("Cuando reserva para menores de edad");
    expect(PRIVACIDAD_INTEGRAL).toContain("- Google Analytics: mide el uso del sitio, solo si usted pulsa «Aceptar» en el aviso de cookies.");
  });
});
