// REQ-11839, REQ-11840: toda respuesta de un proveedor avisa al PO, también la de un contacto nuevo en un hilo conocido.
import { describe, it, expect, vi } from "vitest";
import { procesarEntrante, type CorreoEntrante, type DepsEntrante } from "./entrante";

const proveedor = { id: "hotelbeds", nombre: "Hotelbeds", correos: ["apitude@hotelbeds.com"], dominios: [], preguntas: [], checklist: [], correosInvalidos: [], etapa: "respondio", hiloId: null, ultimoSuyo: null, ultimoNuestro: null };
const correo = (de: string): CorreoEntrante => ({ messageId: "<n@x>", fecha: "2026-12-22T16:09:31Z", de, para: ["comercial@travelpuzzle.com.mx"], cc: [], asunto: "Re: certification",
  texto: "Dear Mila, please complete the attached client form and return it to us.", adjuntos: [], encabezados: { "In-Reply-To": "<nuestro@x>" } });
function deps() {
  const avisarPO = vi.fn(async () => {});
  const repo = { yaRegistrado: async () => false, todos: async () => [proveedor], registrarMensaje: vi.fn(async () => {}), guardarEstado: async () => {},
    proveedorDeMensaje: async (id: string) => (id === "<nuestro@x>" ? "hotelbeds" : null) };
  return { avisarPO, repo, d: { repo, subir: async () => {}, avisarPO } as unknown as DepsEntrante };
}

describe("aviso de respuesta de proveedor", () => {
  it("REQ-11839: sin preguntas abiertas, igual avisa", async () => {
    const x = deps();
    await procesarEntrante(correo("apitude@hotelbeds.com"), x.d);
    expect(x.avisarPO).toHaveBeenCalledOnce();
    expect((x.avisarPO.mock.calls[0] as unknown[])[0]).toBe("Hotelbeds respondió");
  });
  it("REQ-11840: un contacto nuevo que contesta un hilo registrado cuenta como ese proveedor", async () => {
    const x = deps();
    expect(await procesarEntrante(correo("rayche@hbxgroup.com"), x.d)).toMatchObject({ estado: "registrado", proveedorId: "hotelbeds" });
    expect(x.avisarPO).toHaveBeenCalledOnce();
  });
  it("REQ-11840: fuera de un hilo registrado sigue sin proveedor", async () => {
    const x = deps();
    expect(await procesarEntrante({ ...correo("alguien@otro.com"), encabezados: {} }, x.d)).toEqual({ estado: "sin_proveedor" });
  });
  it("REQ-11994: un adjunto que no se sube sale en el aviso al PO y en la bitácora", async () => {
    const x = deps();
    const anotar = vi.fn(async () => true);
    Object.assign(x.repo, { registrarDocumento: async () => {}, marcarChecklist: async () => {} });
    const d = { ...x.d, anotar, subir: async () => { throw new Error("cPanel 500"); } };
    await procesarEntrante({ ...correo("apitude@hotelbeds.com"), adjuntos: [{ nombre: "tarifas.pdf", tipo: "application/pdf", contenido: new ArrayBuffer(1) }] } as unknown as CorreoEntrante, d);
    expect((x.avisarPO.mock.calls[0] as unknown[])[1]).toContain("No se pudo guardar: tarifas.pdf");
    expect((anotar.mock.calls[0] as unknown[])[1]).toMatchObject({ resumen: expect.stringContaining("no se pudo guardar tarifas.pdf") });
  });
});
