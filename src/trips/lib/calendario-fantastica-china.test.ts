import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dayPrice } from "./day-price";
import { leerArchivoCalendario, planCalendario, type FilaViaje } from "./calendario-carga";

/**
 * REQ-10945 (frente 4, plan REQ-3454 G5, tanda 1): el calendario de Fantástica China 2027/28 parte del «desde» que ya
 * publica cada viaje (precio de la opción en D1 = import) y pone por día el precio público de su temporada, los días sin
 * salida (Año Nuevo Chino 2028) y las salidas «a consulta» del tarifario. Solo precios públicos; sin netos ni márgenes.
 * npx vitest run src/trips/lib/calendario-fantastica-china.test.ts
 */
const calendario = leerArchivoCalendario(JSON.parse(readFileSync("imports/calendario/fantasticachina-2027.json", "utf8")));
const bundle = JSON.parse(readFileSync("imports/fantasticachina-2027.json", "utf8")) as {
  agency: { id: string; initials: string };
  trips: { ref: string; status: string; trip: { options: { id: string; adult: number }[]; availability: unknown } }[];
};
const filas: FilaViaje[] = bundle.trips.map((t) => ({
  id: `${bundle.agency.initials}-${t.ref}`.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  status: t.status,
  options: JSON.stringify(t.trip.options),
  availability: JSON.stringify({ weekdays: [], slots: [], closedDates: [], seasons: [], ...(t.trip.availability as object) }),
}));
const plan = planCalendario(calendario, filas);
const av = (ref: string) => plan.cambios.find((c) => c.ref === ref)!.despues;
const precio = (ref: string, fecha: string, opcion: string) => {
  const o = bundle.trips.find((t) => t.ref === ref)!.trip.options.find((x) => x.id === opcion)!;
  return dayPrice(fecha, av(ref), o);
};

