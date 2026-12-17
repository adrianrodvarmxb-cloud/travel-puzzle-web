// Puro · REQ-11319 (plan REQ-11153 §2 y §7 PR 5): en cada cambio de estado de la solicitud (recibida, confirmada,
// rechazada, vencida) el sitio le avisa a Mila (zoefel-mila POST /api/avisos/reserva, REQ-075 de ese repo) para que se lo
// diga al viajero por WhatsApp. Si Mila no puede (fuera de la ventana de 24 h o falla), va el correo equivalente.
// Aquí solo se arma el cuerpo (contrato estricto: un campo extra da 400) y el correo; el envío lo hace ../aviso-cliente.ts.
import { botonMila, esc, renderShell, UI } from "@/notifications/lib/email-layout"; // REQ-11178
import { BRAND as B } from "@/notifications/lib/brand";
import { constanciaContratacion, formatMXN } from "@/payments/lib/email";
import { armarVoucher, type DatosVoucher } from "./voucher";
import { bloqueAlternativas, type AlternativasCorreo } from "@/acompanamiento/lib/alternativas";
import { filaOperador } from "@/booking/lib/operado-en-destino"; // REQ-10794

// REQ-11415 (PO 13-12-2026 «Sí, las 4 plantillas»; zoefel-mila REQ-100): después de la compra también recordatorio del día
// anterior, mañana del tour y reseña. Esos tres no tienen correo aquí: su correo es el del acompañamiento (REQ-11356, REQ-11359).
export type EstadoPostcompra = "recordatorio" | "dia_tour" | "resena";
export type EstadoAviso = "recibida" | "confirmada" | "rechazada" | "vencida" | EstadoPostcompra;

export interface DatosAviso {
  estado: EstadoAviso; folio: string; telefono: string; idioma: "es" | "en"; nombre: string; email: string;
  viaje: string; slug?: string | null; fecha?: string | null; hora?: string | null; personas?: number | null; destino?: string | null;
  plazoHoras?: number; confirmacion?: string | null; puntoEncuentro?: string | null; cobrado?: boolean; liberada?: boolean;
  /** REQ-11371, REQ-11380: lo retenido o cobrado y el día en que vence la retención (ya formateado en el servidor). */
  centavos?: number | null; limiteRetencion?: string | null;
  /** REQ-11371: datos de la agencia (primer párrafo de /terminos) y sitio, para la constancia de contratación al cobrar. */
  empresa?: string | null; siteUrl?: string | null;
  /** REQ-11372: el comprobante que va con «¡Confirmado!». */
  voucher?: DatosVoucher | null;
  /** REQ-11360: alternativas de la misma ciudad y calendario de la misma ficha (solo el correo de «no hubo lugar»; no va a Mila). */
  alternativas?: AlternativasCorreo | null;
  /** REQ-10794: operador en destino; en «¡Confirmado!» sin comprobante aparte sale «Servicio operado en destino por: X». No va a Mila. */
  operador?: string | null;
  /** REQ-11178 REQ-11389: WhatsApp del sitio (WHATSAPP_NUMBER) para el botón de Mila del correo; no va a Mila. Sin él, el del comprobante. */
  whatsapp?: string | null;
}

/** El cuerpo exacto que acepta Mila (AvisoReservaEntrante, .strict()). */
export interface CuerpoAvisoMila {
  negocio: "travel-puzzle"; folio: string; estado: EstadoAviso; telefono: string; idioma: "es" | "en"; nombre?: string; viaje: string;
  slug?: string; fecha?: string; hora?: string; personas?: number; destino?: string; plazoHoras?: number; confirmacion?: string;
  puntoEncuentro?: string; cobrado?: boolean; liberada?: boolean;
  /** REQ-11415 (zoefel-mila REQ-100 v2): foto del viaje (https) y ruta del botón en el sitio; los agrega enviarAvisoMila. */
  foto?: string; enlace?: string;
}

