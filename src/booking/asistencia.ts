// REQ-12446: guarda «¿Fuiste?» una sola vez; si no fue, avisa al PO y Mila le escribe.
import { ASISTENCIA_COPY, avisoNoFue, puedeResponder, validarAsistencia, type Respuesta } from "./lib/asistencia";
import { reservaLang } from "./lib/reserva-extras";
import { TOKEN_PATTERN } from "./manage";

export interface ReservaAsistencia { refNumber: string; status: string; eventUtcDate: string | null; tourExternalId: number | null; email: string; firstName: string; purchaseLanguage?: string | null }
export interface AsistenciaDeps {
  ahora: Date;
  reserva(token: string): Promise<ReservaAsistencia | null>;
  duracion(tourExternalId: number | null): Promise<string | null>;
  /** false si ya había respuesta. */
  guardar(ref: string, r: Respuesta): Promise<boolean>;
  cuenta(): Promise<{ noFue: number; total: number }>;
  avisarPO(a: { asunto: string; texto: string }): Promise<unknown>;
  correo(to: string, asunto: string, texto: string, idioma: "es" | "en"): Promise<unknown>;
}

export async function registrarAsistencia(token: string, body: unknown, d: AsistenciaDeps): Promise<"ok" | "already" | "invalid" | "not_due" | "not_found"> {
  const b = TOKEN_PATTERN.test(token) ? await d.reserva(token) : null;
  if (!b) return "not_found";
  const r = validarAsistencia(body);
  if (!r) return "invalid";
  if (!puedeResponder(b, await d.duracion(b.tourExternalId).catch(() => null), d.ahora)) return "not_due";
  if (!(await d.guardar(b.refNumber, r))) return "already";
  if (r.motivo) {
    const t = ASISTENCIA_COPY[reservaLang(b.purchaseLanguage)];
    // La respuesta ya quedó guardada: un aviso caído no se la devuelve como error al viajero.
    const fallas = await Promise.allSettled([
      d.cuenta().then((c) => d.avisarPO(avisoNoFue(b.refNumber, r.motivo!, r.nota, c))),
      d.correo(b.email, t.asunto, t.cuerpo(b.firstName), reservaLang(b.purchaseLanguage) === "es" ? "es" : "en"),
    ]);
    for (const f of fallas) if (f.status === "rejected") console.error(`[asistencia] ${b.refNumber}:`, (f.reason as Error)?.message);
  }
  return "ok";
}
