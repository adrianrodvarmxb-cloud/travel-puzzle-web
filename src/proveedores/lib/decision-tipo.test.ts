// REQ-11594 (regla REQ-10698; PO 18-12-2026 «si haboia toma de descion con botoens»): cada tipo nuevo llega con una lista de
// categorías sugeridas + «Nueva categoría», y lo que toca Adri se aplica en el catálogo.
import { describe, it, expect, vi } from "vitest";
import { sugerencias, opcionesTipo, leerComandoTipo, codigosConDecisiones, textoDecisionTipo } from "./decision-tipo";
import { avisarTipoNuevo } from "@/taxonomy/aviso-tipo-nuevo";
import { sinPreguntar } from "./decision-tipo";
import { CODIGOS_TANGOL } from "@/tangol/lib/taxonomia";
import tangol from "@/taxonomy/data/mapping/tangol.json";

const cats = tangol.categorias.map((c) => ({ id: c.id, nombre: c.nombre_es }));
const tipo = { proveedor: "tangol", clave: "SHOW|CENA FIN DE AÑO", tours: 9, ejemplos: ["Cena Show De Fin De Año Madero Iguazu"] };

describe("REQ-11594: sugerencias y opciones", () => {
  it("REQ-11594: primero las categorías del mismo tipo del proveedor (SHOW → Espectáculos, Shows de tango); nunca la red de seguridad; máx. 9", () => {
    const s = sugerencias(tipo.clave, cats, CODIGOS_TANGOL);
    expect(s.slice(0, 2).map((c) => c.nombre)).toEqual(["Espectáculos", "Shows de tango"]);
    expect(s).toHaveLength(9);
    expect(s.some((c) => c.id === "9000001")).toBe(false);
  });
  it("REQ-11594: opciones = sugerencias + «Nueva categoría», títulos ≤ 24 y comandos ≤ 190", () => {
    const o = opcionesTipo(tipo, cats, CODIGOS_TANGOL);
    expect(o).toHaveLength(10);
    expect(o[0]).toEqual({ titulo: "Espectáculos", comando: "tipo tangol 9000028 SHOW|CENA FIN DE AÑO" });
    expect(o.at(-1)).toEqual({ titulo: "Nueva categoría", comando: "tipo tangol nueva SHOW|CENA FIN DE AÑO" });
    expect(o.every((x) => x.titulo.length <= 24 && x.comando.length <= 190)).toBe(true);
  });
  it("REQ-11594: el texto del mensaje nombra el par, los tours y un ejemplo", () => {
    expect(textoDecisionTipo(tipo)).toBe("Tipo nuevo de Tangol: SHOW|CENA FIN DE AÑO · 9 tours (p. ej. Cena Show De Fin De Año Madero Iguazu). ¿A qué categoría va?");
  });
  it("REQ-11594: lee el comando del botón", () => {
    expect(leerComandoTipo("tipo tangol 9000028 SHOW|CENA FIN DE AÑO")).toEqual({ proveedor: "tangol", categoriaId: "9000028", clave: "SHOW|CENA FIN DE AÑO" });
    expect(leerComandoTipo("tipo tangol nueva EXCURSION|TANGO TOURS")).toEqual({ proveedor: "tangol", categoriaId: null, clave: "EXCURSION|TANGO TOURS" });
    expect(leerComandoTipo("tipo tangol")).toBeNull();
    expect(leerComandoTipo("estado Tangol")).toBeNull();
  });
  it("REQ-11594: las decisiones guardadas se suman a la tabla de códigos; «nueva» no mapea (sigue en la red de seguridad)", () => {
    const c = codigosConDecisiones(CODIGOS_TANGOL, [{ clave: "SHOW|CENA FIN DE AÑO", categoriaId: 9000028 }, { clave: "CLASES|SPANISH LESSONS", categoriaId: null }]);
    expect(c["SHOW|CENA FIN DE AÑO"]).toBe(9000028);
    expect(c["CLASES|SPANISH LESSONS"]).toBeUndefined();
    expect(c["SHOW|TANGO"]).toBe(9000029);
  });
});

import { sqlPreguntados } from "./decision-tipo";
import { tiposNuevos } from "@/taxonomy/lib/tipo-nuevo";
describe("REQ-11794: cada tipo nuevo se pregunta una sola vez y sin basura del proveedor", () => {
  it("REQ-11794: la basura de error del proveedor nunca se pregunta", () => {
    const t = { proveedor: "tangol", externalId: "1", titulo: "Mountain Bike", sinMapear: true };
    expect(tiposNuevos([{ ...t, clave: "EXCURSION|[METHOD ERROR 504]" }])).toEqual([]);
  });
  it("REQ-11794: lo preguntado queda anotado sin categoría y sin pisar lo ya decidido", () => {
    const sql = sqlPreguntados([{ proveedor: "tangol", clave: "Excursion|Tango's Tours", tours: 3, ejemplos: [] }], "2026-12-22T00:00:00Z");
    expect(sql).toContain(`INSERT OR IGNORE INTO "TaxonomiaPar"`);
    expect(sql).toContain("'EXCURSION|TANGO''S TOURS',NULL,0,'2026-12-22T00:00:00Z'");
  });
});

describe("REQ-12225: clasificar un tipo no se le pregunta al PO", () => {
  it("REQ-12225: sin preguntas por WhatsApp; el correo dice que no hay que contestar", async () => {
    const correo = vi.fn<(c: { asunto: string; texto: string }) => Promise<void>>(async () => {});
    const whatsapp = vi.fn(async () => {});
    const r = await avisarTipoNuevo([{ proveedor: "tangol", clave: "SHOW|X", tours: 1, ejemplos: [] }], sinPreguntar({ encendido: true, hoy: "2026-12-23", correo, whatsapp }));
    expect(whatsapp).not.toHaveBeenCalled();
    expect(r.canales).toEqual(["correo"]);
    expect(correo.mock.calls[0][0].texto).toContain("No tienes que contestar");
    expect(correo.mock.calls[0][0].texto).not.toContain("decir a qué categoría");
  });
});
