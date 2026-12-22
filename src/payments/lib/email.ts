/** Correos de pago: enlace (REQ-159) y confirmación (REQ-117). Puro. */
import { botonMila, esc, kit, renderShell, UI } from "@/notifications/lib/email-layout"; // REQ-11178
import { BRAND as B } from "@/notifications/lib/brand";
import { kindLabel, type PaymentKind } from "./checkout";
import { CONTRATO_PROFECO_PATH, credenciales } from "@/legal/lib/credenciales";
import { bloqueAlternativas, sinCobro, type AlternativasCorreo } from "@/acompanamiento/lib/alternativas";
import { filaOperador, lineaOperador } from "@/booking/lib/operado-en-destino"; // REQ-10794
import { formatMoney, providerCurrencyText } from "@/trips/lib/money"; // REQ-11458
import { reclamoVuelo } from "./reclamo-vuelo"; // REQ-11553

export interface PayMailInput {
  ref: string; tripTitle: string; firstName: string; kind: PaymentKind; centavos: number; logoUrl: string;
  /** REQ-11458 (PO, 17 dic 2026): monto en la moneda del proveedor, para «Equivale a …» junto a los pesos cobrados. */
  original?: { amount: number; currency: string } | null;
  // REQ-3523 (REQ-3388): constancia de contratación (NOM-010-TUR); opcionales para no cambiar los usos de antes.
  fecha?: string | null; personas?: string; empresa?: string; siteUrl?: string;
  /** REQ-11383: antes de cuándo le confirmamos (ya formateado en el servidor); sin él, el texto de siempre. */
  confirmarAntesDe?: string | null;
  /** REQ-11331: notas de impuestos de la ficha (p. ej. el IVA de hotel en Colombia); opcionales. */
  avisos?: string[];
  /**
   * REQ-10794 (dictamen, punto 10): operador en destino de la reserva, si consta (Tour.providerTitle o la agencia del
   * viaje). Sale «Servicio operado en destino por: X» en el comprobante; sin él, no se nombra (nunca se inventa).
   */
  operador?: string | null;
  /** REQ-11178 REQ-11389: WhatsApp del sitio (WHATSAPP_NUMBER) para el botón de Mila en los correos AL CLIENTE; sin él, no sale. */
  whatsapp?: string | null;
  /** REQ-11475: idioma del cliente (TripRequest.language). Hoy solo lo usa el correo de la retención; sin él, español. */
  idioma?: string | null;
  /** REQ-11553: el viaje trae vuelo interno; sale la liga de AirHelp después de la compra. */
  vueloInterno?: boolean;
}

// REQ-11553: liga discreta de AirHelp en los correos del pago de un viaje con vuelo interno.
function reclamoBlock(i: PayMailInput, lang: string): { html: string; text: string[] } {
  if (!i.vueloInterno) return { html: "", text: [] };
  const r = reclamoVuelo(lang);
  return { html: `<p style="margin:14px 0 0;font-size:13px;line-height:1.5"><a data-reclamo href="${esc(r.url)}" target="_blank" rel="sponsored noopener noreferrer" style="color:${UI.N9};text-decoration:underline">${esc(r.label)}</a></p>`, text: ["", `${r.label}: ${r.url}`] };
}

// REQ-11331: las notas de impuestos de la ficha van también en la confirmación al cliente.
function avisosBlock(i: PayMailInput): { html: string; text: string[] } {
  const a = (i.avisos ?? []).map((x) => x.trim()).filter(Boolean);
  if (!a.length) return { html: "", text: [] };
  const titulo = { es: "Importante", en: "Important", pt: "Importante", fr: "Important", de: "Wichtig", it: "Importante" }[idiomaRetencion(i.idioma)]; // REQ-11862
  const html = `<div data-avisos style="margin-top:16px;padding:12px 16px;border:1px solid ${UI.LINE};border-radius:12px"><p style="margin:0 0 6px;font-weight:700;color:${UI.N9}">${titulo}</p>${a
    .map((l) => `<p style="margin:4px 0;font-size:13px;line-height:1.5;color:${UI.N9}">${esc(l)}</p>`).join("")}</div>`;
  return { html, text: ["", `${titulo}:`, ...a] };
}

// REQ-3523: constancia con membrete (el correo ya va con la marca) y los datos de la agencia.
/**
 * REQ-11339: la constancia también va en el voucher de la reserva en línea (REQ-11325); con `confirmada` no promete
 * «la confirmación del prestador te la enviamos» porque ese correo YA es la confirmación.
 */
// REQ-3523
export function constanciaContratacion(i: PayMailInput, opts: { confirmada?: boolean } = {}): { html: string; text: string[] } | null {
  return constancia(i, opts);
}

