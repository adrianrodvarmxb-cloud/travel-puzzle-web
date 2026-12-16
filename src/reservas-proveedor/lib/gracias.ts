// Puro · REQ-11373 (frente #1206, referentes mínimos 9 y 11): /viajes/gracias de una solicitud bajo pedido lee en el
// servidor el estado del folio y dice la verdad: con retención, «Retuvimos MXN $X; no es un cobro. Te confirmamos antes de
// <fecha y hora>. Si no hay lugar, liberamos sin cargo»; sin retención, «Falta tu tarjeta» con el botón para reintentar.
// Mientras el aviso de Stripe no llega (la página puede abrir antes que el webhook), «Confirmando tu tarjeta…» con recarga.
// Sin Date.now() ni Intl: las fechas llegan ya formateadas y `ahoraMs` por parámetro.
import { formatMXN } from "@/payments/lib/email";

export interface EstadoFolio {
  pago: { estado: string; centavos: number; checkoutUrl: string | null; expiraMs: number | null } | null;
  /** «sábado, 19 de diciembre, 10:00 (hora del centro de México)», ya calculado en el servidor. */
  confirmarAntesDe: string | null;
}

export type VistaGracias =
  | { kind: "retenida"; titulo: string; lineas: string[] }
  | { kind: "confirmando"; titulo: string; lineas: string[]; recargaSeg: number; siguiente: string }
  | { kind: "sin_tarjeta"; titulo: string; lineas: string[]; boton: { href: string; label: string } };

const T = {
  es: {
    titulo: "¡Gracias! Recibimos tu solicitud",
    retuvimos: (m: string) => `Retuvimos ${m} en tu tarjeta; no es un cobro.`,
    antes: (f: string) => `Te confirmamos antes del ${f}.`, pronto: "Te confirmamos con el operador lo antes posible.",
    sinLugar: "Si no hay lugar, liberamos la retención sin cargo.",
    confirmando: "Confirmando tu tarjeta…", confirmandoLead: "Stripe nos está avisando de tu tarjeta; esta página se actualiza sola.",
    falta: "Falta tu tarjeta", faltaLead: "Tu solicitud quedó guardada, pero todavía no retuvimos el importe en tu tarjeta: sin eso no podemos pedir tu lugar al operador.",
    faltaNota: "La retención no es un cobro: solo se cobra si el operador confirma.",
    agregar: "Agregar mi tarjeta", reintentar: "Volver a enviar mi solicitud",
  },
  en: {
    titulo: "Thank you! We received your request",
    retuvimos: (m: string) => `We placed a hold of ${m} on your card; it's not a charge.`,
    antes: (f: string) => `We'll confirm before ${f}.`, pronto: "We'll confirm with the operator as soon as possible.",
    sinLugar: "If there's no space, we release the hold at no charge.",
    confirmando: "Confirming your card…", confirmandoLead: "Stripe is letting us know about your card; this page refreshes by itself.",
    falta: "Your card is missing", faltaLead: "Your request was saved, but we haven't placed the hold on your card yet: without it we can't ask the operator for your spot.",
    faltaNota: "The hold isn't a charge: you're only charged if the operator confirms.",
    agregar: "Add my card", reintentar: "Send my request again",
  },
  // REQ-11428: pt, fr, it y de.
  pt: {
    titulo: "Obrigado! Recebemos sua solicitação",
    retuvimos: (m: string) => `Fizemos uma retenção de ${m} no seu cartão; não é uma cobrança.`,
    antes: (f: string) => `Confirmamos antes de ${f}.`, pronto: "Confirmamos com o operador o quanto antes.",
    sinLugar: "Se não houver vaga, liberamos a retenção sem custo.",
    confirmando: "Confirmando seu cartão…", confirmandoLead: "A Stripe está nos avisando sobre seu cartão; esta página se atualiza sozinha.",
    falta: "Falta seu cartão", faltaLead: "Sua solicitação foi salva, mas ainda não fizemos a retenção no seu cartão: sem ela não podemos pedir sua vaga ao operador.",
    faltaNota: "A retenção não é uma cobrança: só cobramos se o operador confirmar.",
    agregar: "Adicionar meu cartão", reintentar: "Enviar minha solicitação de novo",
  },
  fr: {
    titulo: "Merci ! Nous avons reçu votre demande",
    retuvimos: (m: string) => `Nous avons bloqué ${m} sur votre carte ; ce n'est pas un débit.`,
    antes: (f: string) => `Nous vous confirmons avant le ${f}.`, pronto: "Nous confirmons auprès de l'opérateur dès que possible.",
    sinLugar: "S'il n'y a pas de place, nous libérons le blocage sans frais.",
    confirmando: "Vérification de votre carte…", confirmandoLead: "Stripe nous informe au sujet de votre carte ; cette page se met à jour toute seule.",
    falta: "Il manque votre carte", faltaLead: "Votre demande est enregistrée, mais le montant n'est pas encore bloqué sur votre carte : sans cela, nous ne pouvons pas demander votre place à l'opérateur.",
    faltaNota: "Le blocage n'est pas un débit : vous n'êtes débité que si l'opérateur confirme.",
    agregar: "Ajouter ma carte", reintentar: "Renvoyer ma demande",
  },
  it: {
    titulo: "Grazie! Abbiamo ricevuto la tua richiesta",
    retuvimos: (m: string) => `Abbiamo bloccato ${m} sulla tua carta; non è un addebito.`,
    antes: (f: string) => `Ti confermiamo entro ${f}.`, pronto: "Confermiamo con l'operatore il prima possibile.",
    sinLugar: "Se non c'è posto, sblocchiamo l'importo senza costi.",
    confirmando: "Stiamo verificando la tua carta…", confirmandoLead: "Stripe ci sta comunicando i dati della tua carta; questa pagina si aggiorna da sola.",
    falta: "Manca la tua carta", faltaLead: "La tua richiesta è stata salvata, ma non abbiamo ancora bloccato l'importo sulla carta: senza questo non possiamo chiedere il tuo posto all'operatore.",
    faltaNota: "Il blocco non è un addebito: paghi solo se l'operatore conferma.",
    agregar: "Aggiungi la mia carta", reintentar: "Invia di nuovo la richiesta",
  },
  de: {
    titulo: "Danke! Wir haben Ihre Anfrage erhalten",
    retuvimos: (m: string) => `Wir haben ${m} auf Ihrer Karte vorgemerkt; das ist keine Belastung.`,
    antes: (f: string) => `Wir bestätigen bis ${f}.`, pronto: "Wir bestätigen so bald wie möglich mit dem Veranstalter.",
    sinLugar: "Gibt es keinen Platz, geben wir die Vormerkung kostenfrei frei.",
    confirmando: "Ihre Karte wird bestätigt…", confirmandoLead: "Stripe meldet uns Ihre Karte; diese Seite aktualisiert sich von selbst.",
    falta: "Ihre Karte fehlt", faltaLead: "Ihre Anfrage ist gespeichert, aber der Betrag ist noch nicht auf Ihrer Karte vorgemerkt: Ohne das können wir Ihren Platz nicht beim Veranstalter anfragen.",
    faltaNota: "Die Vormerkung ist keine Belastung: Belastet wird nur, wenn der Veranstalter bestätigt.",
    agregar: "Meine Karte hinzufügen", reintentar: "Anfrage erneut senden",
  },
} as const;

