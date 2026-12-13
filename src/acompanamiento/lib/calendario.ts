/**
 * REQ-11358 (frente #1206; auditoría con API, hallazgo 5 y Big Bus «sin .ics»): «Agregar a mi calendario» para las
 * reservas con API (voucher de Tangol, boleto de Big Bus), reutilizando `buildIcs` y `calendarLinks` de FREETOUR.
 * Con zona conocida la hora va en UTC; sin zona, la hora local va «flotante»; sin hora (Big Bus), día completo.
 * Puro: el reloj (`now`) entra por parámetro.
 */
import { buildIcs, icsAttachment } from "@/notifications/lib/ics";
import { calendarLinks } from "@/notifications/lib/booking-email";
import { inicioLocal, inicioUtc } from "./zona";

export interface EventoViaje {
  ref: string;
  titulo: string;
  /** AAAA-MM-DD (fecha local del destino). */
  fecha: string;
  /** HH:MM local; null o vacío = día completo. */
  hora: string | null;
  duracionMin: number | null;
  /** Zona IANA del destino; null = hora flotante. */
  zona: string | null;
  lugar: string | null;
  descripcion: string;
  url?: string | null;
  organizador: string;
  email: string;
  nombre: string;
  now: number;
}

export interface CalendarioViaje {
  adjunto: { filename: string; content: string; contentType: string } | null;
  enlaces: { google: string; outlook: string } | null;
}

const dia = (fecha: string) => /^\d{4}-\d{2}-\d{2}$/.test(fecha.trim());

// REQ-11358
export function calendarioDeViaje(e: EventoViaje): CalendarioViaje {
  const utc = inicioUtc(e.fecha, e.hora, e.zona);
  const local = inicioLocal(e.fecha, e.hora);
  const allDay = !local && dia(e.fecha) ? e.fecha.trim() : null;
  const dur = e.duracionMin && e.duracionMin > 0 ? e.duracionMin : 120;
  const ics = utc || local || allDay
    ? buildIcs({
        method: "REQUEST", refNumber: e.ref, startUtc: utc ?? "", ...(utc ? {} : local ? { startLocal: local } : { allDay }),
        durationMinutes: dur, title: e.titulo, location: e.lugar, description: e.descripcion, url: e.url ?? null,
        organizerEmail: e.organizador, attendeeEmail: e.email, attendeeName: e.nombre, now: e.now,
      })
    : null;
  const enlaces = local
    ? calendarLinks({ title: e.titulo, eventDate: local, eventUtcDate: utc, duration: `${Math.floor(dur / 60)}:${String(dur % 60).padStart(2, "0")}`, location: e.lugar, details: e.descripcion })
    : allDay
      ? diaCompleto(e.titulo, allDay, e.lugar, e.descripcion)
      : null;
  return { adjunto: ics ? icsAttachment(ics, "REQUEST") : null, enlaces };
}

/** Enlaces de día completo (Google: fechas AAAAMMDD; Outlook: allday=true). */
function diaCompleto(title: string, fecha: string, lugar: string | null, details: string) {
  const [y, m, d] = fecha.split("-").map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
  const g = new URLSearchParams({ action: "TEMPLATE", text: title, dates: `${fecha.replace(/-/g, "")}/${next.replace(/-/g, "")}`, details, ...(lugar ? { location: lugar } : {}) });
  const o = new URLSearchParams({ path: "/calendar/action/compose", rru: "addevent", subject: title, startdt: fecha, enddt: next, allday: "true", body: details, ...(lugar ? { location: lugar } : {}) });
  return { google: `https://calendar.google.com/calendar/render?${g.toString()}`, outlook: `https://outlook.live.com/calendar/0/deeplink/compose?${o.toString()}` };
}
