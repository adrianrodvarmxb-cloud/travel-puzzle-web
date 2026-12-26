// REQ-11008 (lote 05): adicionales de los 7 proveedores de carga manual en los imports (ola 12).
// npx vitest run src/trips/lib/adicionales-imports.req11008-l05.test.ts
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { tripInputSchema } from "@/trips/schemas/trip";
import { tripAddons } from "@/ficha/lib/trip-addons";

type Imp = { trips: { ref: string; trip: { extras?: unknown[]; currency?: string } }[] };
const leer = (f: string) => JSON.parse(readFileSync(`imports/${f}`, "utf8")) as Imp;
const PROVEEDORES = {
  "exoticescapes-2027.json": { extras: 28, viajes: 13 },
  "fantasticachina-2027.json": { extras: 413, viajes: 51 },
  "destinocolombia-2026.json": { extras: 52, viajes: 10 },
  "extime-2026-27.json": { extras: 16, viajes: 11 },
  "turismoasiatico-2027.json": { extras: 11, viajes: 6 },
  "incaworld-etapa2.json": { extras: 4, viajes: 3 },
  "bigbus-2026.json": { extras: 0, viajes: 0 },
} as const;
const cuenta = (d: Imp) => {
  const con = d.trips.filter((t) => (t.trip.extras ?? []).length > 0);
  return { extras: con.reduce((n, t) => n + (t.trip.extras ?? []).length, 0), viajes: con.length };
};

// REQ-11171
describe("REQ-11171: cada viaje lleva sus extras con precio público, sin netos ni márgenes", () => {
  it("REQ-11171: los imports traen los adicionales por proveedor (Exotic 28/13, Fantástica China 413/51 con las extensiones de REQ-12425, Destino Colombia 52/10, Extime 16/11, Turismo Asiático 11/6, Inca World 4/3, Big Bus 0)", () => {
    for (const [f, esperado] of Object.entries(PROVEEDORES)) expect(cuenta(leer(f)), f).toEqual(esperado);
  });
  it("REQ-11171: todos los extras pasan el esquema del viaje y no traen campos de neto, costo, comisión ni margen", () => {
    const extrasSchema = tripInputSchema.shape.extras;
    for (const f of Object.keys(PROVEEDORES)) {
      for (const t of leer(f).trips) {
        const ex = t.trip.extras ?? [];
        expect(extrasSchema.safeParse(ex).success, `${f} ${t.ref}`).toBe(true);
        expect(JSON.stringify(ex), `${f} ${t.ref}`).not.toMatch(/"(net|neto|cost|costo|commission|comision|margin|margen)[a-z]*"\s*:/i);
      }
    }
  });
});

// REQ-11168
describe("REQ-11168: cruce de adicionales de los 7 proveedores: 524 adicionales en 94 viajes, como tarjeta de adicional", () => {
  it("REQ-11168: en total hay 524 adicionales en 94 viajes y cada uno se vuelve tarjeta de adicional (con precio o «a consultar»)", () => {
    let extras = 0;
    let viajes = 0;
    let tarjetas = 0;
    for (const f of Object.keys(PROVEEDORES)) {
      const d = leer(f);
      const c = cuenta(d);
      extras += c.extras;
      viajes += c.viajes;
      for (const t of d.trips) tarjetas += tripAddons(t.trip.extras ?? [], { currency: t.trip.currency ?? "USD" }).length;
    }
    expect(extras).toBe(524);
    expect(viajes).toBe(94);
    expect(tarjetas).toBe(524);
  });
});
