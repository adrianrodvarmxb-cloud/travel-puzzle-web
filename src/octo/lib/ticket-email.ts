/** Correos de la compra directa de Big Bus (ola 3). Puro. */
import { reembolsoTotal } from "@/payments/lib/reembolso-total"; // REQ-11403
import { esc, kit, renderShell, supportCard, whatsappUrl, UI, BOTON_MILA, botonMila, mensajeMila } from "@/notifications/lib/email-layout"; // REQ-11178
import { BRAND as B } from "@/notifications/lib/brand";
import { contactosHtml, contactosTexto, contactosVoucher, filaOperador, telefonoOperador } from "@/booking/lib/contactos-voucher"; // REQ-11191 REQ-11133
import { fechaLarga } from "@/tangol/lib/voucher";
import { idiomaCompra } from "@/i18n/lib/locales"; // REQ-11537
import type { Delivery } from "./booking-flow";

export type TicketLang = "es" | "en" | "pt" | "fr" | "de" | "it"; // REQ-11538

export interface TicketMailInput {
  ref: string;
  title: string;
  date: string;
  pax: string;
  firstName: string;
  logoUrl: string;
  /** REQ-11368 · REQ-11538: idioma de la compra (6 idiomas); sin él, español. */
  lang?: string;
  /** REQ-11368: WhatsApp del sitio (WHATSAPP_NUMBER) para la tarjeta de ayuda. */
  whatsapp?: string;
  /** REQ-11358: enlaces «Agregar a mi calendario»; opcional. */
  calendario?: { google: string; outlook: string } | null;
  /** REQ-11133: nombre del operador si se tiene (sale «Servicio operado en destino por: X»); sin él, no se nombra. */
  operador?: string | null;
  /** REQ-11191: id del proveedor para el teléfono del operador el día del tour (sin dato, ese bloque no sale). */
  proveedor?: string | null;
}

