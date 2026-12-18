/**
 * REQ-11191 · Contactos del voucher y del correo de confirmación de CUALQUIER proveedor (Tangol, FREETOUR, OCTO/Big Bus,
 * TourCMS, los de reservas-proveedor y los que se sumen), como los referentes: el voucher de GetYourGuide manda al
 * «local partner» si no encuentras el punto de encuentro y aparte da su propio soporte; Viator, «contact the tour
 * operator… after hours, Viator Customer Service». PO, 13-12-2026: «hazlo como hacen referentes» y «aplícalo así con
 * todos los proveedores». Dos bloques, cada uno con su uso y en este orden:
 *  1) «Para tu reserva (cambios, cancelación, dudas)»: el WhatsApp de Mila / Travel Puzzle y el correo de Travel Puzzle.
 *  2) «El día del tour (si no encuentras el punto de encuentro o vas tarde)»: el teléfono del operador local junto al
 *     punto de encuentro, SOLO si consta el teléfono; sin teléfono el bloque no sale (no se inventa).
 * Excepción escrita del PO (11-12-2026) a «nunca contactos internos al cliente» solo para ese teléfono.
 * REQ-11133: el operador se nombra con el literal del dictamen (`operado-en-destino.ts`).
 * REQ-10622 (decisión 45 del PO: emergencias durante el viaje por medio de Mila, WhatsApp Business), compatible con los
 * referentes (contacto del operador el día del tour + soporte 24/7 de la plataforma): «Para tu reserva» suma la fila de
 * emergencias 24 h por Mila y el bloque del día del tour cierra con «si el operador no responde, escríbele a Mila».
 * Puro: sin I/O, sin Intl ni Date.now (INC-001). Proveedor nuevo = mismo trato: su teléfono entra por sus fuentes.
 */
import { esc, UI } from "@/notifications/lib/email-layout";
import { BRAND as B } from "@/notifications/lib/brand";
import { WHATSAPP_NUMBER } from "@/search/lib/suggest-copy";
import { displayPhone } from "@/contact/lib/channels";
import { emergenciaDe } from "@/reservas-proveedor/lib/config-inicial";
import { assistanceFor } from "./destination-assistance";

export { OPERADO_EN_DESTINO, filaOperador, lineaOperador } from "./operado-en-destino";

export type ContactoLang = "es" | "en" | "pt" | "fr" | "de" | "it"; // REQ-11538

/** Correo público de Travel Puzzle (D5 de REQ-249: un solo correo público; el mismo de /contacto y /ayuda). */
export const CORREO_TRAVEL_PUZZLE = "info@travelpuzzle.com.mx";

export interface TelefonoOperador {
  /** Internacional (+…), tal como consta en su fuente. */
  telefono: string;
  whatsapp: string | null;
  /** REQ-11191: teléfono de oficina, si la fuente lo da aparte del de emergencias (Fantástica China). */
  oficina?: string | null;
}

export type UsoContactos = "reserva" | "dia-del-tour";

/** `etiqueta` vacía = renglón sin etiqueta (una indicación, p. ej. «Si el operador no responde, escríbele a Mila.»). */
export interface FilaContacto { etiqueta: string; valor: string; href: string | null }
export interface BloqueContactos { uso: UsoContactos; titulo: string; filas: FilaContacto[] }

export interface ContactosInput {
  lang: ContactoLang;
  /** WhatsApp del sitio (variable WHATSAPP_NUMBER, solo dígitos); sin él o inválido, la constante del sitio. */
  whatsapp?: string | null;
  /** Correo de Travel Puzzle; sin él o inválido, el correo público. */
  correo?: string | null;
  /** Nombre del operador local (para la etiqueta del teléfono). */
  operador?: string | null;
  telefonoOperador?: TelefonoOperador | null;
  /** Punto de encuentro o recogida, para ponerlo junto al teléfono del operador. */
  puntoEncuentro?: string | null;
  /** true si `puntoEncuentro` es la recogida en el hotel. */
  recogida?: boolean;
}

// REQ-11191
export const TITULOS_CONTACTOS: Record<ContactoLang, Record<UsoContactos, string>> = {
  es: { reserva: "Para tu reserva (cambios, cancelación, dudas)", "dia-del-tour": "El día del tour (si no encuentras el punto de encuentro o vas tarde)" },
  en: { reserva: "For your booking (changes, cancellations, questions)", "dia-del-tour": "On the day of the tour (if you can't find the meeting point or are running late)" },
  // REQ-11538
  pt: { reserva: "Para sua reserva (alterações, cancelamento, dúvidas)", "dia-del-tour": "No dia do tour (se não encontrar o ponto de encontro ou estiver atrasado)" },
  fr: { reserva: "Pour votre réservation (modifications, annulation, questions)", "dia-del-tour": "Le jour de la visite (si vous ne trouvez pas le point de rendez-vous ou êtes en retard)" },
  de: { reserva: "Für Ihre Buchung (Änderungen, Stornierung, Fragen)", "dia-del-tour": "Am Tag der Tour (wenn Sie den Treffpunkt nicht finden oder sich verspäten)" },
  it: { reserva: "Per la tua prenotazione (modifiche, cancellazione, domande)", "dia-del-tour": "Il giorno del tour (se non trovi il punto d'incontro o sei in ritardo)" },
};

