// Puro · REQ-11385 (frente #1206, referente mínimo 17 y hallazgo 13): recordatorios antes del viaje para una reserva bajo
// solicitud confirmada por el operador y ya pagada, a 30, 7 y 2 días: pasaporte (si el convenio lo pide), visa (visaInfo de
// la ficha, si existe), vuelos (si el convenio los pide), confirmación del operador y su contacto de emergencias (REQ-11377).
// Sin Date.now(): `ahora` llega por parámetro. Solo lo que existe: nada de WhatsApp fuera de ventana (eso pide plantilla).
import { botonMila, esc, renderShell, UI } from "@/notifications/lib/email-layout"; // REQ-11178
import { BRAND as B } from "@/notifications/lib/brand";
import type { DatoReserva } from "./config";
import type { Emergencia } from "./voucher";
import { contactosHtml, contactosTexto, contactosVoucher, filaOperador, telOperadorDe } from "@/booking/lib/contactos-voucher"; // REQ-11191 REQ-11133

export const DIAS_RECORDATORIO = [30, 7, 2] as const;
const DIA = 86_400_000;

/**
 * REQ-11385: qué recordatorio toca. Si ya pasaron varios umbrales sin enviar (reservó a 5 días), sale solo el más cercano
 * y los demás se marcan para no mandarlos tarde. null si no toca ninguno o el viaje ya empezó.
 */
export function recordatorioDebido(fecha: string, ahora: Date, enviados: readonly number[]): { enviar: number; dias: number; marcar: number[] } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha ?? "")) return null;
  const dias = (Date.parse(`${fecha}T00:00:00.000Z`) - ahora.getTime()) / DIA;
  if (!(dias > 0)) return null;
  const vencidos = DIAS_RECORDATORIO.filter((d) => dias <= d && !enviados.includes(d));
  if (!vencidos.length) return null;
  return { enviar: Math.min(...vencidos), dias: Math.ceil(dias), marcar: vencidos }; // REQ-11869: `dias` = los que faltan de verdad
}

export interface DatosRecordatorio {
  idioma: "es" | "en" | "pt" | "fr" | "de" | "it" /* REQ-11539 */; email: string; nombre: string; folio: string; viaje: string; fecha: string; hora?: string | null; punto?: string | null;
  confirmacion?: string | null; dias: number; datos: readonly DatoReserva[]; visa?: string | null; emergencia: Emergencia | null;
  /** REQ-11191 · REQ-11133: nombre del operador (opcional) y WhatsApp del sitio para los contactos. */
  operador?: string | null; whatsapp?: string | null;
}

