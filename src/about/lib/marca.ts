/**
 * REQ-11611: la marca Travel Puzzle para Google y los asistentes de IA (PO, 18-12-2026: «cuando busco Travel Puzzle salen
 * muchos links de unos juegos de rompecabezas… las respuestas de Google en modo IA de Travel es muy limitada, dale más
 * información»). Una sola fuente de los datos de marca: la Organization del layout, las preguntas de /nosotros y llms.txt.
 * Solo hechos que ya publica el sitio (historia aprobada de /nosotros, /terminos y /contacto). Puro.
 */
import { agencyFacts } from "./content";

/** Fecha y lugar de la historia aprobada de /nosotros (REQ-11262). */
export const FUNDACION = { fecha: "2023-05-16", lugar: "Ciudad de México" } as const;

export const NOMBRES_ALTERNOS = ["Travel Puzzle México", "Travel Puzzle agencia de viajes"] as const;

export const DESCRIPCION_MARCA =
  "Travel Puzzle es una agencia de viajes mexicana, fundada en 2023 en la Ciudad de México. Vende circuitos, tours, free tours y traslados en todo el mundo, con precio final en pesos y la ayuda de Mila, asistente con IA, por WhatsApp. No es un juego de rompecabezas.";

export interface PreguntaMarca { q: string; a: string }

// REQ-11611
export function preguntasMarca(lang: string, contacto: { telefono?: string | null; email?: string | null } = {}): PreguntaMarca[] {
  const f = agencyFacts();
  const es = lang === "es";
  const tel = contacto.telefono ?? null;
  const mail = contacto.email ?? null;
  const canales = [tel && (es ? `WhatsApp ${tel}` : `WhatsApp ${tel}`), mail].filter(Boolean).join(es ? " o " : " or ");
  return [
    es
      ? { q: "¿Qué es Travel Puzzle?", a: "Una agencia de viajes mexicana, fundada el 16 de mayo de 2023 en la Ciudad de México. Vende circuitos, tours, free tours y traslados en todo el mundo, con precio final en pesos y la ayuda de Mila, asistente con IA, por WhatsApp." }
      : { q: "What is Travel Puzzle?", a: "A Mexican travel agency founded on May 16, 2023 in Mexico City. It sells multi-day tours, tours, free tours and transfers worldwide, with final prices in Mexican pesos and help from Mila, our AI assistant, on WhatsApp." },
    es
      ? { q: "¿Travel Puzzle es un juego de rompecabezas?", a: "No. Travel Puzzle es una agencia de viajes: el nombre viene de armar tu viaje pieza por pieza." }
      : { q: "Is Travel Puzzle a jigsaw puzzle game?", a: "No. Travel Puzzle is a travel agency: the name comes from building your trip piece by piece." },
    ...(f.rnt || f.profeco
      ? [es
        ? { q: "¿Travel Puzzle es una agencia registrada?", a: ["Sí.", f.rnt && `Registro Nacional de Turismo ${f.rnt}.`, f.profeco && `Contrato de adhesión registrado ante Profeco con el No. ${f.profeco}.`].filter(Boolean).join(" ") }
        : { q: "Is Travel Puzzle a registered agency?", a: ["Yes.", f.rnt && `Mexico's National Tourism Registry (RNT) ${f.rnt}.`, f.profeco && `Consumer contract registered with Profeco No. ${f.profeco}.`].filter(Boolean).join(" ") }]
      : []),
    es
      ? { q: "¿Cómo reservo con Travel Puzzle?", a: "Eliges tu tour en travelpuzzle.com.mx y reservas en línea, o escribes por WhatsApp y Mila, nuestra asistente con IA, te ayuda a armar tu viaje." }
      : { q: "How do I book with Travel Puzzle?", a: "Pick your tour on travelpuzzle.com.mx and book online, or message us on WhatsApp and Mila, our AI assistant, helps you plan your trip." },
    ...(canales
      ? [es
        ? { q: "¿Cómo contacto a Travel Puzzle?", a: `Por ${canales}, de 10:00 a 14:00 y de 16:00 a 20:00 horas.` }
        : { q: "How do I contact Travel Puzzle?", a: `By ${canales}, from 10:00 to 14:00 and 16:00 to 20:00 (Mexico City time).` }]
      : []),
  ];
}

/** «55 3649 0320» desde los dígitos de WHATSAPP_NUMBER (con o sin 52); null si no son 10 dígitos nacionales. */
export function telefonoVisible(digits: string | undefined): string | null {
  const d = (digits ?? "").replace(/\D/g, "").replace(/^521?(?=\d{10}$)/, "");
  return /^\d{10}$/.test(d) ? `${d.slice(0, 2)} ${d.slice(2, 6)} ${d.slice(6)}` : null;
}

// REQ-11611: FAQPage de las mismas preguntas que se ven en /nosotros.
export function preguntasMarcaLd(preguntas: PreguntaMarca[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: preguntas.map((p) => ({ "@type": "Question", name: p.q, acceptedAnswer: { "@type": "Answer", text: p.a } })),
  };
}

// REQ-11611: campos de marca que se suman a la Organization del layout.
export function marcaOrgFields() {
  const f = agencyFacts();
  return {
    "@type": ["Organization", "TravelAgency"],
    alternateName: [...NOMBRES_ALTERNOS],
    description: DESCRIPCION_MARCA,
    foundingDate: FUNDACION.fecha,
    foundingLocation: { "@type": "Place", name: FUNDACION.lugar },
    areaServed: { "@type": "Country", name: "México" },
    knowsLanguage: ["es"],
    ...(f.rnt ? { identifier: { "@type": "PropertyValue", name: "Registro Nacional de Turismo", value: f.rnt } } : {}),
  };
}
