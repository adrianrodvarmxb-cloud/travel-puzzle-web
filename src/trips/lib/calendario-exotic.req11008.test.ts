// REQ-11008 (lote 01). npx vitest run src/trips/lib/calendario-exotic.req11008-l01.test.ts
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dayPrice } from "./day-price";
import { leerArchivoCalendario, planCalendario, type FilaViaje } from "./calendario-carga";

const calendario = leerArchivoCalendario(JSON.parse(readFileSync("imports/calendario/exoticescapes-2027.json", "utf8")));
const bundle = JSON.parse(readFileSync("imports/exoticescapes-2027.json", "utf8")) as {
  agency: { id: string; initials: string };
  trips: { ref: string; status: string; trip: { options: unknown; availability: unknown } }[];
};
const filas: FilaViaje[] = bundle.trips.map((t) => ({
  id: `${bundle.agency.initials}-${t.ref}`.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  status: t.status,
  options: JSON.stringify(t.trip.options),
  availability: JSON.stringify({ weekdays: [], slots: [], closedDates: [], seasons: [], ...(t.trip.availability as object) }),
}));
const plan = planCalendario(calendario, filas);
const precio = (ref: string, fecha: string, opcion: string) => {
  const av = plan.cambios.find((c) => c.ref === ref)!.despues;
  const o = (JSON.parse(String(filas.find((f) => f.id === `exe-${ref.toLowerCase()}`)!.options)) as { id: string; adult: number }[]).find((x) => x.id === opcion)!;
  return dayPrice(fecha, av, o);
};

// REQ-1374
describe("REQ-1374: temporadas de Exotic (India) por columna de precio", () => {
  it("REQ-1374: Triángulo de Oro: cada columna (desayunos y pensión completa, cat. A y B) cambia en abr–sep, oct–mar y Navidad según los PDF", () => {
    const esperado: Record<string, [number, number, number]> = { "a-ad": [830, 939, 981], "a-pc": [974, 1083, 1101], "b-ad": [866, 999, 1023], "b-pc": [1016, 1155, 1203] };
    for (const [opcion, [abrSep, octMar, navidad]] of Object.entries(esperado)) {
      expect(precio("TO7", "2027-06-03", opcion)).toEqual({ status: "open", adult: abrSep });
      expect(precio("TO7", "2027-11-04", opcion)).toEqual({ status: "open", adult: octMar });
      expect(precio("TO7", "2027-12-23", opcion)).toEqual({ status: "open", adult: navidad });
    }
  });
});
