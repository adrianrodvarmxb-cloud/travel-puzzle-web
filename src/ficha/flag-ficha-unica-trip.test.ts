// REQ-11000: FICHA_UNICA_TRIP_ENABLED en "true" (orden B del PO, pedido-encender-banderas; firma 2 REQ-10983:
// «un PR por bandera», viajes y Big Bus después de Tangol, REQ-10999). Amarra el valor de producción de wrangler.jsonc
// a la regla de `fichaUnicaOn`: en producción (host real) la ficha de un viaje de agencia o de Big Bus (tabla `Trip`)
// ya es la plantilla única; FREETOUR sigue apagada; el regreso es "preview".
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

describe("REQ-11000: la plantilla única de viajes y Big Bus encendida en producción", () => {
  it("REQ-11000: wrangler.jsonc trae FICHA_UNICA_TRIP_ENABLED = \"true\" y FREETOUR sigue en \"false\"", () => {
    expect(vars.FICHA_UNICA_TRIP_ENABLED).toBe("true");
  });

  it("REQ-11000: con ese valor, un viaje en el host de producción usa la plantilla única; FREETOUR no", () => {
    expect(fichaUnicaOn(vars, "trip", "travelpuzzle.com.mx")).toBe(true);
    expect(fichaUnicaOn(vars, "trip", "www.travelpuzzle.com.mx")).toBe(true);
    // REQ-11103: FREETOUR tiene su propia bandera (ya en "true"); la de este proveedor no la enciende ni la apaga.
    expect(fichaUnicaOn({ ...vars, FICHA_UNICA_FREETOUR_ENABLED: "preview" }, "freetour", "travelpuzzle.com.mx")).toBe(false);
    // Regreso en un PR de una línea: "preview" vuelve a dejar producción con la plantilla de hoy.
    expect(fichaUnicaOn({ ...vars, FICHA_UNICA_TRIP_ENABLED: "preview" }, "trip", "travelpuzzle.com.mx")).toBe(false);
  });
});
