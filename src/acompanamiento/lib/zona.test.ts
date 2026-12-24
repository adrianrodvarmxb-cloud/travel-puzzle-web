import { describe, it, expect } from "vitest";
import { inicioLocal, inicioUtc, zonaDeDestino } from "./zona";

describe("REQ-11356 / REQ-11358: zona del destino e inicio en UTC", () => {
  it("REQ-11356: país con una zona → la del país; México con Cancún → America/Cancun", () => {
    expect(zonaDeDestino("AR", "Buenos Aires")).toBe("America/Argentina/Buenos_Aires");
    expect(zonaDeDestino("mx", "Cancún")).toBe("America/Cancun");
    expect(zonaDeDestino("MX", "Oaxaca")).toBe("America/Mexico_City");
  });
  it("REQ-11356: país desconocido → null (no se afirma hora UTC)", () => {
    expect(zonaDeDestino("ZZ", "X")).toBeNull();
    expect(zonaDeDestino(null, null)).toBeNull();
  });
  it("REQ-12341: todo país con viajes publicados tiene zona", () => {
    const publicados: [string, string][] = [["FR", "París"], ["CN", "Beijing"], ["PE", "Lima"], ["IN", "Delhi"], ["US", "Nueva York"], ["MY", "Kuala Lumpur"], ["SG", "Singapur"],
      ["AE", "Dubai"], ["DE", "Berlín"], ["GB", "Londres"], ["GR", "Atenas"], ["LK", "Colombo"], ["AT", "Viena"], ["AU", "Sydney"], ["CA", "Vancouver"], ["CZ", "Praga"], ["ES", "Madrid"],
      ["HK", "Hong Kong"], ["HU", "Budapest"], ["IE", "Dublín"], ["IT", "Roma"], ["OM", "Mascate"], ["JO", "Amán"]];
    expect(publicados.filter(([p, c]) => !zonaDeDestino(p, c))).toEqual([]);
  });
  it("REQ-11358: 08:00 en Buenos Aires (UTC-3) → 11:00 UTC; Madrid en verano (UTC+2) → 06:00 UTC", () => {
    expect(inicioUtc("2026-12-20", "08:00", "America/Argentina/Buenos_Aires")).toBe("2026-12-20 11:00:00");
    expect(inicioUtc("2027-07-10", "08:00", "Europe/Madrid")).toBe("2027-07-10 06:00:00");
  });
  it("REQ-11358: sin hora o sin zona → null; inicioLocal arma la hora local", () => {
    expect(inicioUtc("2026-12-20", "", "America/Lima")).toBeNull();
    expect(inicioUtc("2026-12-20", "08:00", null)).toBeNull();
    expect(inicioLocal("2026-12-20", "08:30")).toBe("2026-12-20 08:30:00");
    expect(inicioLocal("2026-12-20", null)).toBeNull();
  });
});
