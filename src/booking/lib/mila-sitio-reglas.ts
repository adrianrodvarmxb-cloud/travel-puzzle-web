/**
 * REQ-12512, REQ-12513 · Mila en todo el sitio: dónde sale su botón y cuándo ofrece ayuda (PO, 1-1-2027, «Chat y ayuda
 * discreta»). Puro y sin dependencias pesadas: lo usa el navegador. El chat nunca se abre solo (UX-40).
 */
import { fichaUnicaMode, isPreviewHost, type FichaUnicaMode } from "@/ficha/lib/flags";

/** `MILA_SITIO_ON` (dentro de FLAGS), y solo con la ventana de Mila (`MILA_CHAT_WEB_ON`) encendida. */
// REQ-12512
export function milaSitioModo(env: Record<string, string | undefined>): FichaUnicaMode {
  const a = fichaUnicaMode(env.MILA_CHAT_WEB_ON), b = fichaUnicaMode(env.MILA_SITIO_ON);
  if (a === "false" || b === "false") return "false";
  return a === "true" && b === "true" ? "true" : "preview";
}
// REQ-12512
export const milaSitioVisible = (m: FichaUnicaMode, host: string | null | undefined): boolean => m === "true" || (m === "preview" && isPreviewHost(host));

const bajo = (ruta: string, bases: string[]) => bases.some((b) => ruta === b || ruta.startsWith(`${b}/`));
/** Compra y reserva ya traen su propia Mila; lo privado y el acceso no llevan chat. */
const SIN_MILA = ["/reservar", "/reserva", "/viajes/gracias", "/itinerario", "/admin", "/encuesta", "/baja", "/login", "/register", "/forgot-password", "/reset-password"];
/** Con formulario o pago: Mila está, pero no ofrece nada (UX-12). */
const SIN_AVISO = ["/contacto", "/lista-de-espera", "/arma-tu-viaje", "/mi-cuenta", "/privacidad", "/terminos", "/cookies", "/contrato-de-adhesion"];
// REQ-12512
export const rutaConMila = (ruta: string): boolean => !bajo(ruta, SIN_MILA);
// REQ-12513
export const rutaConAviso = (ruta: string): boolean => rutaConMila(ruta) && !bajo(ruta, SIN_AVISO);

/** Números propuestos (REQ-12514): ninguna guía los fija. */
export const SEGUNDOS_SIN_ACTIVIDAD = 45;
export const VUELTAS = 3;

/** Regresos a una página ya vista dentro de la misma sección que la actual. */
// REQ-12513
export function idasYVueltas(recorrido: string[]): number {
  const seccion = (r: string) => r.split("/")[1] ?? "";
  const actual = seccion(recorrido.at(-1) ?? "");
  return recorrido.filter((r, i) => seccion(r) === actual && recorrido[i - 1] !== r && recorrido.indexOf(r) < i).length;
}

export const AVISO: Record<string, { ofrece: string; cerrar: string; boton: string }> = {
  es: { ofrece: "¿Te ayudo a elegir?", cerrar: "Cerrar aviso", boton: "Preguntarle a Mila, asistente con IA" },
  en: { ofrece: "Need help choosing?", cerrar: "Dismiss", boton: "Ask Mila, AI assistant" },
  pt: { ofrece: "Quer ajuda para escolher?", cerrar: "Fechar aviso", boton: "Perguntar à Mila, assistente com IA" },
  fr: { ofrece: "Besoin d'aide pour choisir ?", cerrar: "Fermer", boton: "Demander à Mila, assistante IA" },
  de: { ofrece: "Hilfe bei der Auswahl?", cerrar: "Hinweis schließen", boton: "Mila fragen, KI-Assistentin" },
  it: { ofrece: "Ti aiuto a scegliere?", cerrar: "Chiudi avviso", boton: "Chiedi a Mila, assistente con IA" },
};
