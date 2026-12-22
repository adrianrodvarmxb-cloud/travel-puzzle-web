import { describe, expect, it } from "vitest";
import { cuerpoListaEspera, milaLoMando, urlAvisosListaEspera } from "./mila";

const e = { id: "3f2a9c1e-77aa-4b1c", whatsapp: "525550000001", idioma: "es" as const, nombre: "Ana López", titulo: "Free tour por el Centro", fecha: "2027-01-20", hora: "10:00" };
const o = { oferta: 1, enlace: "https://travelpuzzle.com.mx/lista-de-espera/abc", vence: "2027-01-10T14:00:00.000Z" };

describe("REQ-11420: aviso de lugar libre por WhatsApp (Mila)", () => {
  it("REQ-11420: la ruta sale del origen de MILA_AVISOS_URL, sin variable nueva; solo https", () => {
    expect(urlAvisosListaEspera("https://mila-zoefel.adrianrodvarmxb.workers.dev/api/avisos")).toBe("https://mila-zoefel.adrianrodvarmxb.workers.dev/api/avisos/lista-espera");
    expect(urlAvisosListaEspera("http://x.dev/api/avisos")).toBe(null);
    expect(urlAvisosListaEspera(undefined)).toBe(null);
  });
  it("REQ-11420: arma exactamente lo que pide el Zod estricto de Mila", () => {
    expect(cuerpoListaEspera(e, o)).toEqual({ negocio: "travel-puzzle", id: e.id, oferta: 1, telefono: "525550000001", idioma: "es", nombre: "Ana López",
      tour: "Free tour por el Centro", fecha: "2027-01-20", hora: "10:00", enlace: o.enlace, vence: o.vence });
    expect(cuerpoListaEspera({ ...e, hora: null }, o)).not.toHaveProperty("hora");
  });
  it("REQ-11420: sin WhatsApp, con enlace que no es https o sin título, no se avisa por Mila", () => {
    expect(cuerpoListaEspera({ ...e, whatsapp: null }, o)).toBe(null);
    expect(cuerpoListaEspera(e, { ...o, enlace: "http://x" })).toBe(null);
    expect(cuerpoListaEspera({ ...e, titulo: "" }, o)).toBe(null);
  });
  it("REQ-11420: solo «enviado: true» cuenta", () => {
    expect(milaLoMando({ ok: true, enviado: true })).toBe(true);
    expect(milaLoMando({ ok: true, enviado: false, motivo: "plantilla_no_aprobada" })).toBe(false);
    expect(milaLoMando(null)).toBe(false);
  });
});
