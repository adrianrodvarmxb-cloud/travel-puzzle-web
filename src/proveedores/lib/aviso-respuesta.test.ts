// REQ-11421: el aviso al PO cuando un proveedor responde: corto, en español, qué dijo y qué hacer; si no hay nada que hacer, no se avisa.
import { describe, it, expect } from "vitest";
import { avisoRespuesta, resumenUnaLinea } from "./aviso-respuesta";
import type { Pregunta } from "./preguntas";

const p = (id: string, es: string): Pregunta => ({ id, tema: "alta", es, en: es, req: null, desde: "2026-11-11", cerrada: null });
const terminos = p("dc:04", "Sus términos y condiciones vigentes.");
const acuerdo = p("dc:05", "Sus comentarios al acuerdo de intermediación.");

describe("REQ-11421: resumen en una línea", () => {
  it("REQ-11421: salta el saludo y deja la primera frase útil, cortada", () => {
    expect(resumenUnaLinea("Hola Adrián,\n\nLes mando los términos 2027 adjuntos. Cualquier duda me dicen.\n\nSaludos")).toBe("Les mando los términos 2027 adjuntos.");
    expect(resumenUnaLinea("Buenos días estimados aliados:\n" + "a".repeat(300)).length).toBeLessThanOrEqual(141);
    expect(resumenUnaLinea("")).toBe("(sin texto; revisa el correo)");
  });
});

describe("REQ-11421: aviso al PO", () => {
  it("REQ-11421: primera línea «<Proveedor> respondió: …» y «Qué hacer: revisa y cierra en la ficha …» cuando algo parece contestado", () => {
    const a = avisoRespuesta({ proveedor: "Destino Colombia", texto: "Hola,\nLes mando los términos y condiciones vigentes 2027.", propuesta: { contestadas: [terminos], abiertas: [acuerdo], aMedias: [] } });
    expect(a).not.toBeNull();
    expect(a!.asunto).toBe("Destino Colombia respondió");
    const lineas = a!.texto.split("\n");
    expect(lineas[0]).toBe("Destino Colombia respondió: Les mando los términos y condiciones vigentes 2027.");
    expect(a!.texto).toContain("Qué hacer: revisa y cierra en la ficha del proveedor: Sus términos y condiciones vigentes");
    expect(a!.texto).toContain("Sigue abierta: Sus comentarios al acuerdo de intermediación");
    expect(a!.texto).not.toMatch(/Parecen contestadas|Es una propuesta/);
  });
  it("REQ-11421: si el proveedor pregunta algo y no contesta nada, el «Qué hacer» es contestarle", () => {
    const a = avisoRespuesta({ proveedor: "Tangol", texto: "Hola, ¿nos pueden mandar su RNT?", propuesta: { contestadas: [], abiertas: [acuerdo], aMedias: [] } });
    expect(a!.texto.split("\n")[0]).toBe("Tangol respondió: ¿nos pueden mandar su RNT?");
    expect(a!.texto).toContain("Qué hacer: contéstale lo que pregunta");
  });
  it("REQ-11421: lo que contestó a medias se dice para revisarlo", () => {
    const a = avisoRespuesta({ proveedor: "X", texto: "Los términos los mandamos la otra semana.", propuesta: { contestadas: [], abiertas: [terminos], aMedias: [terminos] } });
    expect(a!.texto).toContain("Qué hacer: revisa en la ficha del proveedor; contestó a medias: Sus términos y condiciones vigentes");
  });
  it("REQ-11839: sin pregunta abierta ni contestada, igual se avisa con resumen, lo que pide y botones para decidir", () => {
    const texto = "Hola Mila, buenos dias\n\nEspero estes bien!\n\nMi nombre es Ana, de producto.\n\nDe momento no contamos con sistema B2B, todo lo hacemos\nvia correo.\n\nMe gustaría coordinar una videollamada la primera\nsemana de enero.";
    const a = avisoRespuesta({ proveedor: "Asian Spirit", texto, propuesta: { contestadas: [], abiertas: [], aMedias: [] }, proveedorId: "asian-spirit" });
    expect(a.whatsapp).toBe("Asian Spirit respondió: De momento no contamos con sistema B2B, todo lo hacemos via correo.\nte pide: «Me gustaría coordinar una videollamada la primera semana de enero.». ¿Qué hago?");
    expect(a.opciones!.map((o) => o.comando)).toEqual(["dejar asian-spirit", "estado Asian Spirit"]);
    expect(a.texto).toContain("Qué hacer: dime si le contesto o lo dejas así.");
  });
});

describe("REQ-11593: el aviso que pide decidir trae botones", () => {
  it("REQ-11593: con proveedorId y algo contestado → Cerrar en la ficha / Dejarlas abiertas / Ver estado; sin proveedorId, igual que antes", () => {
    const propuesta = { contestadas: [terminos], abiertas: [terminos, acuerdo], aMedias: [] };
    const a = avisoRespuesta({ proveedor: "Destino Colombia", texto: "Les mando los términos.", propuesta, proveedorId: "prov_dc" });
    expect(a!.opciones!.map((o) => o.comando)).toEqual(["cerrar prov_dc dc:04", "dejar prov_dc", "estado Destino Colombia"]);
    expect(avisoRespuesta({ proveedor: "Destino Colombia", texto: "Les mando los términos.", propuesta })!.opciones).toBeUndefined();
  });
});

describe("REQ-11671: con botones, el WhatsApp lleva un resumen de 2 líneas", () => {
  it("REQ-11671: resumen corto + conteo + «¿Qué hago?»; el correo conserva el detalle", () => {
    const propuesta = { contestadas: [terminos], abiertas: [terminos, acuerdo], aMedias: [] };
    const a = avisoRespuesta({ proveedor: "Destino Colombia", texto: "Hola,\nLes mando los términos. ¿Nos confirman la fecha?", propuesta, proveedorId: "prov_dc" })!;
    expect(a.whatsapp).toBe("Destino Colombia respondió: Les mando los términos.\ncontestó 1 pregunta, 1 sigue abierta, te pregunta: «¿Nos confirman la fecha?». ¿Qué hago?");
    expect(a.whatsapp!.split("\n")).toHaveLength(2);
    expect(a.texto).toMatch(/Qué hacer: revisa y cierra en la ficha/);
    expect(avisoRespuesta({ proveedor: "Destino Colombia", texto: "Les mando los términos.", propuesta })!.whatsapp).toBeUndefined();
  });
});
