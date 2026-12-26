import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { InfoImportanteBlock } from "@/components/ficha/blocks/InfoImportanteBlock";
import { beforeYouGoView, conditionsText, conditionsView, importantInfoView, withoutRequestNotes } from "./conditions-view";
import { bookingStepsTexto as bookingSteps } from "@/trips/lib/booking-steps"; // textos conservados; REQ-11461 los oculta en la ficha

describe("Ficha única, bloques 13–15 (lógica)", () => {
  it("REQ-10831: qué llevar y requisitos sin vacíos ni repetidos; sin nada, null", () => {
    expect(beforeYouGoView(["Agua", "Agua", " "], [])).toEqual({ bring: ["Agua"], requirements: [] });
    expect(beforeYouGoView([], ["Pasaporte"])?.requirements).toEqual(["Pasaporte"]);
    expect(beforeYouGoView([" "], [])).toBeNull();
  });

  it("REQ-10832: una sola cancelación (horas resumidas o texto) y «Cómo funciona tu reserva» con 48 horas hábiles", () => {
    const how = bookingSteps("es", { cardHold: false });
    const v = conditionsView({ hours: 48, text: null }, "es", how);
    expect(v.cancellation).toBe("Cancelación sin cargo hasta 48 h antes de la salida.");
    expect(v.howTitle).toBe("Cómo funciona tu reserva");
    expect(v.howSteps.join(" ")).toContain("48 horas hábiles");
    expect(conditionsView({ hours: 168, text: null }, "es", how).cancellation).toBe("Cancelación sin cargo hasta 7 días antes de la salida.");
    expect(conditionsView({ hours: null, text: "No reembolsable" }, "es", how).cancellation).toBe("No reembolsable");
    expect(conditionsView(null, "es", how).cancellation).toBeNull();
  });

  it("REQ-10833: notas y la línea «Operado por …» (redacción de REQ-11118); sin operador ni notas, null", () => {
    expect(importantInfoView(["Llevar DNI"], "Operador X", "es")).toEqual({ notes: ["Llevar DNI"], operatorLine: "Operado por Operador X" /* REQ-11118 */ });
    expect(importantInfoView([], "Operador X", "en")?.operatorLine).toBe("Operated by Operador X" /* REQ-11118 */);
    expect(importantInfoView(["Nota"], null, "es")?.operatorLine).toBeNull();
    expect(importantInfoView([], "  ", "es")).toBeNull();
  });

  it("REQ-10831 REQ-10832 REQ-10833: títulos en cada idioma, español por defecto", () => {
    expect(conditionsText("antesDeIr", "es")).toBe("Antes de ir");
    expect(conditionsText("informacion", "en")).toBe("Important information");
    expect(conditionsText("condiciones", "xx" as never)).toBe("Condiciones");
  });
});

describe("REQ-10895: el operador se dice una sola vez (decisión 38)", () => {
  it("REQ-10895: las notas «Operador local: …» / «Operado por …» / «Local operator: …» se quitan del bloque 15 y queda la línea discreta", () => {
    const notas = [
      "Salida diaria a las 08:45 desde el mostrador de tours del hotel Paradox Singapore; se confirma con un mínimo de 4 personas.",
      "Operador local: Turismo Asiático, división de The Malayan Safari & Expedition Company SDN BHD (licencia KPL No. 4824, Malasia).",
      "Operado por Turismo Asiático.",
      "Local operator: Turismo Asiático.",
      "Operated by Turismo Asiático.",
      "Precio por persona en USD, en grupo con guía de habla inglesa.",
    ];
    const v = importantInfoView(notas, "Turismo Asiático", "es");
    expect(v?.notes).toEqual([notas[0], notas[5]]);
    expect(v?.operatorLine).toBe("Operado por Turismo Asiático" /* REQ-11118 */);
    expect(JSON.stringify(v?.notes)).not.toMatch(/Operador local|Operado por|Local operator|Operated by/);
    // REQ-11118: la línea dice «Operado por …»; el operador sigue apareciendo exactamente una vez en todo el bloque.
    expect(JSON.stringify(v).match(/Operador local|Operado por|Local operator|Operated by/g)).toHaveLength(1);
    // Una nota que solo menciona al operador en medio del texto no se toca.
    expect(importantInfoView(["El operador local confirma en 48 h."], null, "es")?.notes).toEqual(["El operador local confirma en 48 h."]);
    // Solo notas de operador y sin línea discreta: el bloque no sale.
    expect(importantInfoView(["Operador local: X"], null, "es")).toBeNull();
  });
});

