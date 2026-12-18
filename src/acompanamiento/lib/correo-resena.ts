/**
 * REQ-11359 (frente #1206; auditoría con API, hallazgo 10; referente 25): correo después del tour para reservas de
 * Tangol, Big Bus y viajes bajo solicitud pagados. Pide la calificación con un toque y da un canal para reportar un
 * problema. Estas reservas no tienen página de reseña propia (la de FREETOUR vive en /reserva/<token>/resena y es solo
 * de FREETOUR): cada estrella abre WhatsApp de Travel Puzzle con la calificación ya escrita, y «Reportar un problema»
 * abre WhatsApp (o se responde al correo). Sin venta cruzada ni ofertas (no hace falta consentimiento de marketing).
 * Puro.
 */
import { botonMila, esc, kit, renderShell, whatsappUrl, UI, MONO } from "@/notifications/lib/email-layout";
import { BRAND as B } from "@/notifications/lib/brand";

export type ResenaLang = "es" | "en" | "pt" | "fr" | "de" | "it"; // REQ-11539

export interface ResenaViajeInput {
  lang: ResenaLang;
  ref: string;
  firstName: string;
  tourTitle: string;
  logoUrl: string;
  whatsapp?: string;
  /** REQ-11405: enlaces firmados a /resenas/viaje con 1..5 estrellas (índice = estrellas − 1); sin ellos, WhatsApp como hoy. */
  resenaUrls?: readonly string[];
}