const T = {
  es: {
    wa: "WhatsApp (Mila, Travel Puzzle)", correo: "Correo de Travel Puzzle", punto: "Punto de encuentro", recogida: "Recogida",
    tel: (op: string | null) => (op ? `Teléfono del operador (${op})` : "Teléfono del operador local"), waOp: "WhatsApp del operador",
    // REQ-10622
    emergencia: "Emergencias durante el viaje (24 h)", emergenciaValor: "escríbele a Mila por este WhatsApp; ella contacta al operador",
    sinRespuesta: "Si el operador no responde, escríbele a Mila.",
    // REQ-11191: operador con dos teléfonos (emergencias 24 h y oficina)
    tel24: "Emergencias 24 h del operador", oficina: "Oficina del operador (horario de oficina)",
  },
  en: {
    wa: "WhatsApp (Mila, Travel Puzzle)", correo: "Travel Puzzle email", punto: "Meeting point", recogida: "Pick-up",
    tel: (op: string | null) => (op ? `Operator phone (${op})` : "Local operator phone"), waOp: "Operator WhatsApp",
    // REQ-10622
    emergencia: "Emergencies during your trip (24 h)", emergenciaValor: "message Mila on this WhatsApp; she contacts the operator",
    sinRespuesta: "If the operator doesn't answer, message Mila.",
    // REQ-11191
    tel24: "Operator 24 h emergencies", oficina: "Operator office (office hours)",
  },
  // REQ-11538
  pt: {
    wa: "WhatsApp (Mila, Travel Puzzle)", correo: "E-mail da Travel Puzzle", punto: "Ponto de encontro", recogida: "Busca no hotel",
    tel: (op: string | null) => (op ? `Telefone do operador (${op})` : "Telefone do operador local"), waOp: "WhatsApp do operador",
    emergencia: "Emergências durante a viagem (24 h)", emergenciaValor: "escreva para a Mila neste WhatsApp; ela contata o operador",
    sinRespuesta: "Se o operador não responder, escreva para a Mila.",
    tel24: "Emergências 24 h do operador", oficina: "Escritório do operador (horário comercial)",
  },
  fr: {
    wa: "WhatsApp (Mila, Travel Puzzle)", correo: "E-mail de Travel Puzzle", punto: "Point de rendez-vous", recogida: "Prise en charge",
    tel: (op: string | null) => (op ? `Téléphone de l'opérateur (${op})` : "Téléphone de l'opérateur local"), waOp: "WhatsApp de l'opérateur",
    emergencia: "Urgences pendant le voyage (24 h)", emergenciaValor: "écrivez à Mila sur ce WhatsApp ; elle contacte l'opérateur",
    sinRespuesta: "Si l'opérateur ne répond pas, écrivez à Mila.",
    tel24: "Urgences 24 h de l'opérateur", oficina: "Bureau de l'opérateur (heures de bureau)",
  },
  de: {
    wa: "WhatsApp (Mila, Travel Puzzle)", correo: "E-Mail von Travel Puzzle", punto: "Treffpunkt", recogida: "Abholung",
    tel: (op: string | null) => (op ? `Telefon des Veranstalters (${op})` : "Telefon des örtlichen Veranstalters"), waOp: "WhatsApp des Veranstalters",
    emergencia: "Notfälle während der Reise (24 h)", emergenciaValor: "schreiben Sie Mila über dieses WhatsApp; sie kontaktiert den Veranstalter",
    sinRespuesta: "Wenn der Veranstalter nicht antwortet, schreiben Sie Mila.",
    tel24: "24-h-Notfallnummer des Veranstalters", oficina: "Büro des Veranstalters (Bürozeiten)",
  },
  it: {
    wa: "WhatsApp (Mila, Travel Puzzle)", correo: "E-mail di Travel Puzzle", punto: "Punto d'incontro", recogida: "Prelievo in hotel",
    tel: (op: string | null) => (op ? `Telefono dell'operatore (${op})` : "Telefono dell'operatore locale"), waOp: "WhatsApp dell'operatore",
    emergencia: "Emergenze durante il viaggio (24 h)", emergenciaValor: "scrivi a Mila su questo WhatsApp; lei contatta l'operatore",
    sinRespuesta: "Se l'operatore non risponde, scrivi a Mila.",
    tel24: "Emergenze 24 h dell'operatore", oficina: "Ufficio dell'operatore (orario d'ufficio)",
  },
} as const;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const digitos = (s: string) => s.replace(/\D/g, "");

/**
 * Teléfono del operador para el día del tour, de sus fuentes: la asistencia en destino autorizada (REQ-10798, Tangol)
 * o el contacto de emergencias de su expediente en la config de reservas (REQ-11377). null si no consta.
 */
