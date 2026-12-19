// REQ-11008 (lote 02): folios CUMPLIDO que no tenían prueba con su ID. Cada bloque prueba el criterio de su fila.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { sqlite } from "@/ingest/test-utils";
import { wranglerVars } from "@/site/lib/pages";
import { resolveFreetourConfig } from "@/freetour/lib/hosts";
import { eventDetailPath } from "@/freetour/lib/event-path";
import { chooseCurrency } from "@/octo/lib/pricing";
import { classify } from "@/taxonomy/lib/classify";
import { DEFAULT_DICTIONARY, DEFAULT_MAPPINGS } from "@/taxonomy/data";
import { taxonomySyncEnabled } from "@/taxonomy/lib/run-plan";
import { hiddenProviders } from "@/catalog/lib/provider-visibility";
import { fechaPartido, TANGOL_PARTIDOS_PROVIDER_ID } from "@/tangol/lib/partidos";
import { legacyTourCanonical } from "@/seo/lib/legacy-canonical";
import { destinationTree } from "@/destinations/lib/catalog";
import { fx, tour } from "@/destinations/fixtures/destinos";
import { startRequestHold, type HoldDeps } from "@/payments/hold";
import { buildCheckoutParams } from "@/payments/lib/checkout";
import { documentFor, planImportArchive } from "@/ingest/lib/import-archive";

import { expandirWrangler } from "@/site/lib/banderas";
const wrangler = expandirWrangler(readFileSync("wrangler.jsonc", "utf8"));

// REQ-3422
describe("REQ-3422: migración 0029_octo_booking.sql (OctoBooking y OctoCatalogPlan, solo agrega)", () => {
  const file = "migrations/0029_octo_booking.sql";
  it("REQ-3422: crea las dos tablas en SQLite real, es idempotente y no borra ni altera nada", () => {
    const sql = readFileSync(file, "utf8");
    expect(sql).not.toMatch(/^\s*(DROP|ALTER|DELETE|UPDATE)\b/im);
    const db = sqlite(file, file); // correrla dos veces no falla (IF NOT EXISTS)
    const tablas = (db.prepare(`SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`).all() as { name: string }[]).map((r) => r.name);
    expect(tablas).toEqual(expect.arrayContaining(["OctoBooking", "OctoCatalogPlan"]));
    const idx = (db.prepare(`SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='OctoBooking'`).all() as { name: string }[]).map((r) => r.name);
    expect(idx).toEqual(expect.arrayContaining(["OctoBooking_uuid_key", "OctoBooking_requestId_idx", "OctoBooking_paymentId_idx"]));
  });
});

// REQ-3434
describe("REQ-3434: monedas de Big Bus, opción A (pedir precios en USD por la API)", () => {
  it("REQ-3434: si el producto ofrece USD se pide en USD aunque su moneda base sea GBP/AED/AUD; sin USD, EUR o MXN; si no, la base", () => {
    expect(chooseCurrency({ availableCurrencies: ["GBP", "USD"], defaultCurrency: "GBP" })).toBe("USD");
    expect(chooseCurrency({ availableCurrencies: ["AED", "USD", "EUR"], defaultCurrency: "AED" })).toBe("USD");
    expect(chooseCurrency({ availableCurrencies: ["AUD", "EUR"], defaultCurrency: "AUD" })).toBe("EUR");
    expect(chooseCurrency({ availableCurrencies: ["AUD"], defaultCurrency: "AUD" })).toBe("AUD");
  });
});

// REQ-3496
describe("REQ-3496: FREETOUR_API_VERSION=\"2.2\" en wrangler.jsonc", () => {
  it("REQ-3496: la variable vale 2.2 y con ella el host va a /v.2.2 y el detalle de la salida a /events/{id}", () => {
    const v = wranglerVars(wrangler).FREETOUR_API_VERSION;
    expect(v).toBe("2.2");
    const cfg = resolveFreetourConfig({ FREETOUR_EMAIL: "x@example.com", FREETOUR_PASSWORD: "p", FREETOUR_ENV: "production", FREETOUR_API_VERSION: v });
    expect(cfg.apiVersion).toBe("2.2");
    expect(cfg.baseUrl).toMatch(/\/v\.2\.2$/);
    expect(eventDetailPath(cfg.apiVersion, 631715598)).toBe("/events/631715598");
    // regreso: sin la variable vuelve a 2.0 y a /event/{id}
    const sin = resolveFreetourConfig({ FREETOUR_EMAIL: "x@example.com", FREETOUR_PASSWORD: "p" });
    expect(sin.apiVersion).toBe("2.0");
    expect(eventDetailPath(sin.apiVersion, 1)).toBe("/event/1");
  });
});

// REQ-3513
describe("REQ-3513: .gitattributes une STATUS.md y docs/requisitos.md (merge=union)", () => {
  it("REQ-3513: las dos rutas llevan merge=union", () => {
    const lines = readFileSync(".gitattributes", "utf8").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
    expect(lines).toContain("STATUS.md merge=union");
    expect(lines).toContain("docs/requisitos.md merge=union");
  });
});

