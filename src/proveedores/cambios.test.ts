// REQ-10684, REQ-10678, REQ-10885: cambios de proveedores sin API contra las migraciones reales (sqlite en memoria).
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { aplicarCambios, autorizarCambio, cerrarCambio, ligarCambio, recibirLista, revertirCambio, type DepsCambios } from "./cambios";
import { createCambiosRepo } from "./cambios-repo";
import type { ViajePrecios } from "./lib/tarifas";

type Sql = { exec: (s: string) => void; prepare: (s: string) => { all: (...v: unknown[]) => unknown[]; run: (...v: unknown[]) => unknown } };
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Sql };

function mundo(hoy = "2027-04-02T18:00:00Z") {
  const d = new DatabaseSync(":memory:");
  for (const m of ["0027_proveedores_mila", "0062_proveedor_cambio"]) d.exec(readFileSync(`migrations/${m}.sql`, "utf8"));
  d.exec(`INSERT INTO "Proveedor" ("id","nombre","createdAt","updatedAt") VALUES ('demo','Demo Viajes','x','x')`);
  const viaje: { v: ViajePrecios } = { v: { titulo: "Ruta", moneda: "USD", options: [{ id: "o1", name: "Clásica", adult: 1300, child: 700 }], extras: [], seasons: [] } };
  const avisos: string[] = [];
  const estado = { avisoFalla: false, guardados: 0 };
  const deps: DepsCambios & { esSuyo: (p: string, t: string) => Promise<boolean> } = {
    esSuyo: async (_p, t) => t === "t1",
    repo: createCambiosRepo({ all: async (s, ...p) => d.prepare(s).all(...p) as never, run: async (s, ...p) => { d.prepare(s).run(...p); } }),
    hoy, proveedor: async (id) => (id === "demo" ? { id, nombre: "Demo Viajes" } : null),
    viaje: async () => structuredClone(viaje.v), guardarViaje: async (_t, v) => { viaje.v = v; estado.guardados++; },
    avisar: async (t) => { if (estado.avisoFalla) throw new Error("sin puente"); avisos.push(t); }, hash: async () => "abc123",
  };
  const ligar = () => d.exec(`UPDATE "ProveedorCambio" SET "tripId"='t1',"optionId"='o1'`);
  const fila = (id: string) => d.prepare(`SELECT * FROM "ProveedorCambio" WHERE "id"=?`).all(id)[0] as Record<string, unknown>;
  const bitacora = (id: string) => (d.prepare(`SELECT "accion" FROM "ProveedorCambioBitacora" WHERE "cambioId"=? ORDER BY rowid`).all(id) as { accion: string }[]).map((x) => x.accion);
  return { d, deps, viaje, avisos, estado, ligar, fila, bitacora };
}
const precio = (id: string, anterior: number, monto: number, x: Record<string, unknown> = {}) => ({
  id, proveedor: "demo", tipo: "precio", producto: "Ruta clásica", concepto: "adulto", desde: "2027-04-01",
  neto: { monto, moneda: "USD", montoVerificado: monto, anterior }, fuente: { mensajeId: "<m@x>", fecha: "2027-03-01" }, ...x });
const lista = (...cambios: unknown[]) => JSON.stringify({ version: 1, generadoEn: "2027-04-02", origen: "cambios-para-la-pagina.md", alcance: { fuera: ["tangol"], dentro: ["demo", "otro"] }, cambios });
/** Un primer cambio que Adri ligó a su viaje: de ahí en adelante el producto ya tiene liga. */
async function conLiga(hoy?: string) {
  const w = mundo(hoy);
  await recibirLista(lista(precio("base", 990, 1000)), w.deps);
  w.ligar();
  w.d.exec(`UPDATE "ProveedorCambio" SET "estado"='aplicado',"aplicadoEn"='2027-01-01'`);
  return w;
}

