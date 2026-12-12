// REQ-11289: «estado <proveedor>» que Adri le escribe a Mila por WhatsApp. Pura: sin base, sin red, sin reloj.
import { describe, expect, it } from "vitest";
import { buscarProveedor, leerComandoEstado, normalizar, siguientePaso, textoEstado, type ProveedorEstado } from "./estado";
import type { Borrador } from "./borradores";

const HOY = "2026-12-11T15:00:00.000Z";
const base = { recordatorios: 0, preguntas: [] } as const;
const EXOTIC: ProveedorEstado = { ...base, id: "exotic-escapes", nombre: "Exotic Escapes", etapa: "contactado", ultimoNuestro: "2026-12-09T16:00:00.000Z", ultimoSuyo: "2026-12-05T10:00:00.000Z" };
const TANGOL: ProveedorEstado = { ...base, id: "tangol", nombre: "Tangol", etapa: "respondio", ultimoSuyo: "2026-12-10T12:00:00.000Z", ultimoNuestro: "2026-12-08T12:00:00.000Z" };
const CHINA: ProveedorEstado = { ...base, id: "fantastica-china", nombre: "Fantástica China", etapa: "en_alta" };
const CHINA2: ProveedorEstado = { ...base, id: "china-tours", nombre: "China Tours", etapa: "por_contactar" };
const LISTA = [EXOTIC, TANGOL, CHINA, CHINA2];

const borrador = (o: Partial<Borrador> = {}): Borrador => ({ id: "3f2a9c1e-0000-4000-8000-000000000000", proveedorId: "exotic-escapes", tipo: "recordatorio", para: ["ops@exotic.com"], cc: [],
  asunto: "Re: Travel Puzzle · Exotic Escapes", texto: "Hola…", inReplyTo: null, enviarEn: "2026-12-12T08:00:00.000Z", estado: "programado", mensajeId: null, nota: "", editadoPor: null,
  enviadoEn: null, createdAt: HOY, updatedAt: HOY, ...o });

describe("REQ-11289: qué mensaje es «estado <proveedor>»", () => {
  it("REQ-11289: lee el nombre tal cual lo escribe Adri (mayúsculas, acentos, signo final)", () => {
    expect(leerComandoEstado("estado Exotic")).toBe("Exotic");
    expect(leerComandoEstado("  Estado fantástica china?  ")).toBe("fantástica china");
    expect(leerComandoEstado("ESTADO tangol.")).toBe("tangol");
  });
  it("REQ-11289: sin nombre, con otra palabra o un texto largo no es comando", () => {
    expect(leerComandoEstado("estado")).toBeNull();
    expect(leerComandoEstado("¿cuál es el estado de mi reserva con Tangol y cuándo sale?")).toBeNull();
    expect(leerComandoEstado("sí B-3F2A9C")).toBeNull();
    expect(leerComandoEstado(`estado ${"x".repeat(61)}`)).toBeNull();
  });
});

describe("REQ-11289: busca el proveedor por nombre o slug", () => {
  it("REQ-11289: normaliza acentos, mayúsculas y guiones", () => {
    expect(normalizar("Fantástica-CHINA")).toBe("fantastica china");
  });
  it("REQ-11289: encuentra por parte del nombre, por slug y sin acentos", () => {
    expect(buscarProveedor(LISTA, "Exotic")).toMatchObject({ ok: true, proveedor: { id: "exotic-escapes" } });
    expect(buscarProveedor(LISTA, "exotic-escapes")).toMatchObject({ ok: true, proveedor: { id: "exotic-escapes" } });
    expect(buscarProveedor(LISTA, "fantastica china")).toMatchObject({ ok: true, proveedor: { id: "fantastica-china" } });
    expect(buscarProveedor(LISTA, "TANGOL")).toMatchObject({ ok: true, proveedor: { id: "tangol" } });
  });
  it("REQ-11289: el nombre exacto gana aunque otro lo contenga", () => {
    const l = [...LISTA, { ...TANGOL, id: "tangol-peru", nombre: "Tangol Perú" }];
    expect(buscarProveedor(l, "tangol")).toMatchObject({ ok: true, proveedor: { id: "tangol" } });
  });
  it("REQ-11289: si hay dos, lo dice con las opciones", () => {
    const r = buscarProveedor(LISTA, "china");
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.respuesta).toContain("Hay 2 proveedores");
      expect(r.respuesta).toContain("China Tours");
      expect(r.respuesta).toContain("Fantástica China");
      expect(r.respuesta).toContain("«estado ");
    }
  });
  it("REQ-11289: si no existe, lo dice y da los nombres que sí hay", () => {
    const r = buscarProveedor(LISTA, "Viator");
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.respuesta).toContain("No encontré un proveedor «Viator»");
      expect(r.respuesta).toContain("Exotic Escapes");
      expect(r.respuesta).toContain("Tangol");
    }
  });
});

