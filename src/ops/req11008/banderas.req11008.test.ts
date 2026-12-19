/**
 * REQ-11008 (lote 00): banderas CUMPLIDO sin prueba propia. Cada prueba lee el valor vigente en wrangler.jsonc
 * y lo pasa por la función pura que decide el comportamiento, para que un cambio de valor o de regla la ponga en rojo.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { wranglerVars, flaggedSmokePages } from "@/site/lib/pages";
import { trasladosView } from "@/transfers/lib/page-mode";
import { visibilityFromEnv, isKindVisible } from "@/trips/lib/visibility";
import { onlinePaymentsFromEnv } from "@/trips/lib/guarantees";
import { isSearchFuzzy } from "@/search/fuzzy";
import { isSearchSuggest } from "@/search/suggest";
import { localeUrlsEnabled } from "@/i18n/lib/flags";
import { taxonomyPublishEnabled } from "@/taxonomy/lib/publish";
import { taxonomyFiltersEnabled, FORMATO_LABEL } from "@/taxonomy/lib/filters";
import { taxonomyLabelsEnabled } from "@/taxonomy/lib/copy";
import { isCookiesPolicyEnabled } from "@/legal/lib/cookies";
import { isMarketingConsentEnabled } from "@/legal/lib/marketing-consent";

import { expandirWrangler } from "@/site/lib/banderas";
const vars = wranglerVars(expandirWrangler(readFileSync("wrangler.jsonc", "utf8")));
const smoke = JSON.parse(readFileSync("tests/smoke/pages.json", "utf8")) as { flagged?: Record<string, string[]> };

describe("REQ-11008 lote 00: banderas encendidas", () => {
  // REQ-158
  it("REQ-158: TRANSPORT_ENABLED en \"true\" muestra el transporte turístico y los viajes de tipo transporte", () => {
    expect(vars.TRANSPORT_ENABLED).toBe("true");
    expect(trasladosView(vars).transport).toBe(true);
    expect(trasladosView(vars).found).toBe(true);
    expect(isKindVisible("transporte", visibilityFromEnv(vars))).toBe(true);
    expect(isKindVisible("transporte", visibilityFromEnv({ ...vars, TRANSPORT_ENABLED: "false" }))).toBe(false);
  });

  // REQ-610
  it("REQ-610: STRIPE_ENABLED en \"true\" activa los pagos en línea (garantía de pago con tarjeta)", () => {
    expect(vars.STRIPE_ENABLED).toBe("true");
    expect(onlinePaymentsFromEnv({ STRIPE_ENABLED: vars.STRIPE_ENABLED })).toBe(true);
    expect(onlinePaymentsFromEnv({ STRIPE_ENABLED: "false" })).toBe(false);
  });

  // REQ-611
  it("REQ-611: SEARCH_FUZZY_ENABLED en \"true\" sobre SEARCH_V2_ENABLED en \"true\"", () => {
    expect(vars.SEARCH_V2_ENABLED).toBe("true");
    expect(vars.SEARCH_FUZZY_ENABLED).toBe("true");
    expect(isSearchFuzzy(vars.SEARCH_FUZZY_ENABLED)).toBe(true);
    expect(isSearchFuzzy("1")).toBe(false);
  });

  // REQ-612
  it("REQ-612: SEARCH_SUGGEST_ENABLED en \"true\" enciende el autocompletado", () => {
    expect(vars.SEARCH_SUGGEST_ENABLED).toBe("true");
    expect(isSearchSuggest(vars.SEARCH_SUGGEST_ENABLED)).toBe(true);
    expect(isSearchSuggest(undefined)).toBe(false);
  });

  // REQ-677
  it("REQ-677: LOCALE_URLS_ENABLED en \"true\" y el humo recorre /en/, /en/tours, /en/destinos y una ficha en inglés", () => {
    // REQ-11427: la lista «true,traducir-viajes[,traducir-tours]» (cron de traducciones) mantiene las URL por idioma.
    // REQ-11519: y la palabra «descripciones-propias» (cron de descripción propia por ficha).
    expect(vars.LOCALE_URLS_ENABLED).toMatch(/^true(,(traducir-viajes|traducir-tours|descripciones-propias))*$/);
    expect(localeUrlsEnabled(vars)).toBe(true);
    const pages = flaggedSmokePages(smoke.flagged, vars, {});
    expect(pages).toEqual(expect.arrayContaining(["/en/", "/en/tours", "/en/destinos", "/en/destinos/mx/ciudad-de-mexico"]));
    expect(flaggedSmokePages(smoke.flagged, { ...vars, LOCALE_URLS_ENABLED: "false" }, {})).not.toContain("/en/");
  });

  // REQ-1300
  it("REQ-1300: TAXONOMY_PUBLISH_ENABLED en \"true\" publica la taxonomía", () => {
    expect(vars.TAXONOMY_PUBLISH_ENABLED).toBe("true");
    expect(taxonomyPublishEnabled(vars)).toBe(true);
  });

  // REQ-1301
  it("REQ-1301: TAXONOMY_FILTERS_ENABLED en \"true\" y el filtro ya no trae «Visitas guiadas y Pieza libre»", () => {
    expect(vars.TAXONOMY_FILTERS_ENABLED).toBe("true");
    expect(taxonomyFiltersEnabled(vars)).toBe(true);
    const labels = Object.values(FORMATO_LABEL).map((l) => l.es);
    expect(labels).not.toContain("Visitas guiadas y Pieza libre");
    expect(labels).toEqual(expect.arrayContaining(["Pieza libre", "Visita guiada"]));
  });

  // REQ-1302
  it("REQ-1302: TAXONOMY_LABELS_ENABLED en \"true\" (con la publicación encendida) pinta las etiquetas nuevas", () => {
    expect(vars.TAXONOMY_LABELS_ENABLED).toBe("true");
    expect(taxonomyLabelsEnabled(vars)).toBe(true);
    expect(taxonomyLabelsEnabled({ ...vars, TAXONOMY_PUBLISH_ENABLED: "false" })).toBe(false);
  });

  // REQ-1313
  it("REQ-1313: COOKIES_POLICY_ENABLED y MARKETING_CONSENT_ENABLED en \"true\"", () => {
    expect(vars.COOKIES_POLICY_ENABLED).toBe("true");
    expect(vars.MARKETING_CONSENT_ENABLED).toBe("true");
    expect(isCookiesPolicyEnabled(vars.COOKIES_POLICY_ENABLED)).toBe(true);
    expect(isMarketingConsentEnabled(vars.MARKETING_CONSENT_ENABLED)).toBe(true);
  });
});
