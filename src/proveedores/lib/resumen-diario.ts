// Puro · REQ-10670 / REQ-10677: resumen diario de Mila para el PO (WhatsApp por el número de Travel Puzzle y correo).
// PO 13-12-2026: «A pero que tambien se envie por whatssapp». Formato Growth Circle, 5 bloques; un bloque vacío no sale.

export interface DatosResumenDiario {
  fecha: string;
  respondieron: { proveedor: string; resumen: string }[];
  decisiones: { codigo: string; proveedor: string; asunto: string }[];
  ventas: { pagados: number; mxn: number; retenidos: number; cancelados: number };
  reservas: { nuevas: number; confirmadas: number };
  incidencias: string[];
  hoy: string[];
}

const MAX = 3800; // WhatsApp admite 4096; se deja margen
const MAX_DECISIONES = 5;
const pesos = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });
const linea = (t: string, n = 110) => { const x = t.replace(/\s+/g, " ").trim(); return x.length > n ? `${x.slice(0, n - 1)}…` : x; };

// REQ-10670: lunes a sábado, 8:00 de México (el cron corre cada hora).
export function esHoraResumenDiario(iso: string): boolean {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: "America/Mexico_City", weekday: "short", hour: "2-digit", hourCycle: "h23" });
  const p = Object.fromEntries(f.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return p.weekday !== "Sun" && Number(p.hour) === 8;
}

// REQ-10677
export function textoResumenDiario(d: DatosResumenDiario): string {
  const bloques: string[] = [`*Resumen diario de Mila · Travel Puzzle · ${d.fecha}*`];
  if (d.respondieron.length) bloques.push(["*1. Proveedores que escribieron*", ...d.respondieron.slice(0, 10).map((m) => `• ${m.proveedor}: ${linea(m.resumen)}`)].join("\n"));
  if (d.decisiones.length) {
    const ls = d.decisiones.slice(0, MAX_DECISIONES).map((x) => `• ${x.proveedor}: ${linea(x.asunto, 90)} → responde «sí ${x.codigo}» o «no ${x.codigo}»`);
    if (d.decisiones.length > MAX_DECISIONES) ls.push(`• …y ${d.decisiones.length - MAX_DECISIONES} más en el panel`);
    bloques.push(["*2. Tus decisiones*", ...ls].join("\n"));
  }
  bloques.push([
    "*3. Ventas y reservas (ayer)*",
    `• Cobros pagados: ${d.ventas.pagados} (${pesos.format(d.ventas.mxn)})`,
    `• Retenidos: ${d.ventas.retenidos} · Cancelados: ${d.ventas.cancelados}`,
    `• Reservas nuevas: ${d.reservas.nuevas} · Confirmadas: ${d.reservas.confirmadas}`,
  ].join("\n"));
  if (d.incidencias.length) bloques.push(["*4. Incidencias*", ...d.incidencias.slice(0, 8).map((x) => `• ${linea(x)}`)].join("\n"));
  if (d.hoy.length) bloques.push(["*5. Hoy sale*", ...d.hoy.slice(0, 10).map((x) => `• ${linea(x)}`)].join("\n"));
  const t = bloques.join("\n\n");
  return t.length > MAX ? `${t.slice(0, MAX - 40)}\n\n(…el resto en el panel)` : t;
}
