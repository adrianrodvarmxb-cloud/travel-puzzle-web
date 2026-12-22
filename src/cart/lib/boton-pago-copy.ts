import type { BotonPago } from "./cobro";
import { cartLang, type CartLang } from "./copy";

const PAGAR: Record<CartLang, string> = { es: "Pagar", en: "Pay", pt: "Pagar", fr: "Payer", it: "Paga", de: "Bezahlen" };
const CON_TARJETA: Record<CartLang, string> = {
  es: "Pagar con tu tarjeta", en: "Pay with your card", pt: "Pagar com seu cartão",
  fr: "Payer avec votre carte", it: "Paga con la tua carta", de: "Mit deiner Karte bezahlen",
};

/** Texto del botón del carrito: «Pagar» la primera vez, «Pagar con tu tarjeta •••• NNNN» después. */
// REQ-11701
export function textoBotonPago(b: BotonPago, lang: string | null | undefined): string {
  const l = cartLang(lang);
  return b.kind === "un_toque" ? `${CON_TARJETA[l]} •••• ${b.ultimos4}` : PAGAR[l];
}
