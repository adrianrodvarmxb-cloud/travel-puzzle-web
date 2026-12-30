import { describe, expect, it } from "vitest";
import { validarTablero, bloquesParaResumen, esBoletin, type FilaConvenio } from "./convenios-tablero";

const fila = (x: Partial<FilaConvenio> = {}): FilaConvenio => ({
  slug: "fantastica-china", proveedor: "Fantástica China", etapa: "firmado", version: "v6",
  siguiente: "Puntos 6.1–6.3", quien: "claude", fecha: "2026-12-23", puntosSinPropuesta: 0, ...x,
});

describe("REQ-11478: tablero de convenios", () => {
  it("REQ-11478: rechaza etapas o responsables fuera de la lista fija", () => {
    expect(validarTablero([fila()]).errores).toEqual([]);
    expect(validarTablero([fila({ etapa: "casi" as never })]).errores[0]).toMatch(/fantastica-china.*etapa/);
    expect(validarTablero([fila({ quien: "nadie" as never })]).errores[0]).toMatch(/quien/);
    expect(validarTablero([fila(), fila()]).errores[0]).toMatch(/repetido/);
  });

  it("REQ-11478: cada paso pendiente lleva su fecha; sin nadie a cargo no hace falta", () => {
    expect(validarTablero([fila({ fecha: undefined })]).errores).toEqual(["fantastica-china: falta la fecha del siguiente paso"]);
    expect(validarTablero([fila({ fecha: "2026-13-40" })]).errores).toHaveLength(1);
    expect(validarTablero([fila({ fecha: undefined, quien: "nadie_aun" })]).errores).toEqual([]);
  });

  it("REQ-11478: una decisión trae de 2 a 4 opciones y una firmada no puede tener puntos abiertos", () => {
    const d = { pregunta: "¿Qué hacemos?", opciones: ["A"] };
    expect(validarTablero([fila({ decision: d })]).errores[0]).toMatch(/2 a 4 opciones/);
    expect(validarTablero([fila({ decision: { ...d, opciones: ["a", "b", "c"] } })]).errores).toEqual([]);
    expect(validarTablero([fila({ etapa: "firma_digital", puntosSinPropuesta: 2 })]).errores[0]).toMatch(/puntos abiertos/);
  });

  it("REQ-11478: los boletines no salen en el resumen; las decisiones salen con letras", () => {
    expect(esBoletin({ asunto: "Felices fiestas", resumen: "[gmail] View this email in your browser" })).toBe(true);
    expect(esBoletin({ asunto: "Re: acuerdo v5", resumen: "Estimada Claudia, el teléfono es…" })).toBe(false);
    const r = bloquesParaResumen([
      fila({ novedad: "Mandó los teléfonos de oficina y emergencia.", decision: { pregunta: "¿Pedimos guía en Pekín?", opciones: ["Sí", "No"] } }),
      fila({ slug: "tangol", proveedor: "Tangol", novedad: undefined }),
    ], 5);
    expect(r.texto).toContain("*Fantástica China*: Mandó los teléfonos");
    expect(r.texto).toContain("A) Sí");
    expect(r.texto).toContain("B) No");
    expect(r.texto).not.toContain("Tangol");
    expect(r.texto).toContain("5 boletines");
  });
});
