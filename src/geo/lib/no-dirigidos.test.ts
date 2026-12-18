// REQ-11566: Adri (18-12-2026 14:56 UTC, tarjeta del representante de datos): «Dejar de dirigirnos a Europa».
import { describe, expect, it } from "vitest";
import { PAISES_NO_DIRIGIDOS, paisDirigido } from "./no-dirigidos";

describe("REQ-11566: sin precio en moneda local para el EEE y el Reino Unido", () => {
  it("REQ-11566: EEE (UE + Islandia, Liechtenstein, Noruega) y Reino Unido se tratan como país desconocido", () => {
    for (const c of ["DE", "FR", "ES", "IT", "PT", "SE", "PL", "NO", "IS", "LI", "GB", "ie", " nl "]) expect(paisDirigido(c), c).toBeNull();
    expect(PAISES_NO_DIRIGIDOS.size).toBe(31);
  });
  it("REQ-11566: el resto del mundo sigue igual (México, Latinoamérica, EE. UU., Suiza)", () => {
    for (const c of ["MX", "CO", "CL", "PE", "BR", "US", "CA", "CH"]) expect(paisDirigido(c)).toBe(c);
    expect(paisDirigido(null)).toBeNull();
  });
});
