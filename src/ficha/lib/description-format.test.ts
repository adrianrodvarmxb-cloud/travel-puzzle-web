import { describe, expect, it } from "vitest";
import { descriptionHtml } from "./content-view";
import { formatDescription, LONG_PARAGRAPH, MAX_BOLD_WORDS } from "./description-format";
import { htmlToText, sanitizeHtml } from "./text";

/** Descripción real de Tangol (Ushuaia, «Navegación Canal Beagle e Isla de los Lobos»), recortada; tal como llega de la API. */
const USHUAIA = `<span id="docs-internal-guid-x"><p dir="ltr" style="line-height:1.8">`
  + `<span style="font-size: 12pt">El tour comienza con el traslado desde los hoteles de Ushuaia hacia el Puerto Turístico "Don Eduardo Arturo Brisighelli", donde subiremos a bordo de la embarcación. A medida que nos alejamos de la costa, podremos ver<b> </b></span><span><b>increíbles vistas panorámicas de toda la ciudad</b></span><span><b> </b>y sus edificios más importantes, además de una </span><span><b>combinación de mar y montañas</b></span><span>, destacando los<b> </b></span><b><span>montes Olivia, Cinco Hermanos, las Estancias Fique y Túnel y el Río Encajonado</span><span>.</span></b></p>`
  + `<p dir="ltr">Desde allí, con el barco nos dirigiremos&nbsp; a las <b>Islas Bridges</b>. Aquí haremos nuestro descenso en las islas para hacer una tranquila caminata.&nbsp; En esta isla en el medio del <b>Canal de Beagle</b>, tendremos como objetivo apreciar los siguientes atractivos&nbsp;</p>`
  + `<p dir="ltr">- <b>Conchero Yámanas</b>: Cercano al muelle, podremos encontrar los restos arqueológicos de los asentamientos de los&nbsp; Yámanas o Yaganes, habitantes originarios del Canal Beagle.</p>`
  + `<p dir="ltr">- Interpretación de la flora de la isla: Recorreremos el circuito de interpretación para&nbsp; apreciar plantas, flores y frutos en este ecosistema especial.</p>`
  + `<p dir="ltr">Si sos amante de la fotografía, no te preocupes!&nbsp; El catamarán se detendrá en los puntos de interés mencionados.&nbsp;</p>`
  + `<div style="text-align: justify;"><br></div></span>`;

