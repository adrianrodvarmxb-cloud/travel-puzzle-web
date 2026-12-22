import { describe, expect, it } from "vitest";
import { buildHeldCustomerEmail, buildPaidCustomerEmail, buildPaymentLinkEmail, buildReleasedCustomerEmail, IDIOMAS_RETENCION, idiomaRetencion, type PayMailInput } from "./lib/email";
import { handleStripeWebhook, type WebhookDeps } from "./service";

const base: PayMailInput = { ref: "SOL-20261216-ABCD", tripTitle: "Petra 8 días", firstName: "Ana", kind: "total", centavos: 4_500_000, logoUrl: "https://travelpuzzle.com.mx/brand/logo-tp-oscuro.png", whatsapp: "525550000002", operador: "Jordan Experience" };

// Lo que cada idioma debe decir: título, «no es un cobro», liberación sin costo y la etiqueta del operador.
const ESPERADO: Record<string, { titulo: string; noCobro: string; libera: string; operador: string; html: string }> = {
  es: { titulo: "Tu tarjeta está retenida", noCobro: "Todavía no se cobra", libera: "sin costo para ti", operador: "Servicio operado en destino por: Jordan Experience", html: "es" },
  en: { titulo: "Your card is on hold", noCobro: "You haven't been charged", libera: "at no cost to you", operador: "Service operated locally by: Jordan Experience", html: "en" },
  pt: { titulo: "Seu cartão está com uma retenção", noCobro: "Ainda não é uma cobrança", libera: "sem custo para você", operador: "Serviço operado no destino por: Jordan Experience", html: "pt" },
  fr: { titulo: "Un montant est bloqué sur votre carte", noCobro: "Ce n'est pas encore un débit", libera: "sans frais pour vous", operador: "Service opéré sur place par: Jordan Experience", html: "fr" },
  de: { titulo: "Auf Ihrer Karte ist ein Betrag reserviert", noCobro: "Das ist noch keine Abbuchung", libera: "kostenlos freigegeben", operador: "Vor Ort durchgeführt von: Jordan Experience", html: "de" },
  it: { titulo: "Un importo è bloccato sulla tua carta", noCobro: "Non è ancora un addebito", libera: "senza costi per te", operador: "Servizio operato in loco da: Jordan Experience", html: "it" },
};

