/**
 * REQ-11052: si `GET /cities/{país}` falla, la ciudad se crea con «Ciudad {id}» para no romper la llave del tour.
 * Antes nunca se volvía a pedir (quedaba ese nombre en las URLs); ahora una ciudad de relleno no cuenta como existente
 * y se repide en cada sync hasta tener su nombre real.
 */
export const nombreDeRelleno = (id: number) => `Ciudad ${id}`;

// REQ-11052
export function esCiudadDeRelleno(id: number, translations: unknown): boolean {
  if (!translations || typeof translations !== "object") return true;
  const valores = Object.values(translations as Record<string, unknown>).filter((v) => typeof v === "string" && v.trim());
  return valores.length === 0 || valores.every((v) => v === nombreDeRelleno(id));
}
