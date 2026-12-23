import { describe, expect, it } from "vitest";
import { contactoPuente, enviarCorreoPuente, type PuenteDeps } from "./puente";

const ref = "6782-20261223000000-1";
const reserva = { email: "ana@example.com", phone: "+525511112222", status: "active", eventUtcDate: "2026-12-24 10:00:00" };
const deps: PuenteDeps = { solicitudes: async () => [], tour: async () => null, trip: async () => null, reservaFreetour: async () => reserva, ahora: new Date("2026-12-24T09:00:00Z") };

describe("REQ-12276: el viajero escribe por Mila y entra a la conversación de su reserva", () => {
  it("REQ-12276: titular por su WhatsApp, sin enlaces", async () => {
    const log: string[][] = [];
    const r = await enviarCorreoPuente({ folio: ref, telefono: "5215511112222", nombre: "Ana", texto: "Voy tarde www.mapa.com", lang: "es" },
      { ...deps, enviar: async () => { throw new Error("no correo"); }, conversar: async (a, b) => { log.push([a, b]); } });
    expect(r).toMatchObject({ ok: true, enviado: "conversacion" });
    expect(log).toEqual([[ref, "Voy tarde"]]);
  });
  it("REQ-12276: otra persona, fuera de ventana o reserva real (solo prueba) no pasa", async () => {
    expect(await contactoPuente({ folio: ref, correo: "otro@x.com" }, deps)).toEqual({ ok: false, pide: "folio_y_correo" });
    expect(await contactoPuente({ folio: ref, correo: reserva.email }, { ...deps, ahora: new Date("2026-12-20T00:00:00Z") })).toEqual({ ok: false, motivo: "fuera_de_ventana", folio: ref });
    expect(await contactoPuente({ folio: "14346-20261223000000-1", correo: reserva.email }, deps)).toEqual({ ok: false, pide: "folio_y_correo" });
  });
});
