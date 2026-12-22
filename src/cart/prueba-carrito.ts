// Solo pruebas · REQ-11701: la base de prueba de reservas-proveedor (SQLite real) con la migración 0059 y un viaje
// autorizado de dos piezas: un viaje de Exotic Escapes (se pide por correo) y un tour de Tangol (por API, no se pide aquí).
import { readFileSync } from "node:fs";
import { dbDePrueba, sembrar } from "@/reservas-proveedor/prueba-db";

export const FOLIO = "TPV-20261221-9F3A1C2B";
export const PIEZA = "raj8|2027-03-10";
export const PIEZA_API = "tangol-1234|2027-03-12";
export const LINEAS = [
  { itemId: PIEZA, opera: "Exotic Escapes", providerId: "exotic-escapes", fecha: "2027-03-10", montoMxn: 48500, politica: "Sin cargo hasta 30 días antes" },
  { itemId: PIEZA_API, opera: "Tangol", providerId: "tangol", fecha: "2027-03-12", montoMxn: 1890.5, politica: "Gratis hasta 24 h antes" },
];

export function carritoDePrueba(p: Parameters<typeof sembrar>[1] & { estado?: string; sinPersonas?: boolean } = {}) {
  const t = dbDePrueba();
  t.sql.exec(readFileSync("migrations/0059_carrito_autorizacion.sql", "utf8"));
  sembrar(t.sql, { reservaModo: "directo", ...p });
  const json = {
    lineas: LINEAS,
    servicios: { [PIEZA]: "Rajastán 8 días", [PIEZA_API]: "City tour Jaipur" },
    ...(p.sinPersonas ? {} : { personas: { [PIEZA]: { adults: 2, children: 1 }, [PIEZA_API]: { adults: 2, children: 0 } } }),
  };
  t.sql.prepare(`INSERT INTO "CarritoAutorizacion" ("folio","cartId","email","userId","stripeCustomerId","setupSessionId","paymentMethod","ultimos4","textoVersion","idioma","lineas","totalMxn","estado","autorizadaAt")
    VALUES (?, '0b9f6c1e-52a4-4b1e-9d3c-7a1f2e3d4c5b', 'ana@example.com', NULL, 'cus_QwErTy123', 'cs_test_a1B2c3', 'pm_1QabcDEF', '4242', '2026-12-21', 'es', ?, 50390.5, ?, '2026-12-21T18:04:11.000Z')`)
    .run(FOLIO, JSON.stringify(json), p.estado ?? "autorizada");
  for (const l of LINEAS) t.sql.prepare(`INSERT INTO "CarritoCargo" ("folio","itemId","montoMxn") VALUES (?,?,?)`).run(FOLIO, l.itemId, l.montoMxn);
  const cargo = (itemId = PIEZA) => t.sql.prepare(`SELECT * FROM "CarritoCargo" WHERE "folio"=? AND "itemId"=?`).all(FOLIO, itemId)[0] as Record<string, unknown>;
  return { ...t, cargo };
}
