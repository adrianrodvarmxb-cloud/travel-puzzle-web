import { describe, expect, it } from "vitest";
import { carritoDePrueba, FOLIO } from "@/cart/prueba-carrito";
import { autorizacionesDe, canceladasPorTitular } from "./compras-carrito";

describe("itinerario: lectura del carrito en D1", () => {
  it("REQ-12495: trae las autorizaciones del correo, sin importar mayúsculas, y ninguna de otro", async () => {
    const t = carritoDePrueba();
    expect((await autorizacionesDe(t.db, "ANA@example.com")).map((a) => a.folio)).toEqual([FOLIO]);
    expect(await autorizacionesDe(t.db, "otro@example.com")).toEqual([]);
  });
  it("REQ-12495: lee qué piezas canceló el titular", async () => {
    const t = carritoDePrueba();
    const meter = (ref: string, detalle: string) => t.sql.prepare(`INSERT INTO "ReservaSolicitud" ("id","ref","proveedorId","estado","detalle","createdAt","updatedAt") VALUES (?,?,'exotic-escapes','confirmada',?,'2026-12-22','2026-12-22')`).run(ref, ref, detalle);
    meter(`${FOLIO}-1`, `{"canceladaPorCliente":"2026-12-22"}`);
    meter(`${FOLIO}-2`, `{}`);
    expect(await canceladasPorTitular(t.db, [FOLIO])).toEqual(new Set([`${FOLIO}-1`]));
    expect(await canceladasPorTitular(t.db, [])).toEqual(new Set());
  });
});