describe("REQ-10885: recibir la lista", () => {
  it("REQ-10885: un proveedor fuera de alcance o desconocido se registra y no entra; repetir la lista no duplica", async () => {
    const w = mundo();
    const l = lista(precio("a", 1000, 1080), precio("b", 1000, 1080, { proveedor: "tangol" }), precio("c", 1000, 1080, { proveedor: "otro" }));
    const r = await recibirLista(l, w.deps);
    expect(r).toMatchObject({ ok: true, recibidos: 1, repetidos: 0 });
    expect(r.ok && r.ignorados.map((i) => i.id)).toEqual(["b", "c"]);
    expect(JSON.stringify(r)).not.toMatch(/1000|1080/);
    expect(await recibirLista(l, w.deps)).toMatchObject({ recibidos: 0, repetidos: 1 });
    expect(w.bitacora("b")).toEqual(["ignorado"]);
    expect(JSON.parse(w.fila("a").origen as string)).toMatchObject({ archivo: "cambios-para-la-pagina.md", hash: "abc123", fuente: { mensajeId: "<m@x>" } });
  });
  it("REQ-10678: la primera vez no hay viaje ligado: queda como propuesta y la página no cambia", async () => {
    const w = mundo();
    await recibirLista(lista(precio("a", 1000, 1080)), w.deps);
    await aplicarCambios(w.deps);
    expect(w.fila("a")).toMatchObject({ estado: "propuesta", motivo: "falta elegir el viaje y la opción" });
    expect(w.estado.guardados).toBe(0);
  });
});

describe("REQ-10684: hasta 20 % se aplica solo y se avisa", () => {
  it("REQ-10684: cambia el precio con el mismo margen, guarda el anterior, anota y avisa una sola vez", async () => {
    const w = await conLiga();
    await recibirLista(lista(precio("a", 1000, 1100)), w.deps);
    expect(await aplicarCambios(w.deps)).toEqual({ aplicados: 1, errores: [] });
    expect(w.viaje.v.options[0]).toMatchObject({ adult: 1430, child: 700 });
    expect(JSON.parse(w.fila("a").precios as string)).toEqual([{ concepto: "adulto", antes: 1300, despues: 1430 }]);
    expect(w.bitacora("a")).toEqual(["recibido", "aplicado"]);
    expect(w.avisos).toHaveLength(1);
    await aplicarCambios(w.deps);
    expect(w.avisos).toHaveLength(1);
    expect(w.estado.guardados).toBe(1);
  });
  it("REQ-10684: antes de su fecha no cambia nada", async () => {
    const w = await conLiga("2027-03-15T18:00:00Z");
    await recibirLista(lista(precio("a", 1000, 1100)), w.deps);
    expect(await aplicarCambios(w.deps)).toEqual({ aplicados: 0, errores: [] });
    expect(w.viaje.v.options[0].adult).toBe(1300);
  });
  it("REQ-10678: el mismo cambio con otro id no se aplica dos veces", async () => {
    const w = await conLiga();
    await recibirLista(lista(precio("a", 1000, 1100), precio("a2", 1000, 1100)), w.deps);
    const r = await aplicarCambios(w.deps);
    expect(r.aplicados).toBe(1);
    expect(w.fila("a2")).toMatchObject({ estado: "propuesta" });
    expect(w.viaje.v.options[0].adult).toBe(1430);
  });
  it("REQ-10678: si se corta después de guardar el viaje, la siguiente vuelta no vuelve a subir el precio", async () => {
    const w = await conLiga();
    await recibirLista(lista(precio("a", 1000, 1100)), w.deps);
    const guardar = w.deps.repo.guardar;
    w.deps.repo.guardar = async (id, c, h) => { if (c.estado === "aplicado") throw new Error("se cortó"); return guardar(id, c, h); };
    expect((await aplicarCambios(w.deps)).errores).toHaveLength(1);
    w.deps.repo.guardar = guardar;
    expect((await aplicarCambios(w.deps)).aplicados).toBe(1);
    expect(w.viaje.v.options[0].adult).toBe(1430);
  });
  it("REQ-10684: si el aviso falla, queda pendiente y sale en la siguiente vuelta", async () => {
    const w = await conLiga();
    w.estado.avisoFalla = true;
    await recibirLista(lista(precio("a", 1000, 1100)), w.deps);
    expect((await aplicarCambios(w.deps)).errores[0]).toMatch(/no salió el aviso/);
    w.estado.avisoFalla = false;
    await aplicarCambios(w.deps);
    expect(w.avisos).toHaveLength(1);
  });
});

