import { describe, expect, it } from "vitest";
import { normalizeWhatsapp, parseSignup, seatsForGroup } from "./signup";

const ok = { proveedor: "freetour", producto: "981", tour: "55", fecha: "2027-01-20", hora: "10:00", idioma: "es", adultos: 2, nombre: "Ana López", email: " Ana@X.mx " };

describe("REQ-11408: datos para anotarse en la lista de espera", () => {
  it("REQ-11408: acepta lo mínimo y normaliza el correo; sin casilla de WhatsApp no guarda el número", () => {
    const r = parseSignup({ ...ok, whatsapp: "555 000 0001" });
    expect(r.ok && r.data.email).toBe("ana@x.mx");
    expect(r.ok && r.data.whatsappNorm).toBe(null);
    expect(r.ok && r.data.menores).toBe(0);
  });
  it("REQ-11408: con la casilla, el WhatsApp es obligatorio y válido (10 dígitos = México)", () => {
    const r = parseSignup({ ...ok, aceptaWhatsapp: true, whatsapp: "555 000 0001" });
    expect(r.ok && r.data.whatsappNorm).toBe("525550000001");
    expect(parseSignup({ ...ok, aceptaWhatsapp: true, whatsapp: "123" })).toEqual({ ok: false, error: "whatsapp" });
    expect(normalizeWhatsapp("+1 (305) 555-1234")).toBe("13055551234");
    expect(normalizeWhatsapp("")).toBe(null);
  });
  it("REQ-11408: rechaza fechas, horas, personas, proveedores o correos inválidos", () => {
    for (const bad of [{ fecha: "20/01/2027" }, { hora: "25:00" }, { adultos: 0 }, { adultos: 21 }, { proveedor: "viator" }, { email: "no-es" }, { nombre: "A" }, { producto: "abc" }])
      expect(parseSignup({ ...ok, ...bad })).toEqual({ ok: false, error: "invalid" });
  });
  it("REQ-11408: si el grupo no cabe, para él la fecha está agotada (0 lugares)", () => {
    const ev = { isAvailable: true, availableAdultPlaces: 3, availableChildrenPlaces: 0 };
    expect(seatsForGroup(ev, 2, 0)).toBe(3);
    expect(seatsForGroup(ev, 4, 0)).toBe(0);
    expect(seatsForGroup(ev, 1, 1)).toBe(0);
    expect(seatsForGroup({ ...ev, isAvailable: false }, 1, 0)).toBe(0);
  });
});
