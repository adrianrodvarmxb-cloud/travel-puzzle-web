import { describe, expect, it } from "vitest";
import { reembolsoTotal } from "@/payments/lib/reembolso-total";
import { withoutOperatorName, idiomaDelTexto } from "./operator";
import { paidPolicy, paidPolicyConfirmed } from "@/tours/lib/paid-policy";
import { bookingCopy } from "@/tours/lib/booking-cta";
import { tipGuide } from "@/tours/lib/tip-guide";
import { homeCopy } from "@/home/lib/copy";
import { legalLabels } from "@/legal/lib/labels";
import { credencialesView } from "@/legal/lib/credenciales-vista";
import { translations } from "@/lib/translations";
import { completeTripBlockView } from "./cross-sell-view";
import { GUARANTEE_L } from "./guarantees";

const OTROS = ["pt", "fr", "de", "it"] as const;
/** Palabras que solo salen en español: ninguna debe aparecer en un texto de pt/fr/de/it. */
const ESPANOL = /\b(cancelas|pagaste|Pagas|reservar es|Hablar con|Apártalo|Mi cuenta)\b/;

describe("REQ-11427: textos fijos de la ficha y del sitio en los 6 idiomas", () => {
  it("REQ-11527 REQ-11427: la promesa de reembolso total sale en el idioma de la página y no en español", () => {
    for (const l of OTROS) {
      for (const k of ["enPlazo", "ahora", "cancelada"] as const) {
        const t = reembolsoTotal(k, l);
        expect(t).not.toBe(reembolsoTotal(k, "es"));
        expect(t).not.toBe(reembolsoTotal(k, "en"));
        expect(t).not.toMatch(ESPANOL);
      }
    }
    expect(reembolsoTotal("enPlazo", "xx")).toBe(reembolsoTotal("enPlazo", "es"));
  });

  it("REQ-11527 REQ-11427: el nombre del operador se cambia por palabras en el idioma del TEXTO (no «El anfitrión of the operator»)", () => {
    const es = "El anfitrión de Extime te espera afuera del hotel, frente a la entrada principal.";
    expect(idiomaDelTexto(es, "fr")).toBe("es");
    expect(withoutOperatorName(es, "Extime Travel", "fr")).toBe("El anfitrión del operador te espera afuera del hotel, frente a la entrada principal.");
    expect(withoutOperatorName("Le guide de Extime vous attend.", "Extime Travel", "fr")).toBe("Le guide de l'opérateur vous attend.");
    expect(withoutOperatorName("O guia de Extime espera você.", "Extime Travel", "pt")).toBe("O guia do operador espera você.");
    expect(withoutOperatorName("The host of Extime waits.", "Extime Travel", "en")).toBe("The host of the operator waits.");
  });

  it("REQ-11527 REQ-11427: la política de pago de un tour con costo (cobro en euros) en pt/fr/de/it", () => {
    const p = { fullPrice: 75, payNow: 75, isPartiallyPaid: false, currency: "EUR" };
    for (const l of OTROS) {
      const v = paidPolicy(p, l);
      expect(v.payment).toContain("EUR 75");
      expect(v.payment).not.toBe(paidPolicy(p, "en").payment);
      expect(v.cancel).not.toBe(paidPolicy(p, "en").cancel);
      expect(paidPolicyConfirmed(null, l).chargeNote).toMatch(/EUR/);
      expect(paidPolicyConfirmed(null, l).chargeNote).not.toBe(paidPolicyConfirmed(null, "en").chargeNote);
    }
  });

  it("REQ-11527 REQ-11427: botón del asesor, guía de propina, pie y etiquetas legales con texto propio en cada idioma", () => {
    for (const l of OTROS) {
      expect(bookingCopy(l).advisorCta).not.toBe(bookingCopy("en").advisorCta);
      expect(tipGuide("FR", l).title).not.toBe(tipGuide("FR", "en").title);
      expect(tipGuide("FR", l).title).toContain("ree tour");
      expect(homeCopy(l).footerRights(2026)).not.toBe(homeCopy("en").footerRights(2026));
      expect(homeCopy(l).heroTitle).not.toBe(homeCopy("en").heroTitle);
      expect(legalLabels(l).terms).not.toBe(legalLabels("en").terms);
      expect(credencialesView(l).contrato?.label).not.toBe(credencialesView("en").contrato?.label);
    }
  });

  it("REQ-11527 REQ-11427: el diccionario de pt/fr/de/it tiene todas las llaves del inglés (nada de «nav.signin» literal)", () => {
    const llaves = Object.keys(translations.en);
    for (const l of OTROS) expect(llaves.filter((k) => !(k in translations[l]))).toEqual([]);
  });

  it("REQ-11527 REQ-11427: la nota §L de Kiwitaxi sale traducida con su leyenda §J; en español, sin leyenda", () => {
    const kiwi = { id: "k", url: "https://x", title: "t", by: "b", external: true as const };
    const fr = completeTripBlockView({ id: "a", provider: "extime", lang: "fr", country: { code: "AR", name: "Argentina" } }, [], kiwi)!;
    expect(fr.affiliate?.note).not.toBe(GUARANTEE_L.afiliado);
    expect(fr.affiliate?.noteLang).toBe("fr");
    expect(fr.affiliate?.aviso?.lang).toBe("fr");
    const es = completeTripBlockView({ id: "a", provider: "extime", lang: "es", country: { code: "AR", name: "Argentina" } }, [], kiwi)!;
    expect(es.affiliate?.note).toBe(GUARANTEE_L.afiliado);
    expect(es.affiliate?.aviso).toBeNull();
  });
});