// Mismos formatos que el esquema de Mila (src/catalogo/schemas/avisoReserva.schema.js).
const FOLIO = /^(?:SOL|TP)-[A-Z0-9]{2,}(?:-[A-Z0-9]{2,})*$/i;
const SLUG = /^[a-z0-9-]{1,80}$/;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^\d{2}:\d{2}$/;

/** REQ-11415: «9:30», «09:30:00» → «09:30» (el formato de Mila); lo demás, undefined. */
export function horaMila(h: string | null | undefined): string | undefined {
  const m = /^\s*(\d{1,2}):(\d{2})/.exec(h ?? "");
  if (!m || +m[1] > 23 || +m[2] > 59) return undefined;
  const x = `${m[1].padStart(2, "0")}:${m[2]}`;
  return HORA.test(x) ? x : undefined;
}

// REQ-11319: sin variable nueva (tope de 128): el origen de MILA_AVISOS_URL (el puente de avisos) + /api/avisos/reserva.
export function urlAvisosReserva(milaAvisosUrl: string | undefined): string | null {
  try {
    const u = new URL(milaAvisosUrl ?? "");
    return u.protocol === "https:" ? `${u.origin}/api/avisos/reserva` : null;
  } catch { return null; }
}

const corta = (s: string | null | undefined, max: number) => {
  const t = (s ?? "").replace(/\s+/g, " ").trim();
  return t ? t.slice(0, max) : undefined;
};

/** REQ-11319: teléfono como lo acepta Mila (+ opcional y 10 a 15 dígitos); null si no sirve. */
export function telefonoMila(t: string): string | null {
  const s = (t ?? "").trim();
  const d = s.replace(/\D/g, "");
  if (d.length < 10 || d.length > 15) return null;
  return s.startsWith("+") ? `+${d}` : d;
}

// REQ-11319: null = no se puede avisar por Mila (va el correo).
export function cuerpoAvisoMila(a: DatosAviso): CuerpoAvisoMila | null {
  const telefono = telefonoMila(a.telefono);
  const folio = a.folio.trim().toUpperCase();
  const viaje = corta(a.viaje, 200);
  const confirmacion = corta(a.confirmacion, 80);
  if (!telefono || !FOLIO.test(folio) || !viaje) return null;
  if (a.estado === "confirmada" && !confirmacion) return null;
  // REQ-11415: Mila pide la hora o el punto de encuentro en el recordatorio y en el día del tour (400 sin ellos).
  if ((a.estado === "recordatorio" || a.estado === "dia_tour") && !horaMila(a.hora) && !corta(a.puntoEncuentro, 200)) return null;
  const c: CuerpoAvisoMila = { negocio: "travel-puzzle", folio, estado: a.estado, telefono, idioma: a.idioma === "en" ? "en" : "es", viaje };
  const nombre = corta(a.nombre, 60);
  if (nombre) c.nombre = nombre;
  if (a.slug && SLUG.test(a.slug)) c.slug = a.slug;
  if (a.fecha && FECHA.test(a.fecha)) c.fecha = a.fecha;
  const hora = horaMila(a.hora); // REQ-11415
  if (hora) c.hora = hora;
  if (Number.isInteger(a.personas) && a.personas! >= 1 && a.personas! <= 99) c.personas = a.personas!;
  const destino = corta(a.destino, 120);
  if (destino) c.destino = destino;
  if (Number.isInteger(a.plazoHoras) && a.plazoHoras! >= 1 && a.plazoHoras! <= 168) c.plazoHoras = a.plazoHoras;
  if (confirmacion) c.confirmacion = confirmacion;
  const punto = corta(a.puntoEncuentro, 200);
  if (punto) c.puntoEncuentro = punto;
  if (typeof a.cobrado === "boolean") c.cobrado = a.cobrado;
  if (typeof a.liberada === "boolean") c.liberada = a.liberada;
  return c;
}

// REQ-11319: Mila respondió que lo mandó (o que ya lo había mandado) → no hace falta el correo.
export function necesitaCorreo(r: unknown): boolean {
  const x = r as { enviado?: unknown; motivo?: unknown } | null;
  return !(x?.enviado === true || x?.motivo === "duplicado");
}

