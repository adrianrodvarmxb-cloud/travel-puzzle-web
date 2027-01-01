/**
 * Correo post-tour: pide la reseña (1 a 5 estrellas con un clic) y propone el siguiente plan.
 * Función pura, mismo marco visual que los demás correos.
 */
import { ASISTENCIA_COPY } from "@/booking/lib/asistencia";
import { BRAND as B } from "./brand";
import { esc, kit, renderShell, supportCard, whatsappUrl, UI, MONO, type ContactInfo, BOTON_MILA, mensajeMila } from "./email-layout"; // REQ-11178
import type { EmailLang } from "./booking-email";
import { crossSellText, renderCrossSellHtml, type CrossSellBlock } from "./cross-sell";

export interface ReviewEmailData {
  lang: EmailLang;
  refNumber: string;
  firstName: string;
  tourTitle: string;
  /** Página de reseña; cada estrella agrega ?rate=1..5. */
  reviewUrl: string;
  cityName?: string | null;
  moreTours?: { title: string; url: string; imageUrl: string; rating?: number | null; isFree?: boolean }[];
  logoUrl: string;
  animatedLogoUrl?: string;
  iconsBaseUrl?: string;
  contact?: ContactInfo;
  /** REQ-264: bloque de venta cruzada (sin FREETOUR); null o ausente = no se pinta. */
  crossSell?: CrossSellBlock | null;
  /** REQ-11203: enlace de baja en un clic de las recomendaciones; ausente = no se pinta. */
  unsubscribeUrl?: string;
}

