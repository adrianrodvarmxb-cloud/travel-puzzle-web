import { describe, expect, it } from "vitest";
import { urlAvisosReserva, cuerpoAvisoMila, necesitaCorreo, correoRespaldo, horasHasta, type DatosAviso } from "./aviso-cliente";

const BASE: DatosAviso = {
  estado: "recibida", folio: "SOL-20261211-ABCD", telefono: "+52 55 1234-5678", idioma: "es", nombre: "Ana", email: "ana@example.com",
  viaje: "Rajastán 8 días · Privado", slug: "rajastan-8-dias", fecha: "2027-03-10", hora: "09:00", personas: 3, destino: "Jaipur",
};
const CLAVES = ["negocio", "folio", "estado", "telefono", "idioma", "nombre", "viaje", "slug", "fecha", "hora", "personas", "destino", "plazoHoras", "confirmacion", "puntoEncuentro", "cobrado", "liberada"];

describe("REQ-11895: pedir los datos que faltan en «¡Confirmado!»", () => {
  const a: DatosAviso = { ...BASE, estado: "confirmada", confirmacion: "EX-1", datosHref: "https://travelpuzzle.com.mx/mi-cuenta/reservas/X/datos", datosFaltan: ["documento", "vuelos"] };
  it.each([["es", "documento de identidad, vuelos"], ["en", "ID document, flights"], ["pt", "documento de identidade, voos"], ["fr", "pièce d'identité, vols"], ["de", "Ausweisdokument, Flüge"], ["it", "documento d'identità, voli"]] as const)("REQ-11895: en %s dice qué datos y lleva el botón antes de Mila", (idioma, lista) => {
    const m = correoRespaldo({ ...a, idioma, whatsapp: "+525536490320" }, "logo")!;
    expect(m.text).toContain(lista);
    expect(m.html.indexOf(a.datosHref!)).toBeGreaterThan(0);
    expect(m.html.indexOf(a.datosHref!)).toBeLessThan(m.html.indexOf("data-boton-mila"));
  });
  it("REQ-11895: sin datos que falten, o antes de confirmar, el correo no cambia", () => {
    expect(correoRespaldo({ ...a, datosFaltan: [] }, "logo")!.html).not.toContain("data-datos-operador");
    expect(correoRespaldo({ ...a, estado: "recibida" }, "logo")!.html).not.toContain("data-datos-operador");
  });
});

