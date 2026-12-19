import { describe, it, expect } from "vitest";
import { contactoPuente, type PuenteDeps } from "./puente";
import type { SolicitudCliente } from "./lib/cliente";

const sol = (o: Partial<SolicitudCliente> = {}): SolicitudCliente => ({ id: "r1", ref: "TP-ABC", tripTitle: "Petra", kind: "trip", status: "paid", date: "2026-12-20", endDate: null, optionName: null,
  adults: 2, children: 0, infants: 0, email: "ana@example.com", phone: "+52 55 1234 5678", tripId: "trip-1", time: "08:00", ...o });
const deps = (o: Partial<PuenteDeps> = {}, s = sol()): PuenteDeps => ({
  solicitudes: async () => [s], tour: async () => null, trip: async () => ({ agencyId: null }),
  ahora: new Date("2026-12-20T03:00:00Z"), encendido: true, ...o,
});

describe("REQ-10864: contacto del proveedor para el chat puente (orquestación)", () => {
  it("REQ-10864: sin titular verificado pide folio y correo; nunca da contacto", async () => {
    expect(await contactoPuente({ folio: "tp-abc", correo: "otro@example.com" }, deps())).toEqual({ ok: false, pide: "folio_y_correo" });
  });
  it("REQ-10864: tour de FREETOUR sin permiso escrito → sin_contacto (no usa providerPhone)", async () => {
    const tour = async () => ({ providerId: "freetour", providerPhone: "+34 600 11 22 33", durationMinutes: 120, pais: "ES", ciudad: "Madrid" });
    expect(await contactoPuente({ folio: "TP-ABC", correo: "ana@example.com" }, deps({ tour }))).toEqual({ ok: false, motivo: "sin_contacto", folio: "TP-ABC" });
    expect(await contactoPuente({ folio: "TP-ABC", correo: "ana@example.com" }, deps({ tour, permisoFreetour: true }))).toMatchObject({ ok: true, contacto: { canal: "whatsapp", telefono: "+34600112233" }, folio: "TP-ABC", fin: Date.parse("2026-12-20T09:00:00Z"), hasta: Date.parse("2026-12-20T15:00:00Z") });
  });
  it("REQ-10864: apagado por omisión", async () => {
    const tour = async () => ({ providerId: "freetour", providerPhone: "+34 600 11 22 33", durationMinutes: 120, pais: "ES", ciudad: "Madrid" });
    expect(await contactoPuente({ folio: "TP-ABC", correo: "ana@example.com" }, deps({ tour, encendido: undefined, permisoFreetour: true }))).toEqual({ ok: false, motivo: "apagado", folio: "TP-ABC" });
  });
  it("REQ-10864: viaje de agencia sin alta → sin_contacto; fuera de ventana no da contacto", async () => {
    expect(await contactoPuente({ folio: "TP-ABC", telefono: "5512345678" }, deps())).toEqual({ ok: false, motivo: "sin_contacto", folio: "TP-ABC" });
    const tour = async () => ({ providerId: "freetour", providerPhone: "+34 600 11 22 33", durationMinutes: 120, pais: "ES", ciudad: "Madrid" });
    expect(await contactoPuente({ folio: "TP-ABC", telefono: "5512345678" }, deps({ tour, permisoFreetour: true, ahora: new Date("2026-12-10T00:00:00Z") }))).toEqual({ ok: false, motivo: "fuera_de_ventana", folio: "TP-ABC" });
  });
});

import { enviarCorreoPuente } from "./puente";
describe("REQ-10864: G3 · Mila le escribe por correo al proveedor sin WhatsApp", () => {
  const agencia = { tour: async () => null, trip: async () => ({ agencyId: "ag-x" }) };
  it("REQ-10864: solo envía si el contacto es por correo; con WhatsApp no envía", async () => {
    const enviados: unknown[] = [];
    const tour = async () => ({ providerId: "freetour", providerPhone: "+34 600 11 22 33", durationMinutes: 120, pais: "ES", ciudad: "Madrid" });
    const r = await enviarCorreoPuente({ folio: "TP-ABC", correo: "ana@example.com", nombre: "Ana", texto: "Hola", lang: "es" }, { ...deps({ tour, permisoFreetour: true }), enviar: async (c) => { enviados.push(c); } });
    expect(r).toMatchObject({ ok: false, motivo: "usa_whatsapp" });
    expect(enviados).toHaveLength(0);
    void agencia;
  });
  it("REQ-10864: Exotic Escapes (sin WhatsApp en su alta) → correo a su correo de reservas, sin el teléfono del cliente", async () => {
    const enviados: { to: string[]; subject: string; text: string }[] = [];
    const r = await enviarCorreoPuente({ folio: "TP-ABC", telefono: "5512345678", nombre: "Ana", texto: "Llego tarde, mi cel 55 1234 5678", lang: "es" },
      { ...deps({ trip: async () => ({ agencyId: "ag-exe" }) }), enviar: async (c) => { enviados.push(c); } });
    expect(r).toMatchObject({ ok: true, enviado: "correo", folio: "TP-ABC" });
    expect(enviados).toHaveLength(1);
    expect(enviados[0].to).toHaveLength(1);
    expect(enviados[0].to[0]).toMatch(/@/);
    expect(enviados[0].subject).toContain("TP-ABC");
    expect(enviados[0].text).not.toMatch(/1234\s?5678/);
  });
  it("REQ-10864: sin titular verificado no envía", async () => {
    const enviados: unknown[] = [];
    const r = await enviarCorreoPuente({ folio: "TP-ABC", correo: "otro@example.com", nombre: "Ana", texto: "Hola", lang: "es" }, { ...deps(), enviar: async (c) => { enviados.push(c); } });
    expect(r).toEqual({ ok: false, pide: "folio_y_correo" });
    expect(enviados).toHaveLength(0);
  });
});