const T = {
  es: {
    subject: (t: string) => `¿Qué tal estuvo tu tour? – ${t}`,
    status: "Tour completado",
    hero: "¿Qué tal estuvo tu tour?",
    intro: (n: string, t: string) => `Hola ${n}: esperamos que hayas disfrutado ${t}. Califícalo con un clic; tu opinión ayuda a otros viajeros y al guía.`,
    rateLabel: "1. Toca las estrellas",
    writeLabel: "2. Escribe tu reseña",
    writePlaceholder: "¿Qué te gustó del guía, del recorrido, de la ciudad? ¿Qué le recomendarías a otro viajero?",
    writeCta: "Escribir mi reseña",
    stars: ["Malo", "Regular", "Bueno", "Muy bueno", "Excelente"],
    tip: "Si te gustó, recuerda que en un free tour la propina es la forma de agradecer al guía.",
    next: "Tu siguiente plan", nextTitle: (c: string | null) => (c ? `Sigue explorando ${c}` : "Tu siguiente aventura"),
    free: "Free tour", see: "Ver tour",
    help: "¿Algo salió mal? Cuéntanos", whatsapp: BOTON_MILA.es /* REQ-11178; LEGACY: «Escríbenos por WhatsApp» */, waSub: "Toca el botón y cuéntale a Mila por WhatsApp; lo resolvemos contigo.", support: "Soporte",
    waText: (ref: string, viaje?: string | null) => mensajeMila({ lang: "es", folio: ref, viaje, quiero: "tengo un comentario sobre mi tour" }), // REQ-11178
    myBooking: "Mi reserva", helpShort: "Ayuda", follow: "Síguenos", slogan: "Te armamos tu viaje",
    footer: "Travel Puzzle México · travelpuzzle.com.mx",
    unsubscribe: "¿Ya no quieres recibir recomendaciones por correo?", unsubscribeCta: "Darme de baja",
  },
  en: {
    subject: (t: string) => `How was your tour? – ${t}`,
    status: "Tour completed",
    hero: "How was your tour?",
    intro: (n: string, t: string) => `Hi ${n}, we hope you enjoyed ${t}. Rate it in one click; your review helps other travelers and your guide.`,
    rateLabel: "1. Tap the stars",
    writeLabel: "2. Write your review",
    writePlaceholder: "What did you like about the guide, the route, the city? What would you tell another traveler?",
    writeCta: "Write my review",
    stars: ["Poor", "Fair", "Good", "Very good", "Excellent"],
    tip: "If you liked it, remember that on a free tour the tip is how you thank your guide.",
    next: "Your next plan", nextTitle: (c: string | null) => (c ? `Keep exploring ${c}` : "Your next adventure"),
    free: "Free tour", see: "See tour",
    help: "Something went wrong? Tell us", whatsapp: BOTON_MILA.en /* REQ-11178 */, waSub: "Tap the button and tell Mila on WhatsApp; we'll sort it out with you.", support: "Support",
    waText: (ref: string, viaje?: string | null) => mensajeMila({ lang: "en", folio: ref, viaje, quiero: "I have feedback about my tour" }), // REQ-11178
    myBooking: "My booking", helpShort: "Help", follow: "Follow us", slogan: "Te armamos tu viaje",
    footer: "Travel Puzzle México · travelpuzzle.com.mx",
    unsubscribe: "Don't want recommendations by email anymore?", unsubscribeCta: "Unsubscribe",
  },
  // REQ-11540: pt, fr, de e it (idioma de la compra).
  pt: {
    subject: (t: string) => `Como foi o seu tour? – ${t}`,
    status: "Tour concluído",
    hero: "Como foi o seu tour?",
    intro: (n: string, t: string) => `Olá, ${n}! Esperamos que você tenha aproveitado ${t}. Avalie com um clique; sua opinião ajuda outros viajantes e o guia.`,
    rateLabel: "1. Toque nas estrelas",
    writeLabel: "2. Escreva sua avaliação",
    writePlaceholder: "Do que você gostou no guia, no percurso, na cidade? O que recomendaria a outro viajante?",
    writeCta: "Escrever minha avaliação",
    stars: ["Ruim", "Regular", "Bom", "Muito bom", "Excelente"],
    tip: "Se gostou, lembre-se de que num free tour a gorjeta é a forma de agradecer ao guia.",
    next: "Seu próximo passeio", nextTitle: (c: string | null) => (c ? `Continue explorando ${c}` : "Sua próxima aventura"),
    free: "Free tour", see: "Ver tour",
    help: "Algo deu errado? Conte para nós", whatsapp: BOTON_MILA.pt, waSub: "Toque no botão e conte para a Mila pelo WhatsApp; resolvemos com você.", support: "Suporte",
    waText: (ref: string, viaje?: string | null) => mensajeMila({ lang: "pt", folio: ref, viaje, quiero: "tenho um comentário sobre meu tour" }),
    myBooking: "Minha reserva", helpShort: "Ajuda", follow: "Siga-nos", slogan: "Te armamos tu viaje",
    footer: "Travel Puzzle México · travelpuzzle.com.mx",
    unsubscribe: "Não quer mais receber recomendações por e-mail?", unsubscribeCta: "Cancelar inscrição",
  },
  fr: {
    subject: (t: string) => `Comment s'est passée votre visite ? – ${t}`,
    status: "Visite terminée",
    hero: "Comment s'est passée votre visite ?",
    intro: (n: string, t: string) => `Bonjour ${n}, nous espérons que vous avez apprécié ${t}. Notez-la en un clic ; votre avis aide les autres voyageurs et votre guide.`,
    rateLabel: "1. Touchez les étoiles",
    writeLabel: "2. Écrivez votre avis",
    writePlaceholder: "Qu'avez-vous aimé chez le guide, dans le parcours, dans la ville ? Que conseilleriez-vous à un autre voyageur ?",
    writeCta: "Écrire mon avis",
    stars: ["Mauvais", "Moyen", "Bien", "Très bien", "Excellent"],
    tip: "Si vous avez aimé, n'oubliez pas que dans un free tour, le pourboire est la façon de remercier le guide.",
    next: "Votre prochaine sortie", nextTitle: (c: string | null) => (c ? `Continuez à explorer ${c}` : "Votre prochaine aventure"),
    free: "Free tour", see: "Voir la visite",
    help: "Un problème ? Dites-le-nous", whatsapp: BOTON_MILA.fr, waSub: "Touchez le bouton et racontez-le à Mila sur WhatsApp ; nous trouverons une solution avec vous.", support: "Assistance",
    waText: (ref: string, viaje?: string | null) => mensajeMila({ lang: "fr", folio: ref, viaje, quiero: "j'ai un commentaire sur ma visite" }),
    myBooking: "Ma réservation", helpShort: "Aide", follow: "Suivez-nous", slogan: "Te armamos tu viaje",
    footer: "Travel Puzzle México · travelpuzzle.com.mx",
    unsubscribe: "Vous ne souhaitez plus recevoir de recommandations par e-mail ?", unsubscribeCta: "Me désabonner",
  },
  de: {
    subject: (t: string) => `Wie war deine Tour? – ${t}`,
    status: "Tour abgeschlossen",
    hero: "Wie war deine Tour?",
    intro: (n: string, t: string) => `Hallo ${n}, wir hoffen, dir hat ${t} gefallen. Bewerte sie mit einem Klick; deine Meinung hilft anderen Reisenden und deinem Guide.`,
    rateLabel: "1. Tippe auf die Sterne",
    writeLabel: "2. Schreib deine Bewertung",
    writePlaceholder: "Was hat dir am Guide, an der Route, an der Stadt gefallen? Was würdest du anderen Reisenden empfehlen?",
    writeCta: "Bewertung schreiben",
    stars: ["Schlecht", "Mittel", "Gut", "Sehr gut", "Ausgezeichnet"],
    tip: "Wenn es dir gefallen hat: Bei einer free tour dankst du dem Guide mit einem Trinkgeld.",
    next: "Dein nächster Plan", nextTitle: (c: string | null) => (c ? `Entdecke ${c} weiter` : "Dein nächstes Abenteuer"),
    free: "Free tour", see: "Tour ansehen",
    help: "Ist etwas schiefgelaufen? Erzähl es uns", whatsapp: BOTON_MILA.de, waSub: "Tippe auf den Button und schreib Mila auf WhatsApp; wir klären es mit dir.", support: "Support",
    waText: (ref: string, viaje?: string | null) => mensajeMila({ lang: "de", folio: ref, viaje, quiero: "ich habe eine Rückmeldung zu meiner Tour" }),
    myBooking: "Meine Buchung", helpShort: "Hilfe", follow: "Folge uns", slogan: "Te armamos tu viaje",
    footer: "Travel Puzzle México · travelpuzzle.com.mx",
    unsubscribe: "Keine Empfehlungen mehr per E-Mail?", unsubscribeCta: "Abmelden",
  },
  it: {
    subject: (t: string) => `Com'è andato il tuo tour? – ${t}`,
    status: "Tour completato",
    hero: "Com'è andato il tuo tour?",
    intro: (n: string, t: string) => `Ciao ${n}, speriamo che ti sia piaciuto ${t}. Valutalo con un clic; la tua opinione aiuta altri viaggiatori e la guida.`,
    rateLabel: "1. Tocca le stelle",
    writeLabel: "2. Scrivi la tua recensione",
    writePlaceholder: "Cosa ti è piaciuto della guida, del percorso, della città? Cosa consiglieresti a un altro viaggiatore?",
    writeCta: "Scrivi la mia recensione",
    stars: ["Scarso", "Discreto", "Buono", "Molto buono", "Eccellente"],
    tip: "Se ti è piaciuto, ricorda che in un free tour la mancia è il modo per ringraziare la guida.",
    next: "Il tuo prossimo programma", nextTitle: (c: string | null) => (c ? `Continua a esplorare ${c}` : "La tua prossima avventura"),
    free: "Free tour", see: "Vedi tour",
    help: "Qualcosa è andato storto? Raccontacelo", whatsapp: BOTON_MILA.it, waSub: "Tocca il pulsante e raccontalo a Mila su WhatsApp; lo risolviamo insieme.", support: "Assistenza",
    waText: (ref: string, viaje?: string | null) => mensajeMila({ lang: "it", folio: ref, viaje, quiero: "ho un commento sul mio tour" }),
    myBooking: "La mia prenotazione", helpShort: "Aiuto", follow: "Seguici", slogan: "Te armamos tu viaje",
    footer: "Travel Puzzle México · travelpuzzle.com.mx",
    unsubscribe: "Non vuoi più ricevere consigli via e-mail?", unsubscribeCta: "Annulla iscrizione",
  },
};

