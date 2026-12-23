// REQ-10677 (hallazgo 17-12, se folia el 21-12 por el congelamiento): responsables con nombre por área,
// visibles en el tablero y en el resumen diario de Mila. PO 17-12: «asigna responsables con nombres que pueda ver en dash y reporte de mila».
// npx vitest run src/proveedores/lib/responsables.test.ts
import { describe, expect, it } from "vitest";
import { RESPONSABLES, APOYOS, responsableDe, lineaResponsables } from "./responsables";
import { textoResumenDiario, type DatosResumenDiario } from "./resumen-diario";
import { bloquesParaResumen } from "./convenios-tablero";

const base: DatosResumenDiario = {
  fecha: "vie 18 dic",
  respondieron: [], decisiones: [], ventas: { pagados: 0, mxn: 0, retenidos: 0, cancelados: 0 },
  reservas: { nuevas: 0, confirmadas: 0 }, incidencias: [], hoy: [],
};

describe("REQ-10677: responsables con nombre por área", () => {
  it("REQ-10677: las 6 áreas firmadas tienen un responsable con nombre y nadie queda sin dueño", () => {
    expect(RESPONSABLES.map((r) => r.area)).toEqual(["construccion", "control", "proveedores", "alianzas", "integraciones", "reservas", "cobros", "atencion", "contenido"]);
    expect(RESPONSABLES.every((r) => r.nombre.trim().length > 0)).toBe(true);
    expect(responsableDe("proveedores")).toBe("Amatista");
    expect(responsableDe("atencion")).toBe("Mila");
    expect(responsableDe("cobros")).toBe("Zafira");
    expect(responsableDe("alianzas")).toBe("Turquesa"); // PO 17-12 23:19 UTC: «Sí, crear Turquesa»
    expect(responsableDe("integraciones")).toBe("Cuarzo"); // REQ-10677: PO 17-12 23:41 UTC
    expect(lineaResponsables()).toContain("Cuarzo (Integraciones API)");
    expect(new Set(RESPONSABLES.map((r) => r.nombre)).size).toBe(RESPONSABLES.length);
  });

  it("REQ-10677: el resumen de Mila siempre cierra con quién es responsable de cada área", () => {
    const t = textoResumenDiario(base);
    expect(t).toContain("*Responsables*");
    expect(t).toContain(lineaResponsables());
    for (const r of RESPONSABLES) expect(t).toContain(r.nombre);
    expect(t.indexOf("*Responsables*")).toBeGreaterThan(t.indexOf("3. Ventas y reservas"));
  });

  it("REQ-10677: incidencias y pendientes del día salen con el nombre de su responsable", () => {
    const t = textoResumenDiario({
      ...base,
      incidencias: [{ texto: "Gmail de proveedores sin leer desde hace 4 h", area: "proveedores" }, "Sin área"],
      hoy: [{ texto: "Recordatorio a Big Bus", area: "proveedores" }, { texto: "Blog del día", area: "contenido" }],
    });
    expect(t).toContain("• Amatista · Gmail de proveedores sin leer desde hace 4 h");
    expect(t).toContain("• Sin área");
    expect(t).toContain("• Amatista · Recordatorio a Big Bus");
    expect(t).toContain("• Rubí · Blog del día");
  });

  it("REQ-10677: cada bloque de proveedor del resumen dice que lo lleva Amatista", () => {
    const r = bloquesParaResumen([{
      slug: "tangol", proveedor: "Tangol", etapa: "enviado", version: "v2", siguiente: "Esperar respuesta",
      quien: "proveedor", puntosSinPropuesta: 0, novedad: "Confirmó tarifas 2027.",
    }], 0);
    expect(r.texto).toContain("Responsable: Amatista");
  });
});

describe("REQ-12291: cada agente de apoyo tiene un jefe entre los responsables", () => {
  it("REQ-12291: los 5 apoyos cuelgan del jefe correcto y salen en la línea de responsables", () => {
    expect(APOYOS.map((a) => [a.nombre, responsableDe(a.jefe)])).toEqual([
      ["Onix A", "Onix"], ["Onix B", "Onix"], ["Mila Construcción", "Mila"], ["Verificación", "Ópalus"], ["Amatista Código", "Amatista"],
    ]);
    const linea = lineaResponsables();
    expect(linea).toContain("Onix (Construcción; apoyo: Onix A, Onix B)");
    expect(linea).toContain("Ópalus (Control; apoyo: Verificación)");
    expect(linea).toContain("Rubí (Contenido)");
  });
});
