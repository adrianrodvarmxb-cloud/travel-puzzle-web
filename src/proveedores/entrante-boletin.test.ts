// REQ-11421: un boletín del proveedor (fuera de nuestro hilo, con señales de envío masivo) queda en el historial como «boletin»:
// sin cambiar etapa ni hilo, sin bitácora, sin tarifas, sin documentos y sin aviso al PO. Una respuesta real avisa una sola vez.
import { describe, it, expect } from "vitest";
import { procesarEntrante, type CorreoEntrante } from "./entrante";
import { registrarGmail } from "./gmail";
import type { ProveedorFila, ProveedoresRepo } from "./repository";

const fila = (x: Partial<ProveedorFila> = {}): ProveedorFila => ({
  id: "destino-colombia", nombre: "Destino Colombia", tipo: "dmc", publicado: true, bloqueado: false, agencyId: null, canal: "correo", idioma: "es", contacto: "",
  correos: ["comercial@destinocolombia.com"], dominios: ["destinocolombia.com"], destinos: "", integracion: "desconocida", cobro: "desconocido", tiempoRespuesta: "",
  correosInvalidos: [], zonaHoraria: "America/Bogota", checklist: [], bloqueos: {}, ultimoAsunto: null, hiloId: null, notas: "", etapa: "por_contactar", recordatorios: 0,
  preguntas: [{ id: "dc:04", tema: "alta", es: "Sus términos y condiciones vigentes.", en: "Your current terms and conditions.", req: null, desde: "2026-11-11", cerrada: null }],
  ...x,
});

function memoria(lista: ProveedorFila[]) {
  const mensajes: { id: string; tipo: string }[] = [];
  let estados = 0;
  const repo: ProveedoresRepo = {
    proveedorDeMensaje: async () => null, // REQ-11840
    todos: async () => lista.map((p) => ({ ...p })),
    guardarEstado: async (id, s) => { estados++; Object.assign(lista.find((x) => x.id === id)!, s); },
    registrarMensaje: async (m) => { mensajes.push(m); },
    yaRegistrado: async (id) => mensajes.some((m) => m.id === id),
    ultimoMensaje: async () => null,
    registrarDocumento: async () => {},
    mensajesDesde: async () => [], documentosDesde: async () => [],
    marcarInvalidos: async () => {}, marcarChecklist: async () => {}, guardarPreguntas: async () => {},
  };
  return { repo, mensajes, lista, estados: () => estados };
}

const boletin = (n: number): CorreoEntrante => ({
  messageId: `<17969147209${n}.b85d@bf04x.hubspotemail.net>`, fecha: `2026-12-10T14:58:4${n}.000Z`, de: "comercial@destinocolombia.com",
  para: ["claulet@travelpuzzle.com.mx"], cc: [], asunto: "🚨✈️ ¡3ra Noche GRATIS! AHORA MEJOR PRECIO, Medellín en súper oferta",
  texto: "¡Disfruta esta OFERTA ESPECIAL en Medellín!\nhttps://mail.destinocolombia.com/e3t/Ctc/5J+113/d5", origen: "gmail", noRetroceder: true,
  adjuntos: [{ nombre: "promo.pdf", tipo: "application/pdf", contenido: new Uint8Array([1]) }],
  encabezados: { "List-Unsubscribe": "<https://mail.destinocolombia.com/hs/manage-preferences/unsubscribe>", "X-HS-Cid": "1" },
});