function constancia(i: PayMailInput, opts: { confirmada?: boolean } = {}): { html: string; text: string[] } | null {
  if (!i.empresa) return null;
  const site = (i.siteUrl ?? "https://travelpuzzle.com.mx").replace(/\/$/, "");
  const lang = idiomaRetencion(i.idioma), t = PAGOS[lang], f = RETENCION[lang]; // REQ-11862
  const legal = pieLegal(lang);
  const lineas = [
    t.constancia,
    `${t.agencia}: ${i.empresa}`,
    `${f.folio}: ${i.ref} · ${t.servicio}: ${i.tripTitle}${i.fecha ? ` · ${t.fecha}: ${i.fecha}` : ""}${i.personas ? ` · ${t.personas}: ${i.personas}` : ""}`,
    ...[lineaOperador(i.operador, lang)].filter((l): l is string => !!l), // REQ-10794
    `${t.pagado}: ${concepto(i.kind, lang)} ${t.por} ${montoConMoneda(i, lang) /* REQ-11458 */}`,
    `${legal.terminos}: ${site}/terminos · ${legal.privacidad}: ${site}/privacidad`,
    // REQ-11242 (PO, 11-12-2026, «Rescátalo con el contrato nuevo»): contrato de adhesión Profeco con su PDF.
    ...(credenciales().profeco ? [`${t.profeco} ${credenciales().profeco}: ${site}${CONTRATO_PROFECO_PATH}`] : []),
    ...(opts.confirmada ? [] : [t.llega]),
  ];
  // REQ-11862 (UX-71, UX-102): el título es encabezado y en el HTML el enlace lleva su nombre, no la dirección; el texto plano la conserva.
  const enlazada = (l: string) => esc(l).replace(/([^·:]+?): (https?:\/\/[^\s·]+)/g, (_, nombre: string, url: string) => `${/^\s/.test(nombre) ? " " : ""}<a href="${url}" style="color:${UI.N9};text-decoration:underline">${nombre.trim()}</a>`);
  const html = `<div style="margin-top:18px;padding:14px 16px;border:1px solid ${UI.LINE};border-radius:12px"><h2 style="margin:0 0 6px;font-size:16px;color:${UI.N9}">${esc(lineas[0])}</h2>${lineas
    .slice(1).map((l) => `<p style="margin:4px 0;font-size:13px;line-height:1.5;color:${UI.N9}">${enlazada(l)}</p>`).join("")}</div>`;
  return { html, text: lineas };
}

/** REQ-11862: nombres de los enlaces legales en el idioma. */
const pieLegal = (lang: IdiomaRetencion) => ({
  es: { terminos: "Términos y condiciones", privacidad: "Aviso de privacidad" }, en: { terminos: "Terms and conditions", privacidad: "Privacy notice" },
  pt: { terminos: "Termos e condições", privacidad: "Aviso de privacidade" }, fr: { terminos: "Conditions générales", privacidad: "Avis de confidentialité" },
  de: { terminos: "Geschäftsbedingungen", privacidad: "Datenschutzhinweis" }, it: { terminos: "Termini e condizioni", privacidad: "Informativa sulla privacy" },
})[lang];