export function buildReviewRequestEmail(d: ReviewEmailData) {
  const t = T[d.lang];
  const { N9, N8, LINE, SOFT, DIM } = UI;
  const { eyebrow, h2, status, primary } = kit();
  const fuiUrl = `${d.reviewUrl.replace(/\/resena$/, "")}#asistencia`; // REQ-12446
  const writeUrl = `${d.reviewUrl}${d.reviewUrl.includes("?") ? "&" : "?"}write=1`;
  const waUrl = whatsappUrl(d.contact?.whatsapp, t.waText(d.refNumber, d.tourTitle));
  const sep = d.reviewUrl.includes("?") ? "&" : "?";
  const rateUrl = (n: number) => `${d.reviewUrl}${sep}rate=${n}`;
  const more = (d.moreTours ?? []).filter((x) => /^https:\/\//.test(x.imageUrl) && /^https?:\/\//.test(x.url)).slice(0, 3);
  const subject = t.subject(d.tourTitle);

  const stars = [1, 2, 3, 4, 5]
    .map((n) => `<td align="center" width="20%" style="padding:0 3px"><a href="${esc(rateUrl(n))}" style="display:block;text-decoration:none;background:${SOFT};border:1px solid ${LINE};border-radius:12px;padding:12px 0 10px">
<div style="font-size:26px;line-height:1;color:#F5B301">${"★".repeat(n)}</div>
<div style="font-family:${MONO};font-size:10px;letter-spacing:1px;text-transform:uppercase;color:${B.muted};margin-top:6px">${esc(t.stars[n - 1])}</div></a></td>`)
    .join("");

  // REQ-11203: baja en un clic de las recomendaciones, solo si hay consentimiento vigente.
  const unsub = d.unsubscribeUrl && /^https?:\/\//.test(d.unsubscribeUrl)
    ? `
<tr><td style="padding:14px 26px 4px;text-align:center;font-size:12px;line-height:1.5;color:${B.muted}">${esc(t.unsubscribe)} <a href="${esc(d.unsubscribeUrl)}" style="color:${B.muted};text-decoration:underline">${esc(t.unsubscribeCta)}</a></td></tr>`
    : "";
  const body = `<tr><td style="background:${N9};background-image:linear-gradient(160deg,${N9} 0%,${N8} 55%,${B.darkBlue} 100%);padding:26px 26px 30px">
${status(t.status, "#3DDC84", "#7CE3A1")}
<h1 style="margin:14px 0 8px;font-size:30px;line-height:1.15;color:#ffffff;font-weight:700;letter-spacing:-0.6px">${esc(t.hero)}</h1>
<p style="margin:0;font-size:15px;line-height:1.55;color:#C9D6F5">${esc(t.intro(d.firstName, d.tourTitle))}</p>
</td></tr>

<tr><td style="padding:26px 20px 0">
<div style="font-family:${MONO};font-size:10px;letter-spacing:2px;text-transform:uppercase;color:${B.lightBlue};text-align:center;margin-bottom:10px">${esc(t.rateLabel)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${stars}</tr></table>
<div style="font-family:${MONO};font-size:10px;letter-spacing:2px;text-transform:uppercase;color:${B.lightBlue};text-align:center;margin:24px 0 10px">${esc(t.writeLabel)}</div>
<a href="${esc(writeUrl)}" style="display:block;text-decoration:none;border:1px solid ${LINE};border-radius:12px;background:#ffffff;padding:14px 16px;min-height:96px;height:96px">
<div style="font-size:14px;line-height:1.55;color:#9AA3B5">${esc(t.writePlaceholder)}</div></a>
<div style="margin-top:14px">${primary(writeUrl, t.writeCta)}</div>
<p style="margin:14px 6px 0;font-size:13px;line-height:1.5;color:${B.muted};text-align:center">${esc(t.tip)}</p>
<p style="margin:14px 6px 0;text-align:center"><a href="${esc(fuiUrl)}" style="font-size:14px;font-weight:700;color:${B.lightBlue}">${esc(ASISTENCIA_COPY[d.lang].pregunta)} →</a></p>
</td></tr>

${renderCrossSellHtml(d.crossSell, eyebrow)}

${more.length ? `<tr><td style="padding:30px 26px 0">
${eyebrow(t.next)}${h2(t.nextTitle(d.cityName ?? null))}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${more.map((x) => `<td valign="top" width="${Math.floor(100 / more.length)}%" style="padding:0 5px">
<a href="${esc(x.url)}" style="text-decoration:none;color:${N9}"><img src="${esc(x.imageUrl)}" alt="${esc(x.title)}" width="170" style="display:block;width:100%;height:auto;border-radius:12px;border:0">
<div style="font-size:13px;font-weight:600;line-height:1.3;margin-top:10px;color:${N9}">${esc(x.title)}</div>
<div style="font-family:${MONO};font-size:11px;margin-top:6px;color:${B.muted}">${x.rating ? `<span style="color:#F5B301">★</span> ${x.rating.toFixed(1)}&nbsp; ` : ""}${x.isFree ? `<span style="border:1px solid ${B.lightBlue};color:${B.lightBlue};font-weight:700;padding:1px 7px;border-radius:6px;text-transform:uppercase;letter-spacing:1px;font-size:10px">${esc(t.free)}</span>` : ""}</div>
<div style="font-size:12px;font-weight:700;color:${B.lightBlue};margin-top:8px">${esc(t.see)} →</div></a></td>`).join("")}</tr></table>
</td></tr>` : ""}

${supportCard({ eyebrow: eyebrow(t.support, DIM), title: t.help, subtitle: t.waSub, waUrl, waLabel: t.whatsapp, iconsBaseUrl: d.iconsBaseUrl })}${unsub}`;

  const html = renderShell({
    lang: d.lang,
    subject,
    preheader: `${t.hero} · ${d.tourTitle}`,
    logoUrl: d.logoUrl,
    animatedLogoUrl: d.animatedLogoUrl,
    iconsBaseUrl: d.iconsBaseUrl,
    waUrl,
    socials: d.contact?.socials,
    labels: { myBooking: t.myBooking, help: t.helpShort, follow: t.follow, footer: t.footer, slogan: t.slogan },
    body,
  });

  const text = [
    t.hero,
    "",
    t.intro(d.firstName, d.tourTitle),
    "",
    ...[5, 4, 3, 2, 1].map((n) => `${"★".repeat(n)} ${t.stars[n - 1]}: ${rateUrl(n)}`),
    "",
    `${t.writeCta}: ${writeUrl}`,
    `${ASISTENCIA_COPY[d.lang].pregunta} ${fuiUrl}`,
    "",
    t.tip,
    ...crossSellText(d.crossSell),
    ...(more.length ? ["", t.nextTitle(d.cityName ?? null), ...more.map((x) => `- ${x.title}: ${x.url}`)] : []),
    ...(waUrl ? ["", `${t.whatsapp}: ${waUrl}`] : []),
    ...(unsub ? ["", `${t.unsubscribe} ${t.unsubscribeCta}: ${d.unsubscribeUrl}`] : []),
    "",
    `${t.slogan} · ${t.footer}`,
  ].join("\n");

  return { subject, html, text };
}
