// Puro · REQ-11372 (frente #1206, referentes mínimos 13, 16 y 29): el comprobante (voucher) de una reserva bajo solicitud
// que el operador confirmó con su número (gate A). Va dentro del único correo «¡Confirmado!» (lib/aviso-cliente.ts):
// número del operador y folio de Travel Puzzle, quién opera, fecha, hora y punto (con enlace a Maps), viajeros, incluye y
// no incluye, la política de cancelación que el cliente aceptó, el contacto de emergencia 24 h del operador (REQ-11377,
// solo si consta en su expediente) y el pie legal (RNT, contrato de adhesión, términos y privacidad).
// Sin montos de proveedor, netos ni cuentas; sin Date.now() ni Intl: todo llega ya calculado.
import { esc, UI } from "@/notifications/lib/email-layout";
import { BRAND as B } from "@/notifications/lib/brand";
import { CONTRATO_PROFECO_PATH, CREDENCIALES_VIGENTES } from "@/legal/lib/credenciales-vista";
import { tripCopy } from "@/trips/lib/copy";
import { contactosHtml, contactosTexto, contactosVoucher, filaOperador, telOperadorDe } from "@/booking/lib/contactos-voucher"; // REQ-11191 REQ-11133

/** REQ-11191: `oficina`, el teléfono de oficina del operador si su fuente lo da aparte (Fantástica China). */
export interface Emergencia { telefono: string; fuente: string; oficina?: string }

export interface DatosVoucher {
  folio: string;
  numeroOperador: string;
  /** Nombre del operador, o null si el operador pidió no nombrarlo (se dice «operador local»). */
  operador: string | null;
  viaje: string;
  fecha: string;
  hora?: string | null;
  punto?: string | null;
  titular: string;
  adultos: number; menores: number; infantes: number;
  incluye: string[]; noIncluye: string[];
  /** Política de cancelación aceptada, ya en texto (una línea por tramo). */
  politica: string[];
  emergencia: Emergencia | null;
  siteUrl: string;
  /** REQ-11191: WhatsApp del sitio (WHATSAPP_NUMBER); sin él, la constante del sitio. */
  whatsapp?: string | null;
}

const T = {
  es: {
    titulo: "Tu comprobante", folio: "Folio Travel Puzzle", numero: "Confirmación del operador", opera: "Quién opera" /* LEGACY: antes de REQ-11133 */, operadorLocal: "un operador local",
    viaje: "Servicio", fecha: "Fecha", hora: "Hora (local)", punto: "Punto de encuentro", mapa: "Ver en el mapa", viajeros: "Viajeros",
    personas: (a: number, m: number, i: number) => [`${a} adulto${a === 1 ? "" : "s"}`, m ? `${m} menor${m === 1 ? "" : "es"}` : "", i ? `${i} infante${i === 1 ? "" : "s"}` : ""].filter(Boolean).join(", "),
    incluye: "Incluye", noIncluye: "No incluye", politica: "Política de cancelación que aceptaste", emergencia: "Emergencias en destino (24 h)",
    sinEmergencia: "Si algo pasa en destino, responde a este correo o escríbenos por WhatsApp con tu folio.",
    guia: "¿No encuentras a tu guía? Revisa el punto y la hora de este comprobante, llama al número de emergencias del operador y, si no responde, escríbenos con tu folio.",
    legal: "Travel Puzzle intermedia este servicio; lo presta el operador local.", rnt: "RNT", contrato: "Contrato de adhesión", terminos: "Términos y condiciones", privacidad: "Aviso de privacidad",
  },
  en: {
    titulo: "Your voucher", folio: "Travel Puzzle reference", numero: "Operator confirmation", opera: "Operated by" /* LEGACY: antes de REQ-11133 */, operadorLocal: "a local operator",
    viaje: "Service", fecha: "Date", hora: "Time (local)", punto: "Meeting point", mapa: "See on the map", viajeros: "Travelers",
    personas: (a: number, m: number, i: number) => [`${a} adult${a === 1 ? "" : "s"}`, m ? `${m} child${m === 1 ? "" : "ren"}` : "", i ? `${i} infant${i === 1 ? "" : "s"}` : ""].filter(Boolean).join(", "),
    incluye: "Included", noIncluye: "Not included", politica: "Cancellation policy you accepted", emergencia: "Emergencies at destination (24 h)",
    sinEmergencia: "If anything happens at destination, reply to this email or message us on WhatsApp with your reference.",
    guia: "Can't find your guide? Check the meeting point and time on this voucher, call the operator's emergency number and, if there's no answer, message us with your reference.",
    legal: "Travel Puzzle acts as an intermediary; the service is provided by the local operator.", rnt: "RNT", contrato: "Consumer contract (Spanish)", terminos: "Terms and conditions", privacidad: "Privacy notice",
  },
} as const;

type Cancelacion = { type?: unknown; tiers?: unknown; note?: unknown; nota?: unknown } | null;

