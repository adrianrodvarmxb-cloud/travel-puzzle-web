/**
 * REQ-11408 · Lo que el cliente manda al anotarse en la lista de espera (REQ-11165). Zod antes de tocar la base
 * (blindaje 8). Puro: normaliza WhatsApp a solo dígitos con lada (52 por omisión para 10 dígitos de México).
 */
import { z } from "zod";

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Solo dígitos; 10 dígitos = México (52). Fuera de 10 a 15 dígitos, null. */
// REQ-11408
export function normalizeWhatsapp(raw: string | null | undefined): string | null {
  const d = (raw ?? "").replace(/\D/g, "");
  if (!d) return null;
  const full = d.length === 10 ? `52${d}` : d;
  return full.length >= 11 && full.length <= 15 ? full : null;
}

export const zSignup = z.object({
  proveedor: z.literal("freetour"),
  producto: z.string().regex(/^\d{1,12}$/),
  /** Id del tour en nuestro catálogo (Tour.id), para el título del aviso. */
  tour: z.string().regex(/^[A-Za-z0-9_-]{1,40}$/).optional().nullable(),
  fecha: z.string().regex(FECHA),
  hora: z.string().regex(HORA).optional().nullable(),
  lenguaTour: z.string().trim().max(40).optional().nullable(),
  idioma: z.enum(["es", "en", "pt", "fr", "de", "it"]).default("es"), // REQ-11673
  adultos: z.number().int().min(1).max(20),
  menores: z.number().int().min(0).max(20).default(0),
  nombre: z.string().trim().min(2).max(80).regex(/^[^\r\n<>]*$/).refine((n) => !/:\/\/|www\./i.test(n)), // REQ-12262: el nombre abre el correo de aviso
  email: z.string().trim().toLowerCase().email().max(120),
  whatsapp: z.string().max(30).optional().nullable(),
  /** El cliente marcó «Avísame también por WhatsApp». Sin marca, el número no se guarda. */
  aceptaWhatsapp: z.boolean().optional().default(false),
  /** Honeypot: un humano no lo llena. */
  sitio: z.string().max(200).optional().default(""),
});

export type SignupInput = z.output<typeof zSignup>;
export type SignupResult = { ok: true; data: SignupInput & { whatsappNorm: string | null } } | { ok: false; error: "invalid" | "whatsapp" };

// REQ-11408
export function parseSignup(raw: unknown): SignupResult {
  const r = zSignup.safeParse(raw);
  if (!r.success) return { ok: false, error: "invalid" };
  const whatsappNorm = r.data.aceptaWhatsapp ? normalizeWhatsapp(r.data.whatsapp) : null;
  if (r.data.aceptaWhatsapp && !whatsappNorm) return { ok: false, error: "whatsapp" };
  return { ok: true, data: { ...r.data, whatsappNorm } };
}

/** Lugares del evento de FREETOUR para ESTE grupo: si no cabe, para él la fecha está agotada (0). */
// REQ-11408
export function seatsForGroup(ev: { isAvailable: boolean; availableAdultPlaces: number; availableChildrenPlaces: number }, adultos: number, menores: number): number {
  if (!ev.isAvailable) return 0;
  if (adultos > ev.availableAdultPlaces || menores > ev.availableChildrenPlaces) return 0;
  return ev.availableAdultPlaces;
}
