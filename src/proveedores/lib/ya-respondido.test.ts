// REQ-11287: matriz «ya respondido», regla A6 y el falso positivo del 11 dic (Exotic Escapes).
import { describe, expect, it } from "vitest";
import { pedidoDePregunta, pedidosDeCorreo, porRepetir, reglaA6, textoAvisoA6, yaRespondido, type MensajeHilo } from "./ya-respondido";
import { proponerCierres, proponerCierresV1, textoPropuestaCierre, type Pregunta } from "./preguntas";

const p = (id: string, tema: Pregunta["tema"], es: string, en: string): Pregunta => ({ id, tema, es, en, req: null, desde: "2026-11-19", cerrada: null });

// Lo que seguía pendiente de Exotic el 11 dic (expediente §4.2; textos de prueba con el mismo tema de fondo).
const exotic: Pregunta[] = [
  p("poliza", "alta", "Póliza de RC renovada, vigente después del 24 dic 2026, con cobertura no inferior a la actual.", "Renewed liability insurance policy, valid after 24 Dec 2026, with coverage not lower than the current one."),
  p("anexo4", "pago", "Anexo 4 en hoja membretada, firmado, con IFSC y un correo y teléfono de validación.", "Annex 4 on your letterhead, signed, with IFSC and a validation email and phone."),
  p("navidad", "tarifas", "Montos de los suplementos de Navidad y Año Nuevo en Sri Lanka.", "Christmas and New Year supplement amounts in Sri Lanka."),
  p("kandy", "tarifas", "Hotel de Kandy en el programa de Sri Lanka: categoría y tarifa.", "Kandy hotel in the Sri Lanka program: category and rate."),
  p("fotos", "alta", "Fotos de los hoteles de Sri Lanka por WeTransfer, con permiso escrito de uso.", "Photos of the Sri Lanka hotels via WeTransfer, with written permission to use them."),
  p("poder", "alta", "Resolución del consejo o poder que faculta al firmante, y su identificación, en PDF.", "Board resolution or power of attorney authorising the signatory, and his ID, in PDF."),
];
// La respuesta de Priya del 11 dic, 04:18 (en inglés): solo tarifas, Sri Lanka y quién firma.
const PRIYA = "Dear Team, Please find attached the corrected Golden Triangle 2027 rates (Delhi, Jaipur, Agra). The Sri Lanka rates are valid until April 2027 and we will share the new rates soon. The agreement will be signed by Mr. Sameer Mahajan, CEO. Hope the above is in accordance. Regards, Priya";

describe("REQ-11287: falso positivo del 11 dic (propuesta de cierre de REQ-10811)", () => {
  it("REQ-11287: la heurística anterior daba por contestadas Navidad, Kandy y fotos con una respuesta que solo habla de tarifas y Sri Lanka (reproducción)", () => {
    expect(proponerCierresV1(exotic, PRIYA).contestadas.map((q) => q.id)).toEqual(["navidad", "kandy", "fotos"]);
  });

  it("REQ-11287: ahora ninguna pregunta de póliza, Anexo 4, Navidad, Kandy, fotos o poder parece contestada por esa respuesta", () => {
    const r = proponerCierres(exotic, PRIYA);
    expect(r.contestadas).toEqual([]);
    expect(r.abiertas.map((q) => q.id)).toEqual(["poliza", "anexo4", "navidad", "kandy", "fotos", "poder"]);
  });

  it("REQ-11287: póliza y Anexo 4 quedan «sin contestar» (no hablan de su tema); Kandy, que solo comparte «Sri Lanka», queda «a medias»", () => {
    const ev = yaRespondido(exotic.map(pedidoDePregunta), [{ direccion: "entrada", fecha: "2026-12-11T10:48:00Z", texto: PRIYA }]);
    const estado = Object.fromEntries(ev.map((e) => [e.pedido.id, e.estado]));
    expect(estado).toMatchObject({ poliza: "sin_contestar", anexo4: "sin_contestar", navidad: "sin_contestar", fotos: "sin_contestar", poder: "sin_contestar" });
    expect(estado.kandy).not.toBe("contestado");
  });

  it("REQ-11287: el aviso al PO ya no dice «no queda ninguna pregunta abierta» y lleva lo que dijo el proveedor (A6)", () => {
    const t = textoPropuestaCierre({ proveedor: "Exotic Escapes", asunto: "RE: Acuerdo v5", propuesta: proponerCierres(exotic, PRIYA), loQueDijo: PRIYA });
    expect(t).toContain("Ninguna parece contestada todavía.");
    expect(t).not.toContain("No queda ninguna pregunta abierta");
    expect(t).toContain("Póliza de RC renovada");
    expect(t).toContain("Lo que dijo:");
    expect(t).toContain("Golden Triangle");
  });

  it("REQ-11287: «Anexo 2» no contesta «Anexo 4»; «Anexo 4» con su contenido sí", () => {
    const pedido = [pedidoDePregunta(exotic[1])];
    const no = yaRespondido(pedido, [{ direccion: "entrada", fecha: "2026-12-12", texto: "Annex 2 documents attached, signed on our letterhead with IFSC." }]);
    expect(no[0].estado).toBe("sin_contestar");
    const si = yaRespondido(pedido, [{ direccion: "entrada", fecha: "2026-12-12", texto: "Please find Annex 4 on our letterhead, signed, with the IFSC code and the validation email and phone." }]);
    expect(si[0].estado).toBe("contestado");
  });

  it("REQ-11287: una respuesta que habla del tema pero lo deja para después queda «a medias», no contestada", () => {
    const ev = yaRespondido([pedidoDePregunta(exotic[0])], [{ direccion: "entrada", fecha: "2026-12-12", texto: "The renewed liability insurance policy will be shared soon, with the same coverage." }]);
    expect(ev[0].estado).toBe("a_medias");
  });
});

