import { describe, expect, it } from "vitest";
import { PRIVACIDAD_INTEGRAL } from "./privacidad";
import { TERMINOS } from "./terminos";
import { politicaCookiesVigente } from "./cookies";
import { traduccionesViejas, versionTraducida } from "./traducciones";
import { cargarTraducciones } from "./traducciones/cargar";

describe("REQ-12439: el aviso integral cubre a quienes firman acuerdos", () => {
  const seccion = PRIVACIDAD_INTEGRAL.split("\n## ").find((s) => s.startsWith("Firmantes de acuerdos con proveedores")) ?? "";

  it("REQ-12439: dice datos, finalidad, encargado, plazo, obligatoriedad y derechos", () => {
    for (const dato of ["identificación oficial con fotografía", "solo para comprobar quién firma", "Netlify, Inc.", "Estados Unidos", "10 años más", "obligatoria para firmar en línea", "firma autógrafa", "info@travelpuzzle.com.mx"])
      expect(seccion).toContain(dato);
  });

  it.each(["en", "pt", "fr", "de", "it"] as const)("REQ-12439: la traducción %s está al día y lo incluye", async (lang) => {
    const v = versionTraducida("privacidad", lang, PRIVACIDAD_INTEGRAL, await cargarTraducciones(lang));
    expect(v?.markup).toContain("Netlify, Inc.");
  });

  it("REQ-12439: ninguna traducción legal queda vieja (el sitio mostraría español)", async () => {
    const todas = Object.fromEntries(await Promise.all((["en", "pt", "fr", "de", "it"] as const).map(async (l) => [l, await cargarTraducciones(l)] as const)));
    expect(traduccionesViejas({ terminos: TERMINOS, privacidad: PRIVACIDAD_INTEGRAL, cookies: politicaCookiesVigente(new Date().toISOString().slice(0, 10))?.texto ?? "" }, todas)).toEqual([]);
  });
});