const T = {
  es: {
    asunto: (d: number, v: string) => `Tu viaje es en ${d} ${d === 1 ? "día" : "días"} · ${v}`, titulo: (d: number) => (d === 1 ? "Falta 1 día para tu viaje" : `Faltan ${d} días para tu viaje`),
    lead: (n: string) => `Hola${n ? ` ${n}` : ""}, te dejamos lo que conviene tener listo antes de salir.`,
    folio: "Folio", viaje: "Viaje", fecha: "Fecha", hora: "Hora (local)", punto: "Punto de encuentro", numero: "Confirmación del operador", emergencia: "Emergencias en destino (24 h)",
    pasaporte: "Pasaporte: revisa que esté vigente para tus fechas; si el operador nos pidió la copia, respóndenos con ella.",
    visa: (v: string) => `Visa y requisitos: ${v}`,
    vuelos: "Vuelos: si aún no nos mandas tus vuelos de llegada y salida, respóndenos con ellos; el operador los necesita.",
    dudas: "Si algo cambió o tienes dudas, responde a este correo con tu folio.",
  },
  en: {
    asunto: (d: number, v: string) => `Your trip is in ${d} ${d === 1 ? "day" : "days"} · ${v}`, titulo: (d: number) => `${d} ${d === 1 ? "day" : "days"} to go`,
    lead: (n: string) => `Hi${n ? ` ${n}` : ""}, here's what to have ready before you go.`,
    folio: "Reference", viaje: "Trip", fecha: "Date", hora: "Time (local)", punto: "Meeting point", numero: "Operator confirmation", emergencia: "Emergencies at destination (24 h)",
    pasaporte: "Passport: make sure it's valid for your dates; if the operator asked us for a copy, reply with it.",
    visa: (v: string) => `Visa & requirements: ${v}`,
    vuelos: "Flights: if you haven't sent us your arrival and departure flights yet, reply with them; the operator needs them.",
    dudas: "If anything changed or you have questions, reply to this email with your reference.",
  },
  // REQ-11539
  pt: {
    asunto: (d: number, v: string) => `Sua viagem é daqui a ${d} ${d === 1 ? "dia" : "dias"} · ${v}`, titulo: (d: number) => (d === 1 ? "Falta 1 dia para sua viagem" : `Faltam ${d} dias para sua viagem`),
    lead: (n: string) => `Olá${n ? ` ${n}` : ""}, aqui está o que é bom ter pronto antes de sair.`,
    folio: "Referência", viaje: "Viagem", fecha: "Data", hora: "Horário (local)", punto: "Ponto de encontro", numero: "Confirmação do operador", emergencia: "Emergências no destino (24 h)",
    pasaporte: "Passaporte: confira se está válido para suas datas; se o operador nos pediu a cópia, responda com ela.",
    visa: (v: string) => `Visto e requisitos: ${v}`,
    vuelos: "Voos: se ainda não nos enviou seus voos de chegada e saída, responda com eles; o operador precisa deles.",
    dudas: "Se algo mudou ou tiver dúvidas, responda a este e-mail com sua referência.",
  },
  fr: {
    asunto: (d: number, v: string) => `Votre voyage a lieu dans ${d} ${d === 1 ? "jour" : "jours"} · ${v}`, titulo: (d: number) => `Plus que ${d} ${d === 1 ? "jour" : "jours"} avant votre voyage`,
    lead: (n: string) => `Bonjour${n ? ` ${n}` : ""}, voici ce qu'il vaut mieux préparer avant de partir.`,
    folio: "Référence", viaje: "Voyage", fecha: "Date", hora: "Heure (locale)", punto: "Point de rendez-vous", numero: "Confirmation de l'opérateur", emergencia: "Urgences sur place (24 h)",
    pasaporte: "Passeport : vérifiez qu'il est valide pour vos dates ; si l'opérateur nous a demandé une copie, répondez avec celle-ci.",
    visa: (v: string) => `Visa et formalités : ${v}`,
    vuelos: "Vols : si vous ne nous avez pas encore envoyé vos vols d'arrivée et de départ, répondez avec ; l'opérateur en a besoin.",
    dudas: "Si quelque chose a changé ou si vous avez des questions, répondez à cet e-mail avec votre référence.",
  },
  de: {
    asunto: (d: number, v: string) => `Ihre Reise ist in ${d} ${d === 1 ? "Tag" : "Tagen"} · ${v}`, titulo: (d: number) => `Noch ${d} ${d === 1 ? "Tag" : "Tage"} bis zu Ihrer Reise`,
    lead: (n: string) => `Hallo${n ? ` ${n}` : ""}, hier ist, was Sie vor der Abreise bereithalten sollten.`,
    folio: "Referenz", viaje: "Reise", fecha: "Datum", hora: "Uhrzeit (Ortszeit)", punto: "Treffpunkt", numero: "Bestätigung des Veranstalters", emergencia: "Notfälle am Zielort (24 h)",
    pasaporte: "Reisepass: Prüfen Sie, ob er für Ihre Reisedaten gültig ist; wenn der Veranstalter eine Kopie angefordert hat, antworten Sie mit ihr.",
    visa: (v: string) => `Visum und Einreisebestimmungen: ${v}`,
    vuelos: "Flüge: Wenn Sie uns Ihre An- und Abflüge noch nicht geschickt haben, antworten Sie damit; der Veranstalter braucht sie.",
    dudas: "Wenn sich etwas geändert hat oder Sie Fragen haben, antworten Sie auf diese E-Mail mit Ihrer Referenz.",
  },
  it: {
    asunto: (d: number, v: string) => `Il tuo viaggio è tra ${d} ${d === 1 ? "giorno" : "giorni"} · ${v}`, titulo: (d: number) => (d === 1 ? "Manca 1 giorno al tuo viaggio" : `Mancano ${d} giorni al tuo viaggio`),
    lead: (n: string) => `Ciao${n ? ` ${n}` : ""}, ecco cosa conviene avere pronto prima di partire.`,
    folio: "Riferimento", viaje: "Viaggio", fecha: "Data", hora: "Orario (locale)", punto: "Punto d'incontro", numero: "Conferma dell'operatore", emergencia: "Emergenze a destinazione (24 h)",
    pasaporte: "Passaporto: verifica che sia valido per le tue date; se l'operatore ci ha chiesto la copia, rispondi allegandola.",
    visa: (v: string) => `Visto e requisiti: ${v}`,
    vuelos: "Voli: se non ci hai ancora mandato i tuoi voli di arrivo e partenza, rispondi con quelli; l'operatore ne ha bisogno.",
    dudas: "Se qualcosa è cambiato o hai dubbi, rispondi a questa e-mail con il tuo riferimento.",
  },
} as const;
// REQ-11539
const ANTES = { es: "tengo una duda antes de mi viaje", en: "I have a question before my trip", pt: "tenho uma dúvida antes da minha viagem", fr: "j'ai une question avant mon voyage", de: "ich habe eine Frage vor meiner Reise", it: "ho un dubbio prima del mio viaggio" } as const;
const LEMA = { es: "Te armamos tu viaje", en: "We build your trip", pt: "Montamos sua viagem", fr: "Nous construisons votre voyage", de: "Wir planen Ihre Reise", it: "Costruiamo il tuo viaggio" } as const;

