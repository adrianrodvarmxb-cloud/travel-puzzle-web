/**
 * REQ-10642: voucher de la reserva por enlace (/reserva/{token}/voucher), como el bono de Civitatis y el voucher de
 * GetYourGuide: número de reserva, tour, quién opera («Servicio operado en destino por», REQ-11133), fecha y hora,
 * duración, idioma, personas, titular y punto de encuentro con mapa; «Antes de ir», «¿No encuentras a tu guía?» con el
 * botón de Mila y el enlace para gestionar la reserva. Nunca el teléfono del operador ni el neto. Mismo marco y pie
 * legal que los correos (renderShell: RNT, contrato de adhesión, términos y privacidad). Puro: todo llega calculado.
 */
import { esc, renderShell, UI, botonMila } from "@/notifications/lib/email-layout";
import { BRAND as B } from "@/notifications/lib/brand";
import { lineaOperador } from "./operado-en-destino";
import { antesDeIr, extrasCopy, type ReservaLang } from "./reserva-extras";

export interface VoucherReservaData {
  lang: ReservaLang;
  refNumber: string;
  titular: string;
  tour: string;
  operador: string | null;
  when: string | null;
  duration: string | null;
  tourLang: string | null;
  people: string;
  meetingPoint: string | null;
  mapsUrl: string | null;
  free: boolean;
  manageUrl: string;
  logoUrl: string;
  /** Logo animado e íconos de redes del pie (los mismos de los correos). */
  animatedLogoUrl?: string;
  iconsBaseUrl?: string;
  socials?: { name: string; url: string }[];
  whatsapp?: string | null;
  siteUrl?: string;
}

const L: Record<ReservaLang, { ref: string; tour: string; when: string; duration: string; lang: string; people: string; holder: string; meeting: string; map: string; manage: string; manageText: string; myBooking: string; help: string; follow: string; footer: string }> = {
  es: { ref: "Número de reserva", tour: "Tour", when: "Fecha y hora", duration: "Duración", lang: "Idioma del tour", people: "Personas", holder: "Titular", meeting: "Punto de encuentro", map: "Ver en el mapa", manage: "Gestionar mi reserva", manageText: "Cambia o cancela desde tu enlace privado:", myBooking: "Mi reserva", help: "Ayuda", follow: "Síguenos", footer: "Travel Puzzle México · travelpuzzle.com.mx" },
  en: { ref: "Booking number", tour: "Tour", when: "Date and time", duration: "Duration", lang: "Tour language", people: "People", holder: "Lead traveler", meeting: "Meeting point", map: "See on the map", manage: "Manage my booking", manageText: "Change or cancel from your private link:", myBooking: "My booking", help: "Help", follow: "Follow us", footer: "Travel Puzzle México · travelpuzzle.com.mx" },
  pt: { ref: "Número da reserva", tour: "Tour", when: "Data e hora", duration: "Duração", lang: "Idioma do tour", people: "Pessoas", holder: "Titular", meeting: "Ponto de encontro", map: "Ver no mapa", manage: "Gerenciar minha reserva", manageText: "Altere ou cancele pelo seu link privado:", myBooking: "Minha reserva", help: "Ajuda", follow: "Siga-nos", footer: "Travel Puzzle México · travelpuzzle.com.mx" },
  fr: { ref: "Numéro de réservation", tour: "Visite", when: "Date et heure", duration: "Durée", lang: "Langue de la visite", people: "Personnes", holder: "Titulaire", meeting: "Point de rendez-vous", map: "Voir sur la carte", manage: "Gérer ma réservation", manageText: "Modifiez ou annulez depuis votre lien privé :", myBooking: "Ma réservation", help: "Aide", follow: "Suivez-nous", footer: "Travel Puzzle México · travelpuzzle.com.mx" },
  it: { ref: "Numero di prenotazione", tour: "Tour", when: "Data e ora", duration: "Durata", lang: "Lingua del tour", people: "Persone", holder: "Titolare", meeting: "Punto d'incontro", map: "Vedi sulla mappa", manage: "Gestisci la mia prenotazione", manageText: "Modifica o annulla dal tuo link privato:", myBooking: "La mia prenotazione", help: "Aiuto", follow: "Seguici", footer: "Travel Puzzle México · travelpuzzle.com.mx" },
  de: { ref: "Buchungsnummer", tour: "Tour", when: "Datum und Uhrzeit", duration: "Dauer", lang: "Sprache der Tour", people: "Personen", holder: "Hauptreisender", meeting: "Treffpunkt", map: "Auf der Karte ansehen", manage: "Meine Buchung verwalten", manageText: "Ändern oder stornieren über deinen privaten Link:", myBooking: "Meine Buchung", help: "Hilfe", follow: "Folge uns", footer: "Travel Puzzle México · travelpuzzle.com.mx" },
};

