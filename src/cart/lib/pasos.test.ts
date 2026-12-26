import { describe, expect, it } from "vitest";
import { cartCopy } from "./copy";
import type { ItineraryItem, ItineraryView } from "./itinerary-view";
import { pasosDelViaje, type EstadoLinea } from "./pasos";

const it_ = (ref: string, date: string, o: Partial<ItineraryItem> = {}): ItineraryItem => ({ key: `${ref}|${date}`, ref, date, title: ref, people: "2 adultos", price: "MXN $1", quote: false, reservar: `/reservar/${ref}`, ...o });
const vista = (items: ItineraryItem[]): ItineraryView => ({ empty: false, days: items.map((i) => ({ date: i.date, label: i.date, items: [i] })), totals: [], propio: [], quotes: 0 });
const c = cartCopy("es");
const pasos = (items: ItineraryItem[], estados: Record<string, EstadoLinea> = {}, aqui: string[] = []) => pasosDelViaje(vista(items), { estados, aqui: new Set(aqui), hoy: "2026-12-26", c });
const conf: EstadoLinea = { estado: "confirmando", href: "/r" }, ok: EstadoLinea = { estado: "reservado", href: "/r" };
const [a, b, d] = [it_("a", "2027-01-10"), it_("b", "2027-01-12"), it_("d", "2027-01-14")];

describe("REQ-12398: los pasos del carrito", () => {
  it("REQ-12398: solo la primera sin hacer toca; las demás esperan, numeradas", () => {
    const r = pasos([a, b, d]);
    expect(r.pasos.map((p) => [p.n, p.estado])).toEqual([[1, "toca"], [2, "sigue"], [3, "sigue"]]);
    expect(r.frase).toBe("Elegiste 3 tours. Se reservan y pagan uno por uno.");
  });

  it("REQ-12398: hecha una (aunque no sea la primera), toca la que falta y la frase dice cuántas", () => {
    expect(pasos([a, b, d], { "b|2027-01-12": conf }).pasos.map((p) => p.estado)).toEqual(["toca", "confirmando", "sigue"]);
    expect(pasos([a, b, d], { "a|2027-01-10": conf }).frase).toBe("Ya va 1 de 3. Faltan 2 tours.");
    expect(pasos([a, b], { "a|2027-01-10": conf }).frase).toBe("Ya va 1 de 2. Falta el segundo tour.");
    expect(pasos([a, b], { "b|2027-01-12": conf }).frase).toBe("Ya va 1 de 2. Falta 1 tour.");
  });

  it("REQ-12398: con todo pedido no toca ninguna; solo dice «reservados» cuando todas lo están", () => {
    const r = pasos([a, b], { "a|2027-01-10": ok, "b|2027-01-12": conf });
    expect([r.pasos.some((p) => p.estado === "toca"), r.frase]).toEqual([false, "Ya elegiste todo. Estamos confirmando tus lugares."]);
    expect(pasos([a, b], { "a|2027-01-10": ok, "b|2027-01-12": ok }).frase).toBe("Tus 2 tours están reservados.");
  });

  it("REQ-12398: con una sola no hay número ni frase", () => {
    const r = pasos([a]);
    expect([r.pasos[0].n, r.pasos[0].estado, r.frase]).toEqual([null, "toca", null]);
  });

  it("REQ-12398: lo que cobra su operador va al final; lo por cotizar, sin enlace o con fecha pasada, aparte y sin número", () => {
    const seg = it_("s", "2027-01-01", { reservar: undefined, segundo: { href: "/pago", eur: 50, mxn: null } });
    const r = pasos([it_("vieja", "2026-12-01"), seg, it_("cot", "2027-01-02", { reservar: undefined, quote: true }), a]);
    expect(r.pasos.map((p) => [p.item.ref, p.n, p.estado])).toEqual([["a", 1, "toca"], ["s", 2, "sigue"], ["vieja", null, "aparte"], ["cot", null, "aparte"]]);
    expect(r.pasos[1].href).toBe("/pago");
  });

  it("REQ-12398: lo que se autoriza aquí no lleva enlace; con un viaje de varios días dice «viajes»", () => {
    const r = pasos([a, { ...b, dias: 8 }], {}, ["a|2027-01-10"]);
    expect(r.pasos.map((p) => p.href)).toEqual([null, "/reservar/b"]);
    expect([r.viajes, r.frase]).toEqual([true, "Elegiste 2 viajes. Se reservan y pagan uno por uno."]);
  });
});
