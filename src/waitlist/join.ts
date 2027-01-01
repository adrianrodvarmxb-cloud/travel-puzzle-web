// I/O · REQ-11408 (REQ-11165, PR 3 de 4): anotar a un cliente en la lista de espera de una fecha agotada.
// Revisa en vivo con el proveedor que de verdad no haya lugar para su grupo (si hay, no lo anota: que reserve).
// Todo llega por parámetro (DIP): repo, lugares en vivo, título del tour, reloj e id.
// Al anotarse no sale ningún correo (el primer correo es el aviso de lugar libre del PR 4, tras la misma bandera).
import { canJoin } from "./lib/queue";
import { parseSignup, seatsForGroup } from "./lib/signup";
import type { WaitlistRepo } from "./repo";

// REQ-11673: título de respaldo en el idioma del cliente.
const TU_TOUR = { es: "Tu tour", en: "Your tour", pt: "Seu tour", fr: "Votre visite", de: "Deine Tour", it: "Il tuo tour" } as const;

export interface JoinDeps {
  repo: Pick<WaitlistRepo, "insert">;
  /** Evento de FREETOUR en vivo; null si no existe. */
  event(id: string): Promise<{ isAvailable: boolean; availableAdultPlaces: number; availableChildrenPlaces: number } | null>;
  /** Título del tour en nuestro catálogo (Tour.id); null si no se conoce. */
  title(tourId: string | null | undefined): Promise<string | null>;
  now: Date;
  id(): string;
  /** REQ-12262: tope de anotaciones por correo (y número, REQ-12267), antes de preguntarle al proveedor. */
  permitir?(clave: string): Promise<boolean>;
}

export type JoinResult =
  | { ok: true; status: "created" | "duplicate" }
  | { ok: false; status: 400 | 404 | 409; code: "invalid" | "whatsapp" | "not_found" | "has_seats" | "closed" };

// REQ-11408
export async function joinWaitlist(raw: unknown, d: JoinDeps): Promise<JoinResult> {
  const p = parseSignup(raw);
  if (!p.ok) return { ok: false, status: 400, code: p.error };
  const s = p.data;
  if (s.sitio) return { ok: true, status: "created" }; // honeypot: no se guarda y no se le dice al bot
  if (d.permitir && !(await d.permitir(s.email))) return { ok: false, status: 409, code: "closed" }; // REQ-12262
  // REQ-12267 (F79): el número no está verificado; también tiene tope para que no se le escriba sin fin a un tercero.
  if (d.permitir && s.whatsappNorm && !(await d.permitir(`wa:${s.whatsappNorm}`))) return { ok: false, status: 409, code: "closed" };
  const ev = await d.event(s.producto);
  if (!ev) return { ok: false, status: 404, code: "not_found" };
  const seatsLeft = seatsForGroup(ev, s.adultos, s.menores);
  if (seatsLeft > 0) return { ok: false, status: 409, code: "has_seats" };
  if (!canJoin({ seatsLeft, date: s.fecha, now: d.now })) return { ok: false, status: 409, code: "closed" };
  const titulo = (await d.title(s.tour).catch(() => null)) ?? TU_TOUR[s.idioma];
  // REQ-12490 (F59): la respuesta es la misma si el correo ya estaba, para que no se pueda averiguar.
  await d.repo.insert({
    id: d.id(), proveedor: "freetour", producto: s.producto, fecha: s.fecha, hora: s.hora ?? null, titulo, idioma: s.idioma,
    adultos: s.adultos, menores: s.menores, nombre: s.nombre, email: s.email, whatsapp: s.whatsappNorm,
    extra: { tour: s.tour ?? null, lenguaTour: s.lenguaTour ?? null }, now: d.now.toISOString(),
  });
  return { ok: true, status: "created" };
}
