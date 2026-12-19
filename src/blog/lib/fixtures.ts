/**
 * Datos de prueba para los tests del blog. NO es contenido: no se registra en src/blog/content ni se pinta.
 * Textos neutros («texto de prueba») para no inventar datos de viaje.
 */
import type { PostInput } from "./schema";

const words = (n: number) => Array.from({ length: n }, (_, i) => `palabra${i}`).join(" ");

export function samplePost(over: Partial<PostInput> = {}): PostInput {
  return {
    slug: "articulo-de-prueba",
    pillar: "china",
    targetTerm: "termino de prueba",
    title: "Artículo de prueba: ¿cómo se valida?",
    summary: "Resumen de prueba del artículo para la tarjeta y la descripción.",
    draft: false,
    publishedAt: "2027-01-11",
    author: "claudia",
    enBreve: words(50),
    entrada: "Entrada de prueba con el [pilar de la guía](/blog/china) y un [artículo hermano](/blog/china/hermano-de-prueba).",
    sections: [1, 2, 3, 4].map((i) => ({
      h2: `¿Pregunta de prueba ${i}?`,
      answer: `Respuesta corta de prueba ${i}.`,
      body: [i === 1 ? "Ver [viajes a China](/tours?search=China) en el catálogo." : `Párrafo de prueba ${i} con **negrita**.`],
    })),
    minicaso: { text: "Situación, decisión y resultado de prueba.", illustrative: true },
    citas: [{ text: "Cita de prueba.", who: "Autora de prueba" }],
    datos: [{ text: "Dato de prueba.", source: { label: "Fuente de prueba", url: "https://example.org/fuente" }, checkedAt: "2027-01-05" }],
    comoLoSabemos: "Texto de prueba sobre el origen del contenido.",
    visual: { kind: "tabla", caption: "Tabla de prueba", head: ["A", "B"], rows: [["1", "2"]] },
    faq: [{ q: "¿Pregunta frecuente de prueba?", a: "Respuesta de prueba." }],
    cta: { kind: "whatsapp", label: "Hablar con un asesor" },
    ...over,
  };
}

const plain = (n: number) => Array.from({ length: n }, () => "texto").join(" ");

/** REQ-1050: foto de banco de prueba (Unsplash) con alt, crédito, licencia y origen. Solo para tests. */
export function sampleImage(name: string, o: { descarga?: string } = {}) {
  return {
    src: `/blog/img/entrada-diaria-de-prueba/${name}`,
    alt: `Foto de prueba ${name}`,
    credit: "Foto: Autora de Prueba / Unsplash",
    license: { name: "Unsplash License" as const, url: "https://unsplash.com/license" },
    origen: { banco: "unsplash" as const, id: `id-${name}`, pagina: `https://unsplash.com/photos/${name}`, autor: "Autora de Prueba", descarga: o.descarga ?? `https://images.unsplash.com/photo-${name}` },
  };
}

/** REQ-965: entrada del agente diario que pasa el validador (plantilla sin minicaso ni citas). Solo para tests. */
export function sampleDaily(over: Partial<PostInput> = {}): PostInput {
  return {
    slug: "entrada-diaria-de-prueba",
    pillar: "europa",
    targetTerm: "termino diario de prueba",
    title: "¿Entrada diaria de prueba?",
    seoTitle: "Entrada diaria de prueba 2026",
    summary: "Resumen de prueba de la entrada diaria.",
    draft: false,
    publishedAt: "2026-11-07",
    author: "claudia",
    categoria: "viajes",
    origen: "agente-diario",
    mix: "pago",
    tema: { tipo: "calendario", clusterId: "T-01", fuentes: [] },
    enBreve: plain(45),
    entrada: "Parte de la guía [Viajar a Europa desde México](/blog/europa). Mira los [tours en Europa](/tours?search=Europa).",
    sections: [1, 2, 3, 4].map((i) => ({ h2: `¿Pregunta diaria ${["uno", "dos", "tres", "cuatro"][i - 1]}?`, answer: "Respuesta corta de prueba.", body: ["Párrafo de prueba con **negrita**."] })),
    datos: [{ text: "Dato de prueba con 90 días.", source: { label: "Fuente de prueba", url: "https://example.org/dato" }, checkedAt: "2026-11-06" }],
    comoLoSabemos: "Redactado por el equipo editorial con apoyo de IA a partir de las fuentes públicas enlazadas y del catálogo del sitio.",
    visual: { kind: "tabla", caption: "Tabla de prueba", head: ["A", "B"], rows: [["uno", "dos"]] },
    cta: { kind: "comercial", label: "Ver tours en Europa" },
    cover: sampleImage("portada"),
    imagenes: [{ formato: "dos", despues: 1, fotos: [sampleImage("a"), sampleImage("b")] }],
    // REQ-3452: versión en inglés (gate B2), misma estructura que la española.
    en: sampleDailyEn({ targetTerm: `english ${String(over.targetTerm ?? "termino diario de prueba")}` }),
    // REQ-11521: versiones en pt, fr, de e it con la misma estructura.
    ...sampleDailyLangs(String(over.targetTerm ?? "termino diario de prueba")),
    ...over,
  };
}

/** REQ-3452: versión en inglés de la entrada diaria de prueba. */
export function sampleDailyEn(over: Record<string, unknown> = {}) {
  return {
    targetTerm: "test daily term",
    title: "Test daily entry?",
    seoTitle: "Test daily entry 2026",
    summary: "Test summary of the daily entry.",
    enBreve: Array.from({ length: 45 }, () => "word").join(" "),
    entrada: "Part of the guide [Traveling to Europe from Mexico](/blog/europa). See the [tours in Europe](/tours?search=Europa).",
    sections: ["one", "two", "three", "four"].map((n) => ({ h2: `Daily question ${n}?`, answer: "Short test answer.", body: ["Test paragraph with **bold**."] })),
    datos: [{ text: "Test fact with 90 days." }],
    comoLoSabemos: "Written by the editorial team with help from AI, based on the public sources linked and the site's catalog.",
    visual: { caption: "Test table", head: ["A", "B"], rows: [["one", "two"]] },
    cta: { label: "See tours in Europe" },
    cover: { alt: "Test cover" },
    imagenes: [{ alts: ["Photo a", "Photo b"] }],
    ...over,
  };
}

/** REQ-11521: versiones en pt, fr, de e it de la entrada diaria de prueba (misma estructura que la inglesa). */
export function sampleDailyLangs(term = "termino diario de prueba") {
  const como = {
    pt: "Escrito pela equipe editorial com apoio de IA, a partir das fontes públicas indicadas e do catálogo do site.",
    fr: "Rédigé par l'équipe éditoriale avec l'aide de l'IA, à partir des sources publiques citées et du catalogue du site.",
    de: "Von der Redaktion mit Unterstützung von KI verfasst, auf Grundlage der verlinkten öffentlichen Quellen und des Katalogs der Website.",
    it: "Scritto dalla redazione con il supporto dell'IA, a partire dalle fonti pubbliche citate e dal catalogo del sito.",
  };
  return Object.fromEntries((["pt", "fr", "de", "it"] as const).map((l) => [l, sampleDailyEn({ targetTerm: `${l} ${term}`, comoLoSabemos: como[l] })])) as Record<"pt" | "fr" | "de" | "it", ReturnType<typeof sampleDailyEn>>;
}
