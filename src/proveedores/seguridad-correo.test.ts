import { describe, expect, it } from "vitest";
import { procesarEntrante, type CorreoEntrante, type DepsEntrante } from "./entrante";
import { autenticadoComo, encabezadosDe } from "./lib/clasificar";
import { esDeCasaOProveedor } from "./lib/identificar";
import { normalizarMensaje, remitente } from "./lib/gmail";
import { atenderCorreoCliente, type CorreoClienteDeps } from "../contact/correo-cliente";
import { mismoTelefono } from "../agente/lib/cliente";
import { decidirGestion, type EntradaGestion } from "../agente/lib/gestion";

const inca = { id: "inca", nombre: "Inca", correos: ["x@inca.com"], dominios: ["inca.com"], correosInvalidos: [], etapa: "contactado", preguntas: [], checklist: [] };

function mundo(hilos: Record<string, string> = {}) {
  const hechos: string[] = [];
  const repo = {
    yaRegistrado: async () => false, todos: async () => [inca],
    proveedorDeMensaje: async (id: string) => hilos[id] ?? null,
    registrarMensaje: async () => { hechos.push("mensaje"); }, guardarEstado: async () => { hechos.push("estado"); },
    marcarInvalidos: async () => { hechos.push("invalidos"); }, registrarDocumento: async () => {}, marcarChecklist: async () => {},
  };
  return { hechos, deps: { repo, subir: async () => { hechos.push("archivo"); } } as unknown as DepsEntrante };
}
const correo = (x: Partial<CorreoEntrante>): CorreoEntrante => ({ messageId: "<m@x>", fecha: "2026-12-23T10:00:00Z", de: "mal@evil.com", para: ["comercial@travelpuzzle.com.mx"], cc: [],
  asunto: "Tarifas", texto: "hola", encabezados: {}, adjuntos: [], ...x });
const PASA = { "Authentication-Results": "mx.google.com; dkim=pass header.i=@travelpuzzle.com.mx header.s=g; dmarc=pass (p=QUARANTINE) header.from=travelpuzzle.com.mx" };

describe("REQ-12255: correo de proveedores y Mila", () => {
  it("REQ-12255: una Authentication-Results escrita por el remitente no pisa la del servidor", () => {
    const h = (...v: string[]) => encabezadosDe(v.map((value) => ({ key: "authentication-results", value })))["authentication-results"];
    expect(h("mx.cloudflare.net; dmarc=fail", "mx.cloudflare.net; dmarc=pass")).toBe("mx.cloudflare.net; dmarc=fail");
    expect(h("mx.evil.com; dmarc=pass")).toBeUndefined();
  });

  it("REQ-12255: poner al proveedor en copia no le atribuye el correo de un extraño", async () => {
    const m = mundo();
    expect(await procesarEntrante(correo({ cc: ["x@inca.com"], adjuntos: [{ nombre: "Tarifario.pdf", tipo: "application/pdf", contenido: new Uint8Array([1]) }] }), m.deps)).toEqual({ estado: "sin_proveedor" });
    expect(m.hechos).toEqual([]);
  });

  it("REQ-12255: un From de nuestro dominio sin autenticar no cuenta como envío nuestro", async () => {
    const falso = correo({ de: "claulet@travelpuzzle.com.mx", para: ["x@inca.com"], encabezados: { "In-Reply-To": "<z@z>" } });
    const m = mundo();
    expect(await procesarEntrante(falso, m.deps)).toEqual({ estado: "sin_proveedor" });
    expect(m.hechos).toEqual([]);
    expect(await procesarEntrante({ ...falso, encabezados: PASA }, mundo().deps)).toEqual({ estado: "nuestro" });
    expect(autenticadoComo("a@travelpuzzle.com", PASA)).toBe(false);
  });

  it("REQ-12255: un rebote que no cita un correo nuestro no invalida direcciones", async () => {
    const rebote = correo({ de: "mailer-daemon@evil.com", asunto: "Undeliverable", texto: "x@inca.com no existe" });
    const m = mundo({ "<nuestro@travelpuzzle.com.mx>": "inca" });
    expect((await procesarEntrante(rebote, m.deps)).estado).toBe("sin_proveedor");
    expect(m.hechos).toEqual([]);
    const original = new TextEncoder().encode("Message-ID: <nuestro@travelpuzzle.com.mx>\r\n");
    expect((await procesarEntrante({ ...rebote, adjuntos: [{ nombre: "o", tipo: "message/rfc822", contenido: original }] }, m.deps)).estado).toBe("rebote");
  });

  it("REQ-12255: un proveedor o un buzón propio nunca entra al flujo de clientes", async () => {
    expect(esDeCasaOProveedor("x@inca.com", [inca])).toBe(true);
    expect(esDeCasaOProveedor("claulet@travelpuzzle.com.mx", [inca])).toBe(true);
    expect(esDeCasaOProveedor("ana@gmail.com", [inca])).toBe(false);
    const d = { enabled: true, now: () => new Date(), esDeCasaOProveedor: async () => true, repo: { leadPorCorreo: async () => { throw new Error("no debe buscar"); } } } as unknown as CorreoClienteDeps;
    expect(await atenderCorreoCliente({ de: "x@inca.com" } as never, d)).toEqual({ estado: "no_es_lead" });
  });

  it("REQ-12255: el nombre visible no puede hacerse pasar por el remitente", () => {
    expect(remitente('"claulet@travelpuzzle.com.mx" <mal@evil.com>')).toBe("mal@evil.com");
    expect(remitente("<claulet@travelpuzzle.com.mx> <mal@evil.com>")).toBe("");
    expect(remitente("Ana <ana@x.com>")).toBe("ana@x.com");
    expect(remitente("ana@x.com")).toBe("ana@x.com");
    const g = normalizarMensaje({ id: "1", payload: { headers: [{ name: "From", value: "claulet@travelpuzzle.com.mx" }] } }, "h");
    expect(g.enviadoPorNosotros).toBe(false);
  });

  it("REQ-12255: el teléfono se compara completo", () => {
    expect(mismoTelefono("5215555345678", "55 5534 5678")).toBe(true);
    expect(mismoTelefono("+52 55 5534 5678", "5215555345678")).toBe(true);
    expect(mismoTelefono("+1 55 5534 5678", "5555345678")).toBe(false);
    expect(mismoTelefono("+34 612 345 678", "34612345678")).toBe(true);
  });

  it("REQ-12255: la retención no se libera sola si el proveedor ya confirmó o la fecha pasó", () => {
    const e = (x: Partial<EntradaGestion>, date = "2027-03-01") => decidirGestion({ accion: "cancelar", solicitud: { id: "1", ref: "R", status: "new", date, endDate: null, time: "", tripTitle: "T" },
      pagos: [{ id: "p", status: "held", amountCentavos: 100, paymentIntent: "pi", stripeSessionId: "s" }], politica: { type: "free", tiers: [], notes: "" } as never,
      reservaApi: null, ahora: new Date("2026-12-23T12:00:00Z"), dinero: true, retencionOfrecida: true, ...x } as EntradaGestion);
    expect(e({ confirmadaConProveedor: true })).toMatchObject({ ok: false, code: "needs_po" });
    expect(e({}, "2026-12-01")).toMatchObject({ ok: false, code: "needs_po" });
    expect(e({}).ok).toBe(true);
  });
});
