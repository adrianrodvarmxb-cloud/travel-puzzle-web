/** REQ-12495: el enlace privado del itinerario y su etiqueta para los correos. */
import { linkSecret } from "@/ops/lib/purpose-key";
import { ITINERARIO_ON, rutaItinerario } from "./link";

export const ETIQUETA_ITINERARIO = { es: "Ver mi itinerario", en: "See my itinerary", pt: "Ver meu roteiro", fr: "Voir mon itinéraire", de: "Meinen Reiseplan ansehen", it: "Vedi il mio itinerario" } as const;

// REQ-12495
export async function urlItinerario(ref: string, env: Record<string, string | undefined>, now: Date): Promise<string | null> {
  const secret = linkSecret(env, "itinerary-link");
  if (!ITINERARIO_ON || !secret) return null;
  return `${(env.SITE_URL ?? "https://travelpuzzle.com.mx").replace(/\/+$/, "")}/${await rutaItinerario(ref, secret, now)}`;
}
