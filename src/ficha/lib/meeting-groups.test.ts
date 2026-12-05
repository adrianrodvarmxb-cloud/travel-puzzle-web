import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PuntoEncuentroBlock } from "@/components/ficha/blocks/PuntoEncuentroBlock";
import { tangolToFicha } from "../adapters/tangol";
import { meetingGroups, multilineText } from "./meeting-groups";
import { meetingView } from "./practical-view";

/** Punto de encuentro real de Ushuaia (Tangol), tal como llega de la API. */
const USHUAIA = "Abril a Septiembre: \r\nTurno AM: 09:00hs en el muelle turístico\r\nTurno PM: 15:00hs en el muelle turístico\r\n\r\nOctubre a Marzo:\r\nTurno AM: 09:30hs en el muelle turístico\r\nTurno PM: 15:30hs en el muelle turístico\r\n\r\nOpciones CON TRASLADO: pick up por hoteles céntricos entre 30/45 minutos antes del zarpe.";

describe("REQ-11071 (pedido de ficha C3): punto de encuentro por temporada en lista corta", () => {
  it("REQ-11071: el texto del proveedor conserva sus renglones y sus cortes (sin tocar una palabra)", () => {
    expect(multilineText(USHUAIA)).toBe("Abril a Septiembre:\nTurno AM: 09:00hs en el muelle turístico\nTurno PM: 15:00hs en el muelle turístico\n\nOctubre a Marzo:\nTurno AM: 09:30hs en el muelle turístico\nTurno PM: 15:30hs en el muelle turístico\n\nOpciones CON TRASLADO: pick up por hoteles céntricos entre 30/45 minutos antes del zarpe.");
    expect(multilineText("<p>Uno</p><p>Dos&nbsp;tres</p>")).toBe("Uno\nDos tres");
    expect(multilineText(null)).toBeNull();
  });

  it("REQ-11071: cada temporada («…:» sola en su renglón) es un grupo con sus turnos; lo que va después de un corte, otro grupo sin título", () => {
    expect(meetingGroups(multilineText(USHUAIA))).toEqual([
      { heading: "Abril a Septiembre", items: ["Turno AM: 09:00hs en el muelle turístico", "Turno PM: 15:00hs en el muelle turístico"] },
      { heading: "Octubre a Marzo", items: ["Turno AM: 09:30hs en el muelle turístico", "Turno PM: 15:30hs en el muelle turístico"] },
      { heading: null, items: ["Opciones CON TRASLADO: pick up por hoteles céntricos entre 30/45 minutos antes del zarpe."] },
    ]);
  });

  it("REQ-11071: un solo renglón no se parte (queda como hoy)", () => {
    expect(meetingGroups("Plaza de Armas")).toBeNull();
    expect(meetingGroups(null)).toBeNull();
    expect(meetingView({ kind: "none", title: "Plaza" }, "Plaza")).toEqual({ kind: "text", title: "Plaza" });
  });

  it("REQ-11071: el bloque pinta la lista por temporada en lugar del bloque pegado", () => {
    const view = meetingView({ kind: "none", title: "Abril a Septiembre: Turno AM…" }, multilineText(USHUAIA));
    const out = renderToStaticMarkup(createElement(PuntoEncuentroBlock, { view, text: { heading: "Punto de encuentro", directions: "Cómo llegar", zone: "Zona", zoneNote: "nota" } }));
    expect(out).toContain('data-punto-grupos');
    expect(out).toContain("Abril a Septiembre");
    expect(out.match(/<li/g)).toHaveLength(5);
    expect(out).not.toContain("Abril a Septiembre: Turno AM…");
  });

  it("REQ-11071: el adaptador de Tangol guarda el texto con renglones (`meetingText`) además del título de una línea", () => {
    const f = tangolToFicha({
      row: {
        id: "t1", slug: "s", externalId: 1, providerId: "tangol", providerTitle: null, durationMinutes: 240, priceValue: 111, priceCurrency: "USD",
        rating: null, reviewsNumber: 0, titleImageURL: null, images: [], guideLanguages: ["es"], includes: [], excludes: [],
        meetingPoint: { title: USHUAIA }, availabilityRules: null, cancellationPolicy: null,
        whatToBring: null, physicalRequirements: null, difficulty: null, providerNotes: null, childAgeFrom: null, childAgeTo: null,
      } as never,
      translation: { title: "Navegación", brief: null, description: null },
      city: { slug: "ushuaia", name: "Ushuaia" }, country: { code: "AR", name: "Argentina" }, lang: "es",
      taxonomy: { tipo: null, temas: [], atributos: [] } as never, map: null,
    });
    expect(f.meetingText).toBe(multilineText(USHUAIA));
    expect(f.meeting.title).toContain("Abril a Septiembre");
  });
});
