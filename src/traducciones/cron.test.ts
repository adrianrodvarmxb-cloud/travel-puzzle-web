// REQ-11427 REQ-11529 (traducciones a 6 idiomas) y REQ-11033 REQ-11529 (Tangol). Folio propio del cron el 21-12-2026.
// npx vitest run src/traducciones/cron.test.ts
import { describe, expect, it, vi } from "vitest";
import { fingerprint, type Translations } from "@/trips/lib/translation";
import { correrTraducciones, type CronTraduccionesDeps } from "./cron";
import { huellaTour } from "./lib/tangol";

const trip = {
  titleEs: "Clase de cocina", summaryEs: "Cocina mole", descriptionEs: "", importantInfo: "", whatToBring: "", accessibility: "",
  visaInfo: "", priceNote: "", videoCaption: "", endPoint: "", highlights: [], includes: [], excludes: [],
  itinerary: [], options: [], extras: [], meetingPoints: [],
};
const source = { title: "Clase de cocina", summary: "Cocina mole" };

/** IA falsa: antepone el idioma del prompt a cada valor. */
const iaEco = vi.fn(async (m: { content: string }[]) => {
  const items = JSON.parse(m[1].content) as Record<string, string>;
  const lang = /into ([A-Za-z ]+)\./.exec(m[0].content)?.[1] ?? "?";
  return JSON.stringify(Object.fromEntries(Object.entries(items).map(([k, v]) => [k, `${lang}:${v}`])));
});

function viajes(store: Record<string, Translations>, over: Partial<CronTraduccionesDeps["viajes"]> = {}): CronTraduccionesDeps["viajes"] {
  return {
    contar: async () => Object.keys(store).length,
    pagina: async () => Object.entries(store).map(([id, translations]) => ({ id, source, translations })),
    load: async (id) => (store[id] ? { trip, translations: store[id] } : null),
    save: async (id, t) => { store[id] = t; },
    ...over,
  };
}

const esTour = { title: "Cata de vinos", brief: "<b>Bodega</b> alta", description: "<p>Recorrido.</p>", url: "/destinos/ar/cafayate" };
function tours(filas: { tourId: string; otras: { language: string; srcHash: string | null }[] }[], guardadas: unknown[], over: Partial<CronTraduccionesDeps["tours"]> = {}): CronTraduccionesDeps["tours"] {
  const leidos = () => filas.map((f) => ({ tourId: f.tourId, es: esTour, otras: f.otras }));
  return {
    columnaHuella: async () => true,
    faltantes: async () => leidos().filter((f) => f.otras.length < 5),
    contar: async () => filas.length,
    pagina: async () => leidos(),
    guardar: async (g) => { guardadas.push(g); },
    ...over,
  };
}

function deps(over: Partial<CronTraduccionesDeps>): CronTraduccionesDeps {
  let t = 0;
  return {
    now: new Date("2026-12-17T10:01:00Z"),
    modo: { viajes: true, tours: true },
    reloj: () => (t += 10),
    ai: iaEco,
    viajes: viajes({}),
    tours: tours([], []),
    ...over,
  };
}

describe("REQ-11427: corrida del cron de traducciones", () => {
  it("REQ-11529 REQ-11427: apagado no lee nada ni llama a la IA", async () => {
    const ai = vi.fn();
    const contar = vi.fn();
    const r = await correrTraducciones(deps({ modo: { viajes: false, tours: false }, ai, viajes: viajes({}, { contar }) }));
    expect(r.skipped).toBe(true);
    expect(ai).not.toHaveBeenCalled();
    expect(contar).not.toHaveBeenCalled();
  });

  it("REQ-11529 REQ-11427: traduce los viajes pendientes con tope de 3 llamadas a la IA por corrida y respeta lo manual", async () => {
    const manual = { text: "Cooking class (a mano)", src: "vieja", manual: true };
    const store: Record<string, Translations> = { a: { en: { title: manual } }, b: {} };
    const ai = vi.fn(iaEco);
    const r = await correrTraducciones(deps({ modo: { viajes: true, tours: false }, ai, viajes: viajes(store) }));
    expect(ai).toHaveBeenCalledTimes(3);
    expect(r.llamadas).toBe(3);
    expect(store.a.en?.title).toEqual(manual); // nunca se pisa lo editado a mano
    expect(store.a.en?.summary).toEqual({ text: "English:Cocina mole", src: fingerprint("Cocina mole"), manual: false });
    expect(store.a.pt?.title.text).toBe("Brazilian Portuguese:Clase de cocina");
    expect(r.viajes.map((v) => `${v.id}:${v.lang}`)).toEqual(["a:en", "a:pt", "a:de"]);
    expect(r.ok).toBe(true);
  });

  it("REQ-11529 REQ-11427: si falla un viaje, sigue con el siguiente y lo reporta", async () => {
    const store: Record<string, Translations> = { a: {}, b: {} };
    const r = await correrTraducciones(deps({
      modo: { viajes: true, tours: false },
      viajes: viajes(store, { load: async (id) => { if (id === "a") throw new Error("D1 ocupada"); return { trip, translations: store[id] }; } }),
    }));
    expect(r.errores[0]).toMatch(/a en: D1 ocupada/);
    expect(r.viajes.map((v) => v.id)).toEqual(["b", "b", "b"]);
    expect(r.ok).toBe(false);
  });

  it("REQ-11529 REQ-11427: deja de pedir a la IA al vencer el plazo de la corrida", async () => {
    let t = 0;
    const ai = vi.fn(iaEco);
    const r = await correrTraducciones(deps({ modo: { viajes: true, tours: false }, ai, reloj: () => (t += 60_000), viajes: viajes({ a: {} }) }));
    expect(ai.mock.calls.length).toBeLessThan(3);
    expect(r.llamadas).toBe(ai.mock.calls.length);
  });
});

