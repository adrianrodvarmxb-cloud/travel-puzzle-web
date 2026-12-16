import { describe, expect, it } from "vitest";
import { CART_LANGS, actionLabelIn, cartCopy, categoryTitleIn, localizeCards, longDayIn, multiDayTitleIn, peopleIn, shortDateIn } from "./copy";
import { CATEGORY_TITLES, buildArmaTuViajeModel, multiDayTitle } from "./page-model";
import { itineraryView } from "./itinerary-view";
import { vistaGracias } from "@/reservas-proveedor/lib/gracias";
import { reservaConfirmadaView } from "@/booking/lib/reserva-confirmada";
import { pagoCopy } from "@/booking/lib/pago-copy";
import { fechaHoraCliente } from "@/reservas-proveedor/lib/plazo-cliente";
import type { CarouselCard } from "@/companions/lib/carousel";

describe("REQ-11428: carrito, reserva y página final en cada idioma del sitio (REQ-10604, REQ-10635)", () => {
  it("REQ-11428: cada texto de «Arma tu viaje» existe en los 6 idiomas y el español no cambia", () => {
    for (const lang of CART_LANGS) {
      const c = cartCopy(lang);
      for (const [k, v] of Object.entries(c)) {
        if (typeof v === "string") expect(v.trim(), `${lang}.${k}`).toBeTruthy();
      }
      for (const cat of Object.keys(CATEGORY_TITLES) as (keyof typeof CATEGORY_TITLES)[]) expect(categoryTitleIn(cat, lang)).toBeTruthy();
    }
    for (const [cat, es] of Object.entries(CATEGORY_TITLES)) expect(categoryTitleIn(cat as keyof typeof CATEGORY_TITLES, "es")).toBe(es);
    expect(multiDayTitleIn("Cusco", "es")).toBe(multiDayTitle("Cusco"));
    expect(multiDayTitleIn("", "es")).toBe(multiDayTitle(""));
    expect(cartCopy("de").eyebrow).toBe("Stellen Sie Ihre Reise zusammen");
    expect(cartCopy("xx")).toBe(cartCopy("es"));
  });

  it("REQ-11428: fechas y personas sin Intl, en cada idioma", () => {
    expect(longDayIn("2027-01-16", "es")).toBe("sábado 16 de enero de 2027");
    expect(longDayIn("2027-01-16", "en")).toBe("Saturday, January 16, 2027");
    expect(longDayIn("2027-01-16", "fr")).toBe("samedi 16 janvier 2027");
    expect(longDayIn("2027-01-16", "de")).toBe("Samstag, 16. Januar 2027");
    expect(longDayIn("2027-01-16", "pt")).toBe("sábado, 16 de janeiro de 2027");
    expect(shortDateIn("2027-01-16", "it")).toBe("16 gen 2027");
    expect(peopleIn(2, 1, "it")).toBe("2 adulti · 1 bambino");
  });

  it("REQ-11428: «Tu viaje por día» en alemán (y en español igual que antes)", () => {
    const raw = { days: [{ date: "2027-01-16", lines: [{ ref: "a", date: "2027-01-16", title: "Tour", adults: 2, children: 0, quote: true, amount: null, currency: null }] }], totals: {}, quotes: 1 };
    const de = itineraryView(raw, "de");
    expect(de.days[0].label).toBe("Samstag, 16. Januar 2027");
    expect(de.days[0].items[0]).toMatchObject({ people: "2 Erwachsene", price: "Preis auf Anfrage" });
    expect(itineraryView(raw, "es").days[0].items[0]).toMatchObject({ people: "2 adultos", price: "Por cotizar" });
  });

  it("REQ-11428: la primera pieza (fecha y costo) en el idioma de la página", () => {
    const base = { query: {} as never, advisor: { whatsapp: null } as never, probes: {}, flags: {} as never, now: 0 };
    const piece = { title: "Free tour", cityName: "Roma", date: "2027-01-16T09:00:00Z", localDate: "2027-01-16 10:00", people: { adults: 2, children: 0 }, price: 0 } as never;
    expect(buildArmaTuViajeModel({ ...base, piece }).piece).toMatchObject({ when: "16 ene 2027, 10:00", cost: "Costo 0" });
    expect(buildArmaTuViajeModel({ ...base, piece, lang: "fr" }).piece).toMatchObject({ when: "16 janv. 2027, 10:00", cost: "Gratuit" });
    const solicitada = { ...(piece as object), costLabel: "Precio por confirmar", status: "Solicitada" } as never;
    expect(buildArmaTuViajeModel({ ...base, piece: solicitada, lang: "pt" }).piece?.cost).toBe("Preço a confirmar");
  });

  it("REQ-11428: las tarjetas del carrusel se traducen por llave (categoría y tipo de acción); en español quedan igual", () => {
    const card = { type: "transfer", category: "transfer", title: CATEGORY_TITLES.transfer, chargedBy: "Kiwitaxi", chargedByLabel: "Lo reservas con Kiwitaxi", selected: false, mobile: true, desktop: true,
      action: { kind: "deeplink", label: "Ver opciones", adapterId: "kiwi", url: "https://x" } } as unknown as CarouselCard;
    const wa = { ...card, category: "esim", type: "esim", priceLabel: "A cotizar", action: { kind: "whatsapp", label: "Te lo cotiza tu asesor por WhatsApp", url: "https://wa.me/1" } } as unknown as CarouselCard;
    const [t, w] = localizeCards([card, wa], "it", "Roma");
    expect(t).toMatchObject({ title: "Transfer dall’aeroporto al tuo hotel", chargedByLabel: "Lo prenoti con Kiwitaxi", action: { label: actionLabelIn("deeplink", "it"), url: "https://x" } });
    expect(w).toMatchObject({ chargedByLabel: cartCopy("it").advisorQuotes, priceLabel: "Su preventivo" });
    expect(localizeCards([card], "es", "Roma")).toEqual([card]);
  });

  it("REQ-11428: página de gracias (retención) y página final de la reserva en línea en pt/fr/it/de", () => {
    const e = { pago: { estado: "held", centavos: 150000, checkoutUrl: null, expiraMs: null }, confirmarAntesDe: null };
    const o = { ahoraMs: 0, tarjetaFalta: false, intento: 0, volver: "/tours", folio: "SOL-20270116-ABCD" };
    expect(vistaGracias(e, { ...o, lang: "pt" })?.titulo).toBe("Obrigado! Recebemos sua solicitação");
    expect(vistaGracias(e, { ...o, lang: "de" })?.lineas[2]).toMatch(/kostenfrei/);
    expect(vistaGracias(e, { ...o, lang: "es" })?.titulo).toBe("¡Gracias! Recibimos tu solicitud");
    const d = { ref: "SOL-1", tripTitle: "Tour", optionName: null, date: "2027-01-16", time: "10:00", adults: 2, children: 0, infants: 0, firstName: "Ana",
      booking: { status: "CONFIRMED", supplierReference: "OX1" }, payment: { status: "paid", amountCentavos: 100000 } };
    const fr = reservaConfirmadaView(d, { lang: "fr", intento: 1, thanksPath: "/viajes/gracias", backHref: "/" });
    expect(fr.kind === "confirmada" && fr.rows.find(([k]) => k === "Date")?.[1]).toBe("samedi 16 janvier 2027");
    expect(fechaHoraCliente("2027-01-16T16:00:00Z", "fr")).toMatch(/heure de Mexico/);
  });

  it("REQ-11428: páginas de regreso del pago en los 6 idiomas", () => {
    for (const lang of CART_LANGS) {
      const c = pagoCopy(lang);
      for (const v of Object.values(c)) expect(Array.isArray(v) ? v.every(Boolean) : Boolean(v)).toBe(true);
    }
    expect(pagoCopy("it").paid[0]).toBe("Pagamento confermato!");
    expect(pagoCopy("es").retry).toBe("Intentar el pago otra vez");
  });
});
