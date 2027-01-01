import { describe, it, expect } from "vitest";
import { contactoProveedor } from "./lib/puente-proveedor";

describe("REQ-12519: Fantástica China no usa WhatsApp", () => {
  it("REQ-12519: el mensaje del viajero sale por correo a operación, no a su teléfono de China", () => {
    expect(contactoProveedor({ proveedorId: "fantastica-china" })).toEqual({ canal: "correo", correo: "operacion03@fantasticachina.com" });
  });
});