describe("REQ-11421: boletines de proveedores", () => {
  it("REQ-11421: el boletín de Destino Colombia queda como «boletin» y no cambia etapa, ni avisa, ni anota, ni revisa tarifas, ni sube documentos", async () => {
    const m = memoria([fila()]);
    const avisos: string[] = [], anotados: string[] = [], tarifas: string[] = [], subidos: string[] = [];
    const deps = {
      repo: m.repo, subir: async (r: string) => { subidos.push(r); }, avisarPO: async (a: string) => { avisos.push(a); },
      anotar: async (id: string) => { anotados.push(id); return true; }, tarifa: async () => { tarifas.push("x"); },
    };
    expect(await procesarEntrante(boletin(1), deps)).toEqual({ estado: "boletin", proveedorId: "destino-colombia" });
    expect(await procesarEntrante(boletin(2), deps)).toEqual({ estado: "boletin", proveedorId: "destino-colombia" });
    expect(m.mensajes.map((x) => x.tipo)).toEqual(["boletin", "boletin"]);
    expect(m.lista[0]).toMatchObject({ etapa: "por_contactar", hiloId: null, ultimoAsunto: null });
    expect(m.estados()).toBe(0);
    expect([avisos, anotados, tarifas, subidos]).toEqual([[], [], [], []]);
  });

  it("REQ-11421: Precedence bulk fuera del hilo también es boletín (antes caía en «automatica»)", async () => {
    const m = memoria([fila()]);
    const c = { ...boletin(3), encabezados: { Precedence: "bulk" } };
    expect(await procesarEntrante(c, { repo: m.repo, subir: async () => {} })).toEqual({ estado: "boletin", proveedorId: "destino-colombia" });
  });

  it("REQ-11421: una persona del proveedor que responde a nuestro hilo sigue siendo respuesta y avisa una sola vez, aunque llegue dos veces", async () => {
    const m = memoria([fila({ hiloId: "<borrador-1.abcd1234@travelpuzzle.com.mx>", etapa: "contactado" })]);
    const avisos: { asunto: string; texto: string }[] = [];
    const real = {
      messageId: "<CAF=laura@mail.gmail.com>", fecha: "2026-12-12T15:00:00.000Z", de: "reservas5@destinocolombia.com", para: ["claulet@travelpuzzle.com.mx"], cc: [],
      asunto: "RE: Travel Puzzle · alta", texto: "Hola Claudia,\nLes mando los términos y condiciones vigentes 2027.\nhttps://mail.destinocolombia.com/e3t/Ctc/firma",
      adjuntos: [], encabezados: { "In-Reply-To": "<borrador-1.abcd1234@travelpuzzle.com.mx>", "List-Unsubscribe": "<mailto:x@y>" },
      enviadoPorNosotros: false,
    };
    const deps = { repo: m.repo, subir: async () => {}, avisarPO: async (asunto: string, texto: string) => { avisos.push({ asunto, texto }); } };
    expect(await registrarGmail(real, deps)).toMatchObject({ estado: "registrado", proveedorId: "destino-colombia" });
    expect(await registrarGmail(real, deps)).toEqual({ estado: "duplicado" });
    expect(m.lista[0].etapa).toBe("respondio");
    expect(avisos).toHaveLength(1);
    expect(avisos[0].asunto).toBe("Destino Colombia respondió");
    expect(avisos[0].texto.split("\n")[0]).toBe("Destino Colombia respondió: Les mando los términos y condiciones vigentes 2027.");
    expect(avisos[0].texto).toContain("Qué hacer:");
  });

  it("REQ-11839: una respuesta real sin preguntas queda registrada y también avisa (reemplaza el silencio de REQ-11421)", async () => {
    const m = memoria([fila({ hiloId: "<borrador-1.abcd1234@travelpuzzle.com.mx>", etapa: "contactado" })]);
    const avisos: string[] = [];
    const r = await procesarEntrante({ messageId: "<g@x>", fecha: "2026-12-12T15:00:00.000Z", de: "reservas5@destinocolombia.com", para: [], cc: [], asunto: "RE: alta",
      texto: "Gracias, quedamos atentos.", adjuntos: [], encabezados: { "In-Reply-To": "<borrador-1.abcd1234@travelpuzzle.com.mx>" } },
      { repo: m.repo, subir: async () => {}, avisarPO: async (a) => { avisos.push(a); } });
    expect(r).toMatchObject({ estado: "registrado" });
    expect(m.lista[0].etapa).toBe("respondio");
    expect(avisos).toEqual(["Destino Colombia respondió"]);
  });
});