describe("REQ-11733: ninguna página se queda sin turno", () => {
  // 14 páginas de viajes y el turno de viajes solo en corridas pares: antes las páginas nones nunca salían primero.
  const total = 279;
  const corridas = Array.from({ length: 28 }, (_, i) => new Date(Date.UTC(2026, 11, 22, 0, 1) + i * 180_000));

  it("REQ-11733: los tours ocupan sus corridas y aun así se revisan las 14 páginas de viajes", async () => {
    const vistas = new Set<number>();
    for (const now of corridas) {
      const pagina = vi.fn(async (offset: number) => { vistas.add(offset / 20); return [{ id: `v${offset}`, source, translations: {} }]; });
      await correrTraducciones(deps({ now, viajes: viajes({}, { contar: async () => total, pagina, load: async () => ({ trip, translations: {} }) }), tours: tours([{ tourId: "t1", otras: [] }], []) }));
    }
    expect(vistas.size).toBe(14);
  });

  it("REQ-11733: si una página ya está traducida pasa a las siguientes, con tope de 4 por corrida", async () => {
    const pagina = vi.fn(async () => []);
    await correrTraducciones(deps({ modo: { viajes: true, tours: false }, viajes: viajes({}, { contar: async () => total, pagina }) }));
    expect(pagina).toHaveBeenCalledTimes(4);
    expect(new Set((pagina.mock.calls as unknown as number[][]).map((c) => c[0])).size).toBe(4);
  });

  it("REQ-11733: la ventana de tours sin inglés también recorre toda la lista", async () => {
    const lista = Array.from({ length: 60 }, (_, i) => ({ tourId: `t${i}`, es: esTour, otras: [] }));
    const vistos = new Set<string>();
    for (const now of corridas) {
      const guardar = vi.fn(async (g: { tourId: string }) => { vistos.add(String(Math.floor(Number(g.tourId.slice(1)) / 5))); });
      await correrTraducciones(deps({ now, viajes: viajes({ a: {}, b: {} }), tours: tours([], [], { sinIngles: async () => lista, guardar }) }));
    }
    expect(vistos.size).toBe(12);
  });
});

describe("REQ-11033: tours de Tangol en el mismo cron", () => {
  it("REQ-11529 REQ-11033: crea la fila del idioma con la huella del español y la url de la fila 'es'; nunca escribe 'es'", async () => {
    const guardadas: { tourId: string; language: string; srcHash: string; url: string; fila: unknown }[] = [];
    const r = await correrTraducciones(deps({ modo: { viajes: false, tours: true }, tours: tours([{ tourId: "t1", otras: [] }], guardadas as unknown[]) }));
    expect(guardadas.map((g) => g.language)).toEqual(["en", "pt", "de"]);
    expect(guardadas[0]).toEqual({ tourId: "t1", language: "en", srcHash: huellaTour(esTour), url: "/destinos/ar/cafayate", fila: { title: "English:Cata de vinos", brief: "English:Bodega alta", description: "English:<p>Recorrido.</p>" } });
    expect(r.tours).toHaveLength(3);
  });

  it("REQ-11529 REQ-11033: sin la migración 0049 se salta Tangol y sigue con los viajes", async () => {
    const guardar = vi.fn();
    const store: Record<string, Translations> = { a: {} };
    const r = await correrTraducciones(deps({ now: new Date("2026-12-17T10:04:00Z"), viajes: viajes(store), tours: tours([{ tourId: "t1", otras: [] }], [], { columnaHuella: async () => false, guardar }) }));
    expect(guardar).not.toHaveBeenCalled();
    expect(r.saltos).toContain("tours: falta la migración 0049 (srcHash)");
    expect(r.viajes.length).toBeGreaterThan(0);
  });

  it("REQ-11529 REQ-11033: sin faltantes revisa la página del reloj y solo retraduce lo viejo; la fila sin huella no se toca", async () => {
    const h = huellaTour(esTour);
    const guardadas: { language: string }[] = [];
    const faltantes = vi.fn(async () => []);
    const otras = [{ language: "en", srcHash: "vieja" }, { language: "pt", srcHash: h }, { language: "de", srcHash: null }, { language: "fr", srcHash: h }, { language: "it", srcHash: h }];
    await correrTraducciones(deps({ modo: { viajes: false, tours: true }, tours: tours([{ tourId: "t1", otras }], guardadas, { faltantes }) }));
    expect(faltantes).toHaveBeenCalled();
    expect(guardadas.map((g) => g.language)).toEqual(["en"]);
  });

  it("REQ-11529 REQ-11033: si la IA no devuelve todas las piezas, no guarda y pasa al siguiente tour", async () => {
    const guardadas: { tourId: string }[] = [];
    let n = 0;
    const ai = vi.fn(async (m: { content: string }[]) => (++n === 1 ? "{}" : iaEco(m)));
    const r = await correrTraducciones(deps({ modo: { viajes: false, tours: true }, ai, tours: tours([{ tourId: "t1", otras: [] }, { tourId: "t2", otras: [] }], guardadas) }));
    expect(r.errores[0]).toMatch(/t1 en: traducción incompleta/);
    expect(guardadas.map((g) => g.tourId)).toEqual(["t2", "t2"]);
  });
});

