import { describe, expect, it, vi } from "vitest";
import { barrerViajes, type BarridoDeps } from "./barrer-viajes";
import { createCargoRepo } from "./cargo-repo";
import { cobroDeLaPieza, type CobroIO } from "./cobrar-pieza-deps";
import { carritoDePrueba, FOLIO, PIEZA, PIEZA_API } from "./prueba-carrito";

const T0 = new Date("2026-12-23T09:30:00.000Z");
const mas = (h: number) => new Date(T0.getTime() + h * 3600_000);

function montar(cobrar: CobroIO["cobrar"] = async () => ({ ok: true, paymentIntent: "pi_1" })) {
  const t = carritoDePrueba();
  const repo = createCargoRepo(t.db);
  const correos: { subject: string }[] = [], avisos: string[] = [];
  const borrarTarjeta = vi.fn(async (_c: string) => {});
  const spy = vi.fn(cobrar);
  const correr = (now: Date, over: Partial<BarridoDeps> = {}) => barrerViajes({
    repo, now, borrarTarjeta, avisarEquipo: async (a, x) => { avisos.push(`${a}\n${x}`); },
    cobro: cobroDeLaPieza(repo, { enviar: async (m) => { correos.push(m); }, cobrar: spy, sesionPago: async () => "https://pago", siteUrl: "https://travelpuzzle.com.mx", secreto: "s", now }), ...over,
  });
  const apartar = async (id: string) => { await repo.marcarCorreo(FOLIO, id, T0); await repo.apartar(FOLIO, id, 48500, T0); };
  const auth = () => t.sql.prepare(`SELECT * FROM "CarritoAutorizacion"`).all()[0] as Record<string, unknown>;
  return { ...t, repo, correos, avisos, borrarTarjeta, cobrar: spy, correr, apartar, auth };
}

