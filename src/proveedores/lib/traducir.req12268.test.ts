// REQ-12268: lo que dice un proveedor en otro idioma llega al PO en español.
import { describe, it, expect, vi } from "vitest";
import { aEspanol } from "./traducir";
import { textoResumenDiario } from "./resumen-diario";
import { datosResumenDiario } from "../resumen-diario";
import { estadoPorWhatsApp } from "../estado";
import { procesarEntrante, type DepsEntrante } from "../entrante";

const EN = "Please note that the minimum annual potential required to qualify for API access is €300K.";
const ES = "Tengan en cuenta que el potencial anual mínimo para acceder a la API es de €300K.";
const prov = { id: "hotelbeds", nombre: "Hotelbeds", correos: ["a@hbx.com"], dominios: ["hbx.com"], etapa: "respondio", recordatorios: 0, preguntas: [], checklist: [] };

describe("REQ-12268: traducción al español", () => {
  it("REQ-12268: usa la IA y conserva las cifras", async () => {
    const ai = vi.fn(async () => ES);
    expect(await aEspanol(EN, ai)).toBe(ES);
  });
  it("REQ-12268: sin IA, si falla o si cambia una cifra, queda el original", async () => {
    expect(await aEspanol(EN)).toBe(EN);
    expect(await aEspanol(EN, async () => { throw new Error("x"); })).toBe(EN);
    expect(await aEspanol(EN, async () => "El mínimo es de 30K.")).toBe(EN);
    expect(await aEspanol(EN, async () => "  ")).toBe(EN);
  });
  it("REQ-12268: el resumen diario cita en español", async () => {
    const d = await datosResumenDiario({
      repo: { todos: async () => [prov] as never, mensajesDesde: async () => [{ proveedor: "Hotelbeds", direccion: "entrada", tipo: "respuesta", resumen: `[gmail] ${EN}`, fecha: "2026-12-23T08:00:00Z" }] as never },
      borradores: { porEstado: async () => [] }, consultas: { ventas: async () => ({ pagados: 0, mxn: 0, retenidos: 0, cancelados: 0 }), reservas: async () => ({ nuevas: 0, confirmadas: 0 }) },
      hoy: "2026-12-23T14:05:00Z", traducir: async () => ES,
    });
    expect(textoResumenDiario(d)).toContain("potencial anual mínimo");
  });
  it("REQ-12268: «estado» cita en español", async () => {
    const r = await estadoPorWhatsApp("estado Hotelbeds", { repo: { todos: async () => [prov] as never, ultimoMensaje: async () => ({ direccion: "entrada", tipo: "respuesta", resumen: "[gmail] We need your tax form.", fecha: "2026-12-23T08:00:00Z" }) },
      hoy: "2026-12-23T14:05:00Z", traducir: async () => "Necesitamos su formulario fiscal." });
    expect(r.respuesta).toContain("Necesitamos su formulario fiscal.");
  });
  it("REQ-12268: el aviso «respondió» sale en español", async () => {
    const avisarPO = vi.fn(async (..._a: unknown[]) => {});
    const repo = { yaRegistrado: async () => false, todos: async () => [prov], guardarEstado: async () => {}, registrarMensaje: async () => {}, marcarChecklist: async () => {}, registrarDocumento: async () => {}, ultimoDelHilo: async () => null };
    await procesarEntrante({ messageId: "m1", fecha: "2026-12-23T08:00:00Z", de: "a@hbx.com", para: ["comercial@travelpuzzle.com.mx"], cc: [], asunto: "Re: API", texto: EN, adjuntos: [] },
      { repo, subir: async () => {}, avisarPO, traducir: async () => ES } as unknown as DepsEntrante);
    expect(String(avisarPO.mock.calls[0][1])).toContain("potencial anual mínimo");
  });
});