// REQ-10642
export function voucherReserva(d: VoucherReservaData): { subject: string; html: string } {
  const t = L[d.lang];
  const x = extrasCopy(d.lang);
  const shellLang = d.lang === "es" ? "es" : "en";
  const { N9, LINE, SOFT } = UI;
  const op = lineaOperador(d.operador, d.lang);
  const filas: [string, string, string | null][] = [
    [t.ref, d.refNumber, null],
    [t.tour, d.tour, null],
    ...(op ? [[op.slice(0, op.indexOf(":")), op.slice(op.indexOf(":") + 1).trim(), null] as [string, string, null]] : []),
    ...(d.when ? [[t.when, d.when, null] as [string, string, null]] : []),
    ...(d.duration ? [[t.duration, d.duration, null] as [string, string, null]] : []),
    ...(d.tourLang ? [[t.lang, d.tourLang, null] as [string, string, null]] : []),
    [t.people, d.people, null],
    ...(d.titular.trim() ? [[t.holder, d.titular.trim(), null] as [string, string, null]] : []),
    ...(d.meetingPoint ? [[t.meeting, d.meetingPoint, d.mapsUrl] as [string, string, string | null]] : []),
  ];
  const tabla = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${SOFT};border:1px solid ${LINE};border-radius:12px">${filas
    .map(([k, v, href]) => `<tr><td style="padding:8px 16px;color:${B.muted};font-size:13px;width:42%;vertical-align:top">${esc(k)}</td><td style="padding:8px 16px;color:${N9};font-size:14px;font-weight:600">${esc(v)}${href ? `<br><a href="${esc(href)}" style="color:${B.darkBlue};font-weight:600">${esc(t.map)} ↗</a>` : ""}</td></tr>`)
    .join("")}</table>`;
  const lista = (titulo: string, xs: string[]) =>
    `<p style="margin:18px 0 6px;font-weight:700;color:${N9};font-size:15px">${esc(titulo)}</p><ol style="margin:0;padding-left:20px">${xs.map((s) => `<li style="font-size:14px;line-height:1.5;color:${N9};margin-bottom:4px">${esc(s)}</li>`).join("")}</ol>`;
  const mila = botonMila({ lang: shellLang, whatsapp: d.whatsapp, folio: d.refNumber, viaje: d.tour, quiero: shellLang === "en" ? "I can't find my guide" : "no encuentro a mi guía" });
  const body = `<tr><td data-voucher-reserva style="padding:24px 26px 0">
<p style="margin:0 0 4px;font-family:${"JetBrains Mono,monospace"};font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${B.lightBlue}">Travel Puzzle</p>
<h1 style="margin:0 0 14px;font-size:24px;line-height:1.2;color:${N9}">${esc(x.voucherTitle)}</h1>
${tabla}
${lista(x.beforeTitle, antesDeIr(d.lang, d.free))}
${lista(x.guideTitle, [x.guideStep1, x.guideStep2])}
</td></tr>
${mila.html}
<tr><td style="padding:18px 26px 0;font-size:13px;color:${B.muted}">${esc(t.manageText)} <a href="${esc(d.manageUrl)}" style="color:${B.darkBlue};font-weight:600">${esc(t.manage)}</a></td></tr>`;
  const subject = `${x.voucherTitle} · ${d.refNumber}`;
  const html = renderShell({
    lang: shellLang, subject, preheader: `${d.tour} · ${d.refNumber}`, logoUrl: d.logoUrl, manageUrl: d.manageUrl, animatedLogoUrl: d.animatedLogoUrl, iconsBaseUrl: d.iconsBaseUrl, socials: d.socials,
    waUrl: mila.url, labels: { myBooking: t.myBooking, help: t.help, follow: t.follow, footer: t.footer, slogan: "Travel Puzzle" },
    body, ...(d.siteUrl ? { siteUrl: d.siteUrl } : {}),
  });
  return { subject, html };
}