describe("REQ-11287: matriz pedido/respuesta", () => {
  const mensajes: MensajeHilo[] = [
    { direccion: "salida", fecha: "2026-12-10T20:05:00Z", texto: "1. El PDF del acuerdo firmado.\n2. El Anexo 4 en su hoja membretada, firmado.\n3. El número de asistencia en destino para el voucher." },
    { direccion: "entrada", fecha: "2026-12-12T02:00:00Z", texto: "El número de asistencia en destino para el voucher es el de la oficina de Beijing.", tipo: "respuesta" },
  ];

  it("REQ-11287: lee los puntos numerados de nuestro correo y el recordatorio solo repite lo «sin contestar» y «a medias»", () => {
    const pedidos = pedidosDeCorreo(mensajes[0].texto, "2026-12-10");
    expect(pedidos.map((x) => x.id)).toEqual(["punto-1", "punto-2", "punto-3"]);
    const ev = yaRespondido(pedidos, mensajes);
    expect(ev.map((e) => e.estado)).toEqual(["sin_contestar", "sin_contestar", "contestado"]);
    expect(porRepetir(ev).map((e) => e.pedido.id)).toEqual(["punto-1", "punto-2"]);
  });

  it("REQ-11287: sin numeración no se adivinan pedidos", () => {
    expect(pedidosDeCorreo("Hola, ¿cómo van? Quedamos atentos.")).toEqual([]);
  });

  it("REQ-11287: una respuesta anterior al pedido, una automática o un «sí» suelto no contestan nada", () => {
    const pedido = [{ id: "a", textos: ["Número de asistencia en destino para el voucher."], desde: "2026-12-10" }];
    expect(yaRespondido(pedido, [{ direccion: "entrada", fecha: "2026-12-01", texto: "El número de asistencia en destino para el voucher es 123." }])[0].estado).toBe("sin_contestar");
    expect(yaRespondido(pedido, [{ direccion: "entrada", fecha: "2026-12-12", tipo: "automatica", texto: "Número de asistencia en destino: fuera de la oficina." }])[0].estado).toBe("sin_contestar");
    expect(yaRespondido(pedido, [{ direccion: "entrada", fecha: "2026-12-12", texto: "Sí" }])[0].estado).toBe("sin_contestar");
  });

  it("REQ-11287: no junta palabras de dos correos distintos para dar algo por contestado", () => {
    const pedido = [{ id: "a", textos: ["Montos de los suplementos de Navidad para el voucher."] }];
    const ev = yaRespondido(pedido, [
      { direccion: "entrada", fecha: "2026-12-12", texto: "Navidad: lo vemos." },
      { direccion: "entrada", fecha: "2026-12-13", texto: "Los montos de los suplementos para el voucher van aparte." },
    ]);
    expect(ev[0].estado).not.toBe("contestado");
  });
});

describe("REQ-11287: regla A6 (el último mensaje del hilo es del proveedor)", () => {
  it("REQ-11287: si el último mensaje es del proveedor, no hay recordatorio y se avisa al PO con lo que dijo", () => {
    const r = reglaA6([
      { direccion: "salida", fecha: "2026-12-10T20:05:00Z", texto: "Para cerrar, solo necesitamos: 1, 2, 3" },
      { direccion: "entrada", fecha: "2026-12-12T02:00:00Z", texto: "Estamos en temporada alta; lo firmamos la próxima semana.", tipo: "respuesta" },
    ]);
    expect(r).toEqual({ recordar: false, fecha: "2026-12-12T02:00:00Z", loQueDijo: "Estamos en temporada alta; lo firmamos la próxima semana." });
    if (!r.recordar) {
      const t = textoAvisoA6({ proveedor: "Fantástica China", ...r });
      expect(t).toContain("Fantástica China contestó el 2026-12-12");
      expect(t).toContain("No le mando recordatorio");
      expect(t).toContain("temporada alta");
    }
  });

  it("REQ-11287: si el último es nuestro, o el suyo es una respuesta automática, rebote o sospechoso, el recordatorio sigue", () => {
    expect(reglaA6([{ direccion: "entrada", fecha: "2026-12-01", texto: "x" }, { direccion: "salida", fecha: "2026-12-10", texto: "y" }])).toEqual({ recordar: true });
    expect(reglaA6([{ direccion: "salida", fecha: "2026-12-10", texto: "y" }, { direccion: "entrada", fecha: "2026-12-11", texto: "Out of office", tipo: "automatica" }])).toEqual({ recordar: true });
    expect(reglaA6([])).toEqual({ recordar: true });
  });

  it("REQ-11421: un boletín del proveedor no cuenta como respuesta: ni contesta pedidos ni frena el recordatorio", () => {
    const boletin = { direccion: "entrada" as const, fecha: "2026-12-11", texto: "Términos y condiciones 2027: ¡25% OFF en Santa Marta!", tipo: "boletin" };
    expect(reglaA6([{ direccion: "salida", fecha: "2026-12-10", texto: "y" }, boletin])).toEqual({ recordar: true });
    const [e] = yaRespondido([{ id: "t", textos: ["Sus términos y condiciones vigentes 2027"] }], [boletin]);
    expect(e.estado).toBe("sin_contestar");
  });
});