const T = {
  es: {
    subject: (t: string) => `Travel Puzzle / ¿Qué tal estuvo? · ${t}`,
    status: "Viaje terminado", hero: "¿Qué tal estuvo tu experiencia?",
    intro: (n: string, t: string) => `Hola ${n}: esperamos que hayas disfrutado ${t}. Califícalo con un toque; tu opinión nos ayuda a elegir mejor a los operadores.`,
    rate: "Toca las estrellas", stars: ["Malo", "Regular", "Bueno", "Muy bueno", "Excelente"],
    rateText: (n: number, r: string) => `Hola Mila, califico mi experiencia (reserva ${r}) con ${n} de 5 estrellas. Comentario: `,
    problem: "¿Algo salió mal?", problemSub: "Cuéntanos qué pasó y lo revisamos contigo y con el operador.", problemCta: "Reportar un problema",
    problemText: (r: string) => `Hola Mila, quiero reportar un problema con mi reserva ${r}: `,
    reply: "También puedes responder a este correo.",
    labels: { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México · travelpuzzle.com.mx", slogan: "Te armamos tu viaje" },
  },
  en: {
    subject: (t: string) => `Travel Puzzle / How was it? · ${t}`,
    status: "Trip completed", hero: "How was your experience?",
    intro: (n: string, t: string) => `Hi ${n}, we hope you enjoyed ${t}. Rate it with one tap; your feedback helps us choose the best operators.`,
    rate: "Tap the stars", stars: ["Poor", "Fair", "Good", "Very good", "Excellent"],
    rateText: (n: number, r: string) => `Hi Mila, I rate my experience (booking ${r}) ${n} out of 5 stars. Comment: `,
    problem: "Something went wrong?", problemSub: "Tell us what happened and we will look into it with you and the operator.", problemCta: "Report a problem",
    problemText: (r: string) => `Hi Mila, I want to report a problem with my booking ${r}: `,
    reply: "You can also reply to this email.",
    labels: { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México · travelpuzzle.com.mx", slogan: "We build your trip" },
  },
  // REQ-11539
  pt: {
    subject: (t: string) => `Travel Puzzle / Como foi? · ${t}`,
    status: "Viagem concluída", hero: "Como foi a sua experiência?",
    intro: (n: string, t: string) => `Olá ${n}, esperamos que você tenha aproveitado ${t}. Avalie com um toque; sua opinião nos ajuda a escolher melhor os operadores.`,
    rate: "Toque nas estrelas", stars: ["Ruim", "Regular", "Bom", "Muito bom", "Excelente"],
    rateText: (n: number, r: string) => `Olá Mila, avalio minha experiência (reserva ${r}) com ${n} de 5 estrelas. Comentário: `,
    problem: "Algo deu errado?", problemSub: "Conte o que aconteceu e verificamos com você e com o operador.", problemCta: "Relatar um problema",
    problemText: (r: string) => `Olá Mila, quero relatar um problema com minha reserva ${r}: `,
    reply: "Você também pode responder a este e-mail.",
    labels: { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México · travelpuzzle.com.mx", slogan: "Montamos sua viagem" },
  },
  fr: {
    subject: (t: string) => `Travel Puzzle / Comment c'était ? · ${t}`,
    status: "Voyage terminé", hero: "Comment s'est passée votre expérience ?",
    intro: (n: string, t: string) => `Bonjour ${n}, nous espérons que vous avez apprécié ${t}. Notez-la en un geste ; votre avis nous aide à mieux choisir les opérateurs.`,
    rate: "Touchez les étoiles", stars: ["Mauvais", "Moyen", "Bien", "Très bien", "Excellent"],
    rateText: (n: number, r: string) => `Bonjour Mila, je note mon expérience (réservation ${r}) ${n} sur 5 étoiles. Commentaire : `,
    problem: "Un problème ?", problemSub: "Racontez-nous ce qui s'est passé et nous vérifions avec vous et l'opérateur.", problemCta: "Signaler un problème",
    problemText: (r: string) => `Bonjour Mila, je veux signaler un problème avec ma réservation ${r} : `,
    reply: "Vous pouvez aussi répondre à cet e-mail.",
    labels: { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México · travelpuzzle.com.mx", slogan: "Nous construisons votre voyage" },
  },
  de: {
    subject: (t: string) => `Travel Puzzle / Wie war es? · ${t}`,
    status: "Reise abgeschlossen", hero: "Wie war Ihr Erlebnis?",
    intro: (n: string, t: string) => `Hallo ${n}, wir hoffen, Sie haben ${t} genossen. Bewerten Sie es mit einem Tippen; Ihre Meinung hilft uns, die besten Veranstalter auszuwählen.`,
    rate: "Tippen Sie auf die Sterne", stars: ["Schlecht", "Mittelmäßig", "Gut", "Sehr gut", "Ausgezeichnet"],
    rateText: (n: number, r: string) => `Hallo Mila, ich bewerte mein Erlebnis (Buchung ${r}) mit ${n} von 5 Sternen. Kommentar: `,
    problem: "Ist etwas schiefgelaufen?", problemSub: "Erzählen Sie uns, was passiert ist, und wir prüfen es mit Ihnen und dem Veranstalter.", problemCta: "Problem melden",
    problemText: (r: string) => `Hallo Mila, ich möchte ein Problem mit meiner Buchung ${r} melden: `,
    reply: "Sie können auch auf diese E-Mail antworten.",
    labels: { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México · travelpuzzle.com.mx", slogan: "Wir planen Ihre Reise" },
  },
  it: {
    subject: (t: string) => `Travel Puzzle / Com'è andata? · ${t}`,
    status: "Viaggio concluso", hero: "Com'è stata la tua esperienza?",
    intro: (n: string, t: string) => `Ciao ${n}, speriamo che ti sia piaciuto ${t}. Valutalo con un tocco; la tua opinione ci aiuta a scegliere meglio gli operatori.`,
    rate: "Tocca le stelle", stars: ["Scarso", "Discreto", "Buono", "Molto buono", "Eccellente"],
    rateText: (n: number, r: string) => `Ciao Mila, valuto la mia esperienza (prenotazione ${r}) con ${n} stelle su 5. Commento: `,
    problem: "Qualcosa è andato storto?", problemSub: "Raccontaci cosa è successo e lo verifichiamo con te e con l'operatore.", problemCta: "Segnala un problema",
    problemText: (r: string) => `Ciao Mila, voglio segnalare un problema con la mia prenotazione ${r}: `,
    reply: "Puoi anche rispondere a questa e-mail.",
    labels: { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México · travelpuzzle.com.mx", slogan: "Costruiamo il tuo viaggio" },
  },
} as const;
// REQ-11539: lo que lleva el mensaje prellenado a Mila.
const CONTAR = { es: "quiero contarte cómo me fue", en: "I'd like to tell you about my experience", pt: "quero contar como foi", fr: "je veux vous raconter mon expérience", de: "ich möchte von meinem Erlebnis erzählen", it: "voglio raccontarti com'è andata" } as const;

/** Asunto, HTML y texto del correo post-tour; sin WhatsApp configurado, solo «responde a este correo». */
// REQ-11359 REQ-11405
export function correoResenaViaje(i: ResenaViajeInput): { subject: string; html: string; text: string } {
  const t = T[i.lang];
  const subject = t.subject(i.tourTitle);
  const { N9, LINE, SOFT } = UI;
  const k = kit();
  // REQ-11405: con enlaces de reseña, cada estrella abre la página de reseña del viaje (como Viator/GYG); sin ellos, WhatsApp.
  const rateUrl = (n: number) => (i.resenaUrls?.length === 5 ? i.resenaUrls[n - 1] : whatsappUrl(i.whatsapp, t.rateText(n, i.ref)));
  const problemUrl = whatsappUrl(i.whatsapp, t.problemText(i.ref));
  // REQ-11178 REQ-11389: el botón de Mila con el folio (los prellenados de arriba ya le hablan a Mila; LEGACY: «Hola Travel Puzzle»).
  const mila = botonMila({ whatsapp: i.whatsapp, lang: i.lang, folio: i.ref, viaje: i.tourTitle, quiero: CONTAR[i.lang] });
  const stars = rateUrl(5)
    ? [1, 2, 3, 4, 5].map((n) => `<td align="center" width="20%" style="padding:0 3px"><a href="${esc(rateUrl(n)!)}" style="display:block;text-decoration:none;background:${SOFT};border:1px solid ${LINE};border-radius:12px;padding:12px 0 10px">
<div style="font-size:22px;line-height:1;color:#F5B301">${"★".repeat(n)}</div>
<div style="font-family:${MONO};font-size:10px;letter-spacing:1px;text-transform:uppercase;color:${B.muted};margin-top:6px">${esc(t.stars[n - 1])}</div></a></td>`).join("")
    : "";
  const body = `<tr><td style="padding:26px 26px 0">
${k.status(t.status, UI.GREEN, B.muted)}
<h1 style="margin:8px 0;font-size:24px;line-height:1.2;color:${N9}">${esc(t.hero)}</h1>
<p style="font-size:15px;line-height:1.55;color:${N9};margin:0">${esc(t.intro(i.firstName, i.tourTitle))}</p>
${stars ? `<div style="font-family:${MONO};font-size:10px;letter-spacing:2px;text-transform:uppercase;color:${B.lightBlue};text-align:center;margin:22px 0 10px">${esc(t.rate)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${stars}</tr></table>` : ""}
<div data-reportar-problema style="margin-top:22px;padding:14px 16px;border:1px solid ${LINE};border-left:4px solid #FF6B5A;border-radius:12px">
<p style="margin:0 0 4px;font-weight:700;color:${N9}">${esc(t.problem)}</p>
<p style="margin:0 0 10px;font-size:13px;line-height:1.5;color:${N9}">${esc(t.problemSub)}</p>
${problemUrl ? k.primary(problemUrl, t.problemCta) : ""}
<p style="margin:8px 0 0;font-size:12px;color:${B.muted}">${esc(t.reply)}</p>
</div>
</td></tr>
${mila.html}`;
  const html = renderShell({ lang: i.lang, subject, preheader: `${t.hero} · ${i.tourTitle}`, logoUrl: i.logoUrl, waUrl: problemUrl, labels: t.labels, body });
  const text = [
    subject, "", t.intro(i.firstName, i.tourTitle), "",
    ...(rateUrl(5) ? [5, 4, 3, 2, 1].map((n) => `${"★".repeat(n)} ${t.stars[n - 1]}: ${rateUrl(n)}`) : []),
    "", t.problem, t.problemSub, ...(problemUrl ? [`${t.problemCta}: ${problemUrl}`] : []), t.reply, ...(mila.text ? ["", mila.text] : []),
  ].join("\n");
  return { subject, html, text };
}
