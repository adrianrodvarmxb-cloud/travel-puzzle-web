/**
 * Autores del blog. Solo datos confirmados: el nombre de Claudia sale del texto vigente de /terminos.
 * Cargo, biografía, foto y perfiles quedan en null hasta que el PO los confirme (plan del blog, §7).
 * REQ-971, REQ-979: el agente diario firma como «Equipo editorial de Travel Puzzle» (Organization), sin persona inventada.
 */
import { agencyFacts } from "@/about/lib/content";

export interface Author {
  id: "claudia" | "adrian" | "editorial";
  kind: "Person" | "Organization";
  name: string;
  jobTitle: string | null;
  bio: string | null;
  photo: string | null;
  sameAs: string[];
}

export const AUTHORS: Record<Author["id"], Author> = {
  claudia: {
    id: "claudia",
    kind: "Person",
    name: agencyFacts().holder ?? "Claudia Leticia Rodríguez Laveaga",
    // REQ-11508: cargo, biografía y foto del texto aprobado de /nosotros (REQ-11262, OK del PO 11 y 12-12-2026).
    jobTitle: "CEO & Founder",
    bio: "Socia fundadora y directora de Travel Puzzle. Viaja desde los 22 años; egresada del Tecnológico de Monterrey en Ciencias de la Comunicación, con su primer sueldo cumplió su meta de conocer Europa y hoy ha visitado más de 40 países. Por años armó sus propios itinerarios de vuelos, hoteles, tours y trenes, y en 2023 fundó Travel Puzzle en la Ciudad de México.",
    photo: "/nosotros/claudia-rodriguez.jpg",
    sameAs: [], // [PO: LinkedIn u otros perfiles, si se publican]
  },
  adrian: {
    id: "adrian",
    kind: "Person",
    name: "Adrián Rodvar",
    // REQ-11508: cargo, biografía y foto del texto aprobado de /nosotros.
    jobTitle: "Co-Founder & Growth Marketing Director", // REQ-11841: el cargo aprobado de /nosotros
    bio: "Socio fundador de Travel Puzzle, a cargo del crecimiento y el marketing digital. Se sumó en 2023, veinte días después de que Claudia Rodríguez fundara la empresa en la Ciudad de México.",
    photo: "/nosotros/adrian-rodvar.jpg",
    sameAs: ["https://www.linkedin.com/in/adrianrodvar/"], // REQ-11841
  },
  editorial: {
    id: "editorial",
    kind: "Organization",
    name: "Equipo editorial de Travel Puzzle",
    jobTitle: null,
    bio: null,
    photo: null,
    sameAs: [],
  },
};

/** REQ-1410: quién firma según la categoría. Viajes = Claudia (destinos, guías, visas); marketing, crecimiento y estrategia = Adrián. */
export const AUTOR_POR_CATEGORIA = { viajes: "claudia", marketing: "adrian" } as const;
