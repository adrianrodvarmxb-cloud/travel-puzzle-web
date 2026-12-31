// REQ-12447: anota «sí voy» y le pasa al guía «voy tarde» o «no encuentro el punto», una vez cada uno.
import { AVISOS, MENSAJE_GUIA, puedeConfirmar, type Aviso } from "./lib/voy";
import { TOKEN_PATTERN } from "./manage";

export interface VoyDeps {
  ahora: Date;
  reserva(token: string): Promise<{ refNumber: string; status: string; eventUtcDate: string | null; tourExternalId: number | null } | null>;
  duracion(tourExternalId: number | null): Promise<string | null>;
  marcas(ref: string): Promise<Set<string>>;
  marcar(ref: string, kind: string): Promise<void>;
  enviarGuia(ref: string, texto: string): Promise<unknown>;
}

export async function registrarVoy(token: string, body: unknown, d: VoyDeps): Promise<"ok" | "already" | "invalid" | "not_due" | "not_found"> {
  const b = TOKEN_PATTERN.test(token) ? await d.reserva(token) : null;
  if (!b) return "not_found";
  const aviso = (body as { aviso?: unknown } | null)?.aviso as Aviso;
  if (!AVISOS.includes(aviso)) return "invalid";
  if (!puedeConfirmar(b, await d.duracion(b.tourExternalId).catch(() => null), d.ahora)) return "not_due";
  const kind = `voy:${aviso}`;
  if ((await d.marcas(b.refNumber)).has(kind)) return "already";
  if (aviso !== "si") await d.enviarGuia(b.refNumber, MENSAJE_GUIA[aviso]);
  await d.marcar(b.refNumber, kind);
  return "ok";
}
