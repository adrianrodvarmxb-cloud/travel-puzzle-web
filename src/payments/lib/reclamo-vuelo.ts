import { tpLink } from "@/cart/adapters/travelpayouts";

/**
 * REQ-11553 (Adri, 19-12-2026: «Después de comprar»): AirHelp por Travelpayouts (p=9139, campaign_id=120) solo después de
 * la compra, en los correos del pago de un viaje con vuelo interno; como los referentes, no en la ficha de venta. Puro.
 */
const AIRHELP: Record<string, { path: string; label: string }> = {
  es: { path: "es", label: "¿Se retrasó o se canceló tu vuelo? Revisa con AirHelp si te corresponde una compensación" },
  en: { path: "en", label: "Flight delayed or cancelled? Check with AirHelp whether you are owed compensation" },
  pt: { path: "pt-br", label: "Voo atrasado ou cancelado? Veja com a AirHelp se você tem direito a uma compensação" },
  fr: { path: "fr", label: "Vol retardé ou annulé ? Vérifiez avec AirHelp si vous avez droit à une indemnisation" },
  de: { path: "de", label: "Flug verspätet oder annulliert? Prüfen Sie mit AirHelp, ob Ihnen eine Entschädigung zusteht" },
  it: { path: "it", label: "Volo in ritardo o cancellato? Verifica con AirHelp se ti spetta un risarcimento" },
};

// REQ-11553: Trip.extras es JSON; un registro malo no cuenta como vuelo.
export function tieneVueloInterno(extras: unknown): boolean {
  return Array.isArray(extras) && extras.some((e) => !!e && typeof e === "object" && (e as { kind?: unknown }).kind === "internal-flight");
}

// REQ-11553: invita a revisar, no promete compensación.
export function reclamoVuelo(lang: string): { label: string; url: string } {
  const a = AIRHELP[lang] ?? AIRHELP.es;
  return { label: a.label, url: tpLink("airhelp", `https://www.airhelp.com/${a.path}/`) };
}