const LABELS = { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México", slogan: "Te armamos tu viaje" };

export function formatMXN(centavos: number): string {
  const n = centavos / 100;
  const s = n.toLocaleString("es-MX", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
  return `MXN $${s}`;
}

/**
 * REQ-11178 REQ-11389 (PO, 16-12-2026): botón «Escríbele a Mila por WhatsApp» con el folio, solo en los correos al cliente
 * (los «Aviso interno» no lo llevan).
 */
// REQ-11178 REQ-11389
function mila(i: PayMailInput, quiero: string, secundario = false) {
  return botonMila({ whatsapp: i.whatsapp, lang: idiomaRetencion(i.idioma) /* REQ-11862 */, folio: i.ref, viaje: i.tripTitle, quiero, secundario });
}

function shell(subject: string, preheader: string, i: PayMailInput, body: string) {
  const lang = idiomaRetencion(i.idioma); // REQ-11862
  return renderShell({ lang, subject, preheader, logoUrl: i.logoUrl, labels: { ...LABELS, slogan: RETENCION[lang].slogan }, body });
}

function tabla(rows: [string, string][]) {
  const { N9, LINE, SOFT } = UI;
  return `<table role="presentation" style="margin-top:16px;width:100%;background:${SOFT};border:1px solid ${LINE};border-radius:12px;padding:10px 16px">${rows
    .map(([k, v]) => `<tr><td style="padding:6px 0;color:${B.muted};font-size:13px;width:110px">${esc(k)}</td><td style="padding:6px 0;color:${N9};font-size:14px;font-weight:600">${esc(v)}</td></tr>`)
    .join("")}</table>`;
}

/** REQ-11458: pesos cobrados y, si el proveedor cobra en otra moneda, su equivalente («Equivale a $45 USD»). */
export function montoConMoneda(i: Pick<PayMailInput, "centavos" | "original">, lang = "es"): string {
  const o = i.original;
  if (!o || o.currency === "MXN" || !(o.amount > 0) || (o.currency !== "USD" && o.currency !== "EUR")) return formatMXN(i.centavos);
  return `${formatMXN(i.centavos)} (${providerCurrencyText(formatMoney(o.amount, o.currency, lang), lang)})`;
}

/** `conOperador` (REQ-10794): la fila del operador en el resumen, para los comprobantes que no llevan constancia. */
function summary(i: PayMailInput, conOperador = false) {
  const lang = idiomaRetencion(i.idioma), t = RETENCION[lang]; // REQ-11862
  const rows: [string, string][] = [[t.folio, i.ref], [t.viaje, i.tripTitle], ...(conOperador ? filaOperador(i.operador, lang) : []), [t.concepto, concepto(i.kind, lang)], [t.monto, montoConMoneda(i, lang) /* REQ-11458 */]];
  return { html: tabla(rows), text: rows.map(([k, v]) => `${k}: ${v}`) };
}

/**
 * REQ-11862: textos de enlace de pago, pago recibido, liberación y constancia en el idioma de la compra, sin «asesor»
 * (quien escribe es Travel Puzzle y Mila). Las filas del resumen reutilizan las etiquetas de RETENCION.
 */
const PAGOS: Record<IdiomaRetencion, {
  linkAsunto: string; linkLead: (n: string) => string; linkNota: string; pagar: string; dudaPago: string;
  paidAsunto: string; paidTitulo: string; titConfirmada: string; paidLead: (n: string) => string; paidConfirmada: (n: string) => string; duda: string;
  libreAsunto: string; libreTitulo: string; libreLead: (n: string, m: string) => string; conAlt: string; sinAlt: string; otraFecha: string;
  anticipo: string; saldo: string;
  constancia: string; agencia: string; servicio: string; fecha: string; personas: string; pagado: string; por: string; profeco: string; llega: string;
}> = {
  es: {
    linkAsunto: "Tu enlace de pago", linkLead: (n) => `Hola ${n}, confirmamos lugar para tu viaje. Puedes pagar con tarjeta en el enlace seguro de Stripe.`, linkNota: "El enlace es válido por 24 horas. Si vence, escríbenos y te mandamos uno nuevo.", pagar: "Pagar en Stripe", dudaPago: "tengo una duda sobre mi pago",
    paidAsunto: "Recibimos tu pago", paidTitulo: "Pago recibido", titConfirmada: "Reserva confirmada", paidLead: (n) => `Gracias, ${n}. Recibimos tu pago; te escribimos con la confirmación de tu viaje.`, paidConfirmada: (n) => `Gracias, ${n}. Hicimos el cargo: tu reserva ya está confirmada por el operador.`, duda: "tengo una duda",
    libreAsunto: "Liberamos tu tarjeta", libreTitulo: "Tu tarjeta quedó libre", libreLead: (n, m) => `Hola ${n}, no pudimos confirmar tu viaje y liberamos la retención de ${m} en tu tarjeta, sin cargo. Tu banco puede tardar unos días en mostrarlo.`,
    conAlt: "Puedes elegir otra fecha del mismo tour u otra opción en la misma ciudad aquí abajo; si prefieres, escríbenos y te ayudamos.", sinAlt: "Si quieres, escríbenos y te ayudamos a elegir otra fecha u otra opción.", otraFecha: "quiero elegir otra fecha u otra opción",
    anticipo: "Anticipo", saldo: "Saldo", constancia: "Constancia de contratación", agencia: "Agencia", servicio: "Servicio", fecha: "Fecha", personas: "Personas", pagado: "Pago recibido", por: "por", profeco: "Contrato de adhesión registrado ante Profeco No.", llega: "La confirmación del prestador final te la enviamos en cuanto la emita.",
  },
  en: {
    linkAsunto: "Your payment link", linkLead: (n) => `Hi ${n}, we have a place for your trip. You can pay by card through Stripe's secure link.`, linkNota: "The link is valid for 24 hours. If it expires, write to us and we'll send a new one.", pagar: "Pay with Stripe", dudaPago: "I have a question about my payment",
    paidAsunto: "We received your payment", paidTitulo: "Payment received", titConfirmada: "Booking confirmed", paidLead: (n) => `Thank you, ${n}. We received your payment and will write to you with your trip confirmation.`, paidConfirmada: (n) => `Thank you, ${n}. Your card has been charged: your booking is already confirmed by the operator.`, duda: "I have a question",
    libreAsunto: "We released your card", libreTitulo: "Your card is free", libreLead: (n, m) => `Hi ${n}, we couldn't confirm your trip, so we released the ${m} hold on your card. You were not charged. Your bank may take a few days to show it.`,
    conAlt: "You can pick another date for the same tour or another option in the same city below, or write to us and we'll help.", sinAlt: "Write to us and we'll help you pick another date or option.", otraFecha: "I'd like to pick another date or option",
    anticipo: "Deposit", saldo: "Balance", constancia: "Proof of booking", agencia: "Agency", servicio: "Service", fecha: "Date", personas: "Travelers", pagado: "Payment received", por: "of", profeco: "Consumer contract registered with Profeco No.", llega: "We'll send you the provider's confirmation as soon as it is issued.",
  },
  pt: {
    linkAsunto: "Seu link de pagamento", linkLead: (n) => `Olá ${n}, temos vaga para sua viagem. Você pode pagar com cartão pelo link seguro da Stripe.`, linkNota: "O link vale por 24 horas. Se vencer, escreva para nós e enviamos outro.", pagar: "Pagar na Stripe", dudaPago: "tenho uma dúvida sobre meu pagamento",
    paidAsunto: "Recebemos seu pagamento", paidTitulo: "Pagamento recebido", titConfirmada: "Reserva confirmada", paidLead: (n) => `Obrigado, ${n}. Recebemos seu pagamento e vamos enviar a confirmação da sua viagem.`, paidConfirmada: (n) => `Obrigado, ${n}. A cobrança foi feita: sua reserva já está confirmada pelo operador.`, duda: "tenho uma dúvida",
    libreAsunto: "Liberamos seu cartão", libreTitulo: "Seu cartão está livre", libreLead: (n, m) => `Olá ${n}, não conseguimos confirmar sua viagem e liberamos a retenção de ${m} no seu cartão, sem cobrança. Seu banco pode levar alguns dias para mostrar.`,
    conAlt: "Você pode escolher outra data do mesmo passeio ou outra opção na mesma cidade abaixo; se preferir, escreva para nós.", sinAlt: "Escreva para nós e ajudamos você a escolher outra data ou opção.", otraFecha: "quero escolher outra data ou opção",
    anticipo: "Sinal", saldo: "Saldo", constancia: "Comprovante de contratação", agencia: "Agência", servicio: "Serviço", fecha: "Data", personas: "Viajantes", pagado: "Pagamento recebido", por: "de", profeco: "Contrato de adesão registrado na Profeco nº", llega: "Enviaremos a confirmação do prestador assim que for emitida.",
  },
  fr: {
    linkAsunto: "Votre lien de paiement", linkLead: (n) => `Bonjour ${n}, nous avons de la place pour votre voyage. Vous pouvez payer par carte via le lien sécurisé Stripe.`, linkNota: "Le lien est valable 24 heures. S'il expire, écrivez-nous et nous vous en enverrons un autre.", pagar: "Payer sur Stripe", dudaPago: "j'ai une question sur mon paiement",
    paidAsunto: "Nous avons reçu votre paiement", paidTitulo: "Paiement reçu", titConfirmada: "Réservation confirmée", paidLead: (n) => `Merci, ${n}. Nous avons reçu votre paiement et vous écrirons avec la confirmation de votre voyage.`, paidConfirmada: (n) => `Merci, ${n}. Votre carte a été débitée : votre réservation est déjà confirmée par l'opérateur.`, duda: "j'ai une question",
    libreAsunto: "Nous avons libéré votre carte", libreTitulo: "Votre carte est libérée", libreLead: (n, m) => `Bonjour ${n}, nous n'avons pas pu confirmer votre voyage et avons libéré le blocage de ${m} sur votre carte, sans débit. Votre banque peut mettre quelques jours à l'afficher.`,
    conAlt: "Vous pouvez choisir ci-dessous une autre date pour la même visite ou une autre option dans la même ville, ou nous écrire.", sinAlt: "Écrivez-nous et nous vous aiderons à choisir une autre date ou option.", otraFecha: "je voudrais choisir une autre date ou option",
    anticipo: "Acompte", saldo: "Solde", constancia: "Attestation de réservation", agencia: "Agence", servicio: "Service", fecha: "Date", personas: "Voyageurs", pagado: "Paiement reçu", por: "de", profeco: "Contrat d'adhésion enregistré auprès de la Profeco n°", llega: "Nous vous enverrons la confirmation du prestataire dès qu'elle sera émise.",
  },
  de: {
    linkAsunto: "Ihr Zahlungslink", linkLead: (n) => `Hallo ${n}, wir haben einen Platz für Ihre Reise. Sie können per Karte über den sicheren Stripe-Link bezahlen.`, linkNota: "Der Link gilt 24 Stunden. Läuft er ab, schreiben Sie uns und wir senden einen neuen.", pagar: "Mit Stripe bezahlen", dudaPago: "ich habe eine Frage zu meiner Zahlung",
    paidAsunto: "Wir haben Ihre Zahlung erhalten", paidTitulo: "Zahlung erhalten", titConfirmada: "Buchung bestätigt", paidLead: (n) => `Danke, ${n}. Wir haben Ihre Zahlung erhalten und schreiben Ihnen mit der Bestätigung Ihrer Reise.`, paidConfirmada: (n) => `Danke, ${n}. Ihre Karte wurde belastet: Ihre Buchung ist bereits vom Veranstalter bestätigt.`, duda: "ich habe eine Frage",
    libreAsunto: "Wir haben Ihre Karte freigegeben", libreTitulo: "Ihre Karte ist wieder frei", libreLead: (n, m) => `Hallo ${n}, wir konnten Ihre Reise nicht bestätigen und haben die Reservierung von ${m} auf Ihrer Karte aufgehoben, ohne Abbuchung. Ihre Bank zeigt das eventuell erst in einigen Tagen an.`,
    conAlt: "Unten können Sie einen anderen Termin derselben Tour oder eine andere Option in derselben Stadt wählen, oder schreiben Sie uns.", sinAlt: "Schreiben Sie uns, wir helfen Ihnen bei einem anderen Termin oder Angebot.", otraFecha: "ich möchte einen anderen Termin oder ein anderes Angebot",
    anticipo: "Anzahlung", saldo: "Restbetrag", constancia: "Buchungsnachweis", agencia: "Agentur", servicio: "Leistung", fecha: "Datum", personas: "Reisende", pagado: "Zahlung erhalten", por: "über", profeco: "Verbrauchervertrag, registriert bei Profeco Nr.", llega: "Die Bestätigung des Leistungsträgers senden wir Ihnen, sobald sie vorliegt.",
  },
  it: {
    linkAsunto: "Il tuo link di pagamento", linkLead: (n) => `Ciao ${n}, abbiamo posto per il tuo viaggio. Puoi pagare con carta tramite il link sicuro di Stripe.`, linkNota: "Il link vale 24 ore. Se scade, scrivici e te ne inviamo un altro.", pagar: "Paga su Stripe", dudaPago: "ho una domanda sul mio pagamento",
    paidAsunto: "Abbiamo ricevuto il tuo pagamento", paidTitulo: "Pagamento ricevuto", titConfirmada: "Prenotazione confermata", paidLead: (n) => `Grazie, ${n}. Abbiamo ricevuto il tuo pagamento e ti scriveremo con la conferma del viaggio.`, paidConfirmada: (n) => `Grazie, ${n}. L'addebito è stato effettuato: la tua prenotazione è già confermata dall'operatore.`, duda: "ho una domanda",
    libreAsunto: "Abbiamo sbloccato la tua carta", libreTitulo: "La tua carta è libera", libreLead: (n, m) => `Ciao ${n}, non siamo riusciti a confermare il viaggio e abbiamo sbloccato l'importo di ${m} sulla tua carta, senza addebito. La banca può impiegare qualche giorno a mostrarlo.`,
    conAlt: "Qui sotto puoi scegliere un'altra data dello stesso tour o un'altra opzione nella stessa città, oppure scrivici.", sinAlt: "Scrivici e ti aiutiamo a scegliere un'altra data o opzione.", otraFecha: "vorrei scegliere un'altra data o opzione",
    anticipo: "Acconto", saldo: "Saldo", constancia: "Attestazione di prenotazione", agencia: "Agenzia", servicio: "Servizio", fecha: "Data", personas: "Viaggiatori", pagado: "Pagamento ricevuto", por: "di", profeco: "Contratto di adesione registrato presso Profeco n.", llega: "Ti invieremo la conferma del fornitore appena sarà emessa.",
  },
};

/** REQ-11862: el concepto del pago en el idioma de la compra. */
const concepto = (k: PaymentKind, lang: IdiomaRetencion) =>
  lang === "es" ? kindLabel(k) : k === "total" ? RETENCION[lang].total : k === "anticipo" ? PAGOS[lang].anticipo : PAGOS[lang].saldo;

// REQ-159 / REQ-116 REQ-11862
export function buildPaymentLinkEmail(i: PayMailInput, url: string) {
  const lang = idiomaRetencion(i.idioma), t = PAGOS[lang];
  const subject = `Travel Puzzle / ${t.linkAsunto} · ${i.ref}`;
  const lead = t.linkLead(i.firstName);
  const s = summary(i);
  const m = mila(i, t.dudaPago, true);
  const body = `<tr><td style="padding:26px 26px 0">
<h1 style="margin:0 0 8px;font-size:24px;line-height:1.2;color:${UI.N9}">${esc(t.linkAsunto)}</h1>
<p style="font-size:15px;line-height:1.55;color:${UI.N9};margin:0">${esc(lead)}</p>
${s.html}${avisosBlock(i).html}
<p style="font-size:12px;color:${B.muted};margin:12px 0 0">${esc(t.linkNota)}</p>
</td></tr>
<tr><td style="padding:22px 26px 0">${kit().primary(url, t.pagar)}</td></tr>
${m.html}`;
  const text = [subject, "", lead, "", ...s.text, ...avisosBlock(i).text, "", `${t.pagar}: ${url}`, "", t.linkNota, ...(m.text ? ["", m.text] : [])].join("\n");
  return { subject, html: shell(subject, lead, i, body), text };
}

// REQ-117 REQ-10794 REQ-11862
export function buildPaidCustomerEmail(i: PayMailInput, opts: { confirmada?: boolean } = {}) {
  const lang = idiomaRetencion(i.idioma), t = PAGOS[lang];
  const subject = `Travel Puzzle / ${t.paidAsunto} · ${i.ref}`;
  const lead = opts.confirmada ? t.paidConfirmada(i.firstName) : t.paidLead(i.firstName);
  const c = constancia(i, opts); // REQ-3523
  const s = summary(i, !c); // REQ-10794: el operador va en la constancia; sin constancia, en el resumen
  const m = mila(i, t.duda);
  const body = `<tr><td style="padding:26px 26px 0">
<h1 style="margin:0 0 8px;font-size:24px;line-height:1.2;color:${UI.N9}">${esc(opts.confirmada ? t.titConfirmada : t.paidTitulo) /* UX-101 */}</h1>
<p style="font-size:15px;line-height:1.55;color:${UI.N9};margin:0">${esc(lead)}</p>
${s.html}${avisosBlock(i).html}${reclamoBlock(i, lang).html}${c ? c.html : ""}
</td></tr>
${m.html}`;
  const text = [subject, "", lead, "", ...s.text, ...avisosBlock(i).text, ...reclamoBlock(i, lang).text, ...(c ? ["", ...c.text] : []), ...(m.text ? ["", m.text] : [])].join("\n");
  return { subject, html: shell(subject, lead, i, body), text };
}

// REQ-117
export function buildPaidTeamEmail(i: PayMailInput, adminUrl: string) {
  const subject = `Pago recibido ${i.ref} · ${kindLabel(i.kind)} ${formatMXN(i.centavos)}`;
  const lines = [`Folio: ${i.ref}`, `Viaje: ${i.tripTitle}`, `Concepto: ${kindLabel(i.kind)}`, `Monto: ${formatMXN(i.centavos)}`, "", `Panel: ${adminUrl}`];
  const text = lines.join("\n");
  // REQ-302: el aviso interno también lleva el encabezado con el logo (antes era un <pre> suelto).
  const body = `<tr><td style="padding:26px"><h1 style="margin:0 0 10px;font-size:22px;color:${UI.N9}">${esc(subject)}</h1><pre style="font-family:inherit;font-size:14px;line-height:1.6;color:${UI.N9};white-space:pre-wrap;margin:0">${esc(text)}</pre></td></tr>`;
  const html = renderShell({ lang: "es", subject, preheader: `${i.ref} · ${kindLabel(i.kind)}`, logoUrl: i.logoUrl, labels: { ...LABELS, footer: "Aviso interno · Travel Puzzle" }, body });
  return { subject, html, text };
}

/**
 * REQ-11475 (PO, 16-12-2026, por el coordinador: «el correo de la retención debe salir en los 6 idiomas del sitio, como
 * las otras vías y como hacen los referentes»): textos del correo «Tu tarjeta está retenida» en es, en, pt, fr, de, it.
 * Mismo contenido que /viajes/gracias (REQ-11373, REQ-11428): retención, que no es un cobro, plazo y liberación sin cargo.
 */
export const IDIOMAS_RETENCION = ["es", "en", "pt", "fr", "de", "it"] as const;
export type IdiomaRetencion = (typeof IDIOMAS_RETENCION)[number];
const RETENCION: Record<IdiomaRetencion, {
  asunto: string; titulo: string; lead: (n: string, m: string) => string; antes: (f: string) => string; sinPlazo: string;
  folio: string; viaje: string; concepto: string; total: string; monto: string; importante: string; mila: string; slogan: string;
}> = {
  es: {
    asunto: "Recibimos tu solicitud", titulo: "Tu tarjeta está retenida",
    lead: (n, m) => `Hola ${n}, recibimos tu solicitud y retuvimos ${m} en tu tarjeta. Todavía no se cobra: lo confirmamos con el proveedor y, solo si hay lugar, se hace el cobro.`,
    antes: (f) => `Ya le pedimos tu lugar al operador y te confirmamos antes del ${f}. Si no hay lugar o el operador no confirma, liberamos la retención sin costo para ti.`,
    sinPlazo: "Si no hay lugar o el proveedor no confirma, el dinero se libera en tu tarjeta sin costo para ti. La retención dura hasta 7 días; te escribiremos antes.",
    folio: "Folio", viaje: "Viaje", concepto: "Concepto", total: "Pago total", monto: "Monto", importante: "Importante", mila: "quiero saber cómo va mi solicitud", slogan: "Te armamos tu viaje",
  },
  en: {
    asunto: "We received your request", titulo: "Your card is on hold",
    lead: (n, m) => `Hi ${n}, we received your request and placed a hold of ${m} on your card. You haven't been charged: we confirm with the operator and you're only charged if there's space.`,
    antes: (f) => `We've already asked the operator for your spot and will confirm before ${f}. If there's no space or the operator doesn't confirm, we release the hold at no cost to you.`,
    sinPlazo: "If there's no space or the operator doesn't confirm, the money is released on your card at no cost to you. The hold lasts up to 7 days; we'll write to you before then.",
    folio: "Reference", viaje: "Trip", concepto: "Item", total: "Full payment", monto: "Amount", importante: "Important", mila: "I'd like to know how my request is going", slogan: "We build your trip",
  },
  pt: {
    asunto: "Recebemos sua solicitação", titulo: "Seu cartão está com uma retenção",
    lead: (n, m) => `Olá ${n}, recebemos sua solicitação e fizemos uma retenção de ${m} no seu cartão. Ainda não é uma cobrança: confirmamos com o operador e só cobramos se houver vaga.`,
    antes: (f) => `Já pedimos sua vaga ao operador e confirmamos antes de ${f}. Se não houver vaga ou o operador não confirmar, liberamos a retenção sem custo para você.`,
    sinPlazo: "Se não houver vaga ou o operador não confirmar, o valor é liberado no seu cartão sem custo para você. A retenção dura até 7 dias; escreveremos antes disso.",
    folio: "Código", viaje: "Viagem", concepto: "Item", total: "Pagamento total", monto: "Valor", importante: "Importante", mila: "quero saber como está minha solicitação", slogan: "Montamos sua viagem",
  },
  fr: {
    asunto: "Nous avons reçu votre demande", titulo: "Un montant est bloqué sur votre carte",
    lead: (n, m) => `Bonjour ${n}, nous avons reçu votre demande et bloqué ${m} sur votre carte. Ce n'est pas encore un débit : nous confirmons auprès de l'opérateur et vous n'êtes débité que s'il y a de la place.`,
    antes: (f) => `Nous avons déjà demandé votre place à l'opérateur et vous confirmons avant le ${f}. S'il n'y a pas de place ou si l'opérateur ne confirme pas, nous libérons le blocage sans frais pour vous.`,
    sinPlazo: "S'il n'y a pas de place ou si l'opérateur ne confirme pas, le montant est libéré sur votre carte sans frais pour vous. Le blocage dure jusqu'à 7 jours ; nous vous écrirons avant.",
    folio: "Référence", viaje: "Voyage", concepto: "Objet", total: "Paiement total", monto: "Montant", importante: "Important", mila: "je voudrais savoir où en est ma demande", slogan: "Nous construisons votre voyage",
  },
  de: {
    asunto: "Wir haben Ihre Anfrage erhalten", titulo: "Auf Ihrer Karte ist ein Betrag reserviert",
    lead: (n, m) => `Hallo ${n}, wir haben Ihre Anfrage erhalten und ${m} auf Ihrer Karte reserviert. Das ist noch keine Abbuchung: Wir bestätigen mit dem Veranstalter und buchen nur ab, wenn ein Platz frei ist.`,
    antes: (f) => `Wir haben den Veranstalter bereits um Ihren Platz gebeten und bestätigen vor ${f}. Gibt es keinen Platz oder bestätigt der Veranstalter nicht, geben wir die Reservierung kostenlos frei.`,
    sinPlazo: "Gibt es keinen Platz oder bestätigt der Veranstalter nicht, wird der Betrag auf Ihrer Karte kostenlos freigegeben. Die Reservierung gilt bis zu 7 Tage; wir schreiben Ihnen vorher.",
    folio: "Referenz", viaje: "Reise", concepto: "Posten", total: "Gesamtzahlung", monto: "Betrag", importante: "Wichtig", mila: "ich möchte wissen, wie es um meine Anfrage steht", slogan: "Wir planen Ihre Reise",
  },
  it: {
    asunto: "Abbiamo ricevuto la tua richiesta", titulo: "Un importo è bloccato sulla tua carta",
    lead: (n, m) => `Ciao ${n}, abbiamo ricevuto la tua richiesta e bloccato ${m} sulla tua carta. Non è ancora un addebito: confermiamo con l'operatore e addebitiamo solo se c'è posto.`,
    antes: (f) => `Abbiamo già chiesto il tuo posto all'operatore e ti confermiamo entro ${f}. Se non c'è posto o l'operatore non conferma, sblocchiamo l'importo senza costi per te.`,
    sinPlazo: "Se non c'è posto o l'operatore non conferma, l'importo viene sbloccato sulla tua carta senza costi per te. Il blocco dura fino a 7 giorni; ti scriveremo prima.",
    folio: "Codice", viaje: "Viaggio", concepto: "Voce", total: "Pagamento totale", monto: "Importo", importante: "Importante", mila: "vorrei sapere a che punto è la mia richiesta", slogan: "Costruiamo il tuo viaggio",
  },
};

/** REQ-11475: idioma del correo de la retención; lo que no sea uno de los 6 del sitio cae en español. */
// REQ-11475
export function idiomaRetencion(v: string | null | undefined): IdiomaRetencion {
  const k = String(v ?? "").trim().slice(0, 2).toLowerCase();
  return (IDIOMAS_RETENCION as readonly string[]).includes(k) ? (k as IdiomaRetencion) : "es";
}

// REQ-3482 REQ-10794 REQ-11475
export function buildHeldCustomerEmail(i: PayMailInput) {
  const lang = idiomaRetencion(i.idioma);
  const t = RETENCION[lang];
  const subject = `Travel Puzzle / ${t.asunto} · ${i.ref}`;
  const lead = t.lead(i.firstName, formatMXN(i.centavos));
  // REQ-11383: un solo correo del evento de la retención, con el plazo (la solicitud al operador ya salió en este momento).
  const note = i.confirmarAntesDe ? t.antes(i.confirmarAntesDe) : t.sinPlazo;
  const rows: [string, string][] = [[t.folio, i.ref], [t.viaje, i.tripTitle], ...filaOperador(i.operador, lang), [t.concepto, t.total], [t.monto, montoConMoneda(i, lang) /* REQ-11458 */]]; // REQ-10794
  const s = { html: tabla(rows), text: rows.map(([k, v]) => `${k}: ${v}`) };
  const av = (i.avisos ?? []).map((x) => x.trim()).filter(Boolean);
  const avisos = av.length
    ? { html: `<div data-avisos style="margin-top:16px;padding:12px 16px;border:1px solid ${UI.LINE};border-radius:12px"><p style="margin:0 0 6px;font-weight:700;color:${UI.N9}">${esc(t.importante)}</p>${av
        .map((l) => `<p style="margin:4px 0;font-size:13px;line-height:1.5;color:${UI.N9}">${esc(l)}</p>`).join("")}</div>`, text: ["", `${t.importante}:`, ...av] }
    : { html: "", text: [] as string[] };
  const m = botonMila({ whatsapp: i.whatsapp, lang, folio: i.ref, viaje: i.tripTitle, quiero: t.mila }); // REQ-11476
  const body = `<tr><td style="padding:26px 26px 0">
<h1 style="margin:0 0 8px;font-size:24px;line-height:1.2;color:${UI.N9}">${esc(t.titulo)}</h1>
<p style="font-size:15px;line-height:1.55;color:${UI.N9};margin:0">${esc(lead)}</p>
${s.html}${avisos.html}${reclamoBlock(i, lang).html}
<p style="font-size:12px;color:${B.muted};margin:12px 0 0">${esc(note)}</p>
</td></tr>
${m.html}`;
  const text = [subject, "", lead, "", ...s.text, ...avisos.text, ...reclamoBlock(i, lang).text, "", note, ...(m.text ? ["", m.text] : [])].join("\n");
  const html = renderShell({ lang, subject, preheader: lead, logoUrl: i.logoUrl, labels: { ...LABELS, slogan: t.slogan }, body }); // REQ-11476: pie legal en los 6 idiomas
  return { subject, html, text };
}

// REQ-3482
export function buildHeldTeamEmail(i: PayMailInput, adminUrl: string) {
  const subject = `Tarjeta retenida ${i.ref} · ${formatMXN(i.centavos)}`;
  const lines = [`Folio: ${i.ref}`, `Viaje: ${i.tripTitle}`, `Monto retenido: ${formatMXN(i.centavos)}`, "", "Falta confirmar con el proveedor: si hay lugar se cobra; si no, se libera.", "", `Panel: ${adminUrl}`];
  const text = lines.join("\n");
  const body = `<tr><td style="padding:26px"><h1 style="margin:0 0 10px;font-size:22px;color:${UI.N9}">${esc(subject)}</h1><pre style="font-family:inherit;font-size:14px;line-height:1.6;color:${UI.N9};white-space:pre-wrap;margin:0">${esc(text)}</pre></td></tr>`;
  const html = renderShell({ lang: "es", subject, preheader: `${i.ref} · retenida`, logoUrl: i.logoUrl, labels: { ...LABELS, footer: "Aviso interno · Travel Puzzle" }, body });
  return { subject, html, text };
}

// REQ-3483 · REQ-11360: «no se te cobró», calendario de la misma ficha y 2-3 alternativas de la misma ciudad (si hay). REQ-11862
export function buildReleasedCustomerEmail(i: PayMailInput, alt?: AlternativasCorreo | null) {
  const lang = idiomaRetencion(i.idioma), t = PAGOS[lang];
  const subject = `Travel Puzzle / ${t.libreAsunto} · ${i.ref}`;
  const lead = t.libreLead(i.firstName, formatMXN(i.centavos));
  const b = bloqueAlternativas(alt, lang);
  const note = `${sinCobro(lang)} ${b.text.length ? t.conAlt : t.sinAlt}`;
  const s = summary({ ...i, kind: "total" });
  const m = mila(i, t.otraFecha);
  const body = `<tr><td style="padding:26px 26px 0">
<h1 style="margin:0 0 8px;font-size:24px;line-height:1.2;color:${UI.N9}">${esc(t.libreTitulo)}</h1>
<p style="font-size:15px;line-height:1.55;color:${UI.N9};margin:0">${esc(lead)}</p>
${s.html}
<p style="font-size:13px;color:${UI.N9};margin:12px 0 0">${esc(note)}</p>
${b.html}
</td></tr>
${m.html}`;
  const text = [subject, "", lead, "", ...s.text, "", note, ...(b.text.length ? ["", ...b.text] : []), ...(m.text ? ["", m.text] : [])].join("\n");
  return { subject, html: shell(subject, lead, i, body), text };
}

// REQ-3483
export function buildReleasedTeamEmail(i: PayMailInput, adminUrl: string, reason?: string) {
  const subject = `Retención liberada ${i.ref} · ${formatMXN(i.centavos)}`;
  const lines = [`Folio: ${i.ref}`, `Viaje: ${i.tripTitle}`, `Monto liberado: ${formatMXN(i.centavos)}`, ...(reason ? [`Motivo: ${reason}`] : []), "", `Panel: ${adminUrl}`];
  const text = lines.join("\n");
  const body = `<tr><td style="padding:26px"><h1 style="margin:0 0 10px;font-size:22px;color:${UI.N9}">${esc(subject)}</h1><pre style="font-family:inherit;font-size:14px;line-height:1.6;color:${UI.N9};white-space:pre-wrap;margin:0">${esc(text)}</pre></td></tr>`;
  const html = renderShell({ lang: "es", subject, preheader: `${i.ref} · liberada`, logoUrl: i.logoUrl, labels: { ...LABELS, footer: "Aviso interno · Travel Puzzle" }, body });
  return { subject, html, text };
}

// REQ-3484
export function buildHoldNoticeTeamEmail(i: PayMailInput, adminUrl: string, daysLeft: number) {
  const dias = daysLeft === 1 ? "1 día" : `${daysLeft} días`;
  const subject = `Retención por vencer ${i.ref} · quedan ${dias}`;
  const text = [
    `Folio: ${i.ref}`, `Viaje: ${i.tripTitle}`, `Monto retenido: ${formatMXN(i.centavos)}`, "",
    `Quedan ${dias} para confirmar con el proveedor y cobrar. Si no se cobra, la retención se libera sola y la reserva se cierra.`, "",
    `Panel: ${adminUrl}`,
  ].join("\n");
  const body = `<tr><td style="padding:26px"><h1 style="margin:0 0 10px;font-size:22px;color:${UI.N9}">${esc(subject)}</h1><pre style="font-family:inherit;font-size:14px;line-height:1.6;color:${UI.N9};white-space:pre-wrap;margin:0">${esc(text)}</pre></td></tr>`;
  const html = renderShell({ lang: "es", subject, preheader: `${i.ref} · quedan ${dias}`, logoUrl: i.logoUrl, labels: { ...LABELS, footer: "Aviso interno · Travel Puzzle" }, body });
  return { subject, html, text };
}