// REQ-11694: el inglés primero. Las versiones pt/fr/de/it de las fichas van con noindex (REQ-662) y la versión en inglés solo se
// indexa con título en inglés; antes cada tour se traducía a los 5 idiomas antes de pasar al siguiente (91 de 1,404 en 2.5 días).
describe("REQ-11694: tours de Tangol, el inglés primero", () => {
  it("REQ-11694: mientras haya tours sin inglés, solo traduce el inglés de cada uno y pasa al siguiente", async () => {
    const guardadas: { tourId: string; language: string }[] = [];
    const filas = [{ tourId: "t1", otras: [] }, { tourId: "t2", otras: [] }, { tourId: "t3", otras: [{ language: "en", srcHash: huellaTour(esTour) }] }];
    const leidos = () => filas.map((f) => ({ tourId: f.tourId, es: esTour, otras: f.otras }));
    const faltantes = vi.fn(async () => leidos());
    const r = await correrTraducciones(deps({ modo: { viajes: false, tours: true }, tours: tours(filas, guardadas, { faltantes, sinIngles: async () => leidos().filter((f) => !f.otras.some((o) => o.language === "en")) }) }));
    expect(r.tours.map((t) => `${t.tourId}:${t.lang}`)).toEqual(["t1:en", "t2:en"]);
    expect(guardadas.every((g) => g.language === "en")).toBe(true);
    expect(faltantes).not.toHaveBeenCalled();
  });

  it("REQ-11694: sin tours pendientes de inglés, sigue como antes con los demás idiomas", async () => {
    const guardadas: { tourId: string; language: string }[] = [];
    const h = huellaTour(esTour);
    const filas = [{ tourId: "t1", otras: [{ language: "en", srcHash: h }] }];
    const r = await correrTraducciones(deps({ modo: { viajes: false, tours: true }, tours: tours(filas, guardadas, { sinIngles: async () => [] }) }));
    expect(r.tours.map((t) => `${t.tourId}:${t.lang}`)).toEqual(["t1:pt", "t1:de", "t1:fr"]);
  });

  it("REQ-11694: la consulta de tours sin inglés pide la fila «en» y usa el índice de proveedor", async () => {
    const { SQL_TOURS_SIN_INGLES } = await import("./lib/tangol");
    expect(SQL_TOURS_SIN_INGLES).toMatch(/"language" = 'en'/);
    expect(SQL_TOURS_SIN_INGLES).toMatch(/\+t\."isActive" = 1/);
    expect(SQL_TOURS_SIN_INGLES).toMatch(/LIMIT \?1/);
  });
});

