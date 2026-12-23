import { describe, expect, it } from "vitest";
import { eventoEmbudo, ubicacionSegura } from "./embudo";
import { cargarGa, type VentanaGa } from "../ga-cliente";

describe("REQ-11896: pasos del embudo por ruta", () => {
  it("REQ-11896: buscar, ficha y reservar, en cualquier idioma", () => {
    expect(eventoEmbudo("/tours", "?search=cusco")).toBe("buscar");
    expect(eventoEmbudo("/en/tours", "?search=x&page=2")).toBe("buscar");
    expect(eventoEmbudo("/tours", "")).toBeNull();
    expect(eventoEmbudo("/pt/tours/abc123", "")).toBe("ficha_vista");
    expect(eventoEmbudo("/reservar/kayak", "?fecha=2026-12-26")).toBe("reserva_iniciada");
    expect(eventoEmbudo("/viajes/cusco/kayak", "")).toBe("ficha_vista");
    expect(eventoEmbudo("/destinos/pe/cusco/kayak", "")).toBe("ficha_vista");
    expect(eventoEmbudo("/viajes/gracias", "")).toBeNull();
    expect(eventoEmbudo("/destinos/pe/cusco", "")).toBeNull();
    expect(eventoEmbudo("/blog/peru", "")).toBeNull();
  });
});

describe("REQ-11897: GA nunca recibe el enlace privado", () => {
  it("REQ-11897: quita el token de «Mi reserva», de reseña y de pago, y la consulta", () => {
    expect(ubicacionSegura("https://travelpuzzle.com.mx/reserva/0PNpZ6rf9rd/pago/exito?x=1")).toBe("https://travelpuzzle.com.mx/reserva/privado/pago/exito");
    expect(ubicacionSegura("https://travelpuzzle.com.mx/en/reserva/abc")).toBe("https://travelpuzzle.com.mx/en/reserva/privado");
    expect(ubicacionSegura("https://travelpuzzle.com.mx/arma-tu-viaje?pagado=TP-1")).toBe("https://travelpuzzle.com.mx/arma-tu-viaje");
    expect(ubicacionSegura("https://travelpuzzle.com.mx/baja/SECRETO")).toBe("https://travelpuzzle.com.mx/baja/privado");
    expect(ubicacionSegura("https://travelpuzzle.com.mx/en/lista-de-espera/SECRETO?baja=1")).toBe("https://travelpuzzle.com.mx/en/lista-de-espera/privado");
    expect(ubicacionSegura("https://travelpuzzle.com.mx/resenas/moderar?id=1&sig=SECRETO")).toBe("https://travelpuzzle.com.mx/resenas/moderar");
    expect(ubicacionSegura("https://travelpuzzle.com.mx/resenas/viaje?sig=SECRETO")).toBe("https://travelpuzzle.com.mx/resenas/viaje");
    expect(ubicacionSegura("https://travelpuzzle.com.mx/tours?search=cusco&utm_source=ig")).toBe("https://travelpuzzle.com.mx/tours?search=cusco&utm_source=ig");
  });
});

describe("REQ-11896, REQ-11897: en el navegador", () => {
  it("REQ-11896 REQ-11897: al navegar manda el paso una vez y nunca el token", () => {
    const location = new URL("https://travelpuzzle.com.mx/destinos/pe");
    const ir = (_s: unknown, _t: string, u?: string | URL | null) => { if (u) location.href = new URL(u, location).href; };
    const w = { location, history: { pushState: ir, replaceState: ir }, addEventListener() {} } as unknown as VentanaGa;
    const doc = { referrer: "https://travelpuzzle.com.mx/reserva/SECRETO", createElement: () => ({}), head: { appendChild() {} }, addEventListener() {}, querySelector: () => null } as unknown as Document;
    cargarGa(w, doc, "/destinos/pe");
    w.history.pushState(null, "", "/tours?search=cusco");
    w.history.replaceState(null, "", "/tours?search=cusco&page=2");
    w.history.pushState(null, "", "/reserva/SECRETO");
    const llamadas = (w.dataLayer as IArguments[]).map((a) => Array.from(a));
    expect(llamadas.filter((a) => a[0] === "event")).toEqual([["event", "buscar"]]);
    expect(JSON.stringify(llamadas)).not.toContain("SECRETO");
  });

  it("REQ-11896: al salir del éxito de pago no se cuenta otro pago", () => {
    const location = new URL("https://travelpuzzle.com.mx/reserva/SECRETO/pago/exito");
    const ir = (_s: unknown, _t: string, u?: string | URL | null) => { if (u) location.href = new URL(u, location).href; };
    const w = { location, history: { pushState: ir, replaceState: ir }, addEventListener() {} } as unknown as VentanaGa;
    const marca = { getAttribute: () => "pago_completado" }; // el DOM anterior sigue presente al cambiar la ruta
    const doc = { referrer: "", createElement: () => ({}), head: { appendChild() {} }, addEventListener() {}, querySelector: () => marca } as unknown as Document;
    cargarGa(w, doc, "/reserva/SECRETO/pago/exito");
    w.history.pushState(null, "", "/reserva/SECRETO");
    const eventos = (w.dataLayer as IArguments[]).map((a) => Array.from(a)).filter((a) => a[0] === "event");
    expect(eventos).toEqual([["event", "pago_completado"]]);
  });
});
