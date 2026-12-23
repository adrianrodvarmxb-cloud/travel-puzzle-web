// Puro · REQ-10670 / REQ-10677: resumen diario de Mila para el PO (WhatsApp por el número de Travel Puzzle y correo).
// PO 13-12-2026: «A pero que tambien se envie por whatssapp». Formato Growth Circle, 5 bloques; un bloque vacío no sale.
// PO 17-12-2026: cada pendiente lleva el nombre de su responsable y el resumen cierra con los responsables por área.
import { lineaResponsables, responsableDe, type Area } from "./responsables";

export type Pendiente = string | { texto: string; area: Area };

export interface DatosResumenDiario {
  fecha: string;
  respondieron: { proveedor: string; resumen: string }[];
  decisiones: { codigo: string; proveedor: string; asunto: string }[];
  ventas: { pagados: number; mxn: number; retenidos: number; cancelados: number };
  reservas: { nuevas: number; confirmadas: number };
  incidencias: Pendiente[];
  hoy: Pendiente[];
}

const MAX = 3800; // WhatsApp admite 4096; se deja margen
const MAX_DECISIONES = 5;
const pesos = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });
// REQ-10677: «Amatista · texto» cuando el pendiente trae su área.
const conResponsable = (p: Pendiente) => (typeof p === "string" ? p : `${responsableDe(p.area)} · ${p.texto}`);
const linea = (t: string, n = 110) => { const x = t.replace(/\s+/g, " ").trim(); return x.length > n ? `${x.slice(0, n - 1)}…` : x; };

// REQ-10670: todos los días, 8:00 de México (el cron corre cada hora).
export function esHoraResumenDiario(iso: string): boolean {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: "America/Mexico_City", hour: "2-digit", hourCycle: "h23" });
  const p = Object.fromEntries(f.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return Number(p.hour) === 8; // PO 17-12: 8:00 CDMX todos los días
}

// REQ-10670 (18-12-2026: no llegó a las 8:00). La revisión de proveedores de la hora en punto puede agotar el tiempo del
// cron antes de llegar al resumen; por eso el resumen tiene su propio turno, solo, a las 8:05 CDMX (minuto 5).
export function tocaResumenDiarioCron(now: Date): boolean {
  return now.getUTCMinutes() === 5 && esHoraResumenDiario(now.toISOString());
}

// REQ-10670: la llamada aislada del cron a /api/cron/proveedores lleva ?etapa=resumen-diario.
export const ETAPA_RESUMEN_DIARIO = "resumen-diario";
export function esLlamadaResumenDiario(url: string): boolean {
  return new URL(url).searchParams.get("etapa") === ETAPA_RESUMEN_DIARIO;
}

// REQ-10677
export function textoResumenDiario(d: DatosResumenDiario): string {
  const bloques: string[] = [`*Resumen diario de Mila · Travel Puzzle · ${d.fecha}*`];
  if (d.respondieron.length) bloques.push(["*Proveedores que escribieron*", ...d.respondieron.slice(0, 10).map((m) => `• ${m.proveedor}: ${linea(m.resumen)}`)].join("\n"));
  if (d.decisiones.length) {
    const ls = d.decisiones.slice(0, MAX_DECISIONES).map((x) => `• ${x.proveedor}: ${linea(x.asunto, 90)} → responde «sí ${x.codigo}» o «no ${x.codigo}»`);
    if (d.decisiones.length > MAX_DECISIONES) ls.push(`• …y ${d.decisiones.length - MAX_DECISIONES} más en el panel`);
    bloques.push(["*Tus decisiones*", ...ls].join("\n"));
  }
  bloques.push([
    "*Ventas y reservas (ayer)*",
    `• Cobros pagados: ${d.ventas.pagados} (${pesos.format(d.ventas.mxn)})`,
    `• Retenidos: ${d.ventas.retenidos} · Cancelados: ${d.ventas.cancelados}`,
    `• Reservas nuevas: ${d.reservas.nuevas} · Confirmadas: ${d.reservas.confirmadas}`,
  ].join("\n"));
  if (d.incidencias.length) bloques.push(["*Incidencias*", ...d.incidencias.slice(0, 8).map((x) => `• ${linea(conResponsable(x))}`)].join("\n"));
  if (d.hoy.length) bloques.push(["*Toca dar seguimiento (no sale sin tu OK)*", ...d.hoy.slice(0, 10).map((x) => `• ${linea(conResponsable(x))}`)].join("\n"));
  const cierre = `*Responsables*\n${lineaResponsables()}`; // REQ-10677: siempre sale, aunque se recorte lo de arriba
  const t = bloques.join("\n\n");
  const max = MAX - cierre.length - 2;
  const cuerpo = t.length > max ? `${t.slice(0, max - 40)}\n\n(…el resto en el panel)` : t;
  return `${cuerpo}\n\n${cierre}`;
}
