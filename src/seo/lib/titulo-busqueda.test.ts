import { describe, expect, it } from "vitest";
import { tituloBusquedaProblems, TITULO_BUSQUEDA_MAX } from "./titulo-busqueda";

describe("REQ-11608: título para Google con la búsqueda primero y corto; el año es opcional", () => {
  it("REQ-11608: un título corto, sin pregunta pasa, con año o sin él", () => {
    expect(tituloBusquedaProblems("Pagar en China como turista 2026: tarjeta, QR o efectivo")).toEqual([]);
    expect(tituloBusquedaProblems("Tours guiados en Budapest: a pie, crucero o bicicleta")).toEqual([]);
  });
  it("REQ-11608: falta, pasa de 60 o empieza con pregunta → problemas", () => {
    expect(tituloBusquedaProblems(undefined)).toEqual(["falta seoTitle (título para Google con la búsqueda primero, ≤ 60 caracteres)"]);
    expect(TITULO_BUSQUEDA_MAX).toBe(60);
    expect(tituloBusquedaProblems("x".repeat(55) + " 2026 y más")[0]).toMatch(/60/);
    expect(tituloBusquedaProblems("¿Cómo pagar en China 2026?")[0]).toMatch(/pregunta/);
  });
});
