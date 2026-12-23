// REQ-11008 (lote 05): folios CUMPLIDO sin prueba; aquí, los que son bandera, configuración o documento del repo.
// npx vitest run src/ops/req11008/banderas-config.req11008-l05.test.ts
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { wranglerVars } from "@/site/lib/pages";
import { cartAddOn } from "@/cart/lib/flags";
import { addonsOn } from "@/ficha/lib/flags";
import { addonCards } from "@/ficha/lib/addons";
import { tripAddons } from "@/ficha/lib/trip-addons";
import { bookingFlowUnicoOn } from "@/booking/lib/flow";

import { expandirWrangler } from "@/site/lib/banderas";
const vars = wranglerVars(expandirWrangler(readFileSync("wrangler.jsonc", "utf8")));
const PROD = "travelpuzzle.com.mx";

// REQ-10951
describe("REQ-10951: CART_ADD_ENABLED encendida en producción tras el OK visual del PO", () => {
  it("REQ-10951: wrangler.jsonc tiene CART_ADD_ENABLED=\"true\" y con ese valor «Agregar a mi viaje» sale en el host de producción", () => {
    expect(["true", "mila-preview", "mila"]).toContain(vars.CART_ADD_ENABLED); // REQ-11429: "mila-preview"/"mila" = carrito igual que "true" en producción
    expect(cartAddOn(vars, PROD)).toBe(true);
    // El regreso documentado ("preview") la apaga en producción.
    expect(cartAddOn({ ...vars, CART_ADD_ENABLED: "preview" }, PROD)).toBe(false);
  });
});

// REQ-10953
describe("REQ-10953: «SIN CAMBIO» del PO (26-11-2026): Big Bus queda pendiente", () => {
  // Firma nueva (PO, tarjeta 22-12-2026 06:58 UTC: compra de prueba en preview, producción apagada): REQ-3329.
  it("REQ-10953: BIGBUS_OCTO_ENABLED solo en \"preview\" (producción apagada) y su entorno en \"test\"", () => {
    expect(vars.BIGBUS_OCTO_ENABLED).toBe("preview");
    expect(vars.BIGBUS_OCTO_ENV).toBe("test");
  });
});

// REQ-10553
describe("REQ-10553: G7 encendido de reservas de Tangol tras bandera (hoy BOOKING_FLOW_UNICO_ENABLED, REQ-10952)", () => {
  it("REQ-10553: el paso de reserva va tras bandera: apagada no sale, «preview» solo fuera de producción, y hoy está \"true\" por firma del PO", () => {
    expect(bookingFlowUnicoOn({ BOOKING_FLOW_UNICO_ENABLED: "false" }, PROD)).toBe(false);
    expect(bookingFlowUnicoOn({ BOOKING_FLOW_UNICO_ENABLED: "preview" }, PROD)).toBe(false);
    expect(vars.BOOKING_FLOW_UNICO_ENABLED).toBe("true");
    expect(bookingFlowUnicoOn(vars, PROD)).toBe(true);
  });
});

// REQ-11180
describe("REQ-11180: FICHA_ADDONS_ENABLED encendida: el bloque 12 muestra los adicionales", () => {
  it("REQ-11180: el valor de wrangler.jsonc (hoy \"panel\", ampliación de REQ-11226) enciende los adicionales de la ficha", () => {
    expect(["true", "panel"]).toContain(vars.FICHA_ADDONS_ENABLED);
    expect(addonsOn(vars)).toBe(true);
    expect(addonsOn({ FICHA_ADDONS_ENABLED: "false" })).toBe(false);
  });
  it("REQ-11180: con adicionales de un import real, las tarjetas ponen los obligatorios primero, «Desde» y «A consultar»; sin adicionales, nada", () => {
    const d = JSON.parse(readFileSync("imports/fantasticachina-2027.json", "utf8")) as { trips: { trip: { extras?: unknown[]; currency?: string } }[] };
    const todos = d.trips.flatMap((t) => addonCards(tripAddons(t.trip.extras ?? [], { currency: t.trip.currency ?? "USD" }), "es", { localCurrency: false }));
    expect(todos.length).toBeGreaterThan(0);
    for (const t of d.trips) {
      const cards = addonCards(tripAddons(t.trip.extras ?? [], { currency: t.trip.currency ?? "USD" }), "es", { localCurrency: false });
      const primerOpcional = cards.findIndex((c) => !c.required);
      if (primerOpcional >= 0) expect(cards.slice(primerOpcional).some((c) => c.required)).toBe(false);
    }
    expect(todos.some((c) => c.requiredLabel === "Obligatorio")).toBe(true);
    for (const c of todos) {
      if (c.quote) expect(c.priceLabel).toBe("A consultar");
    }
    expect(addonCards([], "es", { localCurrency: false })).toEqual([]);
  });
});

