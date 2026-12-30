import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dayPrice } from "./day-price";
import { leerArchivoCalendario, planCalendario, type FilaViaje } from "./calendario-carga";

/**
 * REQ-10867 (frente 4, plan REQ-3454 G5, tanda 1): el calendario de Exotic Escapes reproduce los precios públicos
 * que ya dice «Información importante» de cada viaje. Como D1 se usa el import (el 23-11-2026 D1 = import en
 * opciones y días de salida; el workflow vuelve a comprobar el precio base contra D1 antes de escribir).
 */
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
const av = (ref: string) => plan.cambios.find((c) => c.ref === ref)!.despues;
const precio = (ref: string, fecha: string, opcion: string) => {
  const o = (JSON.parse(String(filas.find((f) => f.id === `exe-${ref.toLowerCase()}`)!.options)) as { id: string; adult: number }[]).find((x) => x.id === opcion)!;
  return dayPrice(fecha, av(ref), o);
};

describe("calendario de Exotic Escapes 2027/28 (REQ-10867)", () => {
  it("REQ-10867: los 14 viajes del archivo existen en el import con el mismo precio base y todos cambian", () => {
    expect(calendario.agency).toEqual({ id: "ag-exe", initials: "EXE" });
    expect(plan.faltan).toEqual([]);
    expect(plan.cambios.map((c) => c.ref).sort()).toEqual(calendario.trips.map((t) => t.ref).sort());
    expect(plan.cambios).toHaveLength(14); // DIW26 (borrador, salida pasada) no va
  });

  it("REQ-10867: Triángulo de Oro (jueves): 780 en abril, 882 en octubre, 922 en Navidad, nada antes de abril de 2027 (G4)", () => {
    expect(precio("TO7", "2027-04-01", "a-ad")).toEqual({ status: "open", adult: 780 });
    expect(precio("TO7", "2027-10-07", "a-ad")).toEqual({ status: "open", adult: 882 });
    expect(precio("TO7", "2027-10-07", "b-pc")).toEqual({ status: "open", adult: 1098 });
    expect(precio("TO7", "2027-12-23", "a-ad")).toEqual({ status: "open", adult: 922 });
    expect(precio("TO7", "2027-12-23", "b-pc")).toEqual({ status: "open", adult: 1144 });
    expect(precio("TO7", "2028-01-06", "a-ad")).toEqual({ status: "open", adult: 882 });
    expect(precio("TO7", "2026-12-03", "a-ad")).toEqual({ status: "closed", adult: null });
    expect(precio("TO7", "2027-04-02", "a-ad")).toEqual({ status: "closed", adult: null }); // viernes
  });

  // REQ-11305: tarifario corregido de Exotic (11 dic 2026): jueves + 19 sábados exactos; el 30 sep 2027 ya es temporada alta.
  it("REQ-11305: Triángulo de Oro: 30 sep 2027 en temporada alta, sábados solo los del tarifario y 1 ene 2028 con precio de Navidad", () => {
    expect(precio("TO7", "2027-09-30", "a-ad")).toEqual({ status: "open", adult: 882 });
    expect(precio("TO7", "2027-09-23", "a-ad")).toEqual({ status: "open", adult: 780 });
    expect(precio("TO7", "2027-12-18", "a-ad")).toEqual({ status: "closed", adult: null });
    expect(precio("TO7", "2028-01-01", "a-ad")).toEqual({ status: "open", adult: 922 });
    expect(precio("TO7", "2028-01-08", "a-ad")).toEqual({ status: "closed", adult: null });
    expect(precio("TO7", "2027-04-17", "a-ad")).toEqual({ status: "open", adult: 780 });
    expect(precio("TO7", "2027-04-10", "a-ad")).toEqual({ status: "closed", adult: null });
    expect(precio("TO7", "2027-10-09", "b-pc")).toEqual({ status: "open", adult: 1098 });
    expect(precio("TO7", "2028-03-30", "a-ad")).toEqual({ status: "open", adult: 882 });
  });

  it("REQ-11305: Información importante de TO7 lista los 19 sábados y el suplemento individual de Navidad", () => {
    const info = (bundle.trips.find((t) => t.ref === "TO7")!.trip as unknown as { importantInfo: string }).importantInfo;
    expect(info).not.toMatch(/algunos sábados/);
    expect(info).toMatch(/30 sep 2027 a marzo 2028/);
    expect(info).toMatch(/Navidad y Año Nuevo \(16 dic 2027 a 1 ene 2028\):[^\n]*Suplemento individual: A 432 · B 462\./);
    for (const s of ["17 y 24 de abril", "1 y 15 de mayo", "5 y 19 de junio", "3 y 24 de julio", "7 y 14 de agosto", "4 y 18 de septiembre", "9 y 30 de octubre", "6 y 20 de noviembre", "4 y 11 de diciembre de 2027", "1 de enero de 2028"]) expect(info).toContain(s);
  });

  it("REQ-10867: Rajasthan (lunes): baja hasta el 20 de septiembre, alta desde el 27, Navidad del 20 dic al 3 ene", () => {
    expect(precio("RAJ10", "2027-09-20", "a-ad")).toEqual({ status: "open", adult: 1330 });
    expect(precio("RAJ10", "2027-09-27", "a-ad")).toEqual({ status: "open", adult: 1460 });
    expect(precio("RAJ10", "2027-12-20", "b-pc")).toEqual({ status: "open", adult: 1905 });
    expect(precio("RAJ10", "2028-01-03", "a-pc")).toEqual({ status: "open", adult: 1701 });
    expect(precio("RAJ10", "2028-01-10", "a-pc")).toEqual({ status: "open", adult: 1670 });
    expect(precio("RAJ10", "2028-03-27", "a-ad")).toEqual({ status: "open", adult: 1460 });
    expect(precio("RAJ10", "2028-04-03", "a-ad")).toEqual({ status: "closed", adult: null });
  });

  it("REQ-10867: La India entre mujeres sale solo en sus lunes anunciados", () => {
    expect(precio("MUJ8", "2027-04-05", "a")).toEqual({ status: "open", adult: 930 });
    expect(precio("MUJ8", "2027-04-12", "a")).toEqual({ status: "closed", adult: null });
    expect(precio("MUJ8", "2027-10-04", "b-ben")).toEqual({ status: "open", adult: 1901 });
    expect(av("MUJ8").closedDates).toHaveLength(27); // lunes sin salida entre el 5 abr 2027 y el 20 mar 2028
  });

  it("REQ-10867: Sri Lanka: temporada alta del 20 dic al 10 ene se suma; de mayo de 2027 en adelante «por confirmar» (G3)", () => {
    expect(precio("SRI8", "2026-12-24", "doble")).toEqual({ status: "open", adult: 1446 });
    expect(precio("SRI8", "2027-01-14", "doble")).toEqual({ status: "open", adult: 1212 });
    expect(precio("SRI8", "2027-06-03", "doble")).toEqual({ status: "quote", adult: null });
  });

  it("REQ-10867: Holi 2027 solo el 17 de marzo; las extensiones diarias suben en octubre", () => {
    expect(precio("HOLI27", "2027-03-17", "doble")).toEqual({ status: "open", adult: 1050 });
    expect(precio("HOLI27", "2027-03-16", "doble")).toEqual({ status: "closed", adult: null });
    expect(precio("AMR3", "2027-10-15", "h5-pc")).toEqual({ status: "open", adult: 625 });
    expect(precio("MUM3", "2027-05-15", "h5-pc")).toEqual({ status: "open", adult: 595 });
    expect(precio("MUM3", "2027-10-15", "h5-pc")).toEqual({ status: "open", adult: 648 });
  });

  // REQ-12436 (PO, 29-12-2026): precios nuevos de India. Sube la base de cada temporada; los suplementos de categoría y comidas no cambian.
  it("REQ-12436, REQ-12442: precio base aprobado de los 12 viajes de India, con los mismos suplementos", () => {
    const aprobado = { TO7: 780, TOB9: 1250, NOR9: 1495, RAJ10: 1330, RCE12: 1360, RJB12: 1965, RKB12: 1910, INS8: 825, MUJ8: 930, HOLI27: 1050, AMR3: 405, MUM3: 385 };
    for (const [ref, base] of Object.entries(aprobado)) expect(Object.values(calendario.trips.find((t) => t.ref === ref)!.base)[0], ref).toBe(base);
    const to7 = calendario.trips.find((t) => t.ref === "TO7")!.base;
    expect([to7["a-pc"] - to7["a-ad"], to7["b-ad"] - to7["a-ad"], to7["b-pc"] - to7["a-ad"]]).toEqual([144, 36, 186]);
  });

  it("REQ-10867: el resumen no deja un viaje sin días ofrecidos y el precio mínimo es el «Desde» de la ficha", () => {
    for (const r of plan.resumen) {
      expect(r.diasOfrecidos, r.ref).toBeGreaterThan(0);
      const desde = Math.min(...(JSON.parse(String(filas.find((f) => f.id === r.id)!.options)) as { adult: number }[]).map((o) => o.adult));
      expect(r.precioMin, r.ref).toBe(desde);
    }
  });

  it("REQ-10867 (REQ-748): los archivos de imports/calendario/ no traen netos, comisiones ni márgenes", () => {
    const SENSITIVE = /(^net$|^neto|^net[A-Z_]|^precioNeto|commission|comisi[oó]n|^markup|^margen|^margin|^cost[oe]?$)/i;
    const keysOf = (v: unknown, out: string[] = []): string[] => {
      if (Array.isArray(v)) v.forEach((x) => keysOf(x, out));
      else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) { out.push(k); keysOf(x, out); }
      return out;
    };
    for (const f of readdirSync("imports/calendario").filter((x) => x.endsWith(".json"))) {
      const texto = readFileSync(`imports/calendario/${f}`, "utf8");
      expect(keysOf(JSON.parse(texto)).filter((k) => SENSITIVE.test(k)), f).toEqual([]);
      expect(texto, f).not.toMatch(/\bnet[oa]s?\b|margen|comisi/i);
    }
  });

  it("REQ-12442: INS8, AMR3 y MUM3 quedan ocultos (borrador) hasta renegociar el neto con Exotic", () => {
    expect(bundle.trips.filter((t) => ["INS8", "AMR3", "MUM3"].includes((t as { ref?: string }).ref!)).map((t) => t.status)).toEqual(["draft", "draft", "draft"]);
  });
});
