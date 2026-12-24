import { describe, expect, it } from "vitest";
import { estadoDeFreetour, estadoDeSolicitud, rutaItinerario, enlaceValido, ITINERARIO_ON } from "./link";

const now = new Date("2026-12-23T00:00:00Z");
describe("enlace del itinerario", () => {
  it("REQ-12281: apagado hasta el OK visual", () => expect(ITINERARIO_ON).toBe(false));
  it("REQ-12281: solo abre con su firma, sin vencer y para su folio", async () => {
    const ruta = await rutaItinerario("SOL-20261223-AB12", "llave", now);
    const q = new URLSearchParams(ruta.split("?")[1]);
    expect(ruta).toMatch(/^itinerario\/SOL-20261223-AB12\?e=\d+&s=[A-Za-z0-9_-]+$/);
    const [e, s] = [Number(q.get("e")), q.get("s")!];
    expect(await enlaceValido("SOL-20261223-AB12", e, s, "llave", now)).toBe(true);
    expect(await enlaceValido("SOL-20261223-OTRO", e, s, "llave", now)).toBe(false);
    expect(await enlaceValido("SOL-20261223-AB12", e, s, "", now)).toBe(false);
    expect(await enlaceValido("SOL-20261223-AB12", e, s, "llave", new Date(e + 1))).toBe(false);
  });
  it("REQ-12279: estado que ve el viajero, con lo que diga el operador", () => {
    expect(estadoDeSolicitud("paid", undefined)).toBe("confirmada");
    expect(estadoDeSolicitud("held", undefined)).toBe("pendiente");
    expect(estadoDeSolicitud("paid", "CANCELLED")).toBe("cancelada");
    expect(estadoDeSolicitud("expired", undefined)).toBe("cancelada");
  });
});

describe("Mila lo manda primero", () => {
  it("REQ-12281: el botón del aviso abre el itinerario cuando hay ruta; si no, Mi cuenta", async () => {
    const { enlaceAviso, ENLACE_MI_CUENTA } = await import("@/acompanamiento/lib/aviso-mila-extras");
    const ruta = await rutaItinerario("SOL-20261223-AB12", "llave", now);
    expect(enlaceAviso("confirmada", null, "https://x.mx", ruta)).toBe(ruta);
    expect(enlaceAviso("confirmada", null, "https://x.mx", null)).toBe(ENLACE_MI_CUENTA);
    expect(enlaceAviso("rechazada", null, "https://x.mx", ruta)).toBeUndefined();
  });
});

describe("free tour", () => {
  it("REQ-12283: un pago pendiente sale «por confirmar», no «cancelada»", () => {
    expect(["active", "pending_payment", "cancel_requested", "cancelled", "rejected"].map(estadoDeFreetour)).toEqual(["confirmada", "pendiente", "pendiente", "cancelada", "cancelada"]);
  });
});