/** REQ-11372: la política de Trip.cancellation en texto, con los mismos textos de la ficha (lo que el cliente aceptó). */
export function politicaEnTexto(raw: unknown, idioma: "es" | "en"): string[] {
  let c: Cancelacion = null;
  try { c = (typeof raw === "string" ? JSON.parse(raw) : raw) as Cancelacion; } catch { c = null; }
  if (!c || typeof c !== "object") return [];
  const t = tripCopy(idioma);
  const lineas: string[] = [];
  if (c.type === "standard") lineas.push(t.cancelStandard);
  else if (c.type === "none") lineas.push(t.cancelNone);
  else if (Array.isArray(c.tiers)) for (const x of c.tiers as { daysBefore?: unknown; refundPct?: unknown }[]) {
    if (Number.isFinite(Number(x?.daysBefore)) && Number.isFinite(Number(x?.refundPct))) lineas.push(t.cancelTier(Number(x.daysBefore), Number(x.refundPct)));
  }
  const nota = typeof c.note === "string" ? c.note : typeof c.nota === "string" ? c.nota : "";
  if (nota.trim()) lineas.push(nota.trim());
  return lineas;
}

/** REQ-11372: listas de Trip.includes / Trip.excludes (JSON de D1 o arreglo). */
export function listaDe(raw: unknown): string[] {
  let a: unknown = raw;
  if (typeof raw === "string") { try { a = JSON.parse(raw); } catch { a = []; } }
  return Array.isArray(a) ? a.filter((x): x is string => typeof x === "string" && x.trim().length > 0).map((x) => x.trim()) : [];
}

const mapa = (punto: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(punto)}`;

/** REQ-11386: el pie legal con enlaces (mismo que renderShell) para el texto plano. */
export function pieLegalTexto(siteUrl: string, idioma: "es" | "en"): string[] {
  const t = T[idioma];
  const site = siteUrl.replace(/\/+$/, "");
  return [t.legal, `${t.rnt} ${CREDENCIALES_VIGENTES.rnt} · ${t.contrato}: ${site}${CONTRATO_PROFECO_PATH} · ${t.terminos}: ${site}/terminos · ${t.privacidad}: ${site}/privacidad`];
}

// REQ-11372
export function armarVoucher(d: DatosVoucher, idioma: "es" | "en"): { html: string; text: string[] } {
  const t = T[idioma];
  const { N9, LINE, SOFT } = UI;
  const filas: [string, string, string?][] = [
    [t.folio, d.folio],
    [t.numero, d.numeroOperador],
    ...filaOperador(d.operador?.trim() || t.operadorLocal, idioma), // REQ-11133: «Servicio operado en destino por: X»
    [t.viaje, d.viaje],
    [t.fecha, d.fecha],
    ...(d.hora ? [[t.hora, d.hora] as [string, string]] : []),
    ...(d.punto ? [[t.punto, d.punto, mapa(d.punto)] as [string, string, string]] : []),
    [t.viajeros, `${d.titular}${d.titular ? " · " : ""}${t.personas(d.adultos, d.menores, d.infantes)}`],
  ];
  // REQ-11191: el teléfono de emergencias del operador ya no va suelto en la tabla: va en «El día del tour», tras el de Travel Puzzle.
  const contactos = contactosVoucher({
    lang: idioma, whatsapp: d.whatsapp, operador: d.operador?.trim() || null,
    telefonoOperador: telOperadorDe(d.emergencia), puntoEncuentro: d.punto ?? null,
  });
  const lista = (titulo: string, xs: string[]) => xs.length
    ? `<p style="margin:12px 0 4px;font-weight:700;color:${N9};font-size:13px">${esc(titulo)}</p><ul style="margin:0;padding-left:18px">${xs.map((x) => `<li style="font-size:13px;line-height:1.5;color:${N9}">${esc(x)}</li>`).join("")}</ul>`
    : "";
  const tabla = `<table role="presentation" style="width:100%;background:${SOFT};border:1px solid ${LINE};border-radius:12px;padding:10px 16px">${filas
    .map(([k, v, href]) => `<tr><td style="padding:6px 0;color:${B.muted};font-size:13px;width:170px;vertical-align:top">${esc(k)}</td><td style="padding:6px 0;color:${N9};font-size:14px;font-weight:600">${esc(v)}${href ? ` · <a href="${esc(href)}" style="color:${B.darkBlue}">${esc(t.mapa)}</a>` : ""}</td></tr>`)
    .join("")}</table>`;
  const html = `<div data-voucher style="margin-top:18px;padding:14px 16px;border:2px dashed ${LINE};border-radius:12px">
<p style="margin:0 0 10px;font-weight:700;color:${N9};font-size:16px">${esc(t.titulo)}</p>
${tabla}
${lista(t.incluye, d.incluye)}${lista(t.noIncluye, d.noIncluye)}${lista(t.politica, d.politica)}
${contactosHtml(contactos)}
<p style="font-size:12px;color:${B.muted};margin:12px 0 0">${esc(d.emergencia ? t.guia : t.sinEmergencia)}</p>
</div>`;
  const text = [
    t.titulo,
    ...filas.map(([k, v, href]) => `${k}: ${v}${href ? ` (${href})` : ""}`),
    ...(d.incluye.length ? [`${t.incluye}: ${d.incluye.join("; ")}`] : []),
    ...(d.noIncluye.length ? [`${t.noIncluye}: ${d.noIncluye.join("; ")}`] : []),
    ...(d.politica.length ? [`${t.politica}: ${d.politica.join(" ")}`] : []),
    ...contactosTexto(contactos),
    d.emergencia ? t.guia : t.sinEmergencia,
    ...pieLegalTexto(d.siteUrl, idioma),
  ];
  return { html, text };
}
