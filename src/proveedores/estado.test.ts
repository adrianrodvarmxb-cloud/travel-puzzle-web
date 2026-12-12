// REQ-11289: orquestación de «estado <proveedor>» con repos en memoria (sin D1 ni WhatsApp reales).
import { describe, expect, it, vi } from "vitest";
import { estadoPorWhatsApp } from "./estado";
import type { ProveedorFila } from "./repository";
import type { Borrador } from "./lib/borradores";

const HOY = "2026-12-11T15:00:00.000Z";
const fila = (o: Partial<ProveedorFila>): ProveedorFila => ({ id: "x", nombre: "X", tipo: "operador", publicado: true, bloqueado: false, agencyId: null, canal: "correo", idioma: "en", contacto: "", correos: [],
  dominios: [], destinos: "", ultimoAsunto: null, hiloId: null, notas: "", integracion: "manual" as never, cobro: "transferencia" as never, tiempoRespuesta: "", correosInvalidos: [], zonaHoraria: "",
  checklist: [], bloqueos: {}, preguntas: [], etapa: "contactado", recordatorios: 0, ...o });
const PROV = [fila({ id: "exotic-escapes", nombre: "Exotic Escapes", ultimoNuestro: "2026-12-09T16:00:00.000Z" }), fila({ id: "tangol", nombre: "Tangol", etapa: "respondio", ultimoSuyo: "2026-12-10T12:00:00.000Z" })];
const B: Borrador = { id: "3f2a9c1e-0000-4000-8000-000000000000", proveedorId: "exotic-escapes", tipo: "recordatorio", para: ["ops@exotic.com"], cc: [], asunto: "Re: Travel Puzzle", texto: "Hola",
  inReplyTo: null, enviarEn: "2026-12-12T08:00:00.000Z", estado: "programado", mensajeId: null, nota: "", editadoPor: null, enviadoEn: null, createdAt: HOY, updatedAt: HOY };

function deps(conBorradores = true) {
  const ultimoMensaje = vi.fn(async (id: string) => (id === "exotic-escapes" ? { direccion: "salida" as const, tipo: "seguimiento", resumen: "Le pedimos el calendario 2027.", fecha: "2026-12-09T16:00:00.000Z" } : null));
  const porEstado = vi.fn(async () => [B]);
  return { repo: { todos: async () => PROV, ultimoMensaje }, borradores: conBorradores ? { porEstado } : undefined, hoy: HOY, ultimoMensaje, porEstado };
}

describe("REQ-11289: estadoPorWhatsApp", () => {
  it("REQ-11289: «estado Exotic» arma el resumen con su último mensaje y su borrador pendiente", async () => {
    const d = deps();
    const r = await estadoPorWhatsApp("estado Exotic", d);
    expect(r.ok).toBe(true);
    expect(r.respuesta).toContain("Estado de Exotic Escapes");
    expect(r.respuesta).toContain("Último mensaje: nuestro (seguimiento), 09-12-2026");
    expect(r.respuesta).toContain("B-3F2A9C");
    expect(d.ultimoMensaje).toHaveBeenCalledWith("exotic-escapes");
    expect(d.porEstado).toHaveBeenCalledWith(["programado"]);
  });
  it("REQ-11289: sin bandeja de borradores sale sin borradores; proveedor que no existe da opciones", async () => {
    expect((await estadoPorWhatsApp("estado tangol", deps(false))).respuesta).toContain("Borradores pendientes: ninguno.");
    const r = await estadoPorWhatsApp("estado Viator", deps());
    expect(r).toMatchObject({ ok: false });
    expect(r.respuesta).toContain("Exotic Escapes, Tangol");
  });
});