/** REQ-11368: textos del boleto en es/en (como el voucher de Tangol). REQ-11403 (decide REQ-11391): en plazo, reembolso total en pesos; sin plazo de devolución. */
const TT = {
  es: {
    subject: (ref: string) => `Travel Puzzle / Tu boleto · ${ref}`,
    hero: "Tu boleto",
    lead: (n: string) => `Listo, ${n}. Tu compra quedó confirmada. Muestra el código en tu celular al subir.`,
    ref: "Folio Travel Puzzle", exp: "Experiencia", date: "Fecha", pax: "Personas", op: "Referencia del operador",
    code: "Código de tu reserva", ticket: (n: number) => `Boleto ${n}`, codeShort: "Código", pdf: "Abrir boleto (PDF con QR)",
    policyTitle: "Cancelaciones y cambios",
    policy: [
      "Si necesitas cancelar o cambiar algo, escríbenos por WhatsApp con tu folio o entra a Mis reservas en tu cuenta de Travel Puzzle.",
      "Revisamos con el operador si tu boleto todavía se puede cancelar según su opción (un boleto usado o con la fecha pasada ya no se puede). Si el operador acepta la cancelación dentro de su plazo, te reembolsamos el total de lo que pagaste, en pesos.", // REQ-11403
    ],
    help: "¿Dudas antes de subir?", waSub: "Toca el botón y escríbele a Mila por WhatsApp; ya lleva tu folio.",
    waText: (ref: string, viaje?: string | null) => mensajeMila({ lang: "es", folio: ref, viaje, quiero: "tengo una duda sobre mi boleto de Big Bus" }), // REQ-11178
    whatsapp: BOTON_MILA.es /* REQ-11178; LEGACY: «Escríbenos por WhatsApp» */, support: "Soporte",
    // REQ-11538: calendario, ayuda, «estamos confirmando» y cancelación (antes fijos en español o es/en sueltos).
    helpShort: "Ayuda", slogan: "Te armamos tu viaje", calendar: "Agregar a mi calendario", calendarNote: "también va adjunto el archivo (.ics).", refWord: "Folio",
    confSubject: (ref: string) => `Travel Puzzle / Estamos confirmando tu boleto · ${ref}`, confHero: "Estamos confirmando tu boleto",
    confLead: (n: string, t: string) => `Hola ${n}: Recibimos tu pago de «${t}». Estamos confirmando tu boleto con el operador y te lo mandamos por correo en cuanto lo tengamos. Si surge algo, te escribimos para resolverlo contigo.`,
    confQ: "tengo una duda sobre mi compra de Big Bus", confHelp: "¿Dudas?", confSub: "Escríbele a Mila por WhatsApp; ya lleva tu folio.",
    cancSubject: (ref: string) => `Travel Puzzle / Cancelación recibida · ${ref}`, cancHero: "Cancelación recibida",
    cancLead: (n: string, t: string) => `Hola ${n}, tu cancelación de «${t}» quedó registrada con el operador. ${reembolsoTotal("cancelada", "es")}`, cancQ: "tengo una duda sobre la cancelación",
  },
  en: {
    subject: (ref: string) => `Travel Puzzle / Your ticket · ${ref}`,
    hero: "Your ticket",
    lead: (n: string) => `All set, ${n}. Your purchase is confirmed. Show the code on your phone when you board.`,
    ref: "Travel Puzzle reference", exp: "Experience", date: "Date", pax: "People", op: "Operator reference",
    code: "Your booking code", ticket: (n: number) => `Ticket ${n}`, codeShort: "Code", pdf: "Open ticket (PDF with QR)",
    policyTitle: "Cancellations and changes",
    policy: [
      "If you need to cancel or change anything, message us on WhatsApp with your reference or go to My bookings in your Travel Puzzle account.",
      "We check with the operator whether your ticket can still be cancelled under its option (a used ticket or a past date can no longer be cancelled). If the operator accepts the cancellation within its window, we refund everything you paid, in Mexican pesos.", // REQ-11403
    ],
    help: "Questions before boarding?", waSub: "Tap the button to message Mila on WhatsApp; your reference is already included.",
    waText: (ref: string, viaje?: string | null) => mensajeMila({ lang: "en", folio: ref, viaje, quiero: "I have a question about my Big Bus ticket" }), // REQ-11178
    whatsapp: BOTON_MILA.en /* REQ-11178 */, support: "Support",
    helpShort: "Help", slogan: "We build your trip", calendar: "Add to my calendar", calendarNote: "the calendar file (.ics) is also attached.", refWord: "Reference",
    confSubject: (ref: string) => `Travel Puzzle / We are confirming your ticket · ${ref}`, confHero: "We are confirming your ticket",
    confLead: (n: string, t: string) => `Hi ${n}, we received your payment for «${t}». We are confirming your ticket with the operator and will email it to you as soon as we have it. If anything comes up, we will contact you to sort it out.`,
    confQ: "I have a question about my Big Bus purchase", confHelp: "Questions?", confSub: "Message Mila on WhatsApp; your reference is already included.",
    cancSubject: (ref: string) => `Travel Puzzle / Cancellation received · ${ref}`, cancHero: "Cancellation received",
    cancLead: (n: string, t: string) => `Hi ${n}, your cancellation of «${t}» has been registered with the operator. ${reembolsoTotal("cancelada", "en")}`, cancQ: "I have a question about the cancellation",
  },
  // REQ-11538
  pt: {
    subject: (ref: string) => `Travel Puzzle / Seu ingresso · ${ref}`,
    hero: "Seu ingresso",
    lead: (n: string) => `Pronto, ${n}. Sua compra está confirmada. Mostre o código no celular ao embarcar.`,
    ref: "Referência Travel Puzzle", exp: "Experiência", date: "Data", pax: "Pessoas", op: "Referência do operador",
    code: "Código da sua reserva", ticket: (n: number) => `Ingresso ${n}`, codeShort: "Código", pdf: "Abrir ingresso (PDF com QR)",
    policyTitle: "Cancelamentos e alterações",
    policy: [
      "Se precisar cancelar ou alterar algo, escreva para nós no WhatsApp com sua referência ou entre em Minhas reservas na sua conta da Travel Puzzle.",
      "Verificamos com o operador se seu ingresso ainda pode ser cancelado conforme a opção (um ingresso usado ou com a data vencida não pode mais ser cancelado). Se o operador aceitar o cancelamento dentro do prazo, reembolsamos tudo o que você pagou, em pesos mexicanos.",
    ],
    help: "Dúvidas antes de embarcar?", waSub: "Toque no botão e escreva para a Mila no WhatsApp; sua referência já vai incluída.",
    waText: (ref: string, viaje?: string | null) => mensajeMila({ lang: "pt", folio: ref, viaje, quiero: "tenho uma dúvida sobre meu ingresso do Big Bus" }),
    whatsapp: BOTON_MILA.pt, support: "Suporte",
    helpShort: "Ajuda", slogan: "Montamos sua viagem", calendar: "Adicionar à minha agenda", calendarNote: "o arquivo de calendário (.ics) também vai anexado.", refWord: "Referência",
    confSubject: (ref: string) => `Travel Puzzle / Estamos confirmando seu ingresso · ${ref}`, confHero: "Estamos confirmando seu ingresso",
    confLead: (n: string, t: string) => `Olá ${n}, recebemos seu pagamento de «${t}». Estamos confirmando seu ingresso com o operador e o enviaremos por e-mail assim que o tivermos. Se surgir algo, entraremos em contato para resolver com você.`,
    confQ: "tenho uma dúvida sobre minha compra do Big Bus", confHelp: "Dúvidas?", confSub: "Escreva para a Mila no WhatsApp; sua referência já vai incluída.",
    cancSubject: (ref: string) => `Travel Puzzle / Cancelamento recebido · ${ref}`, cancHero: "Cancelamento recebido",
    cancLead: (n: string, t: string) => `Olá ${n}, seu cancelamento de «${t}» foi registrado com o operador. ${reembolsoTotal("cancelada", "pt")}`, cancQ: "tenho uma dúvida sobre o cancelamento",
  },
  fr: {
    subject: (ref: string) => `Travel Puzzle / Votre billet · ${ref}`,
    hero: "Votre billet",
    lead: (n: string) => `C'est fait, ${n}. Votre achat est confirmé. Montrez le code sur votre téléphone à l'embarquement.`,
    ref: "Référence Travel Puzzle", exp: "Expérience", date: "Date", pax: "Personnes", op: "Référence de l'opérateur",
    code: "Code de votre réservation", ticket: (n: number) => `Billet ${n}`, codeShort: "Code", pdf: "Ouvrir le billet (PDF avec QR)",
    policyTitle: "Annulations et modifications",
    policy: [
      "Si vous devez annuler ou modifier quelque chose, écrivez-nous sur WhatsApp avec votre référence ou allez dans Mes réservations de votre compte Travel Puzzle.",
      "Nous vérifions avec l'opérateur si votre billet peut encore être annulé selon son option (un billet utilisé ou dont la date est passée ne peut plus l'être). Si l'opérateur accepte l'annulation dans son délai, nous vous remboursons la totalité de ce que vous avez payé, en pesos mexicains.",
    ],
    help: "Des questions avant d'embarquer ?", waSub: "Touchez le bouton pour écrire à Mila sur WhatsApp ; votre référence est déjà incluse.",
    waText: (ref: string, viaje?: string | null) => mensajeMila({ lang: "fr", folio: ref, viaje, quiero: "j'ai une question sur mon billet Big Bus" }),
    whatsapp: BOTON_MILA.fr, support: "Assistance",
    helpShort: "Aide", slogan: "Nous construisons votre voyage", calendar: "Ajouter à mon agenda", calendarNote: "le fichier de calendrier (.ics) est aussi joint.", refWord: "Référence",
    confSubject: (ref: string) => `Travel Puzzle / Nous confirmons votre billet · ${ref}`, confHero: "Nous confirmons votre billet",
    confLead: (n: string, t: string) => `Bonjour ${n}, nous avons reçu votre paiement pour « ${t} ». Nous confirmons votre billet avec l'opérateur et vous l'enverrons par e-mail dès que nous l'aurons. En cas de souci, nous vous contacterons pour le régler avec vous.`,
    confQ: "j'ai une question sur mon achat Big Bus", confHelp: "Des questions ?", confSub: "Écrivez à Mila sur WhatsApp ; votre référence est déjà incluse.",
    cancSubject: (ref: string) => `Travel Puzzle / Annulation reçue · ${ref}`, cancHero: "Annulation reçue",
    cancLead: (n: string, t: string) => `Bonjour ${n}, votre annulation de « ${t} » a été enregistrée auprès de l'opérateur. ${reembolsoTotal("cancelada", "fr")}`, cancQ: "j'ai une question sur l'annulation",
  },
  de: {
    subject: (ref: string) => `Travel Puzzle / Ihr Ticket · ${ref}`,
    hero: "Ihr Ticket",
    lead: (n: string) => `Alles erledigt, ${n}. Ihr Kauf ist bestätigt. Zeigen Sie den Code beim Einsteigen auf Ihrem Handy.`,
    ref: "Travel-Puzzle-Referenz", exp: "Erlebnis", date: "Datum", pax: "Personen", op: "Referenz des Veranstalters",
    code: "Ihr Buchungscode", ticket: (n: number) => `Ticket ${n}`, codeShort: "Code", pdf: "Ticket öffnen (PDF mit QR)",
    policyTitle: "Stornierungen und Änderungen",
    policy: [
      "Wenn Sie etwas stornieren oder ändern müssen, schreiben Sie uns per WhatsApp mit Ihrer Referenz oder gehen Sie in Ihrem Travel-Puzzle-Konto zu Meine Buchungen.",
      "Wir prüfen mit dem Veranstalter, ob Ihr Ticket gemäß seiner Option noch storniert werden kann (ein benutztes Ticket oder ein vergangenes Datum kann nicht mehr storniert werden). Akzeptiert der Veranstalter die Stornierung innerhalb seiner Frist, erstatten wir Ihnen den gesamten gezahlten Betrag in mexikanischen Pesos.",
    ],
    help: "Fragen vor dem Einsteigen?", waSub: "Tippen Sie auf die Schaltfläche, um Mila per WhatsApp zu schreiben; Ihre Referenz ist schon enthalten.",
    waText: (ref: string, viaje?: string | null) => mensajeMila({ lang: "de", folio: ref, viaje, quiero: "ich habe eine Frage zu meinem Big-Bus-Ticket" }),
    whatsapp: BOTON_MILA.de, support: "Support",
    helpShort: "Hilfe", slogan: "Wir planen Ihre Reise", calendar: "Zu meinem Kalender hinzufügen", calendarNote: "die Kalenderdatei (.ics) ist ebenfalls angehängt.", refWord: "Referenz",
    confSubject: (ref: string) => `Travel Puzzle / Wir bestätigen Ihr Ticket · ${ref}`, confHero: "Wir bestätigen Ihr Ticket",
    confLead: (n: string, t: string) => `Hallo ${n}, wir haben Ihre Zahlung für „${t}“ erhalten. Wir bestätigen Ihr Ticket beim Veranstalter und senden es Ihnen per E-Mail, sobald wir es haben. Falls etwas ist, melden wir uns, um es mit Ihnen zu klären.`,
    confQ: "ich habe eine Frage zu meinem Big-Bus-Kauf", confHelp: "Fragen?", confSub: "Schreiben Sie Mila per WhatsApp; Ihre Referenz ist schon enthalten.",
    cancSubject: (ref: string) => `Travel Puzzle / Stornierung erhalten · ${ref}`, cancHero: "Stornierung erhalten",
    cancLead: (n: string, t: string) => `Hallo ${n}, Ihre Stornierung von „${t}“ wurde beim Veranstalter registriert. ${reembolsoTotal("cancelada", "de")}`, cancQ: "ich habe eine Frage zur Stornierung",
  },
  it: {
    subject: (ref: string) => `Travel Puzzle / Il tuo biglietto · ${ref}`,
    hero: "Il tuo biglietto",
    lead: (n: string) => `Fatto, ${n}. Il tuo acquisto è confermato. Mostra il codice sul cellulare quando sali a bordo.`,
    ref: "Riferimento Travel Puzzle", exp: "Esperienza", date: "Data", pax: "Persone", op: "Riferimento dell'operatore",
    code: "Codice della tua prenotazione", ticket: (n: number) => `Biglietto ${n}`, codeShort: "Codice", pdf: "Apri il biglietto (PDF con QR)",
    policyTitle: "Cancellazioni e modifiche",
    policy: [
      "Se devi cancellare o modificare qualcosa, scrivici su WhatsApp con il tuo riferimento o vai su Le mie prenotazioni nel tuo account Travel Puzzle.",
      "Verifichiamo con l'operatore se il tuo biglietto può ancora essere cancellato secondo la sua opzione (un biglietto usato o con la data passata non si può più cancellare). Se l'operatore accetta la cancellazione entro il suo termine, ti rimborsiamo tutto ciò che hai pagato, in pesos messicani.",
    ],
    help: "Domande prima di salire a bordo?", waSub: "Tocca il pulsante e scrivi a Mila su WhatsApp; il tuo riferimento è già incluso.",
    waText: (ref: string, viaje?: string | null) => mensajeMila({ lang: "it", folio: ref, viaje, quiero: "ho un dubbio sul mio biglietto Big Bus" }),
    whatsapp: BOTON_MILA.it, support: "Assistenza",
    helpShort: "Aiuto", slogan: "Costruiamo il tuo viaggio", calendar: "Aggiungi al mio calendario", calendarNote: "in allegato trovi anche il file del calendario (.ics).", refWord: "Riferimento",
    confSubject: (ref: string) => `Travel Puzzle / Stiamo confermando il tuo biglietto · ${ref}`, confHero: "Stiamo confermando il tuo biglietto",
    confLead: (n: string, t: string) => `Ciao ${n}, abbiamo ricevuto il tuo pagamento per «${t}». Stiamo confermando il tuo biglietto con l'operatore e te lo inviamo per e-mail appena lo abbiamo. Se succede qualcosa, ti scriviamo per risolverlo insieme.`,
    confQ: "ho un dubbio sul mio acquisto Big Bus", confHelp: "Domande?", confSub: "Scrivi a Mila su WhatsApp; il tuo riferimento è già incluso.",
    cancSubject: (ref: string) => `Travel Puzzle / Cancellazione ricevuta · ${ref}`, cancHero: "Cancellazione ricevuta",
    cancLead: (n: string, t: string) => `Ciao ${n}, la tua cancellazione di «${t}» è stata registrata presso l'operatore. ${reembolsoTotal("cancelada", "it")}`, cancQ: "ho un dubbio sulla cancellazione",
  },
} as const;

