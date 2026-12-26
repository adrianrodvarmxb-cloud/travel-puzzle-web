// REQ-11835 (PO, 22-12-2026: «que este detalle se alinee a los términos y condiciones de cada proveedor»): guardián. Lo que
// el sitio dice de cancelación en cada viaje cargado es lo que firmó o escribió su proveedor. Si un import cambia, falla aquí.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { policySummary, politicaConRespaldo, type CancellationPolicy } from "./cancel-policy";
import { idFor } from "./bulk-import";

interface Fila { ref: string; status?: string; trip: { cancellation: CancellationPolicy; importantInfo: string } }
const lee = (f: string) => JSON.parse(readFileSync(`imports/${f}.json`, "utf8")) as { agency: { id: string; initials: string }; trips: Fila[] };
const tramos = (d: ReturnType<typeof lee>, t: Fila) => politicaConRespaldo(t.trip.cancellation, { tripId: idFor(d.agency.initials, t.ref), agencyId: d.agency.id });

describe("REQ-11835: cancelación de cada proveedor según su acuerdo", () => {
  it("REQ-11835: Turismo Asiático, tours de un día (T&C 2026): 70 % con 30 días, 30 % con 15 y nada después, más las 24 h de colchón; nunca «gratis»", () => {
    const d = lee("turismoasiatico-2027");
    const dia = d.trips.filter((t) => /^(SIN|KUL)-/.test(t.ref));
    expect(dia.length).toBe(8);
    for (const t of dia) {
      expect(tramos(d, t).tiers.map((x) => [x.daysBefore, x.refundPct])).toEqual([[31, 70], [16, 30], [0, 0]]);
      expect(policySummary(tramos(d, t))).toEqual({ kind: "partial" });
    }
  });
  it("REQ-11835: Big Bus (acuerdo v3.1, cl. 4.1): sin cargo hasta 24 h; ninguna ficha dice que el boleto no es reembolsable", () => {
    const d = lee("bigbus-2026");
    expect(d.trips.length).toBe(29);
    for (const t of d.trips) {
      expect(policySummary(tramos(d, t))).toEqual({ kind: "free", hours: 24 });
      expect(t.trip.importantInfo).toContain("Cancelación: sin cargo hasta 24 horas antes");
      expect(t.trip.importantInfo).not.toMatch(/boletos no reembolsables|Cancelación: sin reembolso/);
    }
  });
  it("REQ-11835: Extime (acuerdo v6, cl. 4.1): PBT y PBT10 quedaron fuera del Anexo 1 y no prometen plazo; los demás dicen en su nota el mismo plazo que su política", () => {
    const d = lee("extime-2026-27");
    for (const t of d.trips) {
      const nota = /Cancelación o cambio sin costo hasta (\d+) (horas|días)/.exec(t.trip.importantInfo);
      const s = policySummary(tramos(d, t));
      if (t.ref === "PBT" || t.ref === "PBT10") { expect([t.ref, s.kind, nota]).toEqual([t.ref, "see", null]); continue; }
      if (nota && s.kind === "free") expect([t.ref, "hours" in s ? s.hours : s.days * 24]).toEqual([t.ref, Number(nota[1]) * (nota[2] === "días" ? 24 : 1)]);
    }
  });
});
