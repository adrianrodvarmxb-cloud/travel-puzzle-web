// REQ-11427 REQ-11529 (traducciones a 6 idiomas; folio propio del cron el 21-12-2026). npx vitest run src/traducciones/lib/plan.test.ts
import { describe, expect, it } from "vitest";
import { fingerprint, type Translations } from "@/trips/lib/translation";
import { CADA_MINUTOS, corridaN, elegirViajes, offsetPorReloj, ordenDeLados, tocaCorrer } from "./plan";

describe("REQ-11427: cuándo corre y qué página revisa (sin estado guardado)", () => {
  it("REQ-11529 REQ-11427: corre cada 3 minutos, fuera del minuto en punto (minuto % 3 === 1)", () => {
    expect(CADA_MINUTOS).toBe(3);
    expect(tocaCorrer(new Date("2026-12-17T10:01:00Z"))).toBe(true);
    expect(tocaCorrer(new Date("2026-12-17T10:04:00Z"))).toBe(true);
    expect(tocaCorrer(new Date("2026-12-17T10:00:00Z"))).toBe(false);
    expect(tocaCorrer(new Date("2026-12-17T10:02:00Z"))).toBe(false);
  });

  it("REQ-11529 REQ-11427: la página avanza con el reloj y da la vuelta", () => {
    expect(offsetPorReloj(0, 279, 20)).toBe(0);
    expect(offsetPorReloj(1, 279, 20)).toBe(20);
    expect(offsetPorReloj(13, 279, 20)).toBe(260);
    expect(offsetPorReloj(14, 279, 20)).toBe(0);
    expect(offsetPorReloj(5, 0, 20)).toBe(0);
    expect(corridaN(new Date("2026-12-17T10:04:00Z"))).toBe(corridaN(new Date("2026-12-17T10:01:00Z")) + 1);
  });

  it("REQ-11529 REQ-11427: alterna viajes y tours; con una sola parte encendida, solo esa", () => {
    expect(ordenDeLados(2, { viajes: true, tours: true })).toEqual(["viajes", "tours"]);
    expect(ordenDeLados(3, { viajes: true, tours: true })).toEqual(["tours", "viajes"]);
    expect(ordenDeLados(3, { viajes: true, tours: false })).toEqual(["viajes"]);
    expect(ordenDeLados(2, { viajes: false, tours: false })).toEqual([]);
  });
});

describe("REQ-11427: elegir viajes con textos pendientes, sin pisar lo manual", () => {
  const source = { title: "Clase de cocina", summary: "Cocina mole" };
  const entrada = (text: string, src: string, manual = false) => ({ text, src, manual });
  it("REQ-11529 REQ-11427: idiomas pendientes en orden en, pt, de, fr, it; al día o manual no cuentan", () => {
    const completo = (l: string) => ({ title: entrada(`${l}:t`, fingerprint(source.title)), summary: entrada(`${l}:s`, fingerprint(source.summary)) });
    const t: Translations = {
      en: completo("en"),
      pt: { title: entrada("manual", "vieja", true), summary: entrada("pt:s", fingerprint(source.summary)) }, // manual con español nuevo: no se toca
      de: { title: entrada("de:t", "vieja") }, // español cambió y falta el resumen
      fr: completo("fr"),
    };
    expect(elegirViajes([{ id: "a", source, translations: t }])).toEqual([{ id: "a", langs: ["de", "it"] }]);
  });
  it("REQ-11529 REQ-11427: un viaje ya traducido no se elige", () => {
    const full = Object.fromEntries(["en", "pt", "de", "fr", "it"].map((l) => [l, { title: entrada("x", fingerprint(source.title)), summary: entrada("y", fingerprint(source.summary)) }])) as Translations;
    expect(elegirViajes([{ id: "a", source, translations: full }, { id: "b", source, translations: {} }])).toEqual([{ id: "b", langs: ["en", "pt", "de", "fr", "it"] }]);
  });
});

describe("REQ-11427: enganche en el cron del Worker", () => {
  it("REQ-11529 REQ-11427: worker.ts llama /api/cron/traducciones con el secreto del cron solo cuando toca (cada 3 minutos)", async () => {
    const { readFileSync } = await import("node:fs");
    const w = readFileSync("worker.ts", "utf8");
    expect(w).toMatch(/import \{ tocaCorrer as tocaTraducciones \} from "\.\/src\/traducciones\/lib\/plan"/);
    expect(w).toMatch(/if \(tocaTraducciones\(now\)\) \{\s*const traducciones = new Request\("https:\/\/internal\/api\/cron\/traducciones", \{ headers: \{ authorization: `Bearer \$\{env\.CRON_SECRET\}` \} \}\)/);
  });
});