describe("aviso a Mila en cada cambio de estado (contrato POST /api/avisos/reserva)", () => {
  it("REQ-11319: la URL es el origen de MILA_AVISOS_URL + /api/avisos/reserva; sin URL válida no hay aviso", () => {
    expect(urlAvisosReserva("https://mila.example.workers.dev/api/avisos/whatsapp?x=1")).toBe("https://mila.example.workers.dev/api/avisos/reserva");
    expect(urlAvisosReserva(undefined)).toBeNull();
    expect(urlAvisosReserva("no es url")).toBeNull();
    expect(urlAvisosReserva("http://mila.example.com/x")).toBeNull();
  });

  it("REQ-11319: solo lleva campos del contrato (los extra dan 400), omite los vacíos y limpia el teléfono", () => {
    const c = cuerpoAvisoMila({ ...BASE, plazoHoras: 46, slug: null, destino: "" })!;
    expect(c).toEqual({ negocio: "travel-puzzle", folio: "SOL-20261211-ABCD", estado: "recibida", telefono: "+525512345678", idioma: "es", nombre: "Ana",
      viaje: "Rajastán 8 días · Privado", fecha: "2027-03-10", hora: "09:00", personas: 3, plazoHoras: 46 });
    expect(Object.keys(c).every((k) => CLAVES.includes(k))).toBe(true);
    expect(JSON.stringify(c)).not.toContain("null");
  });

  it("REQ-11319: confirmada lleva número y punto de encuentro; cobrado/liberada solo cuando es verdad", () => {
    const c = cuerpoAvisoMila({ ...BASE, estado: "confirmada", confirmacion: "EX-4471", puntoEncuentro: "Lobby", cobrado: true })!;
    expect(c).toMatchObject({ estado: "confirmada", confirmacion: "EX-4471", puntoEncuentro: "Lobby", cobrado: true });
    expect(c).not.toHaveProperty("liberada");
    const r = cuerpoAvisoMila({ ...BASE, estado: "rechazada", liberada: false, cobrado: false })!;
    expect(r).toMatchObject({ liberada: false, cobrado: false });
  });

  it("REQ-11319: sin teléfono válido, folio fuera de formato o confirmada sin número no se llama a Mila (va el correo)", () => {
    expect(cuerpoAvisoMila({ ...BASE, telefono: "123" })).toBeNull();
    expect(cuerpoAvisoMila({ ...BASE, folio: "ABC" })).toBeNull();
    expect(cuerpoAvisoMila({ ...BASE, estado: "confirmada" })).toBeNull();
  });

  it("REQ-11319: Mila fuera de la ventana de 24 h o una falla → correo; enviado o duplicado → no", () => {
    expect(necesitaCorreo({ ok: true, enviado: true })).toBe(false);
    expect(necesitaCorreo({ ok: true, enviado: false, motivo: "duplicado" })).toBe(false);
    expect(necesitaCorreo({ ok: true, enviado: false, motivo: "fuera_de_ventana" })).toBe(true);
    expect(necesitaCorreo(null)).toBe(true);
  });

  it("REQ-11319: plazo en horas hasta el corte (1–168, redondeado hacia arriba)", () => {
    expect(horasHasta("2026-12-13T12:00:00.000Z", new Date("2026-12-11T12:30:00.000Z"))).toBe(48);
    expect(horasHasta("2026-12-11T12:00:00.000Z", new Date("2026-12-11T13:00:00.000Z"))).toBeUndefined();
    expect(horasHasta(null, new Date())).toBeUndefined();
  });
});

