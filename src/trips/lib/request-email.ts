/** Correos de la solicitud de cotización (documento 2024): al cliente y aviso al equipo. Puro. */
import { botonMila, esc, renderShell, UI } from "@/notifications/lib/email-layout";
import { BRAND as B } from "@/notifications/lib/brand";
import { idiomaCompra } from "@/i18n/lib/locales"; // REQ-11537

export interface RequestSummary {
  ref: string; tripTitle: string; tripCode: string; tripUrl: string; kind: "reserva" | "personalizado";
  when: string; option: string | null; pax: string; estimate: string | null;
  /** REQ-11225: adicionales elegidos en el panel (opcional). */
  addons?: string | null;
  name: string; email: string; phone: string; hotel: string; comments: string;
  logoUrl: string; whatsapp?: string; adminUrl: string;
}

// REQ-11178 (PO, 10-12-2026): el viajero sigue por WhatsApp con su folio y Mila le da seguimiento. LEGACY (documento 2024):
// "En breve un agente se comunicará contigo para dar seguimiento a tu solicitud." / "Escríbenos por WhatsApp".
const COPY = {
  es: { subject: "Travel Puzzle / Solicitud de cotización", title: "Recibimos tu solicitud", lead: "Sigue por WhatsApp con tu folio: Mila, nuestra asistente virtual, te da seguimiento ahí.", folio: "Folio", trip: "Viaje", when: "Fecha", option: "Opción", pax: "Personas", addons: "Adicionales", est: "Estimado", note: "El estimado es informativo; tu asesor te confirma precio y disponibilidad.", wa: "Seguir por WhatsApp con Mila" },
  en: { subject: "Travel Puzzle / Quote request", title: "We received your request", lead: "Continue on WhatsApp with your reference: Mila, our virtual assistant, will follow up there.", folio: "Reference", trip: "Trip", when: "Date", option: "Option", pax: "Travelers", addons: "Add-ons", est: "Estimate", note: "The estimate is for reference; your advisor will confirm price and availability.", wa: "Continue on WhatsApp with Mila" },
  // REQ-11539
  pt: { subject: "Travel Puzzle / Solicitação de orçamento", title: "Recebemos sua solicitação", lead: "Continue pelo WhatsApp com sua referência: a Mila, nossa assistente virtual, acompanha você por lá.", folio: "Referência", trip: "Viagem", when: "Data", option: "Opção", pax: "Viajantes", addons: "Adicionais", est: "Estimativa", note: "A estimativa é informativa; seu assessor confirma preço e disponibilidade.", wa: "Continuar pelo WhatsApp com a Mila" },
  fr: { subject: "Travel Puzzle / Demande de devis", title: "Nous avons reçu votre demande", lead: "Continuez sur WhatsApp avec votre référence : Mila, notre assistante virtuelle, assure le suivi là-bas.", folio: "Référence", trip: "Voyage", when: "Date", option: "Option", pax: "Voyageurs", addons: "Options", est: "Estimation", note: "L'estimation est indicative ; votre conseiller confirme le prix et la disponibilité.", wa: "Continuer sur WhatsApp avec Mila" },
  de: { subject: "Travel Puzzle / Angebotsanfrage", title: "Wir haben Ihre Anfrage erhalten", lead: "Machen Sie per WhatsApp mit Ihrer Referenz weiter: Mila, unsere virtuelle Assistentin, betreut Sie dort.", folio: "Referenz", trip: "Reise", when: "Datum", option: "Option", pax: "Reisende", addons: "Extras", est: "Schätzung", note: "Die Schätzung ist unverbindlich; Ihr Berater bestätigt Preis und Verfügbarkeit.", wa: "Per WhatsApp mit Mila weitermachen" },
  it: { subject: "Travel Puzzle / Richiesta di preventivo", title: "Abbiamo ricevuto la tua richiesta", lead: "Continua su WhatsApp con il tuo riferimento: Mila, la nostra assistente virtuale, ti segue lì.", folio: "Riferimento", trip: "Viaggio", when: "Data", option: "Opzione", pax: "Viaggiatori", addons: "Extra", est: "Stima", note: "La stima è indicativa; il tuo consulente conferma prezzo e disponibilità.", wa: "Continua su WhatsApp con Mila" },
};
// REQ-11539
const SEGUIR = { es: "quiero darle seguimiento", en: "I'd like to follow up", pt: "quero acompanhar", fr: "je voudrais faire le suivi", de: "ich möchte nachfragen", it: "vorrei un aggiornamento" } as const;
const LEMA = { es: "Te armamos tu viaje", en: "We build your trip", pt: "Montamos sua viagem", fr: "Nous construisons votre voyage", de: "Wir planen Ihre Reise", it: "Costruiamo il tuo viaggio" } as const;