// REQ-11319: horas que le quedan al operador (para «te avisamos a más tardar en N h»).
export function horasHasta(corteAt: string | null | undefined, ahora: Date): number | undefined {
  const t = corteAt ? Date.parse(corteAt) : NaN;
  if (!Number.isFinite(t)) return undefined;
  const h = Math.ceil((t - ahora.getTime()) / 3_600_000);
  return h >= 1 ? Math.min(h, 168) : undefined;
}

const T = {
  es: {
    labels: { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México", slogan: "Te armamos tu viaje" },
    filas: { folio: "Folio", viaje: "Viaje", fecha: "Fecha", hora: "Hora", personas: "Personas", numero: "Confirmación del operador", punto: "Punto de encuentro" },
    recibida: {
      asunto: "Pedimos tu lugar al operador", titulo: "Pedimos tu lugar",
      lead: (n: string, h?: number) => `Hola${n ? ` ${n}` : ""}, ya le pedimos tu lugar al operador y te avisamos en cuanto responda${h ? ` (a más tardar en ${h} h)` : ""}.`,
      nota: "Tu tarjeta solo está retenida: no se hace ningún cargo hasta que el operador confirme, y si no hay lugar, la retención se libera sin cargo.",
    },
    confirmada: {
      asunto: "Tu reserva está confirmada", titulo: "¡Confirmado!",
      lead: (n: string) => `¡Listo${n ? `, ${n}` : ""}! El operador confirmó tu reserva.`,
      cobrado: "Ya se hizo el cargo de lo que estaba retenido en tu tarjeta.",
      nota: "Si te surge cualquier duda del viaje, responde a este correo.",
      // REQ-11371: un solo correo al confirmar y cobrar; con cobroAuto 0, cuándo se cobra.
      asuntoPagado: "Tu reserva está confirmada y pagada", tituloPagado: "¡Confirmado y pagado!",
      cobradoMonto: (m: string) => `Ya se hizo el cargo de ${m} que estaba retenido en tu tarjeta.`,
      cobraAntes: (m: string, f: string) => `El cargo de ${m} que está retenido en tu tarjeta se hace a más tardar el ${f}; te avisamos al hacerlo.`,
      cobraPronto: "El cargo de lo que está retenido en tu tarjeta se hace en los próximos días; te avisamos al hacerlo.",
    },
    rechazada: {
      asunto: "No hubo lugar para tu viaje", titulo: "No hubo lugar",
      lead: (n: string) => `Lo sentimos${n ? `, ${n}` : ""}: el operador no tiene lugar para tu solicitud.`,
    },
    vencida: {
      asunto: "No hubo lugar para tu viaje", titulo: "No hubo respuesta a tiempo",
      lead: (n: string) => `Lo sentimos${n ? `, ${n}` : ""}: el operador no confirmó a tiempo tu solicitud, así que la cancelamos para no dejarte esperando.`,
    },
    sinCargo: "No se te cobra nada: la retención de tu tarjeta se libera sin cargo.",
    sigueRetenida: (f: string) => `No se te cobra nada. Tu tarjeta sigue retenida sin cargo; la liberamos a más tardar el ${f}.`, // REQ-11380
    otra: "Si quieres, te proponemos otra fecha u otra opción: responde a este correo.",
  },
  en: {
    labels: { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México", slogan: "We build your trip" },
    filas: { folio: "Reference", viaje: "Trip", fecha: "Date", hora: "Time", personas: "People", numero: "Operator confirmation", punto: "Meeting point" },
    recibida: {
      asunto: "We've asked the operator", titulo: "We've asked for your spot",
      lead: (n: string, h?: number) => `Hi${n ? ` ${n}` : ""}, we've asked the operator for your spot and we'll let you know as soon as they reply${h ? ` (within ${h} h at the latest)` : ""}.`,
      nota: "Your card is only on hold: nothing is charged until the operator confirms, and if there's no space, the hold is released at no charge.",
    },
    confirmada: {
      asunto: "Your booking is confirmed", titulo: "Confirmed!",
      lead: (n: string) => `All set${n ? `, ${n}` : ""}! The operator confirmed your booking.`,
      cobrado: "The amount on hold has now been charged to your card.",
      nota: "If you have any questions about your trip, just reply to this email.",
      asuntoPagado: "Your booking is confirmed and paid", tituloPagado: "Confirmed and paid!",
      cobradoMonto: (m: string) => `The ${m} on hold has now been charged to your card.`,
      cobraAntes: (m: string, f: string) => `The ${m} on hold will be charged to your card by ${f} at the latest; we'll let you know when it is.`,
      cobraPronto: "The amount on hold will be charged to your card in the next few days; we'll let you know when it is.",
    },
    rechazada: {
      asunto: "No availability for your trip", titulo: "No availability",
      lead: (n: string) => `We're sorry${n ? `, ${n}` : ""}: the operator has no space for your request.`,
    },
    vencida: {
      asunto: "No availability for your trip", titulo: "No reply in time",
      lead: (n: string) => `We're sorry${n ? `, ${n}` : ""}: the operator didn't confirm your request in time, so we cancelled it so you're not left waiting.`,
    },
    sinCargo: "You won't be charged anything: the hold on your card is released at no charge.",
    sigueRetenida: (f: string) => `You won't be charged anything. Your card is still on hold at no charge; we'll release it by ${f} at the latest.`, // REQ-11380
    otra: "If you like, we can suggest another date or another option: just reply to this email.",
  },
} as const;

/**
 * REQ-11319: el correo equivalente al aviso de Mila. null si no hay correo del cliente, o si ya se liberó la retención:
 * settleHold ya le mandó «Liberamos tu tarjeta» (buildReleasedCustomerEmail) y no se duplica.
 */
export function correoRespaldo(a: DatosAviso, logoUrl: string): { to: string; subject: string; html: string; text: string } | null {
  const to = (a.email ?? "").trim();
  if (!to.includes("@")) return null;
  if (a.estado === "recordatorio" || a.estado === "dia_tour" || a.estado === "resena") return null; // REQ-11415
  if ((a.estado === "rechazada" || a.estado === "vencida") && a.liberada) return null;
  const t = T[a.idioma === "en" ? "en" : "es"];
  const n = (a.nombre ?? "").trim().split(/\s+/)[0] ?? "";
  const filas: [string, string][] = [[t.filas.folio, a.folio], [t.filas.viaje, a.viaje]];
  if (a.fecha) filas.push([t.filas.fecha, a.fecha]);
  if (a.hora) filas.push([t.filas.hora, a.hora]);
  if (a.personas) filas.push([t.filas.personas, String(a.personas)]);
  let lead: string; let notas: string[]; let e: { asunto: string; titulo: string };
  if (a.estado === "recibida") { e = t.recibida; lead = t.recibida.lead(n, a.plazoHoras); notas = [t.recibida.nota]; }
  else if (a.estado === "confirmada") {
    // REQ-11371: cobrado → «¡Confirmado y pagado!» con la constancia; sin cobro (cobroAuto 0) → «¡Confirmado!» y cuándo se cobra.
    e = a.cobrado ? { asunto: t.confirmada.asuntoPagado, titulo: t.confirmada.tituloPagado } : t.confirmada; lead = t.confirmada.lead(n);
    if (a.confirmacion) filas.push([t.filas.numero, a.confirmacion]);
    if (a.puntoEncuentro && !a.voucher) filas.push([t.filas.punto, a.puntoEncuentro]);
    if (!a.voucher) filas.push(...filaOperador(a.operador, a.idioma)); // REQ-10794: el comprobante (voucher) ya lo nombra
    const monto = a.centavos ? formatMXN(a.centavos) : null;
    const cargo = a.cobrado
      ? (monto ? t.confirmada.cobradoMonto(monto) : t.confirmada.cobrado)
      : a.cobrado === false ? (monto && a.limiteRetencion ? t.confirmada.cobraAntes(monto, a.limiteRetencion) : t.confirmada.cobraPronto) : null;
    notas = [...(cargo ? [cargo] : []), t.confirmada.nota];
  } else { e = t[a.estado]; lead = t[a.estado].lead(n); notas = [!a.liberada && a.limiteRetencion ? t.sigueRetenida(a.limiteRetencion) : t.sinCargo, t.otra]; } // REQ-11380
  // REQ-11360: en «no hubo lugar», el calendario de la misma ficha y 2-3 alternativas de la misma ciudad.
  const alt = a.estado === "rechazada" || a.estado === "vencida" ? bloqueAlternativas(a.alternativas, a.idioma === "en" ? "en" : "es") : { html: "", text: [] as string[] };

  // REQ-11372: el comprobante; REQ-11371: la constancia de contratación cuando ya se cobró (NOM-010-TUR, REQ-3523).
  const extra: { html: string; text: string[] }[] = [];
  if (a.estado === "confirmada" && a.voucher) extra.push(armarVoucher(a.voucher, a.idioma === "en" ? "en" : "es"));
  if (a.estado === "confirmada" && a.cobrado && a.empresa && a.centavos) {
    const c = constanciaContratacion({ ref: a.folio, tripTitle: a.viaje, firstName: n, kind: "total", centavos: a.centavos, logoUrl, fecha: a.fecha ?? null,
      personas: a.personas ? String(a.personas) : undefined, empresa: a.empresa, siteUrl: a.siteUrl ?? undefined }, { confirmada: true });
    if (c) extra.push(c);
  }
  const subject = `Travel Puzzle / ${e.asunto} · ${a.folio}`;
  // REQ-11178 REQ-11389 (PO, 16-12-2026): el botón «Escríbele a Mila por WhatsApp» con el folio, en todos los estados.
  const en = a.idioma === "en";
  const quiero = a.estado === "recibida" ? (en ? "I'd like to know how my request is going" : "quiero saber cómo va mi solicitud")
    : a.estado === "confirmada" ? (en ? "I have a question about my trip" : "tengo una duda sobre mi viaje")
    : (en ? "I'd like another date or option" : "quiero otra fecha u otra opción");
  const mila = botonMila({ whatsapp: a.whatsapp ?? a.voucher?.whatsapp, lang: a.idioma, folio: a.folio, viaje: a.viaje, quiero });
  const { N9, LINE, SOFT } = UI;
  const tabla = `<table role="presentation" style="margin-top:16px;width:100%;background:${SOFT};border:1px solid ${LINE};border-radius:12px;padding:10px 16px">${filas
    .map(([k, v]) => `<tr><td style="padding:6px 0;color:${B.muted};font-size:13px;width:150px">${esc(k)}</td><td style="padding:6px 0;color:${N9};font-size:14px;font-weight:600">${esc(v)}</td></tr>`)
    .join("")}</table>`;
  const body = `<tr><td style="padding:26px 26px 0">
<h1 style="margin:0 0 8px;font-size:24px;line-height:1.2;color:${N9}">${esc(e.titulo)}</h1>
<p style="font-size:15px;line-height:1.55;color:${N9};margin:0">${esc(lead)}</p>
${tabla}
${notas.map((x) => `<p style="font-size:13px;color:${B.muted};margin:12px 0 0">${esc(x)}</p>`).join("\n")}
${extra.map((x) => x.html).join("\n")}
${alt.html}
</td></tr>
${mila.html}`;
  const html = renderShell({ lang: a.idioma === "en" ? "en" : "es", subject, preheader: lead, logoUrl, labels: t.labels, body });
  const text = [subject, "", lead, "", ...filas.map(([k, v]) => `${k}: ${v}`), "", ...notas, ...extra.flatMap((x) => ["", ...x.text]), ...(alt.text.length ? ["", ...alt.text] : []), ...(mila.text ? ["", mila.text] : [])].join("\n");
  return { to, subject, html, text };
}