export const RECARGA_SEG = 4;
export const INTENTOS = 8;

// REQ-11373: null = la página de siempre (sin pago de retención, o ya pagada).
export function vistaGracias(e: EstadoFolio, o: { lang: string; ahoraMs: number; tarjetaFalta: boolean; intento: number; volver: string; folio: string }): VistaGracias | null {
  const t = T[o.lang as keyof typeof T] ?? T.en; // REQ-11428
  const p = e.pago;
  if (!p) return null;
  if (p.estado === "held") return { kind: "retenida", titulo: t.titulo, lineas: [t.retuvimos(formatMXN(p.centavos)), e.confirmarAntesDe ? t.antes(e.confirmarAntesDe) : t.pronto, t.sinLugar] };
  if (p.estado !== "pending" && p.estado !== "expired" && p.estado !== "replaced") return null;
  const vigente = p.estado === "pending" && !!p.checkoutUrl && p.checkoutUrl.startsWith("https://checkout.stripe.com/") && (p.expiraMs ?? 0) > o.ahoraMs;
  if (p.estado === "pending" && !o.tarjetaFalta && o.intento < INTENTOS) {
    return { kind: "confirmando", titulo: t.confirmando, lineas: [t.confirmandoLead], recargaSeg: RECARGA_SEG,
      siguiente: `/viajes/gracias?folio=${encodeURIComponent(o.folio)}&n=${o.intento + 1}` };
  }
  return { kind: "sin_tarjeta", titulo: t.falta, lineas: [t.faltaLead, t.faltaNota],
    boton: vigente ? { href: p.checkoutUrl!, label: t.agregar } : { href: o.volver, label: t.reintentar } };
}

// REQ-11373: «n» de la URL (0 a INTENTOS).
export const intentoDe = (n: string | undefined) => Math.min(INTENTOS, Math.max(0, Number.parseInt(n ?? "0", 10) || 0));