const LABELS = { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México", slogan: "Te armamos tu viaje" };

function rows(list: [string, string][]) {
  return `<table role="presentation" style="margin-top:16px;width:100%;background:${UI.SOFT};border:1px solid ${UI.LINE};border-radius:12px;padding:10px 16px">${list
    .map(([k, v]) => `<tr><td style="padding:6px 0;color:${B.muted};font-size:13px;width:130px">${esc(k)}</td><td style="padding:6px 0;color:${UI.N9};font-size:14px;font-weight:600">${esc(v)}</td></tr>`)
    .join("")}</table>`;
}

/**
 * Boleto: un código por reserva (voucher) o uno por persona (ticket), con la referencia del operador debajo
 * de cada código (regla de Ventrata). El PDF del operador trae el QR para escanear.
 */
// REQ-3420 REQ-11368
export function buildTicketEmail(i: TicketMailInput, d: Delivery) {
  const lang: TicketLang = idiomaCompra(i.lang); // REQ-11537
  const t = TT[lang];
  const subject = t.subject(i.ref);
  const lead = t.lead(i.firstName);
  const ref = d.supplierReference ?? "—";
  const info: [string, string][] = [
    [t.ref, i.ref],
    [t.exp, i.title],
    [t.date, fechaLarga(i.date, lang)], // REQ-11368
    [t.pax, i.pax],
    [t.op, ref],
    ...filaOperador(i.operador, lang), // REQ-11133 (antes assistanceRows("bigbus"), vacío: REQ-10798)
  ];
  // REQ-11191: Travel Puzzle para la reserva; el operador el día del tour solo si consta su teléfono (Big Bus: no consta).
  const contactos = contactosVoucher({ lang, whatsapp: i.whatsapp, operador: i.operador, telefonoOperador: telefonoOperador(i.proveedor ?? "bigbus-octo") });
  const k = kit();
  const codes = d.items
    .map((it, n) => {
      const label = it.kind === "voucher" ? t.code : t.ticket(n + 1);
      const pdf = it.pdfUrl ? `<div style="margin-top:10px">${k.primary(it.pdfUrl, t.pdf)}</div>` : "";
      const qr = it.qr ? `<div style="font-family:monospace;font-size:18px;font-weight:700;color:${UI.N9};margin-top:4px">${esc(it.qr)}</div>` : "";
      return `<div style="margin-top:16px;padding:14px 16px;border:1px solid ${UI.LINE};border-radius:12px"><div style="font-size:13px;color:${B.muted}">${esc(label)}</div>${qr}<div style="font-size:12px;color:${B.muted};margin-top:4px">Ref. ${esc(ref)}</div>${pdf}</div>`;
    })
    .join("");
  const waUrl = whatsappUrl(i.whatsapp, t.waText(i.ref, i.title));
  const policy = `<div style="margin-top:18px;padding:14px 16px;border:1px solid ${UI.LINE};border-radius:12px"><p style="margin:0 0 6px;font-weight:700;color:${UI.N9}">${esc(t.policyTitle)}</p>${t.policy
    .map((p) => `<p style="margin:4px 0;font-size:13px;line-height:1.5;color:${UI.N9}">${esc(p)}</p>`).join("")}</div>`;
  const body = `<tr><td style="padding:26px">
<h1 style="margin:0 0 8px;font-size:24px;line-height:1.2;color:${UI.N9}">${esc(t.hero)}</h1>
<p style="font-size:15px;line-height:1.55;color:${UI.N9};margin:0">${esc(lead)}</p>
${rows(info)}
${codes}
${policy}
${contactosHtml(contactos)}
${i.calendario && /^https:\/\//.test(i.calendario.google) ? `<div style="margin-top:16px">${kit().ghost(i.calendario.google, "Google Calendar +")} ${kit().ghost(i.calendario.outlook, "Outlook +")}<div style="font-size:12px;color:${B.muted};margin-top:6px">${esc(t.calendar)} · ${esc(t.calendarNote)}</div></div>` : ""}
</td></tr>
${supportCard({ eyebrow: k.eyebrow(t.support), title: t.help, subtitle: t.waSub, waUrl, waLabel: t.whatsapp })}`;
  const text = [
    subject,
    "",
    lead,
    "",
    ...info.map(([a, v]) => `${a}: ${v}`),
    "",
    ...d.items.map((it, n) => `${it.kind === "voucher" ? t.codeShort : t.ticket(n + 1)}: ${it.qr ?? "—"} (Ref. ${ref})${it.pdfUrl ? ` · PDF: ${it.pdfUrl}` : ""}`),
    "",
    t.policyTitle,
    ...t.policy,
    "",
    ...contactosTexto(contactos),
    ...(waUrl ? ["", `${t.whatsapp}: ${waUrl}`] : []),
    ...(i.calendario ? ["", `${t.calendar}: ${i.calendario.google}`] : []),
  ].join("\n");
  return { subject, html: renderShell({ lang, subject, preheader: lead, logoUrl: i.logoUrl, waUrl, labels: { ...LABELS, help: t.helpShort, slogan: t.slogan }, body }), text };
}

/**
 * REQ-11367: al cliente, cuando ya pagó y Big Bus todavía no confirma (needs_attention). Sin prometer reembolso,
 * monto ni plazo: el equipo resuelve a mano (aviso interno aparte). Cobro directo vs retención = decisión del PO.
 */
// REQ-11367
export function buildConfirmingCustomerEmail(i: { ref: string; title: string; firstName: string; logoUrl: string; lang?: string; whatsapp?: string }) {
  const lang: TicketLang = idiomaCompra(i.lang); // REQ-11538
  const t = TT[lang];
  const subject = t.confSubject(i.ref);
  const lead = t.confLead(i.firstName, i.title);
  const waUrl = whatsappUrl(i.whatsapp, mensajeMila({ lang, folio: i.ref, viaje: i.title, quiero: t.confQ })); // REQ-11178
  const k = kit();
  const body = `<tr><td style="padding:26px"><h1 style="margin:0 0 8px;font-size:24px;color:${UI.N9}">${esc(t.confHero)}</h1><p style="font-size:15px;line-height:1.55;color:${UI.N9};margin:0">${esc(lead)}</p><p style="font-size:13px;color:${B.muted};margin:12px 0 0">${esc(`${t.refWord}: ${i.ref}`)}</p></td></tr>
${supportCard({ eyebrow: k.eyebrow(t.support), title: t.confHelp, subtitle: t.confSub, waUrl, waLabel: t.whatsapp })}`;
  const text = [subject, "", lead, "", `${t.refWord}: ${i.ref}`, ...(waUrl ? ["", `WhatsApp: ${waUrl}`] : [])].join("\n");
  return { subject, html: renderShell({ lang, subject, preheader: lead, logoUrl: i.logoUrl, waUrl, labels: { ...LABELS, help: t.helpShort, slogan: t.slogan }, body }), text };
}

/** Aviso interno cuando algo requiere a una persona (pago sin confirmar, cancelación por reembolsar). */
// REQ-3419, REQ-3421
export function buildOctoTeamEmail(subject: string, lines: string[], logoUrl: string) {
  const text = lines.join("\n");
  const body = `<tr><td style="padding:26px"><h1 style="margin:0 0 10px;font-size:22px;color:${UI.N9}">${esc(subject)}</h1><pre style="font-family:inherit;font-size:14px;line-height:1.6;color:${UI.N9};white-space:pre-wrap;margin:0">${esc(text)}</pre></td></tr>`;
  const html = renderShell({ lang: "es", subject, preheader: subject, logoUrl, labels: { ...LABELS, footer: "Aviso interno · Travel Puzzle" }, body });
  return { subject, html, text };
}

/** Al cliente: recibimos la cancelación. REQ-11403: Big Bus solo cancela dentro de su plazo (`cancellable`): reembolso total en pesos. */
// REQ-3421, REQ-11403
// REQ-11178 REQ-11389: con `whatsapp`, el botón «Escríbele a Mila por WhatsApp» con el folio.
export function buildCancelCustomerEmail(i: { ref: string; title: string; firstName: string; logoUrl: string; whatsapp?: string; lang?: string }) {
  const lang: TicketLang = idiomaCompra(i.lang); // REQ-11538
  const t = TT[lang];
  const subject = t.cancSubject(i.ref);
  const lead = t.cancLead(i.firstName, i.title);
  const mila = botonMila({ whatsapp: i.whatsapp, lang, folio: i.ref, viaje: i.title, tipo: "compra", quiero: t.cancQ });
  const body = `<tr><td style="padding:26px"><h1 style="margin:0 0 8px;font-size:24px;color:${UI.N9}">${esc(t.cancHero)}</h1><p style="font-size:15px;line-height:1.55;color:${UI.N9};margin:0">${esc(lead)}</p></td></tr>
${mila.html}`;
  return { subject, html: renderShell({ lang, subject, preheader: lead, logoUrl: i.logoUrl, labels: { ...LABELS, help: t.helpShort, slogan: t.slogan }, body }), text: [subject, "", lead, ...(mila.text ? ["", mila.text] : [])].join("\n") };
}