export function buildRequestCustomerEmail(s: RequestSummary, idioma: string) {
  const lang = idiomaCompra(idioma); // REQ-11539 (antes: es o, si no, en)
  const c = COPY[lang];
  const { N9, LINE, SOFT } = UI;
  const rows: [string, string | null][] = [[c.folio, s.ref], [c.trip, `${s.tripTitle} (${s.tripCode})`], [c.when, s.when], [c.option, s.option], [c.pax, s.pax], [c.addons, s.addons ?? null], [c.est, s.estimate]];
  const table = rows.filter(([, v]) => v).map(([k, v]) => `<tr><td style="padding:6px 0;color:${B.muted};font-size:13px;width:110px">${esc(k)}</td><td style="padding:6px 0;color:${N9};font-size:14px;font-weight:600">${esc(v!)}</td></tr>`).join("");
  // REQ-11178 REQ-11389: botón «Escríbele a Mila por WhatsApp» con el folio (LEGACY: «Hola Travel Puzzle, mi folio es …» y c.wa).
  const mila = botonMila({ whatsapp: s.whatsapp, lang, folio: s.ref, viaje: s.tripTitle, tipo: "solicitud", quiero: SEGUIR[lang] });
  const body = `<tr><td style="padding:26px 26px 0">
<h1 style="margin:0 0 8px;font-size:24px;line-height:1.2;color:${N9}">${esc(c.title)}</h1>
<p style="font-size:15px;line-height:1.55;color:${N9};margin:0">${esc(c.lead)}</p>
<table role="presentation" style="margin-top:16px;width:100%;background:${SOFT};border:1px solid ${LINE};border-radius:12px;padding:10px 16px">${table}</table>
${s.comments ? `<p style="font-size:13px;color:${B.muted};margin:12px 0 0;white-space:pre-line">${esc(s.comments)}</p>` : ""}
<p style="font-size:12px;color:${B.muted};margin:12px 0 0">${esc(c.note)}</p>
</td></tr>
${mila.html}`;
  const html = renderShell({ lang, subject: c.subject, preheader: c.lead, logoUrl: s.logoUrl, labels: { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México", slogan: LEMA[lang] }, body });
  const text = [c.subject, "", c.lead, "", ...rows.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`), ...(s.comments ? ["", s.comments] : []), "", c.note, ...(mila.text ? ["", mila.text] : [])].join("\n");
  return { subject: c.subject, html, text };
}

export function buildRequestTeamEmail(s: RequestSummary) {
  const subject = `Nueva solicitud ${s.ref} · ${s.tripTitle}`;
  const lines = [
    `Folio: ${s.ref}`, `Viaje: ${s.tripTitle} (${s.tripCode})`, `Tipo: ${s.kind === "personalizado" ? "Personalizado" : "Reserva / cotización"}`,
    `Fecha: ${s.when}`, ...(s.option ? [`Opción: ${s.option}`] : []), `Personas: ${s.pax}`, ...(s.addons ? [`Adicionales: ${s.addons}`] : []), ...(s.estimate ? [`Estimado: ${s.estimate}`] : []),
    `Cliente: ${s.name}`, `Correo: ${s.email}`, `Teléfono: ${s.phone}`, ...(s.hotel ? [`Hotel: ${s.hotel}`] : []), ...(s.comments ? [`Comentarios: ${s.comments}`] : []),
    `Ficha: ${s.tripUrl}`, `Panel: ${s.adminUrl}`,
  ];
  const body = `<tr><td style="padding:26px"><h1 style="margin:0 0 10px;font-size:22px;color:${UI.N9}">${esc(subject)}</h1><pre style="font-family:inherit;font-size:14px;line-height:1.6;color:${UI.N9};white-space:pre-wrap;margin:0">${esc(lines.join("\n"))}</pre></td></tr>`;
  const html = renderShell({ lang: "es", subject, preheader: `${s.name} · ${s.pax}`, logoUrl: s.logoUrl, labels: { myBooking: "", help: "", follow: "", footer: "Aviso interno · Travel Puzzle", slogan: "Te armamos tu viaje" }, body });
  return { subject, html, text: [subject, "", ...lines].join("\n") };
}
