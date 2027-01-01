import { describe, it, expect } from "vitest";
import { confortDeOpcion, etiquetaConfort } from "./confort";
import { optionCards } from "@/ficha/lib/practical-view";
import { pageFlags } from "@/ficha/page";

const opcion = (id: string, name: string) => ({ id, name, price: null, transferIncluded: null, startTime: null });

describe("REQ-12302: nivel de confort por opción de hotel", () => {
  it("REQ-12302: equivalencia aprobada, con nombres reales de los proveedores", () => {
    const casos: [string, string | null][] = [
      ["Hostal (desayuno)", "basico"],
      ["Hoteles Turista (pensión completa en Cartagena y San Andrés)", "esencial"],
      ["Hoteles Turista Superior (desayuno)", "esencial"],
      ["Hoteles 3 estrellas", "esencial"],
      ["Hoteles Primera (desayuno)", "confort"],
      ["Hoteles Superior (desayuno)", "confort"],
      ["Hotel 4* · solo desayunos", "confort"],
      ["Tour regular en Opcion 4*", "confort"],
      ["Hoteles Lujo (desayuno)", "premium"],
      ["Hotel 5* · pensión completa", "premium"],
      ["Programa 6 días · hotel EQ 5* en Kuala Lumpur", "premium"],
      ["Hoteles 4* + extensión playa Perhentian 4* (10 días)", "confort"],
    ];
    for (const [nombre, nivel] of casos) expect([nombre, confortDeOpcion(nombre)]).toEqual([nombre, nivel]);
  });

  it("REQ-12302: sin categoría declarada o ambigua, sin etiqueta", () => {
    for (const n of [
      "Categoría A · pensión completa", "Tour regular", "Servicio privado", "Privado · 2 a 3 viajeros", "Habitación superior",
      "Programa + extensión playa Langkawi 4* (10 días)", "Hoteles de 3, 4 o 5 estrellas", "Hoteles 4*/5*", "Essential · 2 días",
    ]) expect([n, confortDeOpcion(n)]).toEqual([n, null]);
  });

  it("REQ-12302: la tarjeta de opción lleva el nivel solo con la bandera encendida", () => {
    const opts = [opcion("a", "Hoteles Turista (desayuno)"), opcion("b", "Hoteles Lujo (desayuno)")];
    expect(optionCards(opts, "es").map((c) => c.level)).toEqual([undefined, undefined]);
    expect(optionCards(opts, "es", { confort: true }).map((c) => c.level)).toEqual(["Nivel Esencial", "Nivel Premium"]);
    expect(pageFlags({ TAXONOMY_CIRCUIT_EXTRA_ENABLED: "false" }).confort).toBe(false);
    expect(pageFlags({ TAXONOMY_CIRCUIT_EXTRA_ENABLED: "true" }).confort).toBe(true);
  });

  it("REQ-12302: seis idiomas", () => {
    expect(["es", "en", "pt", "fr", "de", "it"].map((l) => etiquetaConfort("Hotel 3*", l))).toEqual([
      "Nivel Esencial", "Essential level", "Nível Essencial", "Niveau Essentiel", "Niveau Essenziell", "Livello Essenziale",
    ]);
  });
});
