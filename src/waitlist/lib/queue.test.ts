import { describe, expect, it } from "vitest";
import { canJoin, channelsFor, decideRound, offerValid, OFFER_WINDOW_MS, type WaitlistEntry } from "./queue";

const now = new Date("2027-01-10T12:00:00Z");
const e = (id: string, min: number, people = 1, extra: Partial<WaitlistEntry> = {}): WaitlistEntry => ({
  id, createdAt: new Date(now.getTime() - min * 60_000).toISOString(), people, status: "waiting", expiresAt: null, email: `${id}@x.mx`, whatsapp: "5215555555555", ...extra,
});

describe("REQ-11165: lista de espera", () => {
  it("REQ-11165: solo se anota en una fecha agotada y futura", () => {
    expect(canJoin({ seatsLeft: 0, date: "2027-01-20", now })).toBe(true);
    expect(canJoin({ seatsLeft: 2, date: "2027-01-20", now })).toBe(false);
    expect(canJoin({ seatsLeft: null, date: "2027-01-20", now })).toBe(false);
    expect(canJoin({ seatsLeft: 0, date: "2027-01-09", now })).toBe(false);
    // El mismo día sigue abierto aunque en UTC ya sea casi medianoche (la fecha es local del destino).
    expect(canJoin({ seatsLeft: 0, date: "2027-01-10", now: new Date("2027-01-10T23:59:59.500Z") })).toBe(true);
    expect(canJoin({ seatsLeft: 0, date: "2027-01-10", now: new Date("2027-01-11T12:00:01Z") })).toBe(false);
    expect(canJoin({ seatsLeft: 0, date: "10/01/2027", now })).toBe(false);
  });
  it("REQ-11165: una oferta sin vencimiento no aparta lugares: se vence y el lugar pasa al siguiente", () => {
    const r = decideRound([e("a", 300, 1, { status: "offered", expiresAt: null }), e("b", 200)], 1, now);
    expect(r.updates).toContainEqual({ id: "a", status: "expired", expiresAt: null });
    expect(r.offers.map((o) => o.id)).toEqual(["b"]);
  });
  it("REQ-11165: al liberarse un lugar se avisa al primero por WhatsApp y correo con 2 horas para pagar", () => {
    const r = decideRound([e("b", 10), e("a", 30)], 1, now);
    expect(OFFER_WINDOW_MS).toBe(7_200_000);
    expect(r.offers).toEqual([{ id: "a", expiresAt: "2027-01-10T14:00:00.000Z", channels: ["whatsapp", "email"] }]);
    expect(r.updates).toEqual([{ id: "a", status: "offered", expiresAt: "2027-01-10T14:00:00.000Z" }]);
  });
  it("REQ-11165: vencidas las 2 horas sin pago, el lugar pasa al siguiente", () => {
    const r = decideRound([e("a", 300, 1, { status: "offered", expiresAt: "2027-01-10T11:59:00.000Z" }), e("b", 200)], 1, now);
    expect(r.updates).toContainEqual({ id: "a", status: "expired", expiresAt: "2027-01-10T11:59:00.000Z" });
    expect(r.offers.map((o) => o.id)).toEqual(["b"]);
  });
  it("REQ-11165: una oferta vigente aparta sus lugares; no se ofrece dos veces el mismo lugar", () => {
    const r = decideRound([e("a", 300, 2, { status: "offered", expiresAt: "2027-01-10T13:00:00.000Z" }), e("b", 200)], 2, now);
    expect(r.offers).toEqual([]);
    expect(r.updates).toEqual([]);
  });
  it("REQ-11165: si el primero no cabe, se ofrece al siguiente que sí cabe y el primero conserva su turno", () => {
    const r = decideRound([e("a", 60, 3), e("b", 30, 1)], 1, now);
    expect(r.offers.map((o) => o.id)).toEqual(["b"]);
    expect(r.updates.find((u) => u.id === "a")).toBeUndefined();
  });
  it("REQ-11165: sin teléfono avisa solo por correo; sin ningún canal no se ofrece", () => {
    expect(channelsFor({ email: "a@x.mx", whatsapp: null })).toEqual(["email"]);
    const r = decideRound([e("a", 60, 1, { email: null, whatsapp: null }), e("b", 30, 1, { whatsapp: null })], 1, now);
    expect(r.offers).toEqual([{ id: "b", expiresAt: "2027-01-10T14:00:00.000Z", channels: ["email"] }]);
  });
  it("REQ-11165: el enlace de pago solo vale dentro de las 2 horas", () => {
    expect(offerValid({ status: "offered", expiresAt: "2027-01-10T13:00:00Z" }, now)).toBe(true);
    expect(offerValid({ status: "offered", expiresAt: "2027-01-10T11:00:00Z" }, now)).toBe(false);
    expect(offerValid({ status: "expired", expiresAt: "2027-01-10T13:00:00Z" }, now)).toBe(false);
  });
});
