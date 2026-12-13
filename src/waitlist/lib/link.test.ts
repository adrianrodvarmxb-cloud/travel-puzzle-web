import { describe, expect, it } from "vitest";
import { linkOutcome, reservePath } from "./link";
import type { EntryRow } from "../repo";

const now = new Date("2027-01-10T12:00:00Z");
const e = (o: Partial<EntryRow> = {}): EntryRow => ({ id: "w1", proveedor: "freetour", producto: "981", fecha: "2027-01-20", hora: "10:00", titulo: "T", idioma: "es", adultos: 2, menores: 0,
  nombre: "Ana", email: "ana@x.mx", whatsapp: null, estado: "offered", expiresAt: "2027-01-10T13:00:00.000Z", ofertas: 1, extra: { tour: "ck55", lenguaTour: "Spanish" }, createdAt: "x", ...o });

describe("REQ-11409: enlace del correo de la oferta", () => {
  it("REQ-11409: vigente, lleva al paso de reserva del evento con idioma, fecha, hora y tour", () => {
    expect(linkOutcome(e(), now, false)).toEqual({ kind: "reserve", url: "/events/981?language=Spanish&date=2027-01-20&time=10%3A00&tour=ck55" });
    expect(reservePath(e({ hora: null, extra: {} }))).toBe("/events/981?date=2027-01-20");
  });
  it("REQ-11409: pasadas las 2 h, cancelada o inexistente, ya no lleva a reservar", () => {
    expect(linkOutcome(e({ expiresAt: "2027-01-10T11:59:59.000Z" }), now, false)).toEqual({ kind: "expired" });
    expect(linkOutcome(e({ estado: "cancelled" }), now, false)).toEqual({ kind: "expired" });
    expect(linkOutcome(null, now, false)).toEqual({ kind: "invalid" });
  });
  it("REQ-11409: la baja pide confirmar (nunca se hace con el GET) y solo si sigue en la lista", () => {
    expect(linkOutcome(e(), now, true)).toEqual({ kind: "confirm-baja" });
    expect(linkOutcome(e({ estado: "expired" }), now, true)).toEqual({ kind: "expired" });
  });
});
