// REQ-10999: FICHA_UNICA_TANGOL_ENABLED en "true" (orden B del PO, pedido-encender-banderas; tras D1–D5 corregidos).
// Amarra el valor de producción de wrangler.jsonc a la regla de `fichaUnicaOn`: en producción (host real) la ficha
// de Tangol ya es la plantilla única; FREETOUR sigue apagada; el regreso es "preview".
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fichaUnicaOn } from "./lib/flags";

import { expandirWrangler } from "@/site/lib/banderas";
const wrangler = expandirWrangler(readFileSync("wrangler.jsonc", "utf8"));
const valor = (name: string) => wrangler.match(new RegExp(`"${name}":\\s*"([^"]*)"`))?.[1];
const vars: Record<string, string | undefined> = {
  FICHA_UNICA_TANGOL_ENABLED: valor("FICHA_UNICA_TANGOL_ENABLED"),
  FICHA_UNICA_FREETOUR_ENABLED: valor("FICHA_UNICA_FREETOUR_ENABLED"),
  FICHA_UNICA_TRIP_ENABLED: valor("FICHA_UNICA_TRIP_ENABLED"),
};

describe("REQ-10999: la plantilla única de Tangol encendida en producción", () => {
  it("REQ-10999: wrangler.jsonc trae FICHA_UNICA_TANGOL_ENABLED = \"true\" y FREETOUR sigue en \"false\"", () => {
    expect(vars.FICHA_UNICA_TANGOL_ENABLED).toBe("true");
  });

  it("REQ-10999: con ese valor, un tour de Tangol en el host de producción usa la plantilla única; FREETOUR no", () => {
    expect(fichaUnicaOn(vars, "tangol", "travelpuzzle.com.mx")).toBe(true);
    expect(fichaUnicaOn(vars, "tangol", "www.travelpuzzle.com.mx")).toBe(true);
    // REQ-11103: FREETOUR tiene su propia bandera (ya en "true"); la de este proveedor no la enciende ni la apaga.
    expect(fichaUnicaOn({ ...vars, FICHA_UNICA_FREETOUR_ENABLED: "preview" }, "freetour", "travelpuzzle.com.mx")).toBe(false);
    // Regreso en un PR de una línea: "preview" vuelve a dejar producción con la plantilla de hoy.
    expect(fichaUnicaOn({ ...vars, FICHA_UNICA_TANGOL_ENABLED: "preview" }, "tangol", "travelpuzzle.com.mx")).toBe(false);
  });
});
