// REQ-11156: Mila le manda a Adri por WhatsApp cada seguimiento a proveedor y solo sale con su «sí» (puro).
import { describe, expect, it } from "vitest";
import { avisoParaAprobar, buscarPorCodigo, nombresRecibidos, codigoBorrador, contextoSeguimiento, leerComandoBorrador, MAX_AVISO } from "./aprobacion-whatsapp";
import { clasificar, modoBorradores, type Borrador } from "./borradores";
import type { Pregunta } from "./preguntas";

const P = (id: string, tema: Pregunta["tema"], es: string, cerrada: string | null = null): Pregunta => ({ id, tema, es, en: `${es} (en)`, req: null, desde: "2026-11-14", cerrada });
const B = (id: string, o: Partial<Borrador> = {}): Borrador => ({ id, proveedorId: "tangol", tipo: "recordatorio", para: ["r@tangol.com"], cc: [], asunto: "Re: Travel Puzzle · Tangol", texto: "Hola Hernán…",
  inReplyTo: null, enviarEn: "2026-12-12T11:00:00.000Z", estado: "programado", mensajeId: null, nota: "", editadoPor: null, enviadoEn: null, createdAt: "", updatedAt: "", ...o });

describe("REQ-11156: modo «whatsapp» reutiliza PROVEEDORES_BORRADORES_MODO (sin variable nueva)", () => {
  it("REQ-11156: «whatsapp» se lee como su propio modo; cualquier otro valor desconocido sigue siendo «manual»", () => {
    expect(modoBorradores({ PROVEEDORES_BORRADORES_MODO: "whatsapp" })).toBe("whatsapp");
    expect(modoBorradores({ PROVEEDORES_BORRADORES_MODO: "manual" })).toBe("manual");
    expect(modoBorradores({ PROVEEDORES_BORRADORES_MODO: "x" })).toBe("manual");
    expect(modoBorradores({})).toBe("manual");
  });
  it("REQ-11156: en modo «whatsapp» nada sale solo, aunque ya pasó su hora; solo el que Adri aprobó", () => {
    const lista = [B("a", { enviarEn: "2026-12-01T00:00:00.000Z" }), B("b", { enviarEn: "2026-12-01T00:00:00.000Z" })];
    const ahora = Date.parse("2026-12-12T12:00:00.000Z");
    expect(clasificar(lista, ahora, { modo: "whatsapp" }).enviar).toEqual([]);
    expect(clasificar(lista, ahora, { modo: "whatsapp" }).vencidos).toEqual([]);
    expect(clasificar(lista, ahora, { modo: "whatsapp", soloId: "b" }).enviar.map((x) => x.id)).toEqual(["b"]);
  });
});

describe("REQ-11156: código corto del borrador y comandos de Adri", () => {
  it("REQ-11156: el código sale del id (6 caracteres, mayúsculas, sin guiones)", () => {
    expect(codigoBorrador("3f2a9c1e-0000-4000-8000-000000000000")).toBe("B-3F2A9C");
  });
  it("REQ-11156: «sí», «si», «manda», «envía» u «ok» con código = enviar; «no» o «cancela» = cancelar", () => {
    expect(leerComandoBorrador("sí B-3F2A9C")).toEqual({ accion: "enviar", codigo: "B-3F2A9C" });
    expect(leerComandoBorrador("  Si b-3f2a9c ")).toEqual({ accion: "enviar", codigo: "B-3F2A9C" });
    expect(leerComandoBorrador("Manda B-3F2A9C")).toEqual({ accion: "enviar", codigo: "B-3F2A9C" });
    expect(leerComandoBorrador("envía B-3F2A9C.")).toEqual({ accion: "enviar", codigo: "B-3F2A9C" });
    expect(leerComandoBorrador("ok B-3F2A9C")).toEqual({ accion: "enviar", codigo: "B-3F2A9C" });
    expect(leerComandoBorrador("no B-3F2A9C")).toEqual({ accion: "cancelar", codigo: "B-3F2A9C" });
    expect(leerComandoBorrador("Cancela B-3F2A9C")).toEqual({ accion: "cancelar", codigo: "B-3F2A9C" });
  });
  it("REQ-11156: sin código no hay comando (un «sí» suelto nunca manda nada)", () => {
    expect(leerComandoBorrador("sí")).toBeNull();
    expect(leerComandoBorrador("sí, mándalo")).toBeNull();
    expect(leerComandoBorrador("sí B-3F2A9C y también cambia el asunto")).toBeNull();
    expect(leerComandoBorrador("confirmo T-12")).toBeNull();
  });
  it("REQ-11156: busca solo entre los «programado»; sin coincidencia o con dos, no hace nada", () => {
    const a = B("3f2a9c11-0000"), b = B("3f2a9c22-0000"), c = B("aaaaaa00-0000"), d = B("bbbbbb00-0000", { estado: "enviado" });
    expect(buscarPorCodigo([a, c, d], "B-AAAAAA")).toEqual({ ok: true, borrador: c });
    expect(buscarPorCodigo([a, b, c], "B-3F2A9C")).toEqual({ ok: false, motivo: "Hay dos borradores con B-3F2A9C; decídelo en el panel." });
    expect(buscarPorCodigo([a, c, d], "B-BBBBBB")).toEqual({ ok: false, motivo: "No encontré un borrador pendiente con B-BBBBBB (quizá ya salió o se canceló)." });
  });
});