describe("REQ-10902: el plazo de confirmación se dice completo una sola vez", () => {
  it("REQ-10902: la nota «Reserva bajo solicitud: … 48 horas hábiles; no cobramos nada…» del proveedor se quita del bloque 15; las demás notas quedan", () => {
    const notas = [
      "Salida diaria a las 08:45 desde el mostrador de tours del hotel Paradox Singapore; se confirma con un mínimo de 4 personas.",
      "Reserva bajo solicitud: el operador confirma disponibilidad en un máximo de 48 horas hábiles; no cobramos nada antes de esa confirmación.",
      "Reserva bajo solicitud: confirmamos disponibilidad con Extime Travel antes de cualquier cobro.",
      "Precio por persona en USD, en grupo con guía de habla inglesa.",
    ];
    expect(withoutRequestNotes(notas)).toEqual([notas[0], notas[3]]);
    const v = importantInfoView(notas, null, "es");
    expect(v?.notes).toEqual([notas[0], notas[3]]);
    expect(JSON.stringify(v)).not.toMatch(/48 horas|cobramos/);
    expect(importantInfoView(["Reserva bajo solicitud: confirmamos con el operador."], null, "es")).toBeNull();
    // Una nota que menciona la solicitud en medio del texto no se toca.
    expect(withoutRequestNotes(["Las extensiones se venden bajo solicitud con el circuito."])).toEqual(["Las extensiones se venden bajo solicitud con el circuito."]);
  });
});

/** Notas reales de Big Bus Londres (BBT-GB-M01-010): `importantInfo` en renglones + `priceNote` + `endPoint`, como las junta el adaptador de viajes. */
const BIG_BUS = [
  "Reserva bajo solicitud: confirmamos disponibilidad y precio con el operador en 24 a 48 horas hábiles antes de cualquier cobro.",
  "Operador local: Big Bus Tours.",
  "Sube y baja en cualquier parada de la ruta durante la vigencia de tu boleto; tu asesor te comparte el mapa de paradas y los horarios.",
  "Audioguía en español.",
  "Precio por persona publicado por Big Bus en su sitio el 5 nov 2026; puede cambiar por promociones o temporada.",
  "Precio publicado en GBP y convertido a USD con el tipo de cambio del 6 nov 2026 (redondeado hacia arriba); se confirma al reservar.",
  "Cancelación: sin reembolso, salvo que Big Bus no pueda prestar el servicio dentro de la vigencia del boleto. Los boletos Fully Flexible permiten cambiar la fecha sin costo.",
  "Precio por persona, desde. Edad de niño: se confirma al reservar.",
  "Cualquier parada de la ruta.",
];

describe("REQ-11073 (pedido de ficha F1): «Información importante» solo con lo que decide; lo del precio en letra chica", () => {
  it("REQ-11073: Big Bus Londres queda en cómo funciona el boleto y la audioguía; tipo de cambio y fecha del precio en letra chica; sin viñetas huérfanas ni la cancelación repetida", () => {
    const v = importantInfoView(BIG_BUS, null, "es", { cancellationShown: true })!;
    expect(v.notes).toEqual([BIG_BUS[2], BIG_BUS[3]]);
    expect(v.fine).toEqual([BIG_BUS[4], BIG_BUS[5], BIG_BUS[7]]);
    expect(JSON.stringify(v)).not.toContain("Cualquier parada de la ruta.\"");
  });

  it("REQ-11073: sin la cancelación en Condiciones, su nota se queda; una nota que no repite ni habla del precio no se toca", () => {
    expect(importantInfoView(BIG_BUS, null, "es")!.notes).toContain(BIG_BUS[6]);
    expect(importantInfoView(["Precio por persona en USD, en grupo con guía de habla inglesa."], null, "es")).toEqual({ notes: ["Precio por persona en USD, en grupo con guía de habla inglesa."], operatorLine: null });
  });

  it("REQ-11835: la nota de cancelación traducida tampoco se repite ni contradice a Condiciones, en los 6 idiomas; el plural de Inca World sigue", () => {
    const notas = ["Cancelación: x", "Cancellation: x", "Cancelamento: x", "Annulation : x", "Stornierung: x", "Cancellazione: x", "Cancelaciones: por escrito"];
    expect(importantInfoView(notas, null, "it", { cancellationShown: true })!.notes).toEqual(["Cancelaciones: por escrito"]);
  });

  it("REQ-11073: el bloque pinta la letra chica aparte, más pequeña, después de las notas", () => {
    const html = renderToStaticMarkup(createElement(InfoImportanteBlock, { view: importantInfoView(BIG_BUS, null, "es", { cancellationShown: true }), heading: "Información importante" }));
    expect(html).toContain("data-letra-chica");
    expect(html.indexOf("Audioguía")).toBeLessThan(html.indexOf("data-letra-chica"));
    expect(html.match(/<li/g)).toHaveLength(2);
  });
});
