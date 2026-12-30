import { describe, expect, it } from "vitest";
import { relevarGuia, viajeroPorCorreo, type ConversacionDeps } from "./conversacion";

const reserva = (ref: string, extra = {}) => ({ refNumber: ref, email: "ana@example.com", firstName: "Ana", phone: "+5215511112222", eventUtcDate: "2026-12-24 10:00:00", tourExternalId: 6782, ...extra });
const A = "6782-20261223000000-1", REAL = "14346-20261223000000-1";

function deps(over: Partial<ConversacionDeps> = {}) {
  const log: unknown[][] = [];
  const marcas = new Set<string>();
  const d: ConversacionDeps = {
    ahora: new Date("2026-12-24T09:00:00Z"),
    reservas: async () => [reserva(A), reserva(REAL)],
    porCorreo: async () => [reserva(A)],
    duracion: async () => "2:00",
    enviados: async () => marcas,
    marcar: async (ref, kind) => { marcas.add(`${ref}|${kind}`); },
    mensajes: async (ref) => { log.push(["leer", ref]); return [{ id: 7, isOwn: 0, userName: "Guía", message: "Soy Ana, +34 600 111 222", createdAt: 1 }]; },
    enviar: async (ref, texto) => { log.push(["api", ref, texto]); },
    whatsapp: async () => false,
    correo: async (r, texto) => { log.push(["correo", r.email, texto]); },
    avisarPO: async (t) => { log.push(["po", t]); },
    ...over,
  };
  return { d, log, marcas };
}

describe("REQ-12275: entrega de lo que escribe el guía", () => {
  it("REQ-12448: lee también las reservas reales, sin WhatsApp cae al correo y no repite", async () => {
    const { d, log } = deps();
    await relevarGuia(d);
    await relevarGuia(d);
    expect(log.filter((x) => x[0] === "leer").map((x) => x[1])).toEqual([A, REAL, A, REAL]);
    expect(log.filter((x) => x[0] === "correo")).toEqual([["correo", "ana@example.com", "Soy Ana, +34 600 111 222"], ["correo", "ana@example.com", "Soy Ana, +34 600 111 222"]]);
  });
  it("REQ-12275: con WhatsApp entregado no manda correo; si todo falla no lo marca", async () => {
    const ok = deps({ whatsapp: async () => true });
    await relevarGuia(ok.d);
    expect(ok.log.some((x) => x[0] === "correo")).toBe(false);
    const mal = deps({ correo: async () => { throw new Error("resend"); } });
    expect((await relevarGuia(mal.d)).fallidos).toBe(2);
    expect(mal.marcas.size).toBe(0);
  });
  it("REQ-12275: un pedido de pago no llega al viajero y se avisa al PO", async () => {
    const { d, log } = deps({ mensajes: async () => [{ id: 1, isOwn: 0, userName: "x", message: "manda depósito", createdAt: 1 }] });
    await relevarGuia(d);
    expect(log.map((x) => x[0])).toEqual(["po", "po"]);
  });
});

describe("REQ-12277: el viajero contesta el correo", () => {
  const correo = { de: "Ana@Example.com", asunto: "Re: Tu tour", texto: "Voy tarde" };
  it("REQ-12277: entra a la conversación de su reserva", async () => {
    const { d, log } = deps();
    expect(await viajeroPorCorreo(correo, d)).toEqual({ estado: "enviado", ref: A });
    expect(log).toEqual([["api", A, "Voy tarde"]]);
  });
  it("REQ-12277: sin reserva en ventana, o con dos y sin decir cuál, sigue el flujo normal", async () => {
    expect(await viajeroPorCorreo(correo, deps({ porCorreo: async () => [] }).d)).toEqual({ estado: "no_es" });
    const dos = deps({ porCorreo: async () => [reserva(A), reserva("6782-20261223000000-2")] });
    expect(await viajeroPorCorreo(correo, dos.d)).toEqual({ estado: "no_es" });
    expect(await viajeroPorCorreo({ ...correo, asunto: "Re: 6782-20261223000000-2" }, dos.d)).toEqual({ estado: "enviado", ref: "6782-20261223000000-2" });
  });
});
