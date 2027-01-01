import { describe, expect, it, vi } from "vitest";
import { createCargoRepo } from "./cargo-repo";
import { piezaAbierta, quitarDelViaje, verViaje, type GestionDeps } from "./gestionar-viaje";
import { firmaViaje } from "./lib/enlace-viaje";
import { carritoDePrueba, FOLIO, PIEZA, PIEZA_API } from "./prueba-carrito";

const NOW = new Date("2026-12-23T09:30:00.000Z");

async function montar(over: Partial<GestionDeps> = {}) {
  const t = carritoDePrueba();
  const repo = createCargoRepo(t.db);
  const avisos: string[] = [];
  const borrarTarjeta = vi.fn(async (_c: string) => {});
  const d: GestionDeps = { repo, secreto: "s", borrarTarjeta, avisarEquipo: async (a, x) => { avisos.push(`${a}\n${x}`); }, now: NOW, ...over };
  const auth = () => t.sql.prepare(`SELECT * FROM "CarritoAutorizacion"`).all()[0] as Record<string, unknown>;
  return { ...t, repo, d, avisos, borrarTarjeta, auth, firma: await firmaViaje("s", FOLIO) };
}

describe("quitar servicio y quitar tarjeta (dictamen 21-12-2026, condición 7)", () => {
  it("REQ-11701: el enlace firmado enseña el viaje con sus piezas; sin la firma no enseña nada", async () => {
    const t = await montar();
    const v = (await verViaje(FOLIO, t.firma, t.d))!;
    expect(v).toMatchObject({ folio: FOLIO, estado: "autorizado", ultimos4: "4242", totalMxn: 50390.5 });
    expect(v.piezas[0]).toEqual({ itemId: PIEZA, servicio: "Rajastán 8 días", opera: "Exotic Escapes", fecha: "2027-03-10", montoMxn: 48500, politica: "Sin cargo hasta 30 días antes", estado: "pendiente", quitable: true });
    expect(await verViaje(FOLIO, "x", t.d)).toBeNull();
  });

  it("REQ-11701: «Quitar servicio» deja sin cobro solo esa pieza y avisa al equipo; repetirlo da 409", async () => {
    const t = await montar();
    expect(await quitarDelViaje({ folio: FOLIO, t: t.firma, itemId: PIEZA }, t.d)).toEqual({ status: 200, ok: true });
    expect(t.cargo()).toMatchObject({ estado: "quitada", intentos: 0 });
    expect(t.cargo(PIEZA_API)).toMatchObject({ estado: "pendiente" });
    expect(t.avisos).toHaveLength(1);
    expect(t.avisos[0]).toContain("Rajastán 8 días (Exotic Escapes, 2027-03-10)");
    expect(t.borrarTarjeta).not.toHaveBeenCalled();
    expect((await verViaje(FOLIO, t.firma, t.d))!.totalMxn).toBe(1890.5); // lo quitado ya no suma
    expect((await quitarDelViaje({ folio: FOLIO, t: t.firma, itemId: PIEZA }, t.d)).status).toBe(409);
    await t.repo.marcarCorreo(FOLIO, PIEZA, NOW);
    expect(await t.repo.apartar(FOLIO, PIEZA, 48500, NOW)).toBe(false); // ya no se puede cobrar
  });

  it("REQ-12537: al quitar lo último por confirmar se libera lo retenido en ese momento", async () => {
    const t = await montar();
    await quitarDelViaje({ folio: FOLIO, t: t.firma, itemId: PIEZA }, t.d);
    await quitarDelViaje({ folio: FOLIO, t: t.firma, itemId: PIEZA_API }, t.d);
    expect(t.borrarTarjeta.mock.calls).toEqual([["cus_QwErTy123"]]);
    expect(t.auth()).toMatchObject({ paymentMethod: null });
  });

  it("REQ-11732: el enlace firmado abre los datos de una pieza viva; sin firma, de otra pieza o ya quitada, no", async () => {
    const t = await montar();
    expect(await piezaAbierta(`${FOLIO}-1`, t.firma, t.d)).toBe(true);
    for (const [ref, firma] of [[`${FOLIO}-1`, "x"], [`${FOLIO}-9`, t.firma], ["SOL-20261211-ABCD", t.firma], [`${FOLIO}-1`, undefined]] as const) expect(await piezaAbierta(ref, firma, t.d)).toBe(false);
    await quitarDelViaje({ folio: FOLIO, t: t.firma, itemId: PIEZA }, t.d);
    expect(await piezaAbierta(`${FOLIO}-1`, t.firma, t.d)).toBe(false);
  });

  it("REQ-11701: una pieza cuyo cargo ya empezó no se puede quitar", async () => {
    const t = await montar();
    await t.repo.marcarCorreo(FOLIO, PIEZA, NOW);
    await t.repo.apartar(FOLIO, PIEZA, 48500, NOW);
    expect((await quitarDelViaje({ folio: FOLIO, t: t.firma, itemId: PIEZA }, t.d)).status).toBe(409);
    expect(t.cargo()).toMatchObject({ estado: "cobrando" });
  });

  it("REQ-11701: «Quitar tarjeta» deja sin cobro todo lo pendiente y la borra de Stripe", async () => {
    const t = await montar();
    expect(await quitarDelViaje({ folio: FOLIO, t: t.firma }, t.d)).toEqual({ status: 200, ok: true });
    expect([t.cargo().estado, t.cargo(PIEZA_API).estado]).toEqual(["quitada", "quitada"]);
    expect(t.borrarTarjeta).toHaveBeenCalledWith("cus_QwErTy123");
    expect(t.auth()).toMatchObject({ paymentMethod: null, tarjetaQuitadaAt: NOW.toISOString() });
    expect((await verViaje(FOLIO, t.firma, t.d))!.estado).toBe("tarjeta_quitada");
  });

  it("REQ-11701: si Stripe falla no se dice «quitada», pero desde ese momento ya nada se cobra", async () => {
    const t = await montar({ borrarTarjeta: async () => { throw new Error("Stripe 500"); } });
    expect(await quitarDelViaje({ folio: FOLIO, t: t.firma }, t.d)).toEqual({ status: 502, ok: false });
    expect(t.cargo()).toMatchObject({ estado: "quitada" });
    expect(t.auth()).toMatchObject({ paymentMethod: "pm_1QabcDEF" }); // el barrido la vuelve a borrar
    expect(await quitarDelViaje({ folio: FOLIO, t: t.firma }, { ...t.d, borrarTarjeta: async () => {} })).toEqual({ status: 200, ok: true });
  });

  it("REQ-11701: sin firma válida nadie quita nada", async () => {
    const t = await montar();
    for (const p of [{ folio: FOLIO, t: "x" }, { folio: FOLIO }, {}]) expect((await quitarDelViaje(p, t.d)).status).toBe(404);
    expect(t.cargo()).toMatchObject({ estado: "pendiente" });
  });
});
