import { describe, expect, it } from "vitest";
import { bookingSchema } from "@/octo/lib/schemas";
import { ALTA_PROVEEDORES } from "@/proveedores/lib/publicacion";
import { parseTourcmsXml, type XmlNode } from "@/tourcms/lib/xml";
import { COBERTURA, fechaDeOcto, fechaDeTourcms } from "./lectores";

describe("cobertura de cambios de fecha", () => {
  it("REQ-12533: todo proveedor dado de alta dice cómo se detecta su cambio", () => {
    expect(ALTA_PROVEEDORES.map((p) => p.id).filter((id) => !COBERTURA[id])).toEqual([]);
  });
  it("REQ-12533: la fecha de una reserva OCTO sale de su disponibilidad; sin ella no se adivina", () => {
    const b = bookingSchema.parse({ id: "1", uuid: "u", status: "CONFIRMED", productId: "p", optionId: "o", availability: { localDateTimeStart: "2027-03-12T09:00:00+01:00" } });
    expect(fechaDeOcto(b)).toBe("2027-03-12");
    expect(fechaDeOcto(bookingSchema.parse({ id: "1", uuid: "u", status: "CONFIRMED", productId: "p", optionId: "o" }))).toBeNull();
  });
  it("REQ-12533: la fecha de TourCMS sale de su primer componente", () => {
    const xml = (x: string) => parseTourcmsXml(`<response><error>OK</error><booking>${x}</booking></response>`).booking as XmlNode;
    expect(fechaDeTourcms(xml("<components><component><start_date>2027-05-01</start_date></component><component><start_date>2027-05-03</start_date></component></components>"))).toBe("2027-05-01");
    expect(fechaDeTourcms(xml("<booking_id>9</booking_id>"))).toBeNull();
  });
});
