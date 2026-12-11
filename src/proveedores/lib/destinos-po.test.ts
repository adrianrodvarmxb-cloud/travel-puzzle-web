// REQ-11234: destinos de los avisos al PO (dos WhatsApp de Adri + correo a Adri y Claudia).
import { describe, expect, it } from "vitest";
import { leerDestinos } from "./destinos-po";

describe("REQ-11234: RESUMEN_DESTINOS con los números del PO antes de «|»", () => {
  it("REQ-11234: antes de «|» = números del PO (todos reciben cada aviso); todos juntos = resumen semanal", () => {
    expect(leerDestinos("5216184486729,5216181129459|5215536490320")).toEqual({ po: ["5216184486729", "5216181129459"], todos: ["5216184486729", "5216181129459", "5215536490320"] });
  });
  it("REQ-11234: sin «|» se comporta como hasta hoy (el PO es el primero)", () => {
    expect(leerDestinos("5215548538822,5215536490320,5216181129459")).toEqual({ po: ["5215548538822"], todos: ["5215548538822", "5215536490320", "5216181129459"] });
  });
  it("REQ-11234: espacios, «+» y repetidos no estorban; vacío = nadie", () => {
    expect(leerDestinos(" +52 1 618 448 6729 | 5216184486729 ,5215536490320 ")).toEqual({ po: ["5216184486729"], todos: ["5216184486729", "5215536490320"] });
    expect(leerDestinos(undefined)).toEqual({ po: [], todos: [] });
  });
});
