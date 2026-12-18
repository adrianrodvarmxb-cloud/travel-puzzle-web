/**
 * REQ-11403 (PO, 13-12-2026 20:21 UTC, tarjeta «¿Qué le prometemos al cliente cuando cancela en plazo sin cargo?»,
 * opción A «Todo lo que pagó, en pesos»; hallazgo REQ-11391): en reservas que cobra Travel Puzzle (Tangol, Big Bus y
 * bajo solicitud), cancelar dentro del plazo sin cargo del proveedor = reembolso total de lo que pagó, en pesos, aunque
 * el proveedor devuelva un poco menos por tipo de cambio o el 3 %. No se promete plazo de devolución: el reembolso sale
 * cuando el operador ya regresó el pago (regla del 11-12-2026, REQ-11213). FREETOUR no aplica (cobra FREETOUR en EUR).
 * Una sola fuente del texto para ficha, voucher, correos y Mi cuenta. Puro; idioma fijo (INC-001).
 */
export type ReembolsoLang = "es" | "en" | "pt" | "fr" | "de" | "it";

const T = {
  es: {
    /** Junto al plazo («hasta N h antes»): qué pasa si cancela dentro de él. */
    enPlazo: "Si cancelas dentro de ese plazo, te reembolsamos el total de lo que pagaste, en pesos.",
    /** En la página de cancelación, antes de confirmar dentro del plazo. */
    ahora: "Si cancelas ahora, te reembolsamos el total de lo que pagaste, en pesos, en cuanto el operador nos regrese el pago.",
    /** Ya cancelada dentro del plazo (con el operador): qué sigue con su dinero. */
    cancelada: "Como cancelaste dentro del plazo sin cargo, te reembolsamos el total de lo que pagaste, en pesos, en cuanto el operador nos regrese el pago. Te avisamos por correo cuando salga.",
  },
  en: {
    enPlazo: "If you cancel within that window, we refund everything you paid, in Mexican pesos.",
    ahora: "If you cancel now, we refund everything you paid, in Mexican pesos, as soon as the operator returns the payment to us.",
    cancelada: "Since you cancelled within the free-cancellation window, we refund everything you paid, in Mexican pesos, as soon as the operator returns the payment to us. We will email you when it is on its way.",
  },
  // REQ-11427 REQ-11527: pt/fr/de/it (traducción de la misma promesa; el español es el que obliga).
  pt: {
    enPlazo: "Se você cancelar dentro desse prazo, reembolsamos tudo o que você pagou, em pesos mexicanos.",
    ahora: "Se você cancelar agora, reembolsamos tudo o que você pagou, em pesos mexicanos, assim que o operador nos devolver o pagamento.",
    cancelada: "Como você cancelou dentro do prazo sem custo, reembolsamos tudo o que você pagou, em pesos mexicanos, assim que o operador nos devolver o pagamento. Avisaremos por e-mail quando o reembolso sair.",
  },
  fr: {
    enPlazo: "Si vous annulez dans ce délai, nous vous remboursons la totalité de ce que vous avez payé, en pesos mexicains.",
    ahora: "Si vous annulez maintenant, nous vous remboursons la totalité de ce que vous avez payé, en pesos mexicains, dès que l'opérateur nous restitue le paiement.",
    cancelada: "Comme vous avez annulé dans le délai d'annulation gratuite, nous vous remboursons la totalité de ce que vous avez payé, en pesos mexicains, dès que l'opérateur nous restitue le paiement. Nous vous préviendrons par e-mail quand il sera effectué.",
  },
  de: {
    enPlazo: "Wenn Sie innerhalb dieser Frist stornieren, erstatten wir Ihnen den gesamten gezahlten Betrag in mexikanischen Pesos.",
    ahora: "Wenn Sie jetzt stornieren, erstatten wir Ihnen den gesamten gezahlten Betrag in mexikanischen Pesos, sobald der Veranstalter uns die Zahlung zurückerstattet.",
    cancelada: "Da Sie innerhalb der kostenlosen Stornofrist storniert haben, erstatten wir Ihnen den gesamten gezahlten Betrag in mexikanischen Pesos, sobald der Veranstalter uns die Zahlung zurückerstattet. Wir benachrichtigen Sie per E-Mail, sobald die Erstattung unterwegs ist.",
  },
  it: {
    enPlazo: "Se cancelli entro questo termine, ti rimborsiamo tutto quello che hai pagato, in pesos messicani.",
    ahora: "Se cancelli ora, ti rimborsiamo tutto quello che hai pagato, in pesos messicani, non appena l'operatore ci restituisce il pagamento.",
    cancelada: "Poiché hai cancellato entro il termine di cancellazione gratuita, ti rimborsiamo tutto quello che hai pagato, in pesos messicani, non appena l'operatore ci restituisce il pagamento. Ti avviseremo via e-mail quando il rimborso sarà partito.",
  },
} as const;

/** Texto de la promesa en el idioma dado (cualquier otro idioma cae a español). */
// REQ-11403, REQ-11427 REQ-11527
export function reembolsoTotal(clave: keyof (typeof T)["es"], lang: string | null | undefined): string {
  const l = (lang && lang in T ? lang : "es") as ReembolsoLang;
  return T[l][clave];
}
