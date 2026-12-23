// REQ-11959: lo que el PO aprobó en la revisión a mano del catálogo (23-12-2026) gana sobre la regla.
// npx vitest run src/taxonomy/lib/revision-catalogo.test.ts
import { describe, expect, it } from "vitest";
import { DEFAULT_DICTIONARY, DEFAULT_MAPPINGS } from "@/taxonomy/data";
import { tripFormat } from "@/tours/lib/card-format";
import { FIRMA_TOURS } from "./clasificacion-firmada";
import { classify } from "./classify";
import { FORMATO_FIRMADO } from "./formato-firmado";
import { REVISION } from "./revision-catalogo";
import { FORMATOS } from "./types";

const n = (o: Record<string, string[]>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.length]));
const de = (id: string, x: Partial<Parameters<typeof classify>[0]> = {}) =>
  classify({ id, proveedor: "freetour", categoriaId: 25, precio: 100, durationMinutes: 240, titulo: "Recorrido", ...x }, DEFAULT_DICTIONARY, DEFAULT_MAPPINGS);

describe("REQ-11959: revisión a mano del catálogo", () => {
  it("REQ-11959: los conteos son los aprobados y ningún id repite otra firma", () => {
    expect(n(REVISION.tours)).toEqual({ "experiencia-unica": 177, entradas: 3, alquiler: 1, caminata: 25, tour: 37, traslado: 10, "visita-guiada": 87, "excursion-dia": 27, transporte: 4, circuito: 24 });
    expect(n(REVISION.viajes)).toEqual({ "excursion-dia": 15, "visita-guiada": 7, "experiencia-unica": 7, circuito: 3, entradas: 5, caminata: 1 });
    const ids = Object.values(REVISION.tours).flat();
    expect(new Set(ids).size).toBe(ids.length);
    const antes = new Set(Object.values(FIRMA_TOURS.tours).flatMap((v) => Object.values(v)));
    expect(ids.filter((i) => antes.has(i))).toEqual([]);
    for (const i of Object.values(REVISION.viajes).flat()) expect(FORMATO_FIRMADO.viajes[i] ?? FORMATO_FIRMADO.seQuedanComoHoy[i], i).toBeUndefined();
    for (const f of [...Object.keys(REVISION.tours), ...Object.keys(REVISION.viajes)]) expect(FORMATOS).toContain(f);
  });

  it("REQ-11959: el tour toma el formato aprobado y un free tour sigue siendo pieza libre", () => {
    for (const [formato, ids] of Object.entries(REVISION.tours)) expect(de(ids[0]).formato, ids[0]).toBe(formato);
    expect(de(REVISION.tours.traslado[0], { precio: 0 }).formato).toBe("pieza-libre");
    expect(de("otro").formato).toBe("caminata");
  });

  it("REQ-11959: el viaje de agencia toma el formato aprobado", () => {
    for (const [formato, ids] of Object.entries(REVISION.viajes)) {
      expect(tripFormat({ id: ids[0], kind: "tour", priceFrom: 100, durationDays: 1, titles: ["Recorrido"] }), ids[0]).toBe(formato);
    }
  });

  it("REQ-11959: «N noches» de alojamiento no pone Noche y espectáculos; un tour nocturno sí", () => {
    for (const titulo of ["Delta del Mekong 2 días 1 noche", "Paquete De 3 Noches En La Selva", "Trekking Y Noche En Campamento Poincenot"]) {
      expect(de("otro", { titulo }).temas, titulo).not.toContain("noche-espectaculos");
    }
    expect(de("otro", { titulo: "Tour de noche por Roma" }).temas).toContain("noche-espectaculos");
    expect(REVISION.sinTemas["noche-espectaculos"]).toHaveLength(7);
    for (const id of REVISION.sinTemas["noche-espectaculos"]) expect(de(id, { titulo: "Paquete", resumen: "una noche en la selva" }).temas).not.toContain("noche-espectaculos");
  });

  it("REQ-11959: los 2 circuitos de Chaouen salen sin Deportivo aunque el proveedor los ponga en «Corriendo»", () => {
    expect(REVISION.sinTemas.deportivo).toHaveLength(2);
    expect(de("otro", { categoriaId: 10 }).temas).toContain("deportivo");
    for (const id of REVISION.sinTemas.deportivo) expect(de(id, { categoriaId: 10 }).temas).not.toContain("deportivo");
  });
});
