// REQ-11702 (ola 1 de REQ-11688): descripción larga propia de la ficha con reseñas de FREETOUR.
// npx vitest run src/seo/lib/descripcion-larga.test.ts
import { describe, expect, it } from "vitest";
import {
  atribucion, descripcionParaFicha, htmlLarga, huellaLarga, largasEncendidas, largasValidas, listaParaLarga, problemasLarga, promptLarga,
  resenasParaLarga, MAX_LARGA, MIN_LARGA, MIN_RESENAS_LARGA, SQL_PENDIENTES_LARGA,
} from "./descripcion-larga";
import type { FuenteDescripcion, ResenaFuente } from "./descripcion-propia";

const RESENAS: ResenaFuente[] = [
  { rate: 5, title: "Excelente", content: "El guía explicó con humor la historia de cada balcón y nos recomendó dónde comer ceviche." },
  { rate: 5, title: null, content: "Muy buen ritmo, paradas cortas y mucha información sobre la Catedral y las catacumbas." },
  { rate: 4, title: "Bien", content: "Interesante pero hacía mucho calor al mediodía, lleven agua y gorra para el recorrido." },
  { rate: 3, title: null, content: "corto" },
];
const f = (o: Partial<FuenteDescripcion> = {}): FuenteDescripcion => ({
  tourId: "t1", proveedor: "freetour", operador: "Guías del Sur", titulo: "Free tour por el centro histórico de Lima",
  resumen: "Viví la historia de Lima en un paseo inolvidable por la Plaza de Armas.",
  descripcion: "<p>Recorremos la Plaza de Armas, la Catedral y el Convento de San Francisco con sus catacumbas.</p>",
  ciudad: "Lima", pais: "Perú", duracion: "2:30", calificacion: 4.83, numResenas: 1250, resenas: RESENAS, ...o,
});
const P1 = "Este paseo a pie por el centro histórico de Lima pasa por la Catedral, la Plaza de Armas y el convento de San Francisco, donde se visitan sus catacumbas. Dura unas 2 h 30 min y se hace con un guía local.";
const P2 = "Según 3 reseñas, los viajeros destacan el humor del guía al contar la historia de los balcones, el buen ritmo con paradas cortas y las recomendaciones para comer al terminar. También aconsejan llevar agua y gorra, porque al mediodía el sol pega fuerte en las plazas.";
const P3 = "Es una buena primera visita para ubicarte en la ciudad antes de recorrerla por tu cuenta.";
const ES = [P1, P2, P3].join("\n\n");