// REQ-11191
export function telefonoOperador(proveedorId: string | null | undefined): TelefonoOperador | null {
  const id = proveedorId?.trim().toLowerCase();
  if (!id) return null;
  const a = assistanceFor(id);
  if (a) return { telefono: a.emergencyPhone, whatsapp: a.whatsapp };
  return telOperadorDe(emergenciaDe(id));
}

/** El contacto de emergencias del expediente (REQ-11377) como teléfono del operador; con `oficina` si consta. */
// REQ-11191
export function telOperadorDe(e: { telefono: string; oficina?: string | null } | null | undefined): TelefonoOperador | null {
  if (!e) return null;
  return { telefono: e.telefono, whatsapp: null, ...(e.oficina?.trim() ? { oficina: e.oficina.trim() } : {}) };
}

/** Número visible: México con el «1» de móvil como lo publica el PO (+52 1 55 3649 0320), con o sin el 1 guardado. */
const verWhatsApp = (wa: string) => displayPhone(/^521\d{10}$/.test(wa) ? `52${wa.slice(3)}` : wa);

/** Los bloques de contacto, en orden: primero Travel Puzzle, después (si hay teléfono) el operador el día del tour. */
// REQ-11191 REQ-10622
export function contactosVoucher(i: ContactosInput): BloqueContactos[] {
  const t = T[i.lang];
  const raw = digitos(i.whatsapp ?? "");
  const wa = /^\d{10,15}$/.test(raw) ? raw : WHATSAPP_NUMBER;
  const correo = i.correo && EMAIL.test(i.correo.trim()) ? i.correo.trim() : CORREO_TRAVEL_PUZZLE;
  const bloques: BloqueContactos[] = [{
    uso: "reserva",
    titulo: TITULOS_CONTACTOS[i.lang].reserva,
    filas: [
      { etiqueta: t.wa, valor: verWhatsApp(wa), href: `https://wa.me/${wa}` },
      { etiqueta: t.correo, valor: correo, href: `mailto:${correo}` },
      { etiqueta: t.emergencia, valor: t.emergenciaValor, href: `https://wa.me/${wa}` }, // REQ-10622
    ],
  }];
  const tel = i.telefonoOperador?.telefono?.trim();
  if (tel && digitos(tel).length >= 7) {
    const punto = i.puntoEncuentro?.trim();
    const op = i.operador?.trim() || null;
    const waOp = i.telefonoOperador?.whatsapp?.trim();
    const ofi = i.telefonoOperador?.oficina?.trim();
    const oficina = ofi && digitos(ofi).length >= 7 && digitos(ofi) !== digitos(tel) ? ofi : null;
    bloques.push({
      uso: "dia-del-tour",
      titulo: TITULOS_CONTACTOS[i.lang]["dia-del-tour"],
      filas: [
        ...(punto ? [{ etiqueta: i.recogida ? t.recogida : t.punto, valor: punto, href: null }] : []),
        { etiqueta: oficina ? t.tel24 : t.tel(op), valor: tel, href: `tel:+${digitos(tel)}` },
        ...(oficina ? [{ etiqueta: t.oficina, valor: oficina, href: `tel:+${digitos(oficina)}` }] : []), // REQ-11191
        ...(waOp && digitos(waOp).length >= 7 ? [{ etiqueta: t.waOp, valor: waOp, href: `https://wa.me/${digitos(waOp)}` }] : []),
        { etiqueta: "", valor: t.sinRespuesta, href: `https://wa.me/${wa}` }, // REQ-10622
      ],
    });
  }
  return bloques;
}

/** Texto plano: el título de cada bloque y una línea por contacto. */
// REQ-11191
export function contactosTexto(bloques: BloqueContactos[]): string[] {
  return bloques.flatMap((b, n) => [...(n ? [""] : []), b.titulo, ...b.filas.map((f) => `- ${f.etiqueta ? `${f.etiqueta}: ` : ""}${f.valor}`)]);
}

/** HTML para el correo (mismo estilo de cajas que el voucher), con enlaces para tocar. */
// REQ-11191
export function contactosHtml(bloques: BloqueContactos[]): string {
  const { N9, LINE } = UI;
  return bloques.map((b) => `<div data-contactos="${b.uso}" style="margin-top:14px;padding:14px 16px;border:1px solid ${LINE};border-radius:12px"><p style="margin:0 0 6px;font-weight:700;color:${N9}">${esc(b.titulo)}</p>${b.filas
    .map((f) => `<p style="margin:3px 0;font-size:13px;line-height:1.5;color:${N9}">${f.etiqueta ? `<span style="color:${B.muted}">${esc(f.etiqueta)}:</span> ` : ""}${f.href ? `<a href="${esc(f.href)}" style="color:${B.darkBlue};font-weight:600">${esc(f.valor)}</a>` : `<strong>${esc(f.valor)}</strong>`}</p>`)
    .join("")}</div>`).join("\n");
}
