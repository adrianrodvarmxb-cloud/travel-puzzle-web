import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import { createDestinationsRepo, type D1Read } from "@/destinations/repository";
import { buildPrompt, sourceStrings } from "@/trips/lib/translation";
import { formatCount } from "@/home/lib/format";
import { corregirTexto } from "./correccion-agencia";
import { lineaFuente } from "./visa-pais";

type Db = { exec: (s: string) => void; prepare: (s: string) => { all: (...v: unknown[]) => Record<string, unknown>[] } };
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Db };

const viaje = {
  titleEs: "Castillos", summaryEs: "", descriptionEs: "", importantInfo: "", whatToBring: "", accessibility: "", visaInfo: "", priceNote: "", videoCaption: "", endPoint: "",
  highlights: [], includes: [], excludes: [], itinerary: [], options: [], extras: [],
  meetingPoints: [{ name: "Tu hotel en París", instructions: "Recogida" }],
};

describe("REQ-12362: la ficha traducida no deja textos en español ni mezcla en alemán", () => {
  it("REQ-12362: el nombre del punto de encuentro entra a la traducción", () => {
    expect(sourceStrings(viaje)["meetingPoints.0.name"]).toBe("Tu hotel en París");
  });
  it("REQ-12362: alemán corregido al leer («beim Veranstalter») y la IA trata de Sie", () => {
    expect(corregirTexto("die Verfügbarkeit bei der Veranstalter vor", "de")).toBe("die Verfügbarkeit beim Veranstalter vor");
    expect(buildPrompt("de", {})[0].content).toContain("«Sie»");
    expect(buildPrompt("fr", {})[0].content).not.toContain("«Sie»");
  });
  it("REQ-12362: la fuente de visa no dice «Unión Europea» en otro idioma", () => {
    const f = [{ nombre: "Unión Europea · EES (travel-europe.europa.eu)", url: "" }] as never;
    expect(lineaFuente(f, "de")).toContain("Europäische Union");
    expect(lineaFuente(f, "de")).not.toContain("Unión Europea");
    expect(lineaFuente(f, "es")).toContain("Unión Europea");
  });
});

describe("REQ-12362: alemán sin tuteo y migas traducidas para Google", () => {
  it("REQ-12362: los textos alemanes revisados tratan de Sie", () => {
    const archivos = ["accounts/lib/sign-in-copy", "booking/lib/reserva-copy", "cart/lib/pago-copy", "contact/lib/copy", "home/lib/copy", "trips/lib/copy", "lib/translations/de"];
    const tuteo = /\b(Schreib uns|schreib uns|Versuch es|Versuche eine|Warte eine|Sende uns|Aktualisiere die|Wähle (ein|eine)\b|wähle ein|helfen dir|haben dir|Zoome in|tippe auf|stornierst)/;
    for (const a of archivos) expect(readFileSync(`src/${a}.ts`, "utf8").match(tuteo)?.[0], a).toBeUndefined();
  });
  it("REQ-12362: la miga del JSON-LD del viaje lleva el título traducido", () => {
    expect(readFileSync("src/app/destinos/[pais]/[ciudad]/[slug]/page.tsx", "utf8")).toContain("ultima.name = miga.name");
  });
});

describe("REQ-12365: idioma de títulos y números", () => {
  it("REQ-12365: miles por idioma", () => {
    expect(formatCount(9831, "de")).toBe("9.831");
    const header = readFileSync("src/components/tours/ToursHeader.tsx", "utf8");
    expect(header).toContain("formatCount(total, language)");
  });
  it("REQ-12365: un viaje sin columna titleEn usa el título en inglés de sus traducciones (hreflang es y en)", async () => {
    const d = new DatabaseSync(":memory:");
    for (const f of readdirSync("migrations").filter((x) => x.endsWith(".sql")).sort()) d.exec(readFileSync(`migrations/${f}`, "utf8"));
    d.exec("PRAGMA foreign_keys = OFF; PRAGMA ignore_check_constraints = ON");
    const cols = d.prepare(`PRAGMA table_info("Trip")`).all().filter((c) => c.notnull && c.dflt_value === null).map((c) => String(c.name));
    const insert = (id: string, extra: Record<string, string>) => {
      const row: Record<string, string> = Object.fromEntries(cols.map((c) => [c, "x"]));
      Object.assign(row, { id, slug: id, code: id, status: "published", titleEs: "Castillos", titleEn: "", ...extra });
      d.exec(`INSERT INTO "Trip" (${Object.keys(row).map((k) => `"${k}"`).join(",")}) VALUES (${Object.values(row).map((v) => `'${v}'`).join(",")})`);
    };
    insert("a", { translations: JSON.stringify({ en: { title: { text: "Loire Castles" } } }), updatedAt: "2026-12-01" });
    insert("b", { translations: "no es json", updatedAt: "2026-12-01" });
    const db: D1Read = { prepare: (s: string) => ({ bind: (...v: unknown[]) => ({ all: async () => ({ results: d.prepare(s).all(...v) }) }) }) } as D1Read;
    const trips = await createDestinationsRepo(db, { cityName: () => "", tripImage: (k) => k, tripPrice: () => null }).trips();
    expect(trips.map((t) => [t.id, t.titleEn]).sort()).toEqual([["a", "Loire Castles"], ["b", ""]]);
  });
});