describe("REQ-10684: más de 20 % lo autoriza Adri o Claudia", () => {
  it("REQ-10684: pide autorización, no cambia la página, y con el sí de uno se aplica y se avisa a los dos", async () => {
    const w = await conLiga();
    await recibirLista(lista(precio("a", 1000, 1300)), w.deps);
    expect((await aplicarCambios(w.deps)).aplicados).toBe(0);
    expect(w.avisos[0]).toMatch(/necesita autorización/);
    expect(w.viaje.v.options[0].adult).toBe(1300);
    expect(await autorizarCambio(2, "Claudia", w.deps)).toEqual({ ok: true, estado: "aplicado" });
    expect(w.viaje.v.options[0].adult).toBe(1690);
    expect(w.avisos[1]).toMatch(/autorizó Claudia/);
    expect(await autorizarCambio(2, "Adri", w.deps)).toMatchObject({ ok: false });
    expect(w.bitacora("a")).toEqual(["recibido", "autorizado", "aplicado"]);
  });
});

describe("REQ-10678: regreso en un paso", () => {
  it("REQ-10678: revertir deja el precio anterior y el neto vigente anterior", async () => {
    const w = await conLiga();
    await recibirLista(lista(precio("a", 1000, 1100)), w.deps);
    await aplicarCambios(w.deps);
    expect(await revertirCambio(2, "Adri", w.deps)).toEqual({ ok: true, estado: "revertido" });
    expect(w.viaje.v.options[0].adult).toBe(1300);
    expect(w.avisos.at(-1)).toMatch(/Adri revirtió C-2/);
    await recibirLista(lista(precio("b", 1000, 1050)), w.deps);
    expect(w.fila("b").estado).toBe("por_aplicar");
  });
  it("REQ-10678: si alguien ya cambió ese precio a mano, no lo toca", async () => {
    const w = await conLiga();
    await recibirLista(lista(precio("a", 1000, 1100)), w.deps);
    await aplicarCambios(w.deps);
    w.viaje.v.options[0].adult = 1500;
    expect(await revertirCambio(2, "Adri", w.deps)).toMatchObject({ ok: false });
    expect(w.viaje.v.options[0].adult).toBe(1500);
  });
});

