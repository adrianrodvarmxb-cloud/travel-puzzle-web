import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dayPrice } from "./day-price";
import { leerArchivoCalendario, planCalendario, type FilaViaje } from "./calendario-carga";

/**
 * REQ-11921 (plan REQ-3454 G5, tanda 2): Destino Colombia, Inca World y Turismo Asiático solo cargan la vigencia que
 * su ficha ya publica; sin ella el calendario ofrecía fechas fuera de tarifa. Como D1 se usa el import (el workflow
 * vuelve a comprobar el precio base contra D1 antes de escribir).
 */
const leer = (f: string) => JSON.parse(readFileSync(f, "utf8"));
interface Bundle { agency: { id: string; initials: string }; trips: { ref: string; trip: { options: { id: string; adult: number }[]; availability?: object } }[] }

const CASOS = [
  { archivo: "destinocolombia-2027.json", imports: ["destinocolombia-2026.json"], viajes: 10 },
  { archivo: "incaworld-2027.json", imports: ["incaworld-etapa1.json", "incaworld-etapa2.json"], viajes: 3 },
  { archivo: "turismoasiatico-2027.json", imports: ["turismoasiatico-2027.json"], viajes: 7 },
];
const carga = (archivo: string, imports: string[]) => {
  const cal = leerArchivoCalendario(leer(`imports/calendario/${archivo}`));
  const delImport = imports.flatMap((f) => (leer(`imports/${f}`) as Bundle).trips);
  const filas: FilaViaje[] = cal.trips.map((c) => {
    const t = delImport.find((x) => x.ref === c.ref)!;
    return {
      id: `${cal.agency.initials}-${c.ref}`.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      status: "published",
      options: JSON.stringify(t.trip.options),
      availability: JSON.stringify({ weekdays: [], slots: [], closedDates: [], seasons: [], ...t.trip.availability }),
    };
  });
  return { cal, plan: planCalendario(cal, filas), textos: cal.trips.map((c) => ({ c, texto: JSON.stringify(delImport.find((x) => x.ref === c.ref)) })) };
};

describe("REQ-11921: vigencias del calendario, tanda 2", () => {
  it.each(CASOS)("REQ-11921: $archivo carga sus viajes sin mover ningún precio", ({ archivo, imports, viajes }) => {
    const { plan } = carga(archivo, imports);
    expect(plan.faltan).toEqual([]);
    expect(plan.cambios).toHaveLength(viajes);
    expect(plan.cambios.every((c) => c.despues.surcharges!.length === 0 && c.despues.validFrom && c.despues.validTo)).toBe(true);
  });

  it("REQ-11921: la fecha final de cada viaje es la que dice su ficha", () => {
    const meses = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
    for (const { archivo, imports } of CASOS) {
      for (const { c, texto } of carga(archivo, imports).textos) {
        const [, m, d] = c.validTo!.split("-").map(Number);
        // Singapur por días (SIN) solo dice «Tarifas de 2027»: año completo.
        const dicho = c.ref.startsWith("SIN-") ? "Tarifas de 2027" : `${d} de ${meses[m - 1]} de 2027`;
        expect(texto, c.ref).toContain(dicho);
      }
    }
  });

  it("REQ-11921: fuera de vigencia no se ofrece (Kuala Lumpur, miércoles de 3 mar a 6 oct 2027)", () => {
    const av = carga("turismoasiatico-2027.json", ["turismoasiatico-2027.json"]).plan.cambios.find((x) => x.ref === "MYS-01")!.despues;
    const h4 = { id: "h4", adult: 1836 };
    expect(dayPrice("2027-02-24", av, h4).status).toBe("closed");
    expect(dayPrice("2027-03-03", av, h4)).toEqual({ status: "open", adult: 1836 });
    expect(dayPrice("2027-10-13", av, h4).status).toBe("closed");
  });
});

describe("REQ-12444: los 39 viajes sin fecha límite cierran el 31-12-2027", () => {
  it.each([
    { archivo: "incaworld-2027-abiertos.json", imports: ["incaworld-etapa1.json", "incaworld-etapa2.json"], viajes: 36 },
    { archivo: "turismoasiatico-2027-abiertos.json", imports: ["turismoasiatico-2027.json"], viajes: 3 },
  ])("REQ-12444: $archivo cierra sus viajes sin mover precios ni fecha de inicio", ({ archivo, imports, viajes }) => {
    const { plan } = carga(archivo, imports);
    expect(plan.faltan).toEqual([]);
    expect(plan.cambios).toHaveLength(viajes);
    expect(plan.cambios.every((c) => c.despues.validTo === "2027-12-31" && c.despues.validFrom === c.antes.validFrom && c.despues.surcharges!.length === 0)).toBe(true);
  });
});