describe("correo de respaldo al cliente (mismo estilo que los correos de pago)", () => {
  const logo = "https://travelpuzzle.com.mx/brand/logo-tp-oscuro.png";

  it("REQ-11319: recibida → «Pedimos tu lugar al operador», con el plazo y que la tarjeta solo está retenida", () => {
    const m = correoRespaldo({ ...BASE, plazoHoras: 46 }, logo)!;
    expect(m.to).toBe("ana@example.com");
    expect(m.subject).toBe("Travel Puzzle / Pedimos tu lugar al operador · SOL-20261211-ABCD");
    expect(m.text).toContain("46 h");
    expect(m.text).toContain("no se hace ningún cargo");
    expect(m.html).toContain(logo);
  });

  it("REQ-10794: confirmada sin comprobante aparte nombra al operador («Servicio operado en destino por: X»), es/en; no se manda a Mila", () => {
    const es = correoRespaldo({ ...BASE, estado: "confirmada", confirmacion: "EX-4471", operador: "Exotic Escapes" }, logo)!;
    expect(es.text).toContain("Servicio operado en destino por: Exotic Escapes");
    const en = correoRespaldo({ ...BASE, idioma: "en", estado: "confirmada", confirmacion: "EX-4471", operador: "Exotic Escapes" }, logo)!;
    expect(en.text).toContain("Service operated locally by: Exotic Escapes");
    expect(correoRespaldo({ ...BASE, estado: "recibida", operador: "Exotic Escapes" }, logo)!.text).not.toContain("Servicio operado en destino por");
    expect(correoRespaldo({ ...BASE, estado: "confirmada", confirmacion: "EX-4471" }, logo)!.text).not.toContain("Servicio operado en destino por");
    expect(cuerpoAvisoMila({ ...BASE, estado: "confirmada", confirmacion: "EX-4471", operador: "Exotic Escapes" })).not.toHaveProperty("operador");
  });

  it("REQ-11319: confirmada → número de confirmación, punto de encuentro y, si se cobró, que se hizo el cargo; en inglés si el cliente es en", () => {
    const es = correoRespaldo({ ...BASE, estado: "confirmada", confirmacion: "EX-4471", puntoEncuentro: "Lobby del hotel", cobrado: true }, logo)!;
    expect(es.subject).toBe("Travel Puzzle / Tu reserva está confirmada y pagada · SOL-20261211-ABCD"); // REQ-11371
    expect(es.text).toContain("EX-4471");
    expect(es.text).toContain("Lobby del hotel");
    expect(es.text).toContain("Ya se hizo el cargo");
    const en = correoRespaldo({ ...BASE, idioma: "en", estado: "confirmada", confirmacion: "EX-4471" }, logo)!;
    expect(en.subject).toBe("Travel Puzzle / Your booking is confirmed · SOL-20261211-ABCD");
    expect(en.text).not.toContain("charged");
  });

  it("REQ-11319: rechazada o vencida sin liberar → «no hubo lugar» sin cargo; ya liberada → nada (settleHold ya mandó «Liberamos tu tarjeta»)", () => {
    const r = correoRespaldo({ ...BASE, estado: "rechazada", liberada: false }, logo)!;
    expect(r.subject).toBe("Travel Puzzle / No hubo lugar para tu viaje · SOL-20261211-ABCD");
    expect(r.text).toContain("No se te cobra nada");
    expect(correoRespaldo({ ...BASE, estado: "vencida", liberada: false }, logo)!.text).toContain("no confirmó a tiempo");
    expect(correoRespaldo({ ...BASE, estado: "rechazada", liberada: true }, logo)).toBeNull();
  });

  it("REQ-11319: sin correo del cliente no hay respaldo; el HTML escapa lo que viene del proveedor", () => {
    expect(correoRespaldo({ ...BASE, email: "" }, logo)).toBeNull();
    const m = correoRespaldo({ ...BASE, estado: "confirmada", confirmacion: "<b>X</b>" }, logo)!;
    expect(m.html).not.toContain("<b>X</b>");
  });
});

describe("REQ-11415: estados de después de la compra en el contrato con Mila (zoefel-mila REQ-100)", () => {
  it("REQ-11415: recordatorio y dia_tour llevan la hora (HH:MM) o el punto de encuentro; sin ninguno no se llama a Mila", () => {
    const r = cuerpoAvisoMila({ ...BASE, estado: "recordatorio", hora: "9:30:00", puntoEncuentro: "Florida 165" })!;
    expect(r).toMatchObject({ estado: "recordatorio", hora: "09:30", puntoEncuentro: "Florida 165" });
    expect(Object.keys(r).every((k) => CLAVES.includes(k))).toBe(true);
    expect(cuerpoAvisoMila({ ...BASE, estado: "dia_tour", hora: null, puntoEncuentro: "Lobby" })).toMatchObject({ estado: "dia_tour", puntoEncuentro: "Lobby" });
    expect(cuerpoAvisoMila({ ...BASE, estado: "dia_tour", hora: "", puntoEncuentro: null })).toBeNull();
    expect(cuerpoAvisoMila({ ...BASE, estado: "recordatorio", hora: "mañana", puntoEncuentro: "  " })).toBeNull();
  });
  it("REQ-11415: la reseña solo necesita folio, teléfono y viaje", () => {
    expect(cuerpoAvisoMila({ ...BASE, estado: "resena", hora: null })).toMatchObject({ estado: "resena", folio: "SOL-20261211-ABCD", viaje: "Rajastán 8 días · Privado" });
  });
  it("REQ-11415: los estados nuevos no tienen correo de respaldo aquí (el correo es el del acompañamiento)", () => {
    for (const estado of ["recordatorio", "dia_tour", "resena"] as const) expect(correoRespaldo({ ...BASE, estado, puntoEncuentro: "Lobby" }, "https://tp.test/l.png")).toBeNull();
  });
});
