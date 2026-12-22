import { describe, expect, it } from "vitest";
import { tangolReserveLink } from "./reserve-link";
import { fichaEjemplo } from "./fixtures";

const tangol = () => ({ ...fichaEjemplo(), provider: "tangol", externalRef: "48042", slug: "cementerio-de-la-recoleta-walking-tour", booking: { mode: "request" as const, chargedBy: "travelpuzzle" as const, leadHours: 48 } });

describe("REQ-11326: botón «Reservar» de la ficha de Tangol hacia /reservar", () => {
  it("REQ-11326: Tangol con id numérico, slug y flujo encendido → enlace a /reservar/<slug> con el texto del idioma", () => {
    expect(tangolReserveLink(tangol(), true)).toEqual({ href: "/reservar/cementerio-de-la-recoleta-walking-tour", label: "Lo quiero", sigue: "Eliges fecha y personas en el siguiente paso." });
    expect(tangolReserveLink({ ...tangol(), lang: "en" }, true)?.label).toBe("I want it");
    expect(tangolReserveLink({ ...tangol(), lang: "fr" }, true)?.label).toBe("Je le veux");
  });

  it("REQ-11326: sin flujo encendido, otro proveedor, partido (asesor), id no numérico o sin slug → null (asesor, INC-020)", () => {
    expect(tangolReserveLink(tangol(), false)).toBeNull();
    expect(tangolReserveLink({ ...tangol(), provider: "freetour" }, true)).toBeNull();
    expect(tangolReserveLink({ ...tangol(), booking: { mode: "advisor", chargedBy: "none", leadHours: null } }, true)).toBeNull();
    expect(tangolReserveLink({ ...tangol(), externalRef: "abc" }, true)).toBeNull();
    expect(tangolReserveLink({ ...tangol(), externalRef: "0" }, true)).toBeNull();
    expect(tangolReserveLink({ ...tangol(), slug: null }, true)).toBeNull();
    expect(tangolReserveLink({ ...tangol(), slug: "  " }, true)).toBeNull();
  });
});
