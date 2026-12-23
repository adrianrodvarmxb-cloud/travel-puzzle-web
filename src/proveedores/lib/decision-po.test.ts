// REQ-11593: decisiones del PO por botones de WhatsApp (zoefel-mila REQ-106). Pruebas de las piezas puras.
import { describe, it, expect } from "vitest";
import { leerComandoDecision, opcionesRespuesta, MAX_COMANDO } from "./decision-po";
import type { Pregunta } from "./preguntas";

const p = (id: string, es: string): Pregunta => ({ id, tema: "alta", es, en: es, req: null, desde: "2026-11-11", cerrada: null });

describe("REQ-11593: comandos de decisión", () => {
  it("REQ-11593: lee «cerrar <proveedor> <ids>» y «dejar <proveedor>»; lo demás no es decisión", () => {
    expect(leerComandoDecision("cerrar prov_1 dc:04,dc:05")).toEqual({ tipo: "cerrar", proveedorId: "prov_1", ids: ["dc:04", "dc:05"] });
    expect(leerComandoDecision("dejar prov_1")).toEqual({ tipo: "dejar", proveedorId: "prov_1" });
    expect(leerComandoDecision("sí B-3F2A9C")).toBeNull();
    expect(leerComandoDecision("estado Exotic")).toBeNull();
    expect(leerComandoDecision("cerrar prov_1")).toBeNull();
  });
  it("REQ-11593: con algo contestado, botones «Cerrar en la ficha», «Dejar abiertas» y «Ver estado», con comandos ≤ 190", () => {
    const o = opcionesRespuesta({ proveedorId: "prov_1", proveedor: "Destino Colombia", contestadas: [p("dc:04", "a"), p("dc:05", "b")] });
    expect(o).toEqual([
      { titulo: "Cerrar en la ficha", comando: "cerrar prov_1 dc:04,dc:05" },
      { titulo: "Dejarlas abiertas", comando: "dejar prov_1" },
      { titulo: "Ver estado", comando: "estado Destino Colombia" },
    ]);
    expect(o.every((x) => x.comando.length <= MAX_COMANDO && x.titulo.length <= 20)).toBe(true);
  });
  it("REQ-11593, REQ-11839: sin nada contestado quedan «Dejarlo así» y «Ver estado»; demasiados ids no rompen el límite (se omite cerrar)", () => {
    expect(opcionesRespuesta({ proveedorId: "prov_1", proveedor: "Tangol", contestadas: [] })).toEqual([{ titulo: "Dejarlo así", comando: "dejar prov_1" }, { titulo: "Ver estado", comando: "estado Tangol" }]);
    const muchas = Array.from({ length: 40 }, (_, i) => p(`proveedor-largo:${i}`, "x"));
    const o = opcionesRespuesta({ proveedorId: "prov_1", proveedor: "Tangol", contestadas: muchas });
    expect(o.map((x) => x.titulo)).toEqual(["Dejarlo así", "Ver estado"]);
  });
});