describe("REQ-11289: siguiente acción y fecha", () => {
  it("REQ-11289: un borrador pendiente manda: toca tu «sí» o «no» con su código y fecha", () => {
    expect(siguientePaso(EXOTIC, [borrador()], HOY)).toEqual({ accion: "Tu «sí» o «no» a B-3F2A9C", fecha: "2026-12-12" });
  });
  it("REQ-11289: contactado sin respuesta: recordatorio a los 5 días hábiles; tras 2, marcarlo sin respuesta", () => {
    expect(siguientePaso(EXOTIC, [], HOY)).toEqual({ accion: "Recordatorio", fecha: "2026-12-16" });
    expect(siguientePaso({ ...EXOTIC, recordatorios: 2 }, [], HOY)).toEqual({ accion: "Marcarlo sin respuesta", fecha: "2026-12-16" });
  });
  it("REQ-11289: sin respuesta, reintento a los 2 meses; respondió, contestarle hoy; activo, nada", () => {
    expect(siguientePaso({ ...EXOTIC, etapa: "sin_respuesta", sinRespuestaDesde: "2026-11-01T00:00:00.000Z" }, [], HOY)).toEqual({ accion: "Reintento", fecha: "2027-01-01" });
    expect(siguientePaso(TANGOL, [], HOY)).toEqual({ accion: "Contestar su último correo", fecha: "2026-12-11" });
    expect(siguientePaso({ ...TANGOL, etapa: "activo" }, [], HOY)).toEqual({ accion: "Ninguna: ya está activo" });
  });
  it("REQ-11289: en alta, cuenta las preguntas abiertas", () => {
    const p = { ...CHINA, preguntas: [{ id: "a", tema: "tarifas", es: "Tarifas 2027", en: "2027 rates", req: null, desde: "2026-12-01", cerrada: null }, { id: "b", tema: "pago", es: "Pago", en: "Payment", req: null, desde: "2026-12-01", cerrada: "2026-12-05" }] } satisfies ProveedorEstado;
    expect(siguientePaso(p, [], HOY)).toEqual({ accion: "Cerrar el alta (1 pregunta abierta)" });
  });
});

describe("REQ-11289: el resumen que recibe Adri", () => {
  it("REQ-11289: etapa, último mensaje (de quién y cuándo), siguiente acción con fecha y borradores con su código", () => {
    const t = textoEstado({ proveedor: EXOTIC, ultimo: { direccion: "salida", tipo: "seguimiento", fecha: "2026-12-09T16:00:00.000Z", resumen: "Le pedimos el calendario 2027." }, borradores: [borrador(), borrador({ id: "aa11bb22-0", proveedorId: "tangol" })], hoy: HOY });
    expect(t).toContain("Estado de Exotic Escapes");
    expect(t).toContain("Etapa: Contactado, esperando respuesta");
    expect(t).toContain("Último mensaje: nuestro (seguimiento), 09-12-2026: Le pedimos el calendario 2027.");
    expect(t).toContain("Siguiente acción: Tu «sí» o «no» a B-3F2A9C · 12-12-2026");
    expect(t).toContain("Borradores pendientes (1):");
    expect(t).toContain("B-3F2A9C · recordatorio · «Re: Travel Puzzle · Exotic Escapes» · programado 12-12-2026");
    expect(t).not.toContain("B-AA11BB");
    expect(t.length).toBeLessThan(1500);
  });
  it("REQ-11289: sin mensaje registrado usa la fecha más reciente de cada lado; sin borradores lo dice", () => {
    const t = textoEstado({ proveedor: TANGOL, borradores: [], hoy: HOY });
    expect(t).toContain("Último mensaje: de Tangol, 10-12-2026");
    expect(t).toContain("Borradores pendientes: ninguno.");
  });
  it("REQ-11289: nunca muestra netos, comisiones, cuentas ni montos (resumen y asunto se omiten)", () => {
    const t = textoEstado({ proveedor: TANGOL, ultimo: { direccion: "entrada", tipo: "respuesta", fecha: "2026-12-10T12:00:00.000Z", resumen: "Nos mandan netos: USD 120 por persona, cuenta 0123456789" },
      borradores: [borrador({ proveedorId: "tangol", asunto: "Comisión del 15 % y CLABE" })], hoy: HOY });
    expect(t).toContain("Último mensaje: de Tangol (respuesta), 10-12-2026.");
    expect(t).not.toMatch(/USD|120|0123456789|netos|Comisi|CLABE|15 %/);
    expect(t).toContain("B-3F2A9C · recordatorio · programado 12-12-2026");
  });
});
