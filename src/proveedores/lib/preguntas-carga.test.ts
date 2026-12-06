// REQ-10813 (plan REQ-3457 §3 y §8): carga inicial de las preguntas abiertas de los 7 proveedores publicados.
// npx vitest run src/proveedores/lib/preguntas-carga.test.ts
import { describe, it, expect } from "vitest";
import { PREGUNTAS_INICIALES, PUBLICADOS_G5, REVISIONES, motivoSinRevision, motivosReformuladas, preguntasPorCargar, sinMontos, sqlCargaPreguntas, sqlRegresoPreguntas, resumenPreguntas, validarCarga, type RevisionCompleta } from "./preguntas-carga";
import { leerPreguntas, abiertas, textoRecordatorio } from "./preguntas";
import { DIRECTORIO_APROBADO } from "./directorio";

const HOY = "2026-11-21";

const REVISADO: RevisionCompleta = { fecha: "2026-11-21", hilos: 3, adjuntos: true, contrato: true, expediente: "proveedores/x-expediente.md", contestadas: 0, quitadas: {} };

describe("REQ-10813: las preguntas iniciales son las de los 7 publicados (G5-A), sin montos ni datos fiscales", () => {
  it("REQ-10813: cubre exactamente a los 7 publicados del directorio (Tangol va por API, no por correo) y cada id existe en el directorio", () => {
    expect(Object.keys(PREGUNTAS_INICIALES).sort()).toEqual([...PUBLICADOS_G5].sort());
    const ids = new Set(DIRECTORIO_APROBADO.map((p) => p.id));
    for (const id of PUBLICADOS_G5) expect(ids.has(id), id).toBe(true);
    expect(PUBLICADOS_G5).not.toContain("tangol");
    expect(PUBLICADOS_G5).not.toContain("freetour");
  });
  it("REQ-10813: cada proveedor tiene entre 3 y 6 preguntas de venta (hasta 5 salen arriba) y al menos una de alta; ids únicos; es y en; `desde` y `req`", () => {
    for (const [id, lista] of Object.entries(PREGUNTAS_INICIALES)) {
      const venta = lista.filter((p) => p.tema !== "alta");
      expect(venta.length, id).toBeGreaterThanOrEqual(3);
      expect(venta.length, id).toBeLessThanOrEqual(6);
      expect(lista.some((p) => p.tema === "alta"), id).toBe(true);
      expect(new Set(lista.map((p) => p.id)).size, id).toBe(lista.length);
      for (const p of lista) {
        expect(p.id.startsWith(`${id}:`), p.id).toBe(true);
        expect(p.es.length, p.id).toBeGreaterThan(10);
        expect(p.en.length, p.id).toBeGreaterThan(10);
        expect(p.desde, p.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(p.cerrada, p.id).toBeNull();
        expect(p.req === null || /^REQ-\d+$/.test(p.req), p.id).toBe(true);
      }
    }
  });
  it("REQ-10813: ninguna pregunta trae montos, porcentajes, cuentas ni datos fiscales (`sinMontos`)", () => {
    for (const lista of Object.values(PREGUNTAS_INICIALES)) for (const p of lista) {
      expect(sinMontos(p.es), p.id).toBe(true);
      expect(sinMontos(p.en), p.id).toBe(true);
    }
    expect(sinMontos("La tarifa es de USD 1,200 por persona")).toBe(false);
    expect(sinMontos("comisión del 20 %")).toBe(false);
    expect(sinMontos("cuenta 0123456789")).toBe(false);
    expect(sinMontos("RFC de la empresa")).toBe(false);
    expect(sinMontos("¿Hay salidas del 18 al 30 de enero de 2027?")).toBe(true);
  });
  it("REQ-10813: lo que se carga lo lee `leerPreguntas` tal cual y el recordatorio sale con hasta 5 puntos arriba y el cierre abajo", () => {
    for (const [id, lista] of Object.entries(PREGUNTAS_INICIALES)) {
      const leidas = leerPreguntas(JSON.stringify(lista));
      expect(leidas, id).toHaveLength(lista.length);
      expect(abiertas(leidas), id).toHaveLength(lista.length);
      const rec = textoRecordatorio({ preguntas: leidas, idioma: "es", alta: [] });
      expect(rec.arriba.length, id).toBeGreaterThanOrEqual(1);
      expect(rec.arriba.length, id).toBeLessThanOrEqual(5);
      expect(rec.cierre.length, id).toBeGreaterThanOrEqual(1);
    }
  });
});

describe("REQ-10813: SQL de carga con punto de regreso; simula por defecto", () => {
  it("REQ-10813: un UPDATE por proveedor, solo sobre `preguntas` y `updatedAt`, con el JSON escapado; nada más se toca", () => {
    const sql = sqlCargaPreguntas({ "destino-colombia": PREGUNTAS_INICIALES["destino-colombia"] }, HOY);
    const lineas = sql.trim().split("\n");
    expect(lineas).toHaveLength(1);
    expect(lineas[0]).toMatch(/^UPDATE "Proveedor" SET "preguntas" = '\[.*\]', "updatedAt" = '2026-11-21T[^']*' WHERE "id" = 'destino-colombia' AND "publicado" = 1;$/);
    expect(lineas[0]).not.toMatch(/INSERT|DELETE|DROP/);
    const sqlTodos = sqlCargaPreguntas(PREGUNTAS_INICIALES, HOY);
    expect(sqlTodos.trim().split("\n")).toHaveLength(PUBLICADOS_G5.length);
  });
  it("REQ-10813: el regreso deja la columna en '[]' solo en esos proveedores (REQ-10649), y el respaldo previo es un SELECT de solo lectura", () => {
    const r = sqlRegresoPreguntas(["destino-colombia", "big-bus-tours"]);
    expect(r.respaldo).toBe(`SELECT "id", "preguntas" FROM "Proveedor" WHERE "id" IN ('destino-colombia', 'big-bus-tours');`);
    expect(r.regreso.trim().split("\n")).toEqual([
      `UPDATE "Proveedor" SET "preguntas" = '[]' WHERE "id" = 'destino-colombia';`,
      `UPDATE "Proveedor" SET "preguntas" = '[]' WHERE "id" = 'big-bus-tours';`,
    ]);
  });
  it("REQ-10813: `validarCarga` rechaza un proveedor que no está publicado en el directorio, una columna ya con preguntas (no se pisa) o un monto", () => {
    const base = { "destino-colombia": PREGUNTAS_INICIALES["destino-colombia"] };
    expect(validarCarga(base, DIRECTORIO_APROBADO, { "destino-colombia": "[]" }, { "destino-colombia": REVISADO })).toEqual([]);
    expect(validarCarga({ ...base, "kyoto-tours": PREGUNTAS_INICIALES["destino-colombia"] }, DIRECTORIO_APROBADO, {}, { "destino-colombia": REVISADO })).toContain("kyoto-tours: no está publicado en el directorio");
    expect(validarCarga(base, DIRECTORIO_APROBADO, { "destino-colombia": JSON.stringify(PREGUNTAS_INICIALES["destino-colombia"]) }, { "destino-colombia": REVISADO })).toContain("destino-colombia: ya tiene preguntas cargadas; no se pisan");
    const conMonto = { "destino-colombia": [{ ...PREGUNTAS_INICIALES["destino-colombia"][0], es: "¿La tarifa es USD 900?" }] };
    expect(validarCarga(conMonto, DIRECTORIO_APROBADO, {}, { "destino-colombia": REVISADO }).join(" ")).toMatch(/monto/);
  });
  it("REQ-10813: el resumen dice cuántas preguntas por proveedor y por tema, para el aviso al PO", () => {
    const r = resumenPreguntas(PREGUNTAS_INICIALES);
    expect(r.proveedores).toBe(7);
    expect(r.total).toBe(Object.values(PREGUNTAS_INICIALES).reduce((s, l) => s + l.length, 0));
    expect(r.porProveedor["big-bus-tours"]).toBeGreaterThan(0);
    expect(Object.keys(r.porTema).sort()).toEqual(["alta", "calendario", "cancelacion", "pago", "tarifas"].filter((t) => r.porTema[t as keyof typeof r.porTema] !== undefined).sort());
  });
});

describe("REQ-10850: ninguna pregunta a un proveedor sin revisión completa", () => {
  it("REQ-11123: Inca World ya tiene revisión completa (tarifario B2B leído desde Drive): pasa el candado; Destino Colombia queda fuera porque los enlaces de su boletín del 23 nov no se pudieron abrir", () => {
    const r = REVISIONES["inca-world-peru"];
    expect(r?.adjuntos).toBe(true);
    expect(r?.fecha).toBe("2026-12-06");
    expect(r?.expediente).toBe("proveedores/inca-world-expediente-2026-11-17.md");
    expect(motivoSinRevision("inca-world-peru", r)).toBeNull();
    expect(validarCarga({ "inca-world-peru": preguntasPorCargar("inca-world-peru") }, DIRECTORIO_APROBADO, {})).toEqual([]);
  });

  it("REQ-11128: Destino Colombia ya tiene revisión completa (los 21 circuitos 2027 del boletín del 23 nov abiertos); se quita la de tarifas y la de términos pide el enlace que da 404", () => {
    const r = REVISIONES["destino-colombia"];
    expect(r?.adjuntos).toBe(true);
    expect(r?.fecha).toBe("2026-12-06");
    expect(motivoSinRevision("destino-colombia", r)).toBeNull();
    expect(validarCarga({ "destino-colombia": preguntasPorCargar("destino-colombia") }, DIRECTORIO_APROBADO, {})).toEqual([]);
    expect(motivosReformuladas("destino-colombia", r)).toEqual([]);
    expect(preguntasPorCargar("destino-colombia").map((p) => p.id)).toEqual(["destino-colombia:04", "destino-colombia:05"]);
    expect(r?.quitadas["destino-colombia:02"]).toMatch(/Circuitos por Colombia 2027/);
    const q4 = preguntasPorCargar("destino-colombia").find((p) => p.id === "destino-colombia:04");
    expect(q4?.es).toMatch(/404/);
    expect(q4?.en).toMatch(/404/);
  });

  it("REQ-10850: a Inca World se le quitan las 3 preguntas que César contestó el 5 y el 9 de nov (cancelación, tarifas y contacto/fotos); quedan calendario y alta sin datos legales", () => {
    expect(preguntasPorCargar("inca-world-peru").map((p) => p.id)).toEqual(["inca-world-peru:03", "inca-world-peru:05"]);
    const q5 = PREGUNTAS_INICIALES["inca-world-peru"].find((p) => p.id === "inca-world-peru:05");
    expect(q5?.es).not.toMatch(/datos legales/i);
    expect(q5?.en).not.toMatch(/legal details/i);
    const q3 = PREGUNTAS_INICIALES["inca-world-peru"].find((p) => p.id === "inca-world-peru:03");
    expect(q3?.es).toMatch(/Ruta del Sur/);
    expect(q3?.en).toMatch(/Ruta del Sur/);
  });

  it("REQ-10850: lo ya contestado no se carga; Fantástica China queda sin preguntas y las quitadas cuadran con las contestadas", () => {
    expect(preguntasPorCargar("fantastica-china")).toEqual([]);
    expect(preguntasPorCargar("exotic-escapes").map((p) => p.id)).toEqual(["exotic-escapes:03", "exotic-escapes:05"]);
    for (const id of PUBLICADOS_G5) {
      const r = REVISIONES[id];
      if (!r) continue;
      // REQ-11128: desde el 6 dic todas las revisiones están completas (Destino Colombia ya con su boletín abierto).
      expect(motivoSinRevision(id, r)).toBeNull();
      expect(Object.keys(r.quitadas).length).toBe(r.contestadas);
      for (const q of Object.keys(r.quitadas)) expect(PREGUNTAS_INICIALES[id].some((p) => p.id === q)).toBe(true);
    }
  });

  it("REQ-10850: una revisión sin contrato, sin adjuntos o sin hilos leídos no cuenta", () => {
    expect(motivoSinRevision("x", { ...REVISADO, contrato: false })).toMatch(/falta contrato/);
    expect(motivoSinRevision("x", { ...REVISADO, adjuntos: false, hilos: 0 })).toMatch(/falta hilos, adjuntos/);
    expect(motivoSinRevision("x", { ...REVISADO, expediente: "" })).toMatch(/falta expediente/);
    expect(motivoSinRevision("x", { ...REVISADO, contestadas: 2 })).toMatch(/cuenta de quitadas/);
    expect(motivoSinRevision("x", REVISADO)).toBeNull();
  });

  it("REQ-10850: con la revisión completa de un proveedor, solo ese proveedor se puede cargar", () => {
    const m = validarCarga({ "destino-colombia": PREGUNTAS_INICIALES["destino-colombia"], "extime-travel": PREGUNTAS_INICIALES["extime-travel"] }, DIRECTORIO_APROBADO, {}, { "destino-colombia": REVISADO });
    expect(m.some((x) => x.startsWith("destino-colombia"))).toBe(false);
    expect(m).toContain("extime-travel: sin revisión completa de hilos, adjuntos, contrato y expediente (REQ-10850)");
  });
});

describe("REQ-11123: revisión del 6 dic 2026 (cita REQ-10813 y REQ-10850): se quita lo contestado y lo abierto se reformula a lo que falta", () => {
  it("REQ-11123: quedan Big Bus 3, Extime 1, Exotic 2, Turismo Asiático 3, Inca World 2 y Fantástica China 0", () => {
    const ids = (id: (typeof PUBLICADOS_G5)[number]) => preguntasPorCargar(id).map((p) => p.id);
    expect(ids("big-bus-tours")).toEqual(["big-bus-tours:01", "big-bus-tours:02", "big-bus-tours:04"]);
    expect(ids("extime-travel")).toEqual(["extime-travel:05"]);
    expect(ids("exotic-escapes")).toEqual(["exotic-escapes:03", "exotic-escapes:05"]);
    expect(ids("turismo-asiatico")).toEqual(["turismo-asiatico:01", "turismo-asiatico:02", "turismo-asiatico:04"]);
    expect(ids("inca-world-peru")).toEqual(["inca-world-peru:03", "inca-world-peru:05"]);
    expect(ids("fantastica-china")).toEqual([]);
  });
  it("REQ-11123: lo que se carga es la versión reformulada y la lista inicial no cambia", () => {
    const bb = preguntasPorCargar("big-bus-tours");
    expect(bb.find((p) => p.id === "big-bus-tours:04")?.es).toMatch(/Global Trade Agreement/);
    expect(PREGUNTAS_INICIALES["big-bus-tours"].find((p) => p.id === "big-bus-tours:04")?.es).toMatch(/términos y condiciones para socios/);
    const inca = preguntasPorCargar("inca-world-peru");
    expect(inca.find((p) => p.id === "inca-world-peru:03")?.es).toMatch(/Ruta del Sur/);
    expect(inca.find((p) => p.id === "inca-world-peru:03")?.es).not.toMatch(/Descubriendo el Perú/);
    expect(inca.find((p) => p.id === "inca-world-peru:05")?.es).not.toMatch(/forma y el plazo/i);
    for (const p of inca) expect(p.cerrada).toBeNull();
  });
  it("REQ-11123: toda reformulación tiene fuente, existe, no está quitada y no trae montos; el candado la revisa", () => {
    for (const id of PUBLICADOS_G5) expect(motivosReformuladas(id, REVISIONES[id]), id).toEqual([]);
    const base = REVISIONES["extime-travel"]!;
    const mala: RevisionCompleta = { ...base, reformuladas: { "extime-travel:01": { es: "¿Cuesta EUR 90?", en: "Is it EUR 90?", fuente: "" } } };
    const m = motivosReformuladas("extime-travel", mala);
    expect(m).toContain("extime-travel:01: reformulada y quitada a la vez");
    expect(m).toContain("extime-travel:01: reformulada sin fuente");
    expect(m.join(" ")).toMatch(/monto/);
    expect(validarCarga({ "extime-travel": preguntasPorCargar("extime-travel", { "extime-travel": mala }) }, DIRECTORIO_APROBADO, {}, { "extime-travel": mala }).join(" ")).toMatch(/reformulada/);
  });
  it("REQ-11123: los 5 que pasan el candado (sin Destino Colombia ni Fantástica China) suman 11 preguntas y generan un UPDATE cada uno", () => {
    const ids = ["big-bus-tours", "extime-travel", "exotic-escapes", "turismo-asiatico", "inca-world-peru"] as const;
    const carga = Object.fromEntries(ids.map((id) => [id, preguntasPorCargar(id)]));
    expect(validarCarga(carga, DIRECTORIO_APROBADO, {})).toEqual([]);
    expect(resumenPreguntas(carga).total).toBe(11);
    expect(sqlCargaPreguntas(carga, "2026-12-06").trim().split("\n")).toHaveLength(5);
  });
});