// REQ-11704: «Incluye», «No incluye», punto de encuentro e información importante de Tangol, traducidos en la misma llamada.
describe("REQ-11704: piezas prácticas de Tangol en el cron", () => {
  const practicaEs = { includes: ["Traslado"], excludes: ["Propina"], meetingPoint: "<p>Hotel céntrico</p>", providerNotes: "<p>Llevar abrigo.</p>" };
  const conPractica = (filas: { tourId: string; otras: { language: string; srcHash: string | null }[] }[]) =>
    filas.map((f) => ({ tourId: f.tourId, es: esTour, otras: f.otras, practica: practicaEs }));

  it("REQ-11704: al traducir el inglés de un tour, traduce sus piezas prácticas en la misma llamada y las guarda", async () => {
    const guardadas: { tourId: string; language: string }[] = [];
    const practicas: { tourId: string; language: string; practica: { includes: string[]; meetingPoint: string | null } }[] = [];
    const filas = [{ tourId: "t1", otras: [] }];
    const ai = vi.fn(iaEco);
    const r = await correrTraducciones(deps({ ai, modo: { viajes: false, tours: true }, tours: tours(filas, guardadas, {
      sinIngles: async () => conPractica(filas),
      practica: { tablaExiste: async () => true, pendientes: async () => [], guardar: async (g) => { practicas.push(g); } },
    }) }));
    expect(r.tours.map((t) => `${t.tourId}:${t.lang}`)).toEqual(["t1:en"]);
    expect(ai).toHaveBeenCalledTimes(1);
    expect(practicas).toHaveLength(1);
    expect(practicas[0].language).toBe("en");
    expect(practicas[0].practica.includes[0]).toMatch(/^English:Traslado$/);
    expect(practicas[0].practica.meetingPoint).toMatch(/Hotel céntrico/);
  });

  it("REQ-11704: sin la tabla nueva, traduce el tour como antes y no guarda piezas prácticas", async () => {
    const guardadas: { tourId: string; language: string }[] = [];
    const guardar = vi.fn();
    const filas = [{ tourId: "t1", otras: [] }];
    const r = await correrTraducciones(deps({ modo: { viajes: false, tours: true }, tours: tours(filas, guardadas, {
      sinIngles: async () => conPractica(filas),
      practica: { tablaExiste: async () => false, pendientes: async () => [], guardar },
    }) }));
    expect(r.tours.map((t) => `${t.tourId}:${t.lang}`)).toEqual(["t1:en"]);
    expect(guardar).not.toHaveBeenCalled();
  });

  it("REQ-11704: con tiempo de sobra, traduce las piezas de los tours que ya tenían el idioma, primero el inglés", async () => {
    const practicas: { tourId: string; language: string }[] = [];
    const r = await correrTraducciones(deps({ modo: { viajes: false, tours: true }, tours: tours([], [], {
      sinIngles: async () => [],
      practica: {
        tablaExiste: async () => true,
        pendientes: async () => [{ tourId: "t9", language: "en", es: practicaEs }, { tourId: "t8", language: "pt", es: practicaEs }],
        guardar: async (g) => { practicas.push(g); },
      },
    }) }));
    expect(practicas.map((p) => `${p.tourId}:${p.language}`)).toEqual(["t9:en", "t8:pt"]);
    expect(r.errores).toEqual([]);
  });
});

// REQ-11694 (revisión en producción, 20-12-2026 21:31-21:58 UTC): tras publicar, el inglés de Tangol se quedó en 98 tours. La
// lista «sin inglés» siempre empezaba por los mismos tours largos que la IA no termina (se pierden términos protegidos), y
// cada corrida gastaba sus 3 llamadas en ellos. Ahora la ventana de 5 tours avanza con el reloj sobre un lote más grande.
describe("REQ-11694: un tour que siempre falla no atora el inglés de los demás", () => {
  it("REQ-11694: en corridas seguidas traduce otros tours aunque los primeros de la lista siempre fallen", async () => {
    const guardadas: { tourId: string; language: string }[] = [];
    // t00 y t01 son «difíciles»: la IA nunca los termina. Los demás salen bien.
    const leidos = Array.from({ length: 12 }, (_, i) => ({
      tourId: `t${String(i).padStart(2, "0")}`, otras: [] as { language: string; srcHash: string | null }[],
      // Como los de producción (descripciones de 4,000 a 6,000 caracteres): cada difícil gasta 2 llamadas.
      es: i < 2 ? { ...esTour, title: `Dificil ${i}`, description: `<p>${"Islas y volcanes. ".repeat(160)}</p><p>${"Lobos marinos. ".repeat(160)}</p>` } : { ...esTour, title: `Cata ${i}` },
    }));
    const sinIngles = vi.fn(async (limit: number) => leidos.filter((t) => !guardadas.some((g) => g.tourId === t.tourId)).slice(0, limit));
    let fallidas = 0;
    const ai = async (m: { content: string }[]) => (/Dificil|Islas y volcanes|Lobos marinos/.test(m[1].content) ? (fallidas++, "{}") : iaEco(m));
    for (const minuto of [1, 4, 7, 10, 13, 16]) {
      await correrTraducciones(deps({ now: new Date(Date.UTC(2026, 11, 20, 21, minuto)), modo: { viajes: false, tours: true }, ai, tours: tours([], guardadas, { sinIngles }) }));
    }
    expect(fallidas).toBeGreaterThan(0);
    expect(guardadas.filter((g) => g.language === "en").length).toBeGreaterThanOrEqual(6);
    expect(sinIngles).toHaveBeenCalledWith(60);
  });
});
