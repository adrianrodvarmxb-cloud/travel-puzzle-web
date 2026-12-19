// REQ-11427 REQ-11529 (folio de las traducciones a 6 idiomas; el folio propio de este cron se asigna el 21-12-2026, tras el
// congelamiento de folios) y REQ-11033 REQ-11529 (traducción de Tangol, gate #4 del 6-12-2026: «déjalo tras bandera en false»).
// npx vitest run src/traducciones/lib/modo.test.ts
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { listaDeBandera, traduccionesModo, valorEncendido, TOKEN_TOURS, TOKEN_VIAJES } from "./modo";
import { localeUrlsEnabled } from "@/i18n/lib/flags";
import { flaggedSmokePages } from "@/site/lib/pages";

import { expandirWrangler } from "@/site/lib/banderas";
const valorEnWrangler = () => expandirWrangler(readFileSync("wrangler.jsonc", "utf8")).match(/"LOCALE_URLS_ENABLED":\s*"([^"]*)"/)?.[1];

describe("REQ-11427: interruptor del cron de traducciones sin variable nueva (valor-lista de LOCALE_URLS_ENABLED)", () => {
  it("REQ-11529 REQ-11427: lee la lista separada por comas y sin espacios", () => {
    expect(listaDeBandera(" true , traducir-viajes ,")).toEqual(["true", "traducir-viajes"]);
    expect(listaDeBandera(undefined)).toEqual([]);
  });

  it("REQ-11529 REQ-11427: \"true\" (hoy) deja el cron apagado; cada palabra enciende solo su parte", () => {
    expect(traduccionesModo({ LOCALE_URLS_ENABLED: "true" })).toEqual({ viajes: false, tours: false });
    expect(traduccionesModo({})).toEqual({ viajes: false, tours: false });
    expect(traduccionesModo({ LOCALE_URLS_ENABLED: `true,${TOKEN_VIAJES}` })).toEqual({ viajes: true, tours: false });
    expect(traduccionesModo({ LOCALE_URLS_ENABLED: `true,${TOKEN_VIAJES},${TOKEN_TOURS}` })).toEqual({ viajes: true, tours: true });
    expect(TOKEN_VIAJES).toBe("traducir-viajes");
    expect(TOKEN_TOURS).toBe("traducir-tours");
  });

  it("REQ-11529 REQ-11427: las URL por idioma siguen encendidas con la lista (la palabra \"true\" manda) y apagadas sin ella", () => {
    expect(valorEncendido("true")).toBe(true);
    expect(valorEncendido("true,traducir-viajes")).toBe(true);
    expect(valorEncendido("traducir-viajes")).toBe(false);
    expect(valorEncendido("false")).toBe(false);
    expect(localeUrlsEnabled({ LOCALE_URLS_ENABLED: "true,traducir-viajes,traducir-tours" })).toBe(true);
    expect(localeUrlsEnabled({ LOCALE_URLS_ENABLED: "traducir-viajes" })).toBe(false);
    expect(localeUrlsEnabled({ LOCALE_URLS_ENABLED: "false" })).toBe(false);
  });

  it("REQ-11529 REQ-11427: el humo sigue recorriendo /en/ cuando la lista trae \"true\"", () => {
    const flagged = { LOCALE_URLS_ENABLED: ["/en/"] };
    expect(flaggedSmokePages(flagged, { LOCALE_URLS_ENABLED: "true,traducir-viajes" }, {})).toEqual(["/en/"]);
    expect(flaggedSmokePages(flagged, { LOCALE_URLS_ENABLED: "false" }, {})).toEqual([]);
  });

  // Decisión del PO (17-12-2026, tarjeta «Publicar todo y traducir viajes»): viajes y, ya con la 0049 aplicada, Tangol.
  it("REQ-11529 REQ-11427: wrangler.jsonc enciende viajes y Tangol y conserva las URL por idioma", () => {
    const v = valorEnWrangler();
    expect(v).toBeDefined();
    expect(traduccionesModo({ LOCALE_URLS_ENABLED: v })).toEqual({ viajes: true, tours: true });
    expect(localeUrlsEnabled({ LOCALE_URLS_ENABLED: v })).toBe(true);
  });
});
