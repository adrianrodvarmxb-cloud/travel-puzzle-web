import { describe, expect, it } from "vitest";
import { tituloBusquedaProblems, TITULO_BUSQUEDA_MAX } from "./titulo-busqueda";

describe("REQ-11608: título para Google con la búsqueda primero, corto y con año", () => {
  it("REQ-11608: un título corto, sin pregunta y con año pasa", () => {
    expect(tituloBusquedaProblems("Pagar en China como turista 2026: tarjeta, QR o efectivo")).toEqual([]);
  });
  it("REQ-11608: falta, pasa de 60, empieza con pregunta o no lleva año → problemas", () => {
    expect(tituloBusquedaProblems(undefined)).toEqual(["falta seoTitle (título para Google con la búsqueda primero, ≤ 60 y con año)"]);
    expect(TITULO_BUSQUEDA_MAX).toBe(60);
    expect(tituloBusquedaProblems("x".repeat(55) + " 2026 y más")[0]).toMatch(/60/);
    expect(tituloBusquedaProblems("¿Cómo pagar en China 2026?")[0]).toMatch(/pregunta/);
    expect(tituloBusquedaProblems("Pagar en China como turista")[0]).toMatch(/año/);
  });
});