describe("REQ-11475: el correo de la retención sale en los 6 idiomas del sitio", () => {
  it("REQ-11475: los 6 idiomas del sitio tienen su texto", () => {
    expect([...IDIOMAS_RETENCION].sort()).toEqual(["de", "en", "es", "fr", "it", "pt"]);
  });

  for (const lang of IDIOMAS_RETENCION) {
    it(`REQ-11475: en «${lang}» dice título, que no es cobro, liberación sin costo, operador y plazo en su idioma`, () => {
      const e = ESPERADO[lang];
      const m = buildHeldCustomerEmail({ ...base, idioma: lang });
      expect(m.subject).toContain("SOL-20261216-ABCD");
      expect(m.text).toContain(e.titulo === "Tu tarjeta está retenida" ? "retuvimos" : "Jordan Experience");
      expect(m.html).toContain(e.titulo.replace(/'/g, "&#39;"));
      expect(m.text).toContain(e.noCobro);
      expect(m.text).toContain(e.libera);
      expect(m.text).toContain(e.operador);
      expect(m.text).toContain("MXN $45,000");
      expect(m.html).toContain(`<html lang="${e.html}"`);
      const conPlazo = buildHeldCustomerEmail({ ...base, idioma: lang, confirmarAntesDe: "X-FECHA" });
      expect(conPlazo.text).toContain("X-FECHA");
      // Nada en español se cuela en los otros idiomas (salvo el nombre propio del viaje).
      if (lang !== "es") for (const es of ["Recibimos tu solicitud", "retuvimos", "Todavía no se cobra", "Concepto", "Monto"]) expect(m.text).not.toContain(es);
    });
  }

  it("REQ-11475: sin idioma o con uno que no es del sitio, en español como siempre", () => {
    for (const v of [undefined, null, "", "zh", "ja-JP"]) expect(idiomaRetencion(v)).toBe("es");
    expect(idiomaRetencion("pt-BR")).toBe("pt");
    expect(idiomaRetencion("EN")).toBe("en");
    const m = buildHeldCustomerEmail(base);
    expect(m.subject).toBe("Travel Puzzle / Recibimos tu solicitud · SOL-20261216-ABCD");
    expect(m.text).toContain("Concepto: Pago total");
    expect(m.text).toContain("La retención dura hasta 7 días");
  });

  it("REQ-11476: el botón de Mila, su nota y el mensaje prellenado van en el idioma del cliente", () => {
    const fr = buildHeldCustomerEmail({ ...base, idioma: "fr" });
    expect(fr.text).toContain("Écrivez à Mila sur WhatsApp");
    expect(decodeURIComponent(fr.text)).toContain("Bonjour Mila, j'ai la réservation SOL-20261216-ABCD");
    expect(fr.html).toContain("Le message contient déjà votre référence");
    expect(fr.html).toContain("Contrat d&#39;adhésion");
    const de = buildHeldCustomerEmail({ ...base, idioma: "de" });
    expect(de.html).toContain("Datenschutz");
    expect(de.html).toContain("RNT 0410005dffc63");
    const es = buildHeldCustomerEmail({ ...base, idioma: "es" });
    expect(decodeURIComponent(es.text)).toContain("Hola Mila, tengo la reserva SOL-20261216-ABCD");
    expect(decodeURIComponent(es.text)).toContain("quiero saber cómo va mi solicitud");
  });

  it("REQ-11475: el webhook manda el correo y pide el plazo en el idioma de la solicitud", async () => {
    const correos: { subject: string; text: string; html: string }[] = []; const idiomasPlazo: (string | null | undefined)[] = [];
    const d: WebhookDeps = {
      enabled: true, secret: "s", now: new Date("2026-12-16T12:00:00Z"), siteUrl: "https://travelpuzzle.com.mx", logoUrl: "l",
      verify: async () => true, markPaid: async () => null, markExpired: async () => undefined,
      markHeld: async () => ({ id: "p1", requestId: "r1", kind: "total", amountCentavos: 4_500_000 }),
      findRequest: async () => ({ id: "r1", ref: "SOL-20261216-ABCD", tripTitle: "Petra", email: "ana@example.com", firstName: "Ana", language: "de" }),
      setRequestStatus: async () => undefined,
      sendCustomer: async (m) => { correos.push(m); }, sendTeam: async () => undefined,
      plazoRetencion: async (_ref, _at, idioma) => { idiomasPlazo.push(idioma); return "Donnerstag, 17. Dezember um 10:00 (Ortszeit Mexiko-Stadt)"; },
    };
    const ev = { type: "checkout.session.completed", data: { object: { id: "cs_1", payment_intent: "pi_1", amount_total: 4_500_000, payment_status: "unpaid", metadata: { payment_id: "p1", hold: "1" } } } };
    expect(await handleStripeWebhook(JSON.stringify(ev), "sig", d)).toBe("held");
    expect(idiomasPlazo).toEqual(["de"]);
    expect(correos).toHaveLength(1);
    expect(correos[0].html).toContain("Auf Ihrer Karte ist ein Betrag reserviert");
    expect(correos[0].text).toContain("bestätigen vor Donnerstag, 17. Dezember");
  });
});

describe("REQ-11862: enlace, pago y liberación en el idioma de la compra y sin «asesor»", () => {
  const pago = { ref: "SOL-20261222-AAAA", tripTitle: "Tour", firstName: "Ann", kind: "total" as const, centavos: 100_000, logoUrl: "https://x/l.png", empresa: "Travel Puzzle", whatsapp: "525536490320" };
  it("REQ-11862: en inglés no queda español en asunto ni cuerpo", () => {
    for (const m of [buildPaymentLinkEmail({ ...pago, idioma: "en" }, "https://checkout.stripe.com/x"), buildPaidCustomerEmail({ ...pago, idioma: "en" }), buildPaidCustomerEmail({ ...pago, idioma: "en" }, { confirmada: true }), buildReleasedCustomerEmail({ ...pago, idioma: "en" })]) {
      expect(m.text).not.toMatch(/Hola|Recibimos|tarjeta|Folio|Viaje|asesor|Constancia|Agencia:|Servicio:/);
      expect(m.text).toContain("SOL-20261222-AAAA");
    }
  });
  it("REQ-11862: tras confirmar dice que la reserva ya está confirmada y no promete otra confirmación", () => {
    const m = buildPaidCustomerEmail(pago, { confirmada: true });
    expect(m.text).toContain("tu reserva ya está confirmada");
    expect(m.text).not.toMatch(/asesor|La confirmación del prestador/);
    for (const idioma of ["es", "en", "pt", "fr", "de", "it"]) expect(buildPaidCustomerEmail({ ...pago, idioma }).text).not.toMatch(/asesor|advisor|assessor|conseiller|Berater|consulente/i);
  });
});

it("REQ-11862: el concepto del anticipo sale traducido", () => {
  expect(buildPaidCustomerEmail({ ref: "SOL-1", tripTitle: "Tour", firstName: "Ann", kind: "anticipo", centavos: 1000, logoUrl: "https://x/l.png", idioma: "en" }).text).toContain("Item: Deposit");
});

it("REQ-11862: mejoras de la guía (UX-71, UX-101, UX-102): título con el estado, enlaces con nombre y «Importante» en el idioma", () => {
  const m = buildPaidCustomerEmail({ ref: "SOL-1", tripTitle: "Tour", firstName: "Ann", kind: "total", centavos: 1000, logoUrl: "https://x/l.png", idioma: "en", empresa: "Travel Puzzle", siteUrl: "https://tp.mx", avisos: ["VAT"] }, { confirmada: true });
  expect(m.html).toContain(">Booking confirmed</h1>");
  expect(m.html).toContain(">Proof of booking</h2>");
  expect(m.html).toMatch(/<a href="https:\/\/tp\.mx\/terminos"[^>]*>Terms and conditions<\/a>/);
  expect(m.html).not.toContain(">https://tp.mx");
  expect(m.text).toContain("Terms and conditions: https://tp.mx/terminos");
  expect(m.html).toContain("Important");
  expect(m.html).not.toContain("Importante");
});

it("REQ-11862: el botón de pago dice a dónde lleva (UX-15) en los 6 idiomas", () => {
  for (const idioma of ["es", "en", "pt", "fr", "de", "it"]) {
    const m = buildPaymentLinkEmail({ ref: "SOL-1", tripTitle: "Tour", firstName: "Ann", kind: "total", centavos: 1000, logoUrl: "https://x/l.png", idioma }, "https://checkout.stripe.com/x");
    expect(m.text).toMatch(/Stripe: https:\/\/checkout|Stripe[^\n:]*: https:\/\/checkout/);
  }
});

it("REQ-11862: un solo botón relleno (UX-02) y contraste legible en el de Mila (UX-70)", () => {
  const i = { ref: "SOL-1", tripTitle: "Tour", firstName: "Ann", kind: "total" as const, centavos: 1000, logoUrl: "https://x/l.png", whatsapp: "525550000002" };
  const enlace = buildPaymentLinkEmail(i, "https://checkout.stripe.com/x").html, pago = buildPaidCustomerEmail(i).html;
  expect(enlace).not.toContain("background:#25D366");
  expect(pago).toContain("background:#25D366;color:#0A1330");
});