describe("barrido de viajes autorizados (dictamen 21-12-2026, condiciones 4 y 6)", () => {
  it("REQ-11701: con piezas pendientes y el viaje en el futuro no toca nada", async () => {
    const t = montar();
    expect(await t.correr(T0)).toEqual({ conciliados: 0, porRevisar: 0, noPagadas: 0, tarjetasBorradas: 0, errores: 0 });
    expect(t.borrarTarjeta).not.toHaveBeenCalled();
    expect(t.correos).toEqual([]);
  });

  it("REQ-11701: un cargo sin respuesta de Stripe se concilia y el cliente recibe su comprobante; no se toca antes de 5 min", async () => {
    const t = montar();
    await t.apartar(PIEZA);
    await t.correr(new Date(T0.getTime() + 60_000));
    expect(t.cobrar).not.toHaveBeenCalled();
    expect((await t.correr(mas(1))).conciliados).toBe(1);
    expect(t.cargo()).toMatchObject({ estado: "cobrado", paymentIntent: "pi_1", intentos: 1 });
    expect(t.correos.map((c) => c.subject)).toEqual(["Pagado: Rajastán 8 días, $48,500.00 MXN"]);
  });

  it("REQ-11701: pasado el plazo de la llave no se vuelve a llamar a Stripe: lo revisa una persona, con un solo aviso", async () => {
    const t = montar(async () => { throw new Error("timeout"); });
    await t.apartar(PIEZA);
    await t.correr(mas(1));
    expect(t.cargo()).toMatchObject({ estado: "cobrando" });
    expect((await t.correr(mas(23))).porRevisar).toBe(1);
    await t.correr(mas(24));
    expect(t.cobrar).toHaveBeenCalledTimes(1);
    expect(t.cargo()).toMatchObject({ estado: "revisar" });
    expect(t.avisos.filter((a) => a.includes("revisa un cargo en Stripe"))).toHaveLength(1);
  });

  it("REQ-11701: el enlace de 24 h vencido cancela la pieza sin cargo y avisa a cliente y equipo; un pago tardío sí se registra", async () => {
    const t = montar();
    await t.apartar(PIEZA);
    await t.repo.registrar(FOLIO, PIEZA, { estado: "rechazado", at: T0 });
    await t.repo.marcarEnlace(FOLIO, PIEZA, T0); // el correo con el enlace sí salió
    expect((await t.correr(mas(24))).noPagadas).toBe(0);
    expect((await t.correr(mas(26))).noPagadas).toBe(1);
    expect(t.cargo()).toMatchObject({ estado: "no_pagada" });
    expect(t.correos.map((c) => c.subject)).toEqual(["Se canceló Rajastán 8 días: no se recibió el pago"]);
    expect(t.avisos[0]).toContain("Avísale al prestador que se cancela");
    expect(await t.repo.pagadaPorEnlace(FOLIO, PIEZA, "pi_tarde", mas(26))).toBe(true);
  });

  it("REQ-11809: el correo del enlace que falló se manda en el siguiente barrido y las 24 h corren desde ahí", async () => {
    const t = montar();
    await t.apartar(PIEZA);
    await t.repo.registrar(FOLIO, PIEZA, { estado: "rechazado", at: T0 });
    await t.correr(mas(1));
    expect(t.correos.map((c) => c.subject)).toEqual([expect.stringMatching(/^Tu banco no autorizó/)]);
    await t.correr(mas(2));
    expect(t.correos).toHaveLength(1);
    expect((await t.correr(mas(25.5))).noPagadas).toBe(0);
    expect((await t.correr(mas(27))).noPagadas).toBe(1);
    expect(t.cobrar).not.toHaveBeenCalled();
  });

  it("REQ-11809: si el correo sigue fallando, a las 3 h lo revisa una persona con un solo aviso y la pieza no se cancela sola", async () => {
    const t = montar();
    await t.apartar(PIEZA);
    await t.repo.registrar(FOLIO, PIEZA, { estado: "rechazado", at: T0 });
    const falla = { cobro: { ...cobroDeLaPieza(t.repo, { enviar: async () => { throw new Error("smtp"); }, cobrar: t.cobrar, sesionPago: async () => "https://pago", siteUrl: "https://travelpuzzle.com.mx", secreto: "s", now: T0 }) } };
    expect((await t.correr(mas(1), falla)).errores).toBe(1);
    expect(t.avisos).toEqual([]);
    expect((await t.correr(mas(4), falla)).porRevisar).toBe(1);
    await t.correr(mas(30), falla);
    expect(t.cargo()).toMatchObject({ estado: "revisar" });
    expect(t.avisos).toHaveLength(1);
    expect(t.avisos[0]).toContain("el cliente no sabe que su cobro no pasó");
  });

  it("REQ-11701: al resolverse la última pieza borra la tarjeta de Stripe, una sola vez", async () => {
    const t = montar();
    await t.repo.noConfirmada(FOLIO, PIEZA, T0);
    expect((await t.correr(mas(1))).tarjetasBorradas).toBe(0); // falta la otra
    await t.repo.quitarPieza(FOLIO, PIEZA_API, T0);
    expect((await t.correr(mas(2))).tarjetasBorradas).toBe(1);
    await t.correr(mas(3));
    expect(t.borrarTarjeta.mock.calls).toEqual([["cus_QwErTy123"]]);
    expect(t.auth()).toMatchObject({ estado: "cerrada", paymentMethod: null });
  });

  it("REQ-12537: a los 6 días sin confirmar se libera lo retenido y el cliente se entera", async () => {
    const t = montar();
    t.sql.prepare(`UPDATE "CarritoAutorizacion" SET "autorizadaAt"=?`).run(T0.toISOString());
    expect((await t.correr(mas(143))).tarjetasBorradas).toBe(0);
    expect((await t.correr(mas(145))).tarjetasBorradas).toBe(1);
    expect(t.borrarTarjeta).toHaveBeenCalledTimes(1);
    expect([t.cargo().estado, t.cargo(PIEZA_API).estado]).toEqual(["no_confirmada", "no_confirmada"]);
    expect(t.correos).toHaveLength(2);
    expect(t.cobrar).not.toHaveBeenCalled();
  });

  it("REQ-11701: el día en que inicia el viaje borra la tarjeta y lo que faltaba queda sin cobro, con aviso al cliente", async () => {
    const t = montar();
    t.sql.prepare(`UPDATE "CarritoAutorizacion" SET "autorizadaAt"=?`).run("2027-03-08T00:00:00.000Z"); // retención vigente (REQ-12537)
    expect((await t.correr(new Date("2027-03-09T12:00:00Z"))).tarjetasBorradas).toBe(0);
    expect((await t.correr(new Date("2027-03-10T12:00:00Z"))).tarjetasBorradas).toBe(1);
    expect([t.cargo().estado, t.cargo(PIEZA_API).estado]).toEqual(["no_confirmada", "no_confirmada"]);
    expect(t.correos).toHaveLength(2);
    expect(t.cobrar).not.toHaveBeenCalled();
  });

  it("REQ-11701: no borra la tarjeta mientras un cargo está en el aire; y si Stripe falla, reintenta en la siguiente hora", async () => {
    const t = montar(async () => { throw new Error("timeout"); });
    await t.apartar(PIEZA);
    await t.repo.quitarPieza(FOLIO, PIEZA_API, T0);
    expect((await t.correr(mas(1))).tarjetasBorradas).toBe(0);
    const u = montar();
    await u.repo.quitarTarjeta(FOLIO, T0);
    expect(await u.correr(mas(1), { borrarTarjeta: async () => { throw new Error("Stripe 500"); } })).toMatchObject({ tarjetasBorradas: 0, errores: 1 });
    expect((await u.correr(mas(2))).tarjetasBorradas).toBe(1);
  });
});
