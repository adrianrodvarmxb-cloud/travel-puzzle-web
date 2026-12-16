// REQ-11233: la búsqueda de Mila entre ~10 mil tours responde antes del corte de 2.5 s de Mila, con el mismo resultado.
import { describe, it, expect } from "vitest";
import { aTourAgente, buscarViajes, prefiltroTours, type TourIndiceRow } from "./catalogo";
import { formatMoney } from "@/trips/lib/money";

const rates = { USD: 18, EUR: 20.5, date: "10/12/2026" };
const fila = (i: number, title: string, ciudad: string, providerId = "tangol", priceValue = 98, priceCurrency = "USD") => ({
  id: `t${i}`, slug: `tour-${i}`, providerId, priceValue, priceCurrency, durationMinutes: 120, departureDates: "[]", title, brief: "<p>Con guía &amp; traslado</p>",
  citySlug: `c-${i}`, cityTranslations: JSON.stringify({ es: ciudad, en: ciudad }), countryIso2: "AR", countryTranslations: JSON.stringify({ es: "Argentina", en: "Argentina" }),
}) as unknown as TourIndiceRow;

const filas = [
  ...Array.from({ length: 3000 }, (_, i) => fila(i, `Free tour por el centro ${i}`, `Ciudad ${i % 300}`, "freetour", 0, "EUR")),
  fila(9001, "Glaciar Perito Moreno en privado", "El Calafate"),
  fila(9002, "Minitrekking sobre el glaciar", "El Calafate"),
  fila(9003, "Cena de tango en Buenos Aires", "Buenos Aires"),
  fila(9004, "Caminata en Cancún", "Cancún"),
];

describe("REQ-11233: búsqueda rápida de tours para Mila", () => {
  it("REQ-11233: el prefiltro no cambia el resultado de la búsqueda", () => {
    for (const q of ["El Calafate tours precios", "glaciar", "cancun", "tango", "centro 12", "hola"]) {
      const todas = filas.map((r) => aTourAgente(r, "es", { freetour: true, rates })).filter((v) => v !== null);
      const filtradas = prefiltroTours(filas, q).map((r) => aTourAgente(r, "es", { freetour: true, rates })).filter((v) => v !== null);
      const op = { q, proveedores: ["tangol", "freetour"], freetour: true };
      expect(buscarViajes(filtradas, op).map((v) => [v.slug, v.price])).toEqual(buscarViajes(todas, op).map((v) => [v.slug, v.price]));
    }
  });
  it("REQ-11233: el prefiltro deja solo las filas con alguna palabra de la búsqueda (acentos y ciudad incluidos)", () => {
    expect(prefiltroTours(filas, "El Calafate").map((r) => r.slug)).toEqual(["tour-9001", "tour-9002"]);
    expect(prefiltroTours(filas, "cancún").map((r) => r.slug)).toEqual(["tour-9004"]);
    expect(prefiltroTours(filas, "hola el")).toEqual([]);
  });
  it("REQ-11233: el precio se calcula solo al leerlo y da el mismo texto", () => {
    const v = aTourAgente(fila(1, "Glaciar", "El Calafate"), "es", { rates });
    expect(Object.keys(v ?? {})).toContain("price");
    expect(v?.price).toBe("MXN $1,817 por persona · USD $98 en moneda del proveedor");
    expect(JSON.parse(JSON.stringify(v)).price).toBe("MXN $1,817 por persona · USD $98 en moneda del proveedor");
  });
  it("REQ-11233: formatMoney con formateador reutilizado da lo mismo que toLocaleString", () => {
    for (const [n, lang] of [[1817, "es"], [25.5, "es"], [1234567.891, "en"], [0, "es"], [3530, "en"]] as const) {
      const whole = Number.isInteger(n);
      const esperado = n.toLocaleString(lang === "es" ? "es-MX" : "en-US", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 });
      expect(formatMoney(n, "MXN", lang)).toBe(`MXN $${esperado}`);
    }
  });
});
