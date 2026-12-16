// REQ-11008 (lote 01): pruebas de folios CUMPLIDO sin prueba. npx vitest run src/cart/lib/page-model.req11008-l01.test.ts
import { describe, expect, it } from "vitest";
import { buildArmaTuViajeModel, parseTripQuery } from "./page-model";
import { INSURANCE_ADVISOR_COUNTRIES } from "@/companions/lib/carousel";
import type { NearbyExperience } from "@/companions/lib/nearby";

const tokio = { title: "Free tour Tokio", date: "2026-12-20T01:00:00Z", cityName: "Tokio", people: { adults: 2, children: 0 }, country: "JP" };
const exp: NearbyExperience[] = [
  { id: "a", title: "Tour por Asakusa", path: "/viajes/japon/asakusa", image: null, price: "A cotizar", operator: "Proveedor", multiDay: false },
];
const base = { advisor: { whatsapp: "525536490320" }, probes: {}, flags: {}, now: Date.parse("2026-12-01T12:00:00Z"), query: parseTripQuery({}) };

// REQ-1373
describe("REQ-1373: Japón, el seguro sigue apagado", () => {
  it("REQ-1373: en Japón no se ofrece seguro con el asesor mientras su interruptor siga apagado (lista de países vacía)", () => {
    expect(INSURANCE_ADVISOR_COUNTRIES).not.toContain("JP");
    const m = buildArmaTuViajeModel({ ...base, piece: tokio, experiences: exp });
    expect(m.cards.length).toBeGreaterThan(0);
    expect(m.cards.map((c) => c.type)).not.toContain("insurance");
  });
});