describe("calendario de Fantástica China 2027/28 (REQ-10945)", () => {
  it("REQ-10945 / REQ-11106: 44 viajes publicados, todos en el import con su mismo «desde» como base, y todos cambian; R2 entra con su «desde» de USD 1,548 (PO, 5-12-2026)", () => {
    expect(calendario.agency).toEqual({ id: "ag-fch", initials: "FCH" });
    expect(plan.faltan).toEqual([]);
    expect(calendario.trips).toHaveLength(44);
    expect(plan.cambios.map((c) => c.ref).sort()).toEqual(calendario.trips.map((t) => t.ref).sort());
    const refs = calendario.trips.map((t) => t.ref);
    expect(refs).toContain("FCH-R2");
    for (const r of ["FCH-R17", "FCH-R18", "FCH-R19", "FCH-R20", "FCH-R21", "FCH-R22", "FCH-R23"]) expect(refs).not.toContain(r); // borradores
    for (const t of calendario.trips) {
      const pub = bundle.trips.find((b) => b.ref === t.ref)!;
      expect(pub.status, t.ref).toBe("published");
      for (const [id, base] of Object.entries(t.base)) expect(pub.trip.options.find((o) => o.id === id)?.adult, `${t.ref}/${id}`).toBe(base);
    }
  });

  it("REQ-11106: R2 (Beijing-Xi'an-Shanghai 8 días): «desde» 1,600 en temporada baja (REQ-12437), precio por temporada, +360 fuera de lunes/martes/jueves y sin salida en el Año Nuevo Chino", () => {
    expect(bundle.trips.find((t) => t.ref === "FCH-R2")!.trip.options[0].adult).toBe(1600);
    expect(precio("FCH-R2", "2027-04-05", "v0")).toEqual({ status: "open", adult: 1606 }); // lunes
    expect(precio("FCH-R2", "2027-04-07", "v0")).toEqual({ status: "open", adult: 1606 + 360 }); // miércoles
    expect(precio("FCH-R2", "2027-06-08", "v0")).toEqual({ status: "open", adult: 1624 }); // martes
    expect(precio("FCH-R2", "2027-09-09", "v0")).toEqual({ status: "open", adult: 1654 }); // jueves
    expect(precio("FCH-R2", "2027-11-15", "v0")).toEqual({ status: "open", adult: 1600 }); // temporada baja = «desde»
    expect(precio("FCH-R2", "2028-01-24", "v0")).toEqual({ status: "closed", adult: null }); // Año Nuevo Chino
    expect(precio("FCH-R2", "2028-02-07", "v0")).toEqual({ status: "open", adult: 1606 });
    expect(precio("FCH-R2", "2028-03-27", "v0")).toEqual({ status: "closed", adult: null }); // fuera de vigencia
  });

  it("REQ-10945: Tour Regular Básico (R1, lunes/martes/jueves): temporada de salida, Feria de Cantón en abril y octubre, sin salida en el Año Nuevo Chino", () => {
    expect(precio("FCH-R1", "2027-04-12", "v0")).toEqual({ status: "open", adult: 2676 + 84 }); // lunes, Feria de Cantón
    expect(precio("FCH-R1", "2027-05-04", "v0")).toEqual({ status: "open", adult: 2676 }); // martes, ya sin feria
    expect(precio("FCH-R1", "2027-06-10", "v0")).toEqual({ status: "open", adult: 2688 }); // jueves
    expect(precio("FCH-R1", "2027-10-14", "v0")).toEqual({ status: "open", adult: 2712 + 84 });
    expect(precio("FCH-R1", "2027-12-06", "v0")).toEqual({ status: "open", adult: 2664 }); // temporada baja = «desde»
    expect(precio("FCH-R1", "2028-01-24", "v0")).toEqual({ status: "closed", adult: null }); // Año Nuevo Chino
    expect(precio("FCH-R1", "2028-02-07", "v0")).toEqual({ status: "open", adult: 2676 });
    expect(precio("FCH-R1", "2027-04-14", "v0")).toEqual({ status: "closed", adult: null }); // miércoles
    expect(precio("FCH-R1", "2028-03-27", "v0")).toEqual({ status: "closed", adult: null }); // fuera de vigencia
  });

  it("REQ-10945: salidas diarias con suplemento fuera de lunes/martes/jueves (R4) y fuera de sábado/domingo/martes (R29); dos opciones en R8", () => {
    expect(precio("FCH-R4", "2027-03-30", "v0")).toEqual({ status: "open", adult: 711 }); // martes
    expect(precio("FCH-R4", "2027-03-31", "v0")).toEqual({ status: "open", adult: 711 + 300 }); // miércoles
    expect(precio("FCH-R29", "2027-04-03", "v0")).toEqual({ status: "open", adult: 566 }); // sábado
    expect(precio("FCH-R29", "2027-04-05", "v0")).toEqual({ status: "open", adult: 566 + 60 }); // lunes
    expect(precio("FCH-R8", "2027-09-06", "v0")).toEqual({ status: "open", adult: 1448 });
    expect(precio("FCH-R8", "2027-09-06", "v1")).toEqual({ status: "open", adult: 1274 });
    expect(precio("FCH-R8", "2027-09-05", "v1")).toEqual({ status: "open", adult: 1274 + 360 }); // domingo
  });

  it("REQ-10945: programas de temporada corta (Ruta de la Seda R12: lunes del 22 mar al 8 nov) y salidas «a consulta» por festivos (R25, 28 sep)", () => {
    expect(precio("FCH-R12", "2027-03-22", "v0")).toEqual({ status: "open", adult: 6005 });
    expect(precio("FCH-R12", "2027-09-06", "v0")).toEqual({ status: "open", adult: 6180 });
    expect(precio("FCH-R12", "2027-11-15", "v0")).toEqual({ status: "closed", adult: null });
    expect(precio("FCH-R25", "2027-09-21", "v0")).toEqual({ status: "open", adult: 3485 });
    expect(precio("FCH-R25", "2027-09-28", "v0")).toEqual({ status: "quote", adult: null });
    expect(precio("FCH-R25", "2027-10-05", "v0")).toEqual({ status: "open", adult: 3485 });
    expect(precio("FCH-R25", "2028-01-18", "v0")).toEqual({ status: "closed", adult: null });
  });

  it("REQ-10945: Gran Lujo (diario, por fecha de llegada, tres tamaños de grupo): L01 sube en primavera y verano", () => {
    expect(precio("FCH-L01", "2027-12-15", "p0")).toEqual({ status: "open", adult: 4550 });
    expect(precio("FCH-L01", "2027-06-15", "p0")).toEqual({ status: "open", adult: 4775 });
    expect(precio("FCH-L01", "2027-04-10", "p0")).toEqual({ status: "open", adult: 4837 });
    expect(precio("FCH-L01", "2027-04-10", "p2")).toEqual({ status: "open", adult: 3675 });
    expect(precio("FCH-L06", "2027-07-15", "p1")).toEqual({ status: "open", adult: 1565 });
    expect(precio("FCH-L06", "2027-05-15", "p1")).toEqual({ status: "open", adult: 1590 });
  });

  it("REQ-10945: el resumen no deja un viaje sin días ofrecidos, el precio mínimo es el «desde» y no hay ningún neto ni margen en el archivo", () => {
    for (const r of plan.resumen) {
      expect(r.diasOfrecidos, r.ref).toBeGreaterThan(0);
      const base = Math.min(...Object.values(calendario.trips.find((t) => t.ref === r.ref)!.base));
      expect(r.precioMin, r.ref).toBe(base);
    }
    const texto = readFileSync("imports/calendario/fantasticachina-2027.json", "utf8");
    expect(texto).not.toMatch(/neto|margen|markup|utilidad|comisi/i);
    expect(JSON.stringify(plan)).not.toMatch(/net|neto|margen/i);
  });

  it("REQ-12403: precios nuevos de seis viajes (PO, 25-12-2026): sube el «desde» y los suplementos de temporada quedan igual", () => {
    const nuevos: Record<string, [number, number[]]> = {
      "FCH-R25": [3425, [0, 12, 24, 36, 60]], "FCH-R33": [3810, [0, 12, 24, 96]], "FCH-R34": [3440, [0, 12, 24]],
      "FCH-R35": [3060, [0, 12, 36]], "FCH-R38": [2385, [0, 12, 36, 48]], "FCH-R40": [5660, [0, 24, 36, 60, 84]],
    };
    for (const [ref, [desde, suplementos]] of Object.entries(nuevos)) {
      expect(bundle.trips.find((t) => t.ref === ref)!.trip.options.map((o) => o.adult), ref).toEqual([desde]);
      const t = calendario.trips.find((x) => x.ref === ref)!;
      const vistos = new Set([0, ...t.periods.map((p) => p.prices.v0! - desde)]);
      expect([...vistos].sort((a, b) => a - b), ref).toEqual(suplementos);
    }
    expect(precio("FCH-R38", "2027-09-07", "v0")).toEqual({ status: "open", adult: 2433 });
  });

  it("REQ-12426: R36 y R37 suben al tope (PO, 26-12-2026) y los suplementos de temporada quedan igual", () => {
    for (const [ref, desde, suplementos] of [["FCH-R36", 3630, [0, 12, 36, 48]], ["FCH-R37", 3420, [0, 36, 72]]] as const) {
      expect(bundle.trips.find((t) => t.ref === ref)!.trip.options.map((o) => o.adult), ref).toEqual([desde]);
      const t = calendario.trips.find((x) => x.ref === ref)!;
      expect(t.base.v0, ref).toBe(desde);
      expect([...new Set([0, ...t.periods.map((p) => p.prices.v0! - desde)])].sort((a, b) => a - b), ref).toEqual([...suplementos]);
    }
  });

  it("REQ-12437: 36 viajes suben (PO, 29-12-2026, «Sí, los 36») y el «desde» y el calendario quedan iguales entre sí", () => {
    const desde: Record<string, number> = {
      R2: 1600, R3: 2855, R4: 705, R5: 2580, R6: 2685, R7: 3130, R7X: 3505, R8: 1250, R9: 2195, R10: 3020, R11: 3990, R12: 6005,
      R13: 3340, R14: 5155, R15: 5890, R16: 3625, R24: 3755, R26A: 2725, R26B: 3800, R27: 4285, R28: 4225, R29: 560, R30: 5770,
      R31: 1830, R32: 3245, R38: 2385, R40: 5660, L01: 3450, L02: 3450, L03: 2535, L04: 2535, L05: 1215, L06: 1405, L07: 4270, L08: 4050, L09: 5185,
    };
    expect(Object.keys(desde)).toHaveLength(36);
    for (const [no, precioDesde] of Object.entries(desde)) {
      const ref = `FCH-${no}`;
      const opciones = bundle.trips.find((t) => t.ref === ref)!.trip.options;
      expect(Math.min(...opciones.map((o) => o.adult)), ref).toBe(precioDesde);
      const base = calendario.trips.find((t) => t.ref === ref)!.base;
      for (const o of opciones) expect(base[o.id], `${ref}/${o.id}`).toBe(o.adult);
    }
  });
});