describe("REQ-11702: reglas de la descripción larga", () => {
  it("REQ-11702: acepta un texto propio de 2 o 3 párrafos con la atribución «Según N reseñas»", () => {
    expect(ES.length).toBeGreaterThanOrEqual(MIN_LARGA);
    expect(ES.length).toBeLessThanOrEqual(MAX_LARGA);
    expect(problemasLarga(ES, "es", f())).toEqual([]);
  });

  it("REQ-11702: rechaza el texto que copia 8 palabras seguidas del proveedor", () => {
    const copia = ES.replace(P3, "Recorremos la Plaza de Armas, la Catedral y el Convento de San Francisco con sus catacumbas.");
    expect(problemasLarga(copia, "es", f())).toContain("copia 8 palabras seguidas del proveedor");
  });

  it("REQ-11702: rechaza el texto que copia 8 palabras seguidas de una reseña", () => {
    const copia = ES.replace(P3, "Un viajero dijo que el guía explicó con humor la historia de cada balcón.");
    expect(problemasLarga(copia, "es", f())).toContain("copia 8 palabras seguidas de una reseña");
  });

  it("REQ-11702: exige la atribución con el número de reseñas usadas, en el idioma de la página", () => {
    expect(problemasLarga(ES.replace("Según 3 reseñas, los", "Los"), "es", f())).toContain("falta «Según 3 reseñas»");
    expect(atribucion("es", 3)).toBe("Según 3 reseñas");
    expect(atribucion("en", 3)).toBe("Based on 3 reviews");
    expect(atribucion("pt", 3)).toBe("Segundo 3 avaliações");
    expect(atribucion("fr", 3)).toBe("D'après 3 avis");
    expect(atribucion("de", 3)).toBe("Laut 3 Bewertungen");
    expect(atribucion("it", 3)).toBe("Secondo 3 recensioni");
  });

  it("REQ-11702: rechaza gratis, precio, voseo, plataforma, operador, cifras inventadas, viñetas y largo fuera de rango", () => {
    expect(problemasLarga(ES.replace(P3, "Es gratis y muy recomendable para tu primera visita a la ciudad."), "es", f())).toContain("dice gratis");
    expect(problemasLarga(ES.replace(P3, "Cuesta $350 MXN y vale cada peso para tu primera visita."), "es", f())).toContain("menciona precio o moneda");
    expect(problemasLarga(ES.replace("Es una buena", "Recorré esta buena"), "es", f())).toContain("voseo");
    expect(problemasLarga(ES.replace(P3, "Lo reservas en Civitatis o en cualquier agencia de la ciudad."), "es", f())).toContain("nombra una plataforma o agencia");
    expect(problemasLarga(ES.replace(P3, "Lo organiza Guías del Sur desde hace años en la ciudad."), "es", f())).toContain("nombra al operador");
    expect(problemasLarga(ES.replace(P3, "Lo hacen 40 personas cada día en la ciudad de Lima."), "es", f()).join(" ")).toMatch(/cifras que no están en los datos: 40/);
    expect(problemasLarga(ES.replace(P3, "- Plaza de Armas\n- Catedral"), "es", f())).toContain("viñetas, títulos o formato");
    expect(problemasLarga(P2, "es", f()).join(" ")).toMatch(/largo/);
    expect(problemasLarga(`${ES}\n\n${ES}\n\n${ES}`, "es", f()).join(" ")).toMatch(/largo/);
  });

  it("REQ-11702: sin permiso del proveedor o con menos de 3 reseñas con texto, la ficha sigue con la descripción de siempre", () => {
    expect(listaParaLarga(f())).toEqual({ ok: true, resenas: 3 });
    expect(listaParaLarga(f({ proveedor: "tangol" }))).toEqual({ ok: false, motivo: "sin permiso escrito para usar reseñas de tangol" });
    expect(listaParaLarga(f({ resenas: RESENAS.slice(0, 2) }))).toEqual({ ok: false, motivo: `menos de ${MIN_RESENAS_LARGA} reseñas con texto` });
    expect(descripcionParaFicha(null, "<p>Del proveedor</p>")).toBe("<p>Del proveedor</p>");
    expect(descripcionParaFicha("Propia\n\nDos", "<p>Del proveedor</p>")).toBe("<p>Propia</p><p>Dos</p>");
  });

  it("REQ-11702: el HTML de la ficha escapa el texto de la IA", () => {
    expect(htmlLarga("a <b> & \"c\"\n\nd")).toBe("<p>a &lt;b&gt; &amp; &quot;c&quot;</p><p>d</p>");
  });

  it("REQ-11702: de la respuesta de la IA guarda los idiomas válidos; sin español válido, ninguno", () => {
    const en = "This walking tour of historic Lima covers the Cathedral, Plaza de Armas and the San Francisco convent, where you visit its catacombs. It takes about 2 h 30 min with a local guide.\n\nBased on 3 reviews, travelers highlight the guide's humor when telling the story of the balconies, the good pace with short stops and the tips on where to eat afterwards. They also suggest bringing water and a cap, as the midday sun is strong in the squares.\n\nA good first visit to get your bearings before exploring on your own.";
    const r = largasValidas(`Listo: ${JSON.stringify({ es: ES, en, pt: "Grátis", fr: "", de: ES, it: ES })}`, f());
    expect(Object.keys(r.validas).sort()).toEqual(["en", "es"]);
    expect(r.rechazos.join(" ")).toMatch(/pt: /);
    expect(r.rechazos.join(" ")).toMatch(/de: .*falta «Laut 3 Bewertungen»/);
    expect(largasValidas(JSON.stringify({ es: "Corto", en }), f()).validas).toEqual({});
    expect(largasValidas("sin json", f()).validas).toEqual({});
  });

  it("REQ-11702: el prompt pide texto propio, sin copiar reseñas ni nombres, con la atribución exacta y en 6 idiomas", () => {
    const [sys, user] = promptLarga(f());
    expect(sys.content).toMatch(/no copies/i);
    expect(sys.content).toMatch(/nombres de quienes escribieron/);
    expect(sys.content).toMatch(/«Según 3 reseñas»/);
    expect(sys.content).toMatch(/"es", "en", "pt", "fr", "de", "it"/);
    const datos = JSON.parse(user.content);
    expect(datos.lo_que_dicen_las_resenas).toHaveLength(3);
    expect(user.content).not.toContain("Guías del Sur");
  });

  it("REQ-11702: reseñas útiles (con texto), las mejores primero, y huella que cambia con ellas", () => {
    expect(resenasParaLarga(RESENAS).map((r) => r.rate)).toEqual([5, 5, 4]);
    expect(huellaLarga(f())).not.toBe(huellaLarga(f({ resenas: RESENAS.slice(1) })));
    expect(huellaLarga(f())).toBe(huellaLarga(f()));
  });

  it("REQ-11702: bandera «descripciones-largas» en LOCALE_URLS_ENABLED (apagada por omisión) y pendientes solo de FREETOUR", () => {
    expect(largasEncendidas({})).toBe(false);
    expect(largasEncendidas({ LOCALE_URLS_ENABLED: "true,descripciones-propias" })).toBe(false);
    expect(largasEncendidas({ LOCALE_URLS_ENABLED: "true,descripciones-largas" })).toBe(true);
    expect(SQL_PENDIENTES_LARGA).toMatch(/"providerId" = 'freetour'/);
    expect(SQL_PENDIENTES_LARGA).toMatch(/TourDescripcionLarga/);
  });
});