describe("REQ-11156: lo que Mila revisó (pendientes, respuestas y documentos), en español", () => {
  it("REQ-11156: pendientes en español aunque el proveedor sea en inglés; contestadas; última respuesta; documentos recibidos y faltantes", () => {
    const t = contextoSeguimiento({ preguntas: [P("1", "tarifas", "Tarifa 2027"), P("2", "pago", "Forma de pago"), P("3", "cancelacion", "Política de cambios", "2026-12-01")],
      recibidos: ["Política de cancelación y cambios"], faltan: ["Tarifario neto vigente por temporada"], ultimoSuyo: "2026-12-01T10:00:00Z", ultimoNuestro: "2026-12-05T10:00:00Z" });
    expect(t).toBe([
      "Lo que revisé:",
      "• Pendientes (2): Tarifa 2027; Forma de pago.",
      "• Ya contestadas (1): no se vuelven a preguntar.",
      "• Su última respuesta: 2026-12-01 (nuestro último correo: 2026-12-05).",
      "• Documentos recibidos (1): Política de cancelación y cambios.",
      "• Falta para el alta (1): Tarifario neto vigente por temporada.",
    ].join("\n"));
  });
  it("REQ-11156: sin respuesta ni documentos lo dice tal cual, sin inventar", () => {
    expect(contextoSeguimiento({ preguntas: [], recibidos: [], faltan: [] })).toBe(["Lo que revisé:", "• Pendientes: ninguna pregunta abierta.", "• Su última respuesta: no ha contestado.", "• Documentos recibidos: ninguno."].join("\n"));
  });
});

describe("REQ-11156: el aviso que le llega a Adri por WhatsApp", () => {
  it("REQ-11156: lleva proveedor, código, para, asunto, lo revisado, el correo completo y cómo aprobarlo; nunca dice que ya salió", () => {
    const t = avisoParaAprobar({ borrador: B("3f2a9c1e-0000"), proveedor: "Tangol", idioma: "es", contexto: "Lo que revisé:\n• Pendientes: ninguna pregunta abierta.", enlace: "https://travelpuzzle.com.mx/admin/borradores#3f2a9c1e-0000" });
    expect(t).toBe([
      "Seguimiento a Tangol (recordatorio) · B-3F2A9C",
      "Para: r@tangol.com",
      "Asunto: Re: Travel Puzzle · Tangol",
      "",
      "Lo que revisé:\n• Pendientes: ninguna pregunta abierta.",
      "",
      "El correo (en español):",
      "Hola Hernán…",
      "",
      "No sale hasta que me digas.",
      "Responde «sí B-3F2A9C» para enviarlo o «no B-3F2A9C» para no mandarlo.",
      "Para editarlo: https://travelpuzzle.com.mx/admin/borradores#3f2a9c1e-0000",
    ].join("\n"));
  });
  it("REQ-11156: correo en inglés lo avisa; uno muy largo se recorta con «sigue en el panel» y el aviso cabe en un WhatsApp", () => {
    const t = avisoParaAprobar({ borrador: B("3f2a9c1e", { texto: "x".repeat(9000) }), proveedor: "Big Bus", idioma: "en", contexto: "Lo que revisé:", enlace: "https://s/a" });
    expect(t).toContain("El correo (en inglés):");
    expect(t).toContain("… (sigue en el panel)");
    expect(t.length).toBeLessThanOrEqual(MAX_AVISO);
    expect(t.endsWith("Para editarlo: https://s/a")).toBe(true);
  });
});

describe("REQ-11156: documentos recibidos con nombre legible", () => {
  it("REQ-11156: los ids del checklist salen en español y sin repetir; un id desconocido sale tal cual", () => {
    expect(nombresRecibidos(["tarifas", "cancelacion", "tarifas", "otro"])).toEqual(["Tarifario", "Política de cancelación", "otro"]);
  });
});