describe("REQ-11066 (pedido de ficha M2, M3 y F9): descripción en bloques, listas reales y negritas solo para nombres", () => {
  const out = formatDescription(sanitizeHtml(USHUAIA))!;

  it("REQ-11066: no cambia ni una palabra del proveedor (el voseo queda tal cual)", () => {
    const norm = (s: string) => htmlToText(s).replace(/\s+/g, "").replace(/^-/, "");
    expect(norm(out).replace(/-/g, "")).toBe(norm(sanitizeHtml(USHUAIA)!).replace(/-/g, ""));
    expect(out).toContain("Si sos amante de la fotografía");
  });

  it("REQ-11066: las paradas con guion pasan a lista real y su nombre va en negrita", () => {
    expect(out).toContain("<ul><li><strong>Conchero Yámanas</strong>: Cercano al muelle");
    expect(out).toContain("<li><strong>Interpretación de la flora de la isla</strong>: Recorreremos");
    expect(out).not.toMatch(/<p>\s*-\s/);
  });

  it("REQ-11066: sin negritas vacías, dobles ni de frases largas; los nombres cortos siguen en negrita", () => {
    expect(out).not.toMatch(/<strong>\s*<\/strong>/);
    expect(out).not.toContain("<b>");
    expect(out).not.toContain("<strong>increíbles vistas panorámicas de toda la ciudad</strong>");
    expect(out).not.toContain("<strong>montes Olivia");
    expect(out).toContain("<strong>Islas Bridges</strong>");
    expect(out).toContain("<strong>Canal de Beagle</strong>");
    // Dentro de los párrafos, solo nombres cortos; el nombre de cada parada de la lista puede ser un poco más largo (M2).
    for (const p of out.match(/<p>[\s\S]*?<\/p>/g) ?? []) {
      for (const m of p.matchAll(/<strong>([\s\S]*?)<\/strong>/g)) expect(htmlToText(m[1]).split(/\s+/).length).toBeLessThanOrEqual(MAX_BOLD_WORDS);
    }
    expect(formatDescription("<p><strong>Uno <strong>dos</strong></strong> tres</p>")).toBe("<p><strong>Uno dos</strong> tres</p>");
  });

  it("REQ-11066: sin espacios dobles ni `&nbsp;`, sin saltos vacíos al final; el párrafo largo se parte en bloques de 2 oraciones", () => {
    expect(out).not.toMatch(/ {2,}|&nbsp;|<br>/);
    const ps = out.match(/<p>[\s\S]*?<\/p>/g)!;
    const sentences = (p: string) => (htmlToText(p).match(/[.!?](\s|$)/g) ?? []).length;
    expect(ps.every((p) => htmlToText(p).length <= LONG_PARAGRAPH || sentences(p) <= 2)).toBe(true);
    const long = "<p>Primera oración del recorrido por el canal con vistas. Segunda oración con <strong>Isla Bridges</strong> y su sendero. "
      + "Tercera oración larga que describe la fauna marina del lugar con calma. Cuarta oración sobre el regreso al puerto de la ciudad. "
      + "Quinta oración con el final del paseo por la bahía y sus alrededores, con calma y buena luz para fotos.</p>";
    const blocks = formatDescription(long)!.match(/<p>[\s\S]*?<\/p>/g)!;
    expect(blocks).toHaveLength(3);
    expect(blocks[0]).toContain("<strong>Isla Bridges</strong>");
    expect(blocks.every((p) => sentences(p) <= 2)).toBe(true);
  });

  it("REQ-11066: FREETOUR no se toca (REQ-570) y un texto corto queda igual", () => {
    expect(descriptionHtml("<p>- Palacio  Real</p>", "freetour")).toBe("<p>- Palacio  Real</p>");
    expect(formatDescription("<p>Hola <strong>mundo</strong></p>")).toBe("<p>Hola <strong>mundo</strong></p>");
    expect(formatDescription(null)).toBeNull();
    expect(formatDescription("<br>")).toBeNull();
  });

  it("REQ-11066: la ficha única usa la descripción acomodada en todo proveedor salvo FREETOUR", () => {
    expect(descriptionHtml("<p>- Faro: vista</p>", "tangol")).toBe("<ul><li><strong>Faro</strong>: vista</li></ul>");
  });
});

describe("PO 16 dic 2026: sin la oración de disponibilidad antes de cobrar (proveedores sin API)", () => {
  it("REQ-11459: quita la oración de Extime y deja el resto del párrafo", () => {
    const html = "<p>Audioguía en español en app y entradas con acceso prioritario. Tu asesor de Travel Puzzle confirma la disponibilidad con Extime Travel antes de cualquier cobro.</p>";
    expect(formatDescription(html)).toBe("<p>Audioguía en español en app y entradas con acceso prioritario.</p>");
  });
  it("REQ-11459: si la oración va sola en su párrafo, el párrafo desaparece", () => {
    expect(formatDescription("<p>Visita al Louvre.</p><p>Tu asesor de Travel Puzzle confirma la disponibilidad con Extime Travel antes de cualquier cobro.</p>")).toBe("<p>Visita al Louvre.</p>");
    expect(formatDescription("<p>Reserva bajo solicitud: confirmamos disponibilidad con el operador local en 24 a 48 horas hábiles antes de cualquier cobro.</p>")).toBeNull();
  });
  it("REQ-11459: quita también la versión de Big Bus («…confirma la disponibilidad y compra el boleto por ti») y su par en inglés", () => {
    expect(formatDescription("<p>Recorre Sydney en autobús panorámico. Tu asesor de Travel Puzzle confirma la disponibilidad y compra el boleto por ti.</p>")).toBe("<p>Recorre Sydney en autobús panorámico.</p>");
    expect(formatDescription("<p>Hop-on hop-off bus. Your Travel Puzzle advisor confirms availability and buys the ticket for you.</p>")).toBe("<p>Hop-on hop-off bus.</p>");
  });
  it("REQ-11459: no toca oraciones que solo hablan de disponibilidad o de cobro por separado", () => {
    const html = "<p>Sujeto a disponibilidad. El cobro se hace en pesos.</p>";
    expect(formatDescription(html)).toBe(html);
  });
});
