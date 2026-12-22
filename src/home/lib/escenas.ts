import type { CountryNode } from "@/destinations/lib/catalog";

/** REQ-11806: lo que se ve en el video de la portada, en orden (mismo montaje que public/home/video/CREDITOS.md). */
interface Escena {
  /** Nombres o slugs con los que la ciudad puede estar en el catálogo. */
  aliases: string[];
  ciudad: Record<string, string>;
  lugar: Record<string, string>;
}

const t = (es: string, en: string, pt: string, de: string, fr: string, it: string) => ({ es, en, pt, de, fr, it });

export const ESCENAS: Escena[] = [
  { aliases: ["singapur", "singapore"], ciudad: t("Singapur", "Singapore", "Singapura", "Singapur", "Singapour", "Singapore"), lugar: t("Marina Bay, Singapur", "Marina Bay, Singapore", "Marina Bay, Singapura", "Marina Bay, Singapur", "Marina Bay, Singapour", "Marina Bay, Singapore") },
  { aliases: ["tokio", "tokyo"], ciudad: t("Tokio", "Tokyo", "Tóquio", "Tokio", "Tokyo", "Tokyo"), lugar: t("Torre de Tokio, Japón", "Tokyo Tower, Japan", "Torre de Tóquio, Japão", "Tokyo Tower, Japan", "Tour de Tokyo, Japon", "Torre di Tokyo, Giappone") },
  { aliases: ["el cairo", "cairo", "guiza", "giza"], ciudad: t("El Cairo", "Cairo", "Cairo", "Kairo", "Le Caire", "Il Cairo"), lugar: t("Pirámides de Guiza, Egipto", "Pyramids of Giza, Egypt", "Pirâmides de Gizé, Egito", "Pyramiden von Gizeh", "Pyramides de Gizeh, Égypte", "Piramidi di Giza, Egitto") },
  { aliases: ["dubai"], ciudad: t("Dubái", "Dubai", "Dubai", "Dubai", "Dubaï", "Dubai"), lugar: t("Burj Khalifa, Dubái", "Burj Khalifa, Dubai", "Burj Khalifa, Dubai", "Burj Khalifa, Dubai", "Burj Khalifa, Dubaï", "Burj Khalifa, Dubai") },
  { aliases: ["estambul", "istanbul"], ciudad: t("Estambul", "Istanbul", "Istambul", "Istanbul", "Istanbul", "Istanbul"), lugar: t("Bósforo, Estambul", "Bosphorus, Istanbul", "Bósforo, Istambul", "Bosporus, Istanbul", "Bosphore, Istanbul", "Bosforo, Istanbul") },
  { aliases: ["cusco", "cuzco", "machu picchu", "aguas calientes"], ciudad: t("Cusco", "Cusco", "Cusco", "Cusco", "Cusco", "Cusco"), lugar: t("Machu Picchu, Perú", "Machu Picchu, Peru", "Machu Picchu, Peru", "Machu Picchu, Peru", "Machu Picchu, Pérou", "Machu Picchu, Perù") },
  { aliases: ["cancun"], ciudad: t("Cancún", "Cancun", "Cancún", "Cancún", "Cancún", "Cancún"), lugar: t("Cancún, México", "Cancun, Mexico", "Cancún, México", "Cancún, Mexiko", "Cancún, Mexique", "Cancún, Messico") },
  { aliases: ["el calafate", "calafate"], ciudad: t("El Calafate", "El Calafate", "El Calafate", "El Calafate", "El Calafate", "El Calafate"), lugar: t("Glaciar Perito Moreno, Argentina", "Perito Moreno Glacier, Argentina", "Glaciar Perito Moreno, Argentina", "Perito-Moreno-Gletscher", "Glacier Perito Moreno, Argentine", "Ghiacciaio Perito Moreno") },
  { aliases: ["roma", "rome"], ciudad: t("Roma", "Rome", "Roma", "Rom", "Rome", "Roma"), lugar: t("Coliseo, Roma", "Colosseum, Rome", "Coliseu, Roma", "Kolosseum, Rom", "Colisée, Rome", "Colosseo, Roma") },
  { aliases: ["pekin", "beijing"], ciudad: t("Pekín", "Beijing", "Pequim", "Peking", "Pékin", "Pechino"), lugar: t("Muralla China, Pekín", "Great Wall, Beijing", "Muralha da China, Pequim", "Chinesische Mauer, Peking", "Grande Muraille, Pékin", "Grande Muraglia, Pechino") },
  { aliases: ["puerto iguazu", "foz do iguacu", "foz de iguazu"], ciudad: t("Puerto Iguazú", "Puerto Iguazu", "Foz do Iguaçu", "Puerto Iguazú", "Puerto Iguazú", "Puerto Iguazú"), lugar: t("Cataratas de Iguazú", "Iguazu Falls", "Cataratas do Iguaçu", "Iguazú-Wasserfälle", "Chutes d'Iguazú", "Cascate dell'Iguazú") },
  { aliases: ["paris"], ciudad: t("París", "Paris", "Paris", "Paris", "Paris", "Parigi"), lugar: t("Torre Eiffel, París", "Eiffel Tower, Paris", "Torre Eiffel, Paris", "Eiffelturm, Paris", "Tour Eiffel, Paris", "Torre Eiffel, Parigi") },
];

/** UX-04: el botón dice qué pasa al tocarlo. */
export const VER: Record<string, string> = t("Ver", "See", "Ver", "Ansehen:", "Voir", "Vedi");

/** Cada clip ocupa 3 s y funde 0.5 s con el siguiente: el nombre cambia a media transición. */
export const escenaEn = (segundos: number) => Math.min(ESCENAS.length - 1, Math.floor(Math.max(0, segundos - 0.25) / 3));

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/-/g, " ").toLowerCase().trim();

/** REQ-11806: a dónde lleva cada escena: la página de su ciudad y, si no está en el árbol, su búsqueda en /tours. */
export function escenaHrefs(tree: CountryNode[] | null, lang: string): string[] {
  const cities = (tree ?? []).flatMap((c) => c.cities);
  return ESCENAS.map((e) => {
    const city = cities.find((c) => e.aliases.includes(norm(c.slug)) || e.aliases.includes(norm(c.name)));
    return city?.href ?? `/tours?search=${encodeURIComponent(e.ciudad[lang] ?? e.ciudad.en)}`;
  });
}