// REQ-10522
describe("REQ-10522: registro del incidente INC-018 en docs/incidentes/INC-018.md", () => {
  it("REQ-10522: el documento existe, es INC-018, trae causa raíz y por qué ningún test lo detectó", () => {
    const doc = readFileSync("docs/incidentes/INC-018.md", "utf8");
    expect(doc).toMatch(/^# INC-018/);
    expect(doc).toMatch(/## \d+\. Causa raíz/);
    expect(doc).toMatch(/Praga/);
    expect(doc).toMatch(/ningún test|ninguna prueba|ningún test lo detectó|no lo detect/i);
  });
});

// REQ-10533
describe("REQ-10533: sin anexo de netos; código único por viaje ligado al documento original (ProviderRecord)", () => {
  it("REQ-10533: cada viaje queda en ProviderRecord con su código Travel Puzzle, el código del proveedor y el archivo original; sin netos", async () => {
    const now = new Date("2026-11-14T12:00:00Z");
    const bundle = { agency: { id: "ag-ext", initials: "EXT" }, trips: [{ ref: "AAA", trip: { kind: "circuito", titleEs: "Demo" } }] };
    const doc = await documentFor("extime", "Programa Invierno 2026.xlsx", new TextEncoder().encode("demo"), now);
    const p = await planImportArchive(bundle, { runId: "r1", now, doc });
    const row = p.writes[0].row;
    expect(row).toMatchObject({ provider: "extime", externalId: "AAA", experienceKind: "trip", experienceId: "ext-aaa", sourceDocKey: doc.key });
    expect(doc.key).toContain("Programa-Invierno-2026.xlsx");
    expect(Object.keys(row).join(" ")).not.toMatch(/net|neto|commission|comision|markup/i);
  });
});

// REQ-10584
describe("REQ-10584: decisión 5, cobro en viajes solo con retención", () => {
  it("REQ-10584: la solicitud de un viaje crea el checkout con hold=true y Stripe lo arma con captura manual", async () => {
    const calls: unknown[] = [];
    const d: HoldDeps = {
      holdFlag: "true", stripeFlag: "true",
      findByRef: async () => ({ id: "req-1", kind: "reserva", estimate: 1500, currency: "USD" }),
      createHold: async (i) => { calls.push(i); return { ok: true, url: "https://checkout.stripe.com/c/1", centavos: 1 }; },
    };
    expect(await startRequestHold("TP-1", d)).toEqual({ url: "https://checkout.stripe.com/c/1" });
    expect(calls).toEqual([expect.objectContaining({ requestId: "req-1", hold: true, kind: "total", amount: 1500 })]);
    const params = buildCheckoutParams({ paymentId: "p", requestId: "req-1", ref: "TP-1", tripTitle: "Viaje", kind: "total", centavos: 150000, email: "a@example.com", siteUrl: "https://x", expiresAt: 1, manualCapture: true });
    expect(params["payment_intent_data[capture_method]"]).toBe("manual");
  });
});

// REQ-10585
describe("REQ-10585: decisión 6, /tours/{id} es la misma ficha; /destinos sigue siendo la canónica", () => {
  it("REQ-10585: el canonical de /tours/{id} apunta a su ficha de /destinos; sin ficha allí, se queda en /tours/{id}", () => {
    const t = tour(10, 1, { title: "Centro Histórico" });
    const tree = destinationTree({ ...fx, tours: [t], trips: [], now: new Date("2026-11-14T12:00:00Z") });
    expect(legacyTourCanonical(tree, t.id)).toMatch(/^\/destinos\/[a-z]{2}\/[a-z0-9-]+\/[a-z0-9-]+$/);
    expect(legacyTourCanonical(tree, "otro")).toBe("/tours/otro");
  });
});

// REQ-10587
describe("REQ-10587: decisión 8, la clasificación vive en memoria; las tablas no se recalculan", () => {
  it("REQ-10587: classify calcula formato y temas en memoria, determinista, sin base; el recálculo a tablas sigue apagado", () => {
    const input = { proveedor: "freetour", categoriaId: 12, precio: 0, durationMinutes: 120, titulo: "Free tour por el barrio judío | Jewish quarter free tour", resumen: "" };
    const a = classify(input, DEFAULT_DICTIONARY, DEFAULT_MAPPINGS);
    expect(a.formato).not.toBe("por-revisar");
    expect(classify(input, DEFAULT_DICTIONARY, DEFAULT_MAPPINGS)).toEqual(a);
    expect(["false", "guardar", "guardar,leer"]).toContain(wranglerVars(wrangler).TAXONOMY_SYNC_ENABLED); // REQ-11445
    expect(taxonomySyncEnabled({ TAXONOMY_SYNC_ENABLED: wranglerVars(wrangler).TAXONOMY_SYNC_ENABLED })).toBe(false);
  });
});

// REQ-10599
describe("REQ-10599: decisión 21, entradas a partidos después de la ficha única, boleto con fecha fija, tras su bandera", () => {
  it("REQ-10599: los partidos tienen proveedor propio que solo se ve con su bandera y la de Tangol; cada uno lleva su fecha fija", () => {
    expect(hiddenProviders({ TANGOL_ENABLED: "true", TANGOL_PARTIDOS_ENABLED: "false" })).toContain(TANGOL_PARTIDOS_PROVIDER_ID);
    expect(hiddenProviders({ TANGOL_ENABLED: "false", TANGOL_PARTIDOS_ENABLED: "true" })).toContain(TANGOL_PARTIDOS_PROVIDER_ID);
    expect(hiddenProviders({ TANGOL_ENABLED: "true", TANGOL_PARTIDOS_ENABLED: "true" })).not.toContain(TANGOL_PARTIDOS_PROVIDER_ID);
    expect(fechaPartido({ Dia: 14, Mes: 12, Ano: 2026, Fecha: null })).toBe("2026-12-14");
    expect(fechaPartido({ Dia: null, Mes: null, Ano: null, Fecha: null })).toBeNull();
  });
});
