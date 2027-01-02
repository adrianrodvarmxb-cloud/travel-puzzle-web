import { describe, expect, it } from "vitest";
import { claveDe, leerClave, prefijoDe, tipoDe, vencida, venceDocumento } from "./acceso";

const b = (...n: number[]) => new Uint8Array(n);

describe("REQ-12504: documentos del viajero", () => {
  it("REQ-12504: el tipo sale del contenido, no del nombre; solo PDF, JPG y PNG", () => {
    expect(tipoDe(b(0x25, 0x50, 0x44, 0x46, 0x2d))).toBe("application/pdf");
    expect(tipoDe(b(0xff, 0xd8, 0xff, 0xe0))).toBe("image/jpeg");
    expect(tipoDe(b(0x89, 0x50, 0x4e, 0x47))).toBe("image/png");
    expect(tipoDe(new TextEncoder().encode("<html>"))).toBeNull();
  });
  it("REQ-12504: cada correo tiene su carpeta y no expone la dirección", async () => {
    const a = await prefijoDe("Ana@Example.com"), o = await prefijoDe("otro@example.com");
    expect(a).toBe(await prefijoDe(" ana@example.com"));
    expect(a).not.toBe(o);
    expect(a).not.toContain("ana");
  });
  it("REQ-12504: la clave guarda vencimiento y nombre sin rutas", () => {
    const k = claveDe("viajeros/x/", "2027-04-16", "abc", "../../mi boleto?.pdf");
    expect(k.startsWith("viajeros/x/")).toBe(true);
    expect(k.slice("viajeros/x/".length)).not.toContain("/");
    expect(leerClave(k)).toMatchObject({ vence: "2027-04-16", id: "abc", nombre: "mi boleto_.pdf" });
  });
  it("REQ-12504: se borran 30 días después del viaje", () => {
    expect(venceDocumento("2027-03-17", new Date("2027-01-01T00:00:00Z"))).toBe("2027-04-16");
    expect(venceDocumento(null, new Date("2027-01-01T00:00:00Z"))).toBe("2027-01-31");
    const k = claveDe("viajeros/x/", "2027-04-16", "abc", "a.pdf");
    expect(vencida(k, "2027-04-16")).toBe(false);
    expect(vencida(k, "2027-04-17")).toBe(true);
  });
});
