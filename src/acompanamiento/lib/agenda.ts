/**
 * REQ-11356 · REQ-11359 (frente #1206; auditoría con API, hallazgos 6 y 10): qué correo automático le toca a una
 * reserva con API (Tangol o Big Bus confirmada) o a un viaje bajo solicitud pagado. Mismo criterio que FREETOUR
 * (`dueEmails` de `src/booking/lib/schedule.ts`): recordatorio entre 48 y 24 h antes, «mañana del tour» a las 7:00
 * locales (19:00 de la víspera si sale antes de las 9:00) y reseña 1 h después de terminar, durante 2 días.
 * Diferencias por falta de datos: sin zona del destino no hay «mañana del tour» y la reseña espera 14 h más (el
 * desfase más grande posible); sin hora (Big Bus, viajes de varios días) la reseña sale el día siguiente al fin.
 * Puro.
 */
import { dueEmails, type AutoEmail } from "@/booking/lib/schedule";
import { inicioLocal, inicioUtc } from "./zona";

export interface ViajeAgenda {
  /** REQ-11863: duración en días del viaje (Trip.durationDays), si consta. */
  dias?: number | null;
  /** AAAA-MM-DD local. */
  fecha: string;
  /** AAAA-MM-DD local del último día (viajes de varios días); null = mismo día. */
  fechaFin?: string | null;
  hora: string | null;
  zona: string | null;
  duracionMin: number | null;
  /** Recordatorios solo para reservas confirmadas con el operador (API). La reseña vale para todo viaje pagado. */
  recordatorios: boolean;
}

const H = 3_600_000;
const FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;

const minutos = (d: number | null) => (d && d > 0 ? `${Math.floor(d / 60)}:${String(d % 60).padStart(2, "0")}` : null);

/** Correos que tocan ahora a este viaje (sin mirar si ya se mandaron). */
/** AAAA-MM-DD más `n` días; null si la fecha no se entiende. */
// REQ-11863
export function sumarDias(fecha: string, n: number): string | null {
  const d = FECHA.exec(fecha.trim());
  return d ? new Date(Date.UTC(+d[1], +d[2] - 1, +d[3] + n)).toISOString().slice(0, 10) : null;
}

// REQ-11356 REQ-11359
export function correosDeViaje(v: ViajeAgenda, now: Date): AutoEmail[] {
  // REQ-11863: con duración de varios días y sin fecha fin, la reseña espera al último día; lo demás no cambia.
  if (!v.fechaFin && v.dias && v.dias > 1) {
    const fin = sumarDias(v.fecha, v.dias - 1);
    if (fin) {
      const antes = correosDeViaje({ ...v, dias: null }, now).filter((k) => k !== "review");
      return [...antes, ...correosDeViaje({ ...v, dias: null, fechaFin: fin, recordatorios: false }, now)];
    }
  }
  const local = inicioLocal(v.fecha, v.hora);
  const utc = inicioUtc(v.fecha, v.hora, v.zona);
  const t = now.getTime();
  if (local && utc && !v.fechaFin) {
    const due = dueEmails({ eventDate: local, eventUtcDate: utc }, now, minutos(v.duracionMin));
    return v.recordatorios ? due : due.filter((k) => k === "review");
  }
  const out: AutoEmail[] = [];
  if (local && !v.fechaFin) {
    // Sin zona: se toma la hora local como si fuera UTC (error de pocas horas, dentro de la ventana de 24 h).
    const naive = dueEmails({ eventDate: local, eventUtcDate: local }, new Date(t), minutos(v.duracionMin));
    if (v.recordatorios && naive.includes("reminder48")) out.push("reminder48");
    const tarde = dueEmails({ eventDate: local, eventUtcDate: local }, new Date(t - 14 * H), minutos(v.duracionMin));
    if (tarde.includes("review")) out.push("review");
    return out;
  }
  // Sin hora: día completo (o varios días). Recordatorio desde 48 h antes de las 00:00 del día hasta 24 h antes;
  // reseña el día siguiente al último día, de 15:00 a 15:00 + 48 h (UTC).
  const d = FECHA.exec(v.fecha.trim());
  if (!d) return [];
  const start = Date.UTC(+d[1], +d[2] - 1, +d[3]);
  if (v.recordatorios && !v.fechaFin && t >= start - 48 * H && t < start - 24 * H) out.push("reminder48");
  const f = FECHA.exec((v.fechaFin ?? v.fecha).trim()) ?? d;
  const fin = Date.UTC(+f[1], +f[2] - 1, +f[3]) + 24 * H + 15 * H;
  if (t >= fin && t < fin + 48 * H) out.push("review");
  return out;
}
