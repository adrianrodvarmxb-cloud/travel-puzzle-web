import { describe, expect, it } from "vitest";
import { createCargoRepo } from "./cargo-repo";
import { carritoDePrueba, FOLIO, PIEZA, PIEZA_API } from "./prueba-carrito";

const AT = new Date("2026-12-23T09:30:00.000Z");
/** El correo de aviso salió y el intento quedó apartado, como hace cobrarPieza antes de llamar a Stripe. */
const intento = async (r: ReturnType<typeof createCargoRepo>, id: string) => { await r.marcarCorreo(FOLIO, id, AT); await r.apartar(FOLIO, id, 48500, AT); };

describe("CarritoAutorizacion y CarritoCargo en D1 (migración 0059)", () => {
  it("REQ-11701: lee la autorización con sus piezas, servicios, personas y el estado de cada cargo", async () => {
    const t = carritoDePrueba();
    const a = (await createCargoRepo(t.db).leer(FOLIO))!;
    expect(a).toMatchObject({ folio: FOLIO, email: "ana@example.com", estado: "autorizada", customer: "cus_QwErTy123", paymentMethod: "pm_1QabcDEF", ultimos4: "4242", autorizadaAt: "2026-12-21T18:04:11.000Z" });
    expect(a.lineas.map((l) => l.itemId)).toEqual([PIEZA, PIEZA_API]);
    expect(a.personas?.[PIEZA]).toEqual({ adults: 2, children: 1 });
    expect(a.cargos[PIEZA]).toEqual({ estado: "pendiente", intentos: 0, correoEnviado: false, montoMxn: 48500 });
    expect(await createCargoRepo(t.db).leer("TPV-20261221-00000000")).toBeNull();
  });

  it("REQ-11701: si la base falla a media autorización, el viaje sigue «pendiente» y el aviso repetido lo completa una sola vez", async () => {
    const t = carritoDePrueba();
    t.sql.prepare(`DELETE FROM "CarritoCargo"`).run();
    t.sql.prepare(`UPDATE "CarritoAutorizacion" SET "estado"='pendiente', "paymentMethod"=NULL`).run();
    const tarjeta = { paymentMethod: "pm_1QabcDEF", ultimos4: "4242" }, cargos = [{ itemId: PIEZA, montoMxn: 48500 }, { itemId: PIEZA_API, montoMxn: 900, quitada: true }];
    let n = 0;
    const falla = createCargoRepo({ ...t.db, run: async (q, ...v) => { if (++n === 2) throw new Error("D1 caída"); return t.db.run(q, ...v); } });
    await expect(falla.autorizar(FOLIO, tarjeta, AT, cargos)).rejects.toThrow("D1 caída");
    const r = createCargoRepo(t.db);
    expect((await r.leer(FOLIO))!.estado).toBe("pendiente");
    expect([await r.autorizar(FOLIO, tarjeta, AT, cargos), await r.autorizar(FOLIO, tarjeta, AT, cargos)]).toEqual([true, false]);
    expect(await r.leer(FOLIO)).toMatchObject({ estado: "autorizada", paymentMethod: "pm_1QabcDEF", cargos: { [PIEZA]: { estado: "pendiente", montoMxn: 48500 }, [PIEZA_API]: { estado: "quitada" } } });
  });

  it("REQ-11701: una tarjeta quitada deja la autorización sin tarjeta para cobrar", async () => {
    const t = carritoDePrueba();
    t.sql.prepare(`UPDATE "CarritoAutorizacion" SET "tarjetaQuitadaAt"='2026-12-22T10:00:00.000Z'`).run();
    expect((await createCargoRepo(t.db).leer(FOLIO))!.estado).toBe("tarjeta_quitada");
  });

  it("REQ-11701: el intento se registra una sola vez (intentos=1); un segundo registro no pisa el primero", async () => {
    const t = carritoDePrueba();
    const r = createCargoRepo(t.db);
    expect(await r.apartar(FOLIO, PIEZA, 48500, AT)).toBe(false); // sin el correo de aviso no se aparta (condición 3)
    expect(await r.marcarCorreo(FOLIO, PIEZA, AT)).toBe(true);
    expect(await r.registrar(FOLIO, PIEZA, { estado: "cobrado", at: AT })).toBe(false); // sin apartar no hay resultado
    expect([await r.apartar(FOLIO, PIEZA, 48500, AT), await r.apartar(FOLIO, PIEZA, 48500, AT)]).toEqual([true, false]);
    expect(await r.registrar(FOLIO, PIEZA, { estado: "cobrado", paymentIntent: "pi_3Qxyz", at: AT })).toBe(true);
    expect(await r.registrar(FOLIO, PIEZA, { estado: "rechazado", at: AT })).toBe(false);
    expect(t.cargo()).toMatchObject({ estado: "cobrado", intentos: 1, paymentIntent: "pi_3Qxyz", cobradoAt: AT.toISOString(), correoEnviadoAt: AT.toISOString() });
    expect((await r.leer(FOLIO))!.cargos[PIEZA]).toEqual({ estado: "cobrado", intentos: 1, correoEnviado: true, montoMxn: 48500, paymentIntent: "pi_3Qxyz" });
    expect(t.cargo(PIEZA_API)).toMatchObject({ estado: "pendiente", intentos: 0 });
  });

  it("REQ-11701: un rechazo del banco queda con intentos=1 y sin fecha de cobro", async () => {
    const t = carritoDePrueba();
    const r = createCargoRepo(t.db);
    await intento(r, PIEZA);
    await r.registrar(FOLIO, PIEZA, { estado: "rechazado", at: AT });
    expect(t.cargo()).toMatchObject({ estado: "rechazado", intentos: 1, cobradoAt: null, paymentIntent: null });
  });

  it("REQ-11701: «no confirmada» solo marca un cargo pendiente y sin intento; nunca pisa uno cobrado", async () => {
    const t = carritoDePrueba();
    const r = createCargoRepo(t.db);
    expect(await r.noConfirmada(FOLIO, PIEZA, AT)).toBe(true);
    expect(t.cargo()).toMatchObject({ estado: "no_confirmada", intentos: 0, cobradoAt: null });
    expect(await r.marcarCorreo(FOLIO, PIEZA, AT)).toBe(false);
    expect(await r.registrar(FOLIO, PIEZA, { estado: "cobrado", paymentIntent: "pi_x", at: AT })).toBe(false);
    await intento(r, PIEZA_API);
    await r.registrar(FOLIO, PIEZA_API, { estado: "cobrado", paymentIntent: "pi_y", at: AT });
    expect(await r.noConfirmada(FOLIO, PIEZA_API, AT)).toBe(false);
    expect(t.cargo(PIEZA_API)).toMatchObject({ estado: "cobrado" });
  });

  it("REQ-11701: el pago por el enlace de 24 h solo cierra un cargo que el banco había rechazado", async () => {
    const t = carritoDePrueba();
    const r = createCargoRepo(t.db);
    expect(await r.pagadaPorEnlace(FOLIO, PIEZA, "pi_link", AT)).toBe(false); // pendiente: no aplica
    await intento(r, PIEZA);
    await r.registrar(FOLIO, PIEZA, { estado: "rechazado", at: AT });
    expect(await r.pagadaPorEnlace(FOLIO, PIEZA, "pi_link", AT)).toBe(true);
    expect(await r.pagadaPorEnlace(FOLIO, PIEZA, "pi_otro", AT)).toBe(false);
    expect(t.cargo()).toMatchObject({ estado: "cobrado", intentos: 1, paymentIntent: "pi_link" });
  });

  it("REQ-11701: las piezas vivas de un carrito no se autorizan dos veces; una quitada sí se puede volver a autorizar", async () => {
    const t = carritoDePrueba();
    const r = createCargoRepo(t.db);
    const CART = "0b9f6c1e-52a4-4b1e-9d3c-7a1f2e3d4c5b";
    expect((await r.vivasDelCarrito(CART)).sort()).toEqual([PIEZA, PIEZA_API].sort());
    expect(await r.vivasDelCarrito(CART, FOLIO)).toEqual([]);
    expect(await r.vivasDelCarrito("otro")).toEqual([]);
    await r.quitarPieza(FOLIO, PIEZA, AT);
    expect(await r.vivasDelCarrito(CART)).toEqual([PIEZA_API]);
    expect(await r.deCarrito(CART)).toEqual([FOLIO]);
  });
});
