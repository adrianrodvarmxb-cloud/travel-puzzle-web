import { describe, expect, it } from "vitest";
import { avisoFreetour } from "./aviso-freetour";

const r = { refNumber: "6782-20261223000000-1", phone: "+52 55 1234 5678", firstName: "Ana", eventDate: "2027-03-12T10:30:00" };

describe("aviso de free tour a Mila", () => {
  it("REQ-12283: lleva folio, fecha, hora y confirmación", () => {
    expect(avisoFreetour(r, "Free tour Centro", "es")).toMatchObject({ folio: r.refNumber, confirmacion: r.refNumber, telefono: "+525512345678", fecha: "2027-03-12", hora: "10:30", estado: "confirmada" });
  });
  it("REQ-12283: sin teléfono no se avisa", () => {
    expect(avisoFreetour({ ...r, phone: null }, "x", "es")).toBeNull();
  });
});