// REQ-11385
export function correoRecordatorioViaje(d: DatosRecordatorio, logoUrl: string): { to: string; subject: string; html: string; text: string } | null {
  const to = (d.email ?? "").trim();
  if (!to.includes("@")) return null;
  const t = T[d.idioma];
  const n = (d.nombre ?? "").trim().split(/\s+/)[0] ?? "";
  const filas: [string, string][] = [[t.folio, d.folio], [t.viaje, d.viaje], [t.fecha, d.fecha]];
  if (d.hora) filas.push([t.hora, d.hora]);
  if (d.punto) filas.push([t.punto, d.punto]);
  if (d.confirmacion) filas.push([t.numero, d.confirmacion]);
  filas.push(...filaOperador(d.operador, d.idioma)); // REQ-11133
  // REQ-11191: el teléfono de emergencias del operador va en «El día del tour», después de los contactos de Travel Puzzle.
  const contactos = contactosVoucher({
    lang: d.idioma, whatsapp: d.whatsapp, operador: d.operador, puntoEncuentro: d.punto ?? null,
    telefonoOperador: telOperadorDe(d.emergencia),
  });
  const lista = [
    ...(d.datos.includes("pasaporte") ? [t.pasaporte] : []),
    ...(d.visa?.trim() ? [t.visa(d.visa.trim().replace(/\s+/g, " ").slice(0, 600))] : []),
    ...(d.datos.includes("vuelos") ? [t.vuelos] : []),
  ];
  const subject = `Travel Puzzle / ${t.asunto(d.dias, d.viaje)} · ${d.folio}`;
  // REQ-11178 REQ-11389: el botón de Mila con el folio (el cliente abre la conversación: sin plantilla de pago).
  const mila = botonMila({ whatsapp: d.whatsapp, lang: d.idioma, folio: d.folio, viaje: d.viaje, quiero: ANTES[d.idioma] });
  const lead = t.lead(n);
  const { N9, LINE, SOFT } = UI;
  const body = `<tr><td style="padding:26px 26px 0">
<h1 style="margin:0 0 8px;font-size:24px;line-height:1.2;color:${N9}">${esc(t.titulo(d.dias))}</h1>
<p style="font-size:15px;line-height:1.55;color:${N9};margin:0">${esc(lead)}</p>
<table role="presentation" style="margin-top:16px;width:100%;background:${SOFT};border:1px solid ${LINE};border-radius:12px;padding:10px 16px">${filas
    .map(([k, v]) => `<tr><td style="padding:6px 0;color:${B.muted};font-size:13px;width:170px">${esc(k)}</td><td style="padding:6px 0;color:${N9};font-size:14px;font-weight:600">${esc(v)}</td></tr>`).join("")}</table>
${lista.length ? `<ul style="margin:14px 0 0;padding-left:18px">${lista.map((x) => `<li style="font-size:14px;line-height:1.5;color:${N9};margin-bottom:6px">${esc(x)}</li>`).join("")}</ul>` : ""}
<p style="font-size:13px;color:${B.muted};margin:12px 0 0">${esc(t.dudas)}</p>
${contactosHtml(contactos)}
</td></tr>
${mila.html}`;
  const html = renderShell({ lang: d.idioma, subject, preheader: lead, logoUrl, labels: { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México", slogan: LEMA[d.idioma] }, body });
  const text = [subject, "", lead, "", ...filas.map(([k, v]) => `${k}: ${v}`), "", ...lista.map((x) => `- ${x}`), "", t.dudas, "", ...contactosTexto(contactos), ...(mila.text ? ["", mila.text] : [])].join("\n");
  return { to, subject, html, text };
}