describe("REQ-10670: propuestas en el panel", () => {
  it("REQ-10670: al elegir el viaje, un cambio completo de hasta 20 % se aplica y uno mayor pide autorización", async () => {
    const w = mundo();
    const r = await recibirLista(lista(precio("a", 1000, 1100), precio("b", 1000, 1300, { concepto: "nino" })), w.deps);
    expect(r.ok && r.propuestas).toMatch(/2 propuestas/);
    expect(await ligarCambio(1, "ajeno", "o1", "Adri", w.deps)).toMatchObject({ ok: false, motivo: "ese viaje no es de este proveedor" });
    expect(await ligarCambio(1, "t1", "o1", "Adri", w.deps)).toEqual({ ok: true, estado: "por_aplicar" });
    expect(await ligarCambio(2, "t1", "o1", "Adri", w.deps)).toEqual({ ok: true, estado: "por_autorizar" });
    expect((await aplicarCambios(w.deps)).aplicados).toBe(1);
    expect(w.viaje.v.options[0]).toMatchObject({ adult: 1430, child: 700 });
    expect(w.avisos.some((t) => /C-2 necesita autorización/.test(t))).toBe(true);
  });
  it("REQ-10678: un precio sin doble lectura no se aplica al elegir el viaje; solo con el sí de una persona", async () => {
    const w = mundo();
    await recibirLista(lista(precio("a", 1000, 1100, { neto: { monto: 1100, moneda: "USD", anterior: 1000 } })), w.deps);
    await ligarCambio(1, "t1", "o1", "Adri", w.deps);
    await aplicarCambios(w.deps);
    expect(w.viaje.v.options[0].adult).toBe(1300);
    // el neto anterior se guarda aunque falte la doble lectura, para que se pueda autorizar
    expect(await autorizarCambio(1, "Adri", w.deps)).toEqual({ ok: true, estado: "aplicado" });
    expect(w.viaje.v.options[0].adult).toBe(1430);
  });
  it("REQ-10670: una descripción aprobada no toca la ficha y se cierra cuando alguien dice que ya está cargada", async () => {
    const w = mundo();
    await recibirLista(lista({ id: "d", proveedor: "demo", tipo: "descripcion", producto: "Ruta", texto: "Texto nuevo", fuente: { mensajeId: "<m@x>", fecha: "2027-03-01" } }), w.deps);
    expect(await cerrarCambio(1, "cargado", "Adri", w.deps)).toMatchObject({ ok: false });
    expect(await autorizarCambio(1, "Adri", w.deps)).toEqual({ ok: true, estado: "por_aplicar" });
    await aplicarCambios(w.deps);
    expect(w.estado.guardados).toBe(0);
    expect(w.fila("d").estado).toBe("por_aplicar");
    expect(await cerrarCambio(1, "cargado", "Claudia", w.deps)).toEqual({ ok: true, estado: "aplicado" });
    expect(w.bitacora("d")).toEqual(["recibido", "autorizado", "aplicado"]);
  });
  it("REQ-10670: descartar cierra el cambio y cancela su aviso", async () => {
    const w = await conLiga();
    await recibirLista(lista(precio("a", 1000, 1300)), w.deps);
    expect(await cerrarCambio(2, "descartar", "Adri", w.deps)).toEqual({ ok: true, estado: "descartado" });
    await aplicarCambios(w.deps);
    expect(w.avisos).toEqual([]);
    expect((await w.deps.repo.paraPanel()).map((f) => f.id)).toEqual(["base"]);
  });
});

describe("REQ-10680: correo de aplicación al proveedor, solo como borrador", () => {
  it("REQ-10680: deja un borrador por mensaje del proveedor, una sola vez, y nada de lo aplicado hace días", async () => {
    const w = await conLiga();
    const cuerpos: string[] = [];
    w.deps.borrador = async (_p, cuerpo, id) => { cuerpos.push(`${id} ${cuerpo("es")}`); };
    await recibirLista(lista(precio("a", 1000, 1100)), w.deps);
    await aplicarCambios(w.deps);
    await aplicarCambios(w.deps);
    expect(cuerpos).toHaveLength(1);
    expect(cuerpos[0]).toMatch(/<m@x>[^]*de 1,000 USD a 1,100 USD/);
    expect(w.bitacora("a")).toEqual(["recibido", "aplicado", "correo"]);
  });
  it("REQ-10680: apagado no deja borrador; si falla, el precio sigue aplicado y se reintenta", async () => {
    const w = await conLiga();
    await recibirLista(lista(precio("a", 1000, 1100)), w.deps);
    let veces = 0;
    w.deps.borrador = async () => { if (++veces === 1) throw new Error("sin bandeja"); };
    expect(await aplicarCambios(w.deps)).toMatchObject({ aplicados: 1, errores: [expect.stringMatching(/no quedó el borrador/)] });
    expect((await aplicarCambios(w.deps)).errores).toEqual([]);
    expect(veces).toBe(2);
  });
});
