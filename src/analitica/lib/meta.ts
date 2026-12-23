import { z } from "zod";
import { splitLocale } from "@/i18n/lib/path";
import { leerConsentimiento } from "@/legal/lib/consentimiento";
import { HOSTS_PRODUCCION } from "./decision";

/** REQ-11952: conjunto de datos «Travel Puzzle» de Meta. Es público (va en la página de quien usa el píxel). */
export const META_DATASET_ID = "1102289648404166";

/**
 * REQ-11953: día desde el que la política de cookies nombra a Meta (AAAA-MM-DD). En null todo queda apagado: quien
 * aceptó antes solo aceptó analítica, así que además hace falta un «Aceptar» de ese día o posterior.
 */
export const META_CONSENTIMIENTO_DESDE: string | null = null;

// REQ-11952
export function debeMedirMeta(d: { host: string; raw: string | null; desde: string | null }): boolean {
  if (!d.desde || !HOSTS_PRODUCCION.includes(d.host.toLowerCase())) return false;
  return leerConsentimiento(d.raw) === "aceptadas" && (d.raw!.split(":")[1] ?? "") >= d.desde;
}

/** Páginas con datos del cliente en pantalla o en la dirección: ahí no se manda nada. */
const PRIVADAS = new Set(["reserva", "mi-cuenta", "admin", "baja", "login", "signup"]);

// REQ-11952
export function rutaMedible(path: string): boolean {
  return !PRIVADAS.has(splitLocale(path).rest.split(/[?#]/)[0].split("/")[1] ?? "");
}

export const eventoMetaSchema = z.object({
  nombre: z.enum(["PageView", "Contact"]),
  id: z.string().uuid(),
  url: z.string().max(2000).url().refine((u) => HOSTS_PRODUCCION.includes(new URL(u).hostname)),
  consentimiento: z.string().max(40),
});
export type EventoMeta = z.infer<typeof eventoMetaSchema>;

// REQ-11952: cuerpo de la API de conversiones. La URL va sin parámetros ni ancla.
export function cuerpoCapi(e: EventoMeta, v: { ip?: string; ua?: string; fbp?: string; fbc?: string }, ahoraMs: number) {
  const { origin, pathname } = new URL(e.url);
  const user_data = Object.fromEntries(
    Object.entries({ client_ip_address: v.ip, client_user_agent: v.ua, fbp: v.fbp, fbc: v.fbc }).filter(([, x]) => x),
  );
  return {
    data: [{ event_name: e.nombre, event_id: e.id, event_time: Math.floor(ahoraMs / 1000), action_source: "website", event_source_url: origin + pathname, user_data }],
  };
}
