import { describe, expect, it } from "vitest";
import { corteParaCliente } from "./plazo-cliente";
import { correoRespaldo } from "./aviso-cliente";

const s = { proveedorId: "fantastica-china", corteAt: "2026-12-27T12:00:00.000Z", createdAt: "2026-12-26T12:00:00.000Z", detalle: { fecha: "2027-04-02", hora: "09:00" } };

describe("REQ-12424: el límite que ve el cliente", () => {
  it("REQ-12424: sin plazo del operador, las 24 h nuestras no se prometen: 6 días (retención menos un día)", () => {
    expect(corteParaCliente(s)).toBe("2027-01-01T12:00:00.000Z");
  });
  it("REQ-12424: el operador que sí dio su plazo (Exotic, 48 h) se respeta", () => {
    expect(corteParaCliente({ ...s, proveedorId: "exotic-escapes" })).toBe(s.corteAt);
  });
  it("REQ-12424: un tour cercano corta antes: 24 h antes de que empiece", () => {
    expect(corteParaCliente({ ...s, detalle: { fecha: "2026-12-30", hora: "09:00" } })).toBe("2026-12-29T09:00:00.000Z");
  });
  it("REQ-12424: sin corte no hay fecha", () => expect(corteParaCliente({ ...s, corteAt: null })).toBeNull());
  it("REQ-12424: el correo dice «6 días», no «144 h»; 48 h se queda en horas", () => {
    const base = { folio: "TP-A1", estado: "recibida", idioma: "es", nombre: "Ana", viaje: "China", email: "a@b.co" } as never as Parameters<typeof correoRespaldo>[0];
    const t = (h: number) => correoRespaldo({ ...base, plazoHoras: h }, "x")!.text;
    expect(t(144)).toContain("a más tardar en 6 días"); expect(t(48)).toContain("a más tardar en 48 h");
  });
});
