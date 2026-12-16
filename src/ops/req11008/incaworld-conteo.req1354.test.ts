// REQ-1354: Inca World tiene 75 viajes en D1 contra 76 filas importadas. La diferencia sale de los archivos del repo:
// imports/incaworld-mp01-precio.json vuelve a cargar MP-01 (ya en la etapa 1) solo para actualizar su precio, con el
// mismo consecutivo; el SQL de carga es ON CONFLICT("code") DO UPDATE, así que esa fila actualiza y no crea otro viaje.
// Prueba de caracterización: usa el armado real de la carga (tripInputSchema + buildImportSql), sin cambiar lógica.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { tripInputSchema } from "@/trips/schemas/trip";
import { buildImportSql, idFor, type ImportAgency, type ImportRow } from "@/trips/lib/bulk-import";

interface Bundle { agency: ImportAgency; keyStamp: number; seqStart?: number; trips: { ref: string; status: "draft" | "published"; photos: { alt: string }[]; trip: Record<string, unknown> }[] }
const ARCHIVOS = ["imports/incaworld-etapa1.json", "imports/incaworld-etapa2.json", "imports/incaworld-mp01-precio.json"];
const leer = (f: string) => JSON.parse(readFileSync(f, "utf8")) as Bundle;

/** Arma cada archivo como lo hace src/scripts/import-trips.ts (las fotos no cambian código ni id: llave fija de prueba). */
function armar(b: Bundle) {
  const rows: ImportRow[] = b.trips.map((e) => {
    const images = e.photos.map((p, n) => ({ key: `trips/${b.keyStamp}-prueba${n + 1}.jpg`, alt: p.alt.slice(0, 160) }));
    const parsed = tripInputSchema.safeParse({ ...e.trip, images });
    if (!parsed.success) throw new Error(`${e.ref}: ${parsed.error.issues.map((i) => i.message).join("; ")}`);
    return { ref: e.ref, status: e.status, trip: parsed.data };
  });
  return buildImportSql(rows, b.agency, "2026-11-05T00:00:00.000Z", b.seqStart ?? 1);
}

describe("REQ-1354: conteo de viajes de Inca World", () => {
  it("REQ-1354: 76 filas importadas = 75 viajes: la única repetida es MP-01 (actualización de precio con el mismo código)", () => {
    const bundles = ARCHIVOS.map(leer);
    expect(bundles.map((b) => b.trips.length)).toEqual([45, 30, 1]);
    expect(new Set(bundles.map((b) => b.agency.id))).toEqual(new Set(["ag-iwp"]));

    const filas = bundles.flatMap((b) => armar(b).report.map((r) => ({ ref: r.ref, code: r.code, id: idFor(b.agency.initials, r.ref) })));
    expect(filas.length).toBe(76);
    const refs = filas.map((f) => f.ref);
    expect(new Set(refs).size).toBe(75);
    expect(refs.filter((r, i) => refs.indexOf(r) !== i)).toEqual(["MP-01"]);
    // El SQL inserta o actualiza por código: códigos e ids distintos = viajes en D1.
    expect(new Set(filas.map((f) => f.code)).size).toBe(75);
    expect(new Set(filas.map((f) => f.id)).size).toBe(75);
    const mp01 = filas.filter((f) => f.ref === "MP-01");
    expect(mp01.length).toBe(2);
    expect(mp01[0].code).toBe(mp01[1].code);
    expect(armar(bundles[2]).sql.at(-1)).toMatch(/ON CONFLICT\("code"\) DO UPDATE SET/);
  });
});