// REQ-11222
describe("REQ-11222: «SI FUSIUONALO Y PRENDELO D EUNA VEZ»: migración 0039 y dos banderas encendidas", () => {
  it("REQ-11222: existe la migración 0039 que crea MarketingPreference y wrangler.jsonc enciende MARKETING_CONSENT_ENABLED y FREETOUR_POSTTOUR_PROMO_ENABLED", () => {
    const sql = readFileSync("migrations/0039_marketing_preference.sql", "utf8");
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS "MarketingPreference"/);
    expect(vars.MARKETING_CONSENT_ENABLED).toBe("true");
    expect(vars.FREETOUR_POSTTOUR_PROMO_ENABLED).toBe("true");
  });
});

// REQ-11045
describe("REQ-11045: «Menores ya, mayores aparte»", () => {
  it("REQ-11045: el lockfile trae wrangler 4.171.0 y @opennextjs/cloudflare 1.20.20; Next sigue en 15 y Prisma en 6 (mayores en plan aparte)", () => {
    const lock = JSON.parse(readFileSync("package-lock.json", "utf8")) as { packages: Record<string, { version?: string }> };
    expect(lock.packages["node_modules/wrangler"]?.version).toBe("4.171.0");
    expect(lock.packages["node_modules/@opennextjs/cloudflare"]?.version).toBe("1.20.20");
    expect(lock.packages["node_modules/next"]?.version).toMatch(/^15\./);
    expect(lock.packages["node_modules/prisma"]?.version).toMatch(/^6\./);
  });
});

// REQ-11097
describe("REQ-11097: gate de analítica firmado en docs/", () => {
  it("REQ-11097: docs/gates-auditoria-delta-2026-12-05.md registra el gate 1 con la opción A (PostHog sin cookies, persistence 'memory') y el REQ de código REQ-11107", () => {
    const doc = readFileSync("docs/gates-auditoria-delta-2026-12-05.md", "utf8");
    const fila = doc.split("\n").find((l) => l.startsWith("| 1 |")) ?? "";
    expect(fila).toContain("REQ-11097");
    expect(fila).toContain("opción A");
    expect(fila).toContain("persistence: 'memory'");
    expect(fila).toContain("REQ-11107");
  });
});

// REQ-11102
describe("REQ-11102: graphify-out/ ignorado por git", () => {
  it("REQ-11102: .gitignore tiene la línea graphify-out/ (no se versiona graphify-out/graph.json)", () => {
    const lines = readFileSync(".gitignore", "utf8").split(/\r?\n/).map((l) => l.trim());
    expect(lines).toContain("graphify-out/");
  });
});

// REQ-11269
describe("REQ-11269: SEO de Valor Proyectos comparado en docs/seo/valor-proyectos-aplicado.md", () => {
  it("REQ-11269: el documento existe y cita REQ-11270 a REQ-11276 y REQ-11280 a REQ-11283", () => {
    const doc = readFileSync("docs/seo/valor-proyectos-aplicado.md", "utf8");
    expect(doc).toContain("REQ-11269");
    for (let n = 11270; n <= 11276; n++) expect(doc).toContain(`REQ-${n}`);
    for (let n = 11280; n <= 11283; n++) expect(doc).toContain(`REQ-${n}`);
    expect(doc).toMatch(/\| Práctica de Valor Proyectos \| Travel Puzzle antes \| Qué se hace aquí \|/);
  });
});
