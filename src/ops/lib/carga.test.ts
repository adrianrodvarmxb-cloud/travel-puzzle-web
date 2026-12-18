import { describe, expect, it } from "vitest";
import { CARGA, debeFrenar, elegirRuta, percentil, resumir, type Muestra } from "./carga";

const m = (ms: number, status = 200, d1 = false): Muestra => ({ ruta: "/", status, ms, d1Saturada: d1 });

describe("REQ-11530: prueba de carga como referentes", () => {
  it("REQ-11530: percentil por rango más cercano", () => {
    const xs = Array.from({ length: 100 }, (_, i) => i + 1);
    expect(percentil(xs, 50)).toBe(50);
    expect(percentil(xs, 95)).toBe(95);
    expect(percentil([], 95)).toBe(0);
  });

  it("REQ-11530: resumen cuenta 5xx y sin respuesta como error, 4xx no", () => {
    const r = resumir([m(100), m(200, 404), m(300, 503), m(400, 0)], 2);
    expect(r).toMatchObject({ n: 4, errores: 2, tasaError: 0.5, rps: 2 });
  });

  it("REQ-11530: la mezcla sigue los pesos de los referentes (ficha la más pedida)", () => {
    const cuenta = new Map<string, number>();
    const total = CARGA.mezcla.reduce((s, g) => s + g.peso, 0);
    for (let i = 0; i < total * 10; i++) {
      const g = CARGA.mezcla.find((x) => (x.rutas as readonly string[]).includes(elegirRuta(i)))!;
      cuenta.set(g.tipo, (cuenta.get(g.tipo) ?? 0) + 1);
    }
    for (const g of CARGA.mezcla) expect(cuenta.get(g.tipo)).toBe(g.peso * 10);
    expect(Math.max(...CARGA.mezcla.map((g) => g.peso))).toBe(CARGA.mezcla.find((g) => g.tipo === "ficha")!.peso);
  });

  it("REQ-11530: con cola larga, cada visita a ficha va a una ficha distinta", () => {
    const fichas = Array.from({ length: 1000 }, (_, k) => `/f/${k}`);
    const vistas = Array.from({ length: 250 }, (_, i) => elegirRuta(i, fichas)).filter((r) => r.startsWith("/f/"));
    expect(vistas.length).toBe(80);
    expect(new Set(vistas).size).toBe(80);
  });

  it("REQ-11530: frena si D1 avisa saturación, aunque sea una sola respuesta", () => {
    expect(debeFrenar([m(100), m(100, 500, true)])).toMatch(/D1/);
  });

  it("REQ-11530: frena con más de 5 % de errores o p95 sobre el tope; si no, sigue", () => {
    const sanas = Array.from({ length: 40 }, () => m(500));
    expect(debeFrenar(sanas)).toBeNull();
    expect(debeFrenar([...sanas, m(1, 502), m(1, 502), m(1, 502)])).toMatch(/errores/);
    expect(debeFrenar(Array.from({ length: 40 }, () => m(CARGA.freno.p95Ms + 1)))).toMatch(/p95/);
  });

  it("REQ-11530: el tope de carga nunca pasa de 6 rps (base) ni de 30 rps (pico Milenio)", () => {
    expect(Math.max(...CARGA.etapas.map((e) => e.rps))).toBeLessThanOrEqual(6);
    expect(Math.max(...CARGA.pico.etapas.map((e) => e.rps))).toBeLessThanOrEqual(30);
  });

  it("REQ-11530: el pico es integral: inicio, fichas, destinos, blog, reserva y API, y nunca un POST", () => {
    const rutas = Array.from({ length: 270 }, (_, i) => elegirRuta(i, [], CARGA.pico.mezcla));
    expect(rutas.filter((r) => r === "/" || r === "/en/").length).toBe(80);
    for (const pref of ["/reservar/", "/api/search/suggest", "/api/precio-local", "/blog/", "/destinos/"]) expect(rutas.some((r) => r.startsWith(pref))).toBe(true);
    expect(CARGA.mezcla.flatMap((g) => g.rutas).some((r) => /compra|booking|cancelar|solicitud|carrito/.test(r))).toBe(false);
  });
});
