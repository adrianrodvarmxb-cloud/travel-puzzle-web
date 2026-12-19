import { EEAT_PILARES, type ConsejoPilar } from "@/blog/content/eeat";

export { EEAT_PILARES };

// REQ-11508: consejo de experiencia propia del pilar; solo en español (las respuestas se dieron en español). Puro.
export function consejoDelPilar(slug: string, lang: string): ConsejoPilar | null {
  if (lang !== "es") return null;
  return EEAT_PILARES[slug] ?? null;
}
