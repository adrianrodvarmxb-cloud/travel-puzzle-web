import { describe, it, expect } from "vitest";
import { destinationTree, findCity } from "./catalog";
import { fx, tour } from "../fixtures/destinos";
import { cityFaq, cityPage, countryPage, destinosPage, primeraPiezaPage, tourPage, cityTransportCards, goneRewritePath, goneViewFromPlace, sitemapInput } from "./page-model";
import { buildSitemaps } from "@/seo/lib/sitemaps";
import { catalogClassifier } from "@/taxonomy/lib/publish";
import { DEFAULT_DICTIONARY, DEFAULT_MAPPINGS } from "@/taxonomy/data";
import { findDuplicateTitles } from "@/seo/lib/titles";

const site = "https://travelpuzzle.com.mx";
const now = new Date("2026-11-05T12:00:00Z");
const tours = [
  tour(10, 1, { title: "Centro Histórico", reviews: 900, provider: "Guía Ana" }),
  tour(10, 1, { title: "Coyoacán", reviews: 500 }),
  tour(10, 1, { title: "Xochimilco en trajinera", price: 25, reviews: 300 }),
  tour(10, 1, { title: "Lucha libre", reviews: 50 }),
  tour(11, 1, { title: "Oaxaca mágico", reviews: 9 }), // REQ-11687: <10 reseñas, así su ficha sigue a su ciudad noindex (la ficha con ≥10 se prueba en ficha-indexable-sola.test.ts)
  tour(20, 2, { title: "Cusco colonial", reviews: 700 }),
// REQ-1200: los hubs se prueban con tours que cuentan para indexar la ciudad (un proveedor con permiso);
// las fichas de FREETOUR se prueban pasando `detail.providerId: "freetour"` o en los bloques REQ-831…833.
].map((t) => ({ ...t, providerId: "bemyguest" }));
const tree = destinationTree({ ...fx, tours, trips: [], now });
const cdmx = findCity(tree, "mx", "ciudad-de-mexico")!;
const oax = findCity(tree, "mx", "oaxaca")!;

it("REQ-12200: en las preguntas de la ciudad, la del free tour va al final en los 6 idiomas", () => {
  for (const l of ["es", "en", "pt", "fr", "it", "de"] as const) {
    const q = cityFaq(cdmx.city, l).map((f) => f.q);
    expect(q[0]).not.toMatch(/free tour/i);
    expect(q.at(-1)).toMatch(/free tour/i);
  }
});

describe("REQ-099: titles y H1 por página", () => {
  it("REQ-099: hubs empiezan por la sección; ciudad con free tours usa el patrón firmado", () => {
    expect(primeraPiezaPage(tree, site).meta.title).toBe("La Primera Pieza | Travel Puzzle");
    expect(destinosPage(tree, site).meta.title).toBe("Destinos: viajes y tours desde México | Travel Puzzle"); // REQ-11758
    // REQ-173 (PO, 6 nov 2026): description SEO de /destinos.
    expect(destinosPage(tree, site).meta.description).toMatch(/^Compara tours, traslados y free tours en /);
    expect(countryPage(tree[0], site).meta.title).toBe("México | Travel Puzzle");
    expect(cityPage(cdmx.country, cdmx.city, site).meta.title).toBe("Tours en Ciudad de México: excursiones y free tours | Travel Puzzle");
    expect(cityPage(cdmx.country, cdmx.city, site).h1).toBe("Ciudad de México");
  });

  it("REQ-099: ficha de free tour y de pago", () => {
    const free = tourPage({ country: cdmx.country, city: cdmx.city, tour: cdmx.city.freeTours[0], siteUrl: site, lang: "es" });
    // REQ-11141: 63 caracteres con la marca → se quita la marca (tope 60 en fichas, PO 6-12-2026).
    expect(free.meta.title).toBe("Centro Histórico – Free tour en Ciudad de México");
    const paid = tourPage({ country: cdmx.country, city: cdmx.city, tour: cdmx.city.paidTours[0], siteUrl: site, lang: "es" });
    expect(paid.meta.title).toBe("Xochimilco en trajinera – Tour en Ciudad de México"); // REQ-11141
  });

  it("REQ-11211: tour de Tangol (cobra Stripe) → Offer y descripción en pesos finales; FREETOUR sigue en EUR", () => {
    const rates = { USD: 18, EUR: 20, date: "10/12/2026" };
    const offer = (p: ReturnType<typeof tourPage>) => (p.jsonLd as Record<string, unknown>[]).map((n) => n.offers as { price: number; priceCurrency: string } | undefined).find(Boolean);
    const tangol = tourPage({ country: cdmx.country, city: cdmx.city, tour: { ...cdmx.city.paidTours[0], providerId: "tangol", price: 94, currency: "USD" }, siteUrl: site, lang: "es", rates });
    expect(offer(tangol)).toMatchObject({ price: 1743, priceCurrency: "MXN" }); // ceil(94 × 18 × 1.03)
    expect(tangol.meta.description).toContain("MXN $1,743"); // REQ-11032: mismo formato que la ficha (antes «MXN 1743»)
    const ft = tourPage({ country: cdmx.country, city: cdmx.city, tour: { ...cdmx.city.paidTours[0], providerId: "freetour", price: 30, currency: "EUR" }, siteUrl: site, lang: "es", rates });
    expect(offer(ft)).toMatchObject({ price: 30, priceCurrency: "EUR" });
  });

  it("REQ-12484: el marcado y la description usan el precio de la ficha, no el del árbol en caché (Siete Lagos 31-12: 76 → 90 USD)", () => {
    const rates = { USD: 20, EUR: 22, date: "31/12/2026" };
    const viejo = { ...cdmx.city.paidTours[0], providerId: "tangol", price: 76, currency: "USD" };
    const p = tourPage({ country: cdmx.country, city: cdmx.city, tour: viejo, siteUrl: site, lang: "es", rates, detail: { providerId: "tangol", price: { amount: 90, currency: "USD" } } });
    const offer = (p.jsonLd as Record<string, unknown>[]).map((n) => n.offers as { price: number } | undefined).find(Boolean);
    expect(offer?.price).toBe(1854); // 90 × 20 × 1.03
    expect(p.meta.description).toContain("MXN $1,854");
  });

  it("REQ-10995 (pedido de ficha D1): un tour de Tangol en Mayúsculas Por Palabra sale normalizado en H1, <title>, migas y marcado; otro proveedor no cambia", () => {
    const raw = { ...cdmx.city.paidTours[0], title: "Navegacion Canal Beagle E Isla De Los Lobos", providerId: "tangol" };
    const p = tourPage({ country: cdmx.country, city: cdmx.city, tour: raw, siteUrl: site, lang: "es" });
    expect(p.heading.h1).toBe("Navegación Canal Beagle e Isla de los Lobos");
    expect(p.meta.title.startsWith("Navegación Canal Beagle e Isla de los Lobos")).toBe(true);
    expect(JSON.stringify(p.jsonLd)).toContain("Navegación Canal Beagle e Isla de los Lobos");
    expect(JSON.stringify(p.jsonLd)).not.toContain("Navegacion Canal Beagle E Isla");
    const other = tourPage({ country: cdmx.country, city: cdmx.city, tour: { ...raw, providerId: "freetour" }, siteUrl: site, lang: "es" });
    expect(other.heading.h1).toBe("Navegacion Canal Beagle E Isla De Los Lobos");
  });

  it("REQ-099: ningún title se repite entre las páginas generadas", () => {
    const pages = [
      { url: "/la-primera-pieza", title: primeraPiezaPage(tree, site).meta.title },
      { url: "/destinos", title: destinosPage(tree, site).meta.title },
      ...tree.flatMap((c) => [
        { url: c.href, title: countryPage(c, site).meta.title },
        ...c.cities.flatMap((ci) => [
          { url: ci.href, title: cityPage(c, ci, site).meta.title },
          ...[...ci.freeTours, ...ci.paidTours].map((t) => ({ url: t.href, title: tourPage({ country: c, city: ci, tour: t, siteUrl: site, lang: "es" }).meta.title })),
        ]),
      ]),
    ];
    expect(findDuplicateTitles(pages)).toEqual([]);
  });

  it("REQ-099: una ciudad con el mismo nombre que su país no repite el title del país", () => {
    const t = destinationTree({
      countries: [{ id: 5, code: "pa", iso2: "PA", translations: { es: "Panamá" } }],
      cities: [{ id: 50, countryId: 5, translations: { es: "Panamá" }, slug: "panama", guide: null, guideUpdatedAt: null, indexableSince: null, failingSince: null }],
      tours: [tour(50, 5, { price: 10 })],
      trips: [],
      now,
    });
    expect(cityPage(t[0], t[0].cities[0], site).meta.title).not.toBe(countryPage(t[0], site).meta.title);
  });
});

describe("REQ-089/091: robots por página", () => {
  it("REQ-089: ciudad indexada = index; ciudad que no cumple = noindex (pero la página existe)", () => {
    expect(cityPage(cdmx.country, cdmx.city, site).meta.index).toBe(true);
    expect(cityPage(oax.country, oax.city, site).meta.index).toBe(false);
  });
  it("REQ-089: la ficha de un tour en una ciudad noindex también va en noindex", () => {
    expect(tourPage({ country: oax.country, city: oax.city, tour: oax.city.freeTours[0], siteUrl: site, lang: "es" }).meta.index).toBe(false);
  });
  it("REQ-091: país sin ciudades indexadas = noindex; /destinos solo lista países indexables", () => {
    const only = destinationTree({ ...fx, tours: [tour(11, 1), tour(20, 2)], trips: [], now });
    expect(countryPage(only.find((c) => c.slug === "mx")!, site).meta.index).toBe(false);
    expect(destinosPage(only, site).countries.map((c) => c.href)).toEqual(["/destinos/pe"]);
  });
});

describe("REQ-100: JSON-LD y migas", () => {
  const types = (ld: unknown[]) => ld.map((x) => (x as { "@type": string })["@type"]);

  it("REQ-100: ciudad = TouristDestination (ISO-2) + BreadcrumbList + FAQPage con 3 a 5 preguntas", () => {
    const p = cityPage(cdmx.country, cdmx.city, site);
    expect(types(p.jsonLd)).toEqual(["TouristDestination", "BreadcrumbList", "FAQPage", "ItemList"]); // REQ-582
    expect((p.jsonLd[0] as { address: { addressCountry: string } }).address.addressCountry).toBe("MX");
    expect(p.faq.length).toBeGreaterThanOrEqual(3);
    expect(p.faq.length).toBeLessThanOrEqual(5);
    expect(p.crumbs.map((c) => c.name)).toEqual(["Inicio", "Destinos", "México", "Ciudad de México"]);
  });

  it("REQ-11271: el TouristDestination de la ciudad lleva @id <url>#destino para que la guía lo cite en about", () => {
    const p = cityPage(cdmx.country, cdmx.city, site);
    const d = p.jsonLd[0] as { "@id": string; url: string };
    expect(d["@id"]).toBe(`${d.url}#destino`);
  });

  it("REQ-100: país = TouristDestination + BreadcrumbList; hubs = BreadcrumbList", () => {
    expect(types(countryPage(tree[0], site).jsonLd)).toEqual(["TouristDestination", "BreadcrumbList", "ItemList"]); // REQ-582
    expect(types(destinosPage(tree, site).jsonLd)).toEqual(["BreadcrumbList", "ItemList"]);
    expect(types(primeraPiezaPage(tree, site).jsonLd)).toEqual(["BreadcrumbList", "ItemList", "FAQPage"]); // REQ-11062: + preguntas frecuentes propias
  });

  it("REQ-100 / REQ-571: ficha = Product+TouristTrip + Offer en la moneda del tour (0 en free tour) + BreadcrumbList con URLs absolutas", () => {
    const p = tourPage({ country: cdmx.country, city: cdmx.city, tour: cdmx.city.freeTours[0], siteUrl: site, lang: "es" });
    expect(types(p.jsonLd)).toEqual([["Product", "TouristTrip"], "BreadcrumbList"]);
    expect((p.jsonLd[0] as { offers: { price: number; priceCurrency: string } }).offers).toMatchObject({ price: 0, priceCurrency: "EUR" });
    const crumbs = (p.jsonLd[1] as { itemListElement: { item: string }[] }).itemListElement;
    expect(crumbs.at(-1)!.item).toBe(`${site}/destinos/mx/ciudad-de-mexico/${cdmx.city.freeTours[0].href.split("/").pop()}`);
  });

  it("REQ-100: las respuestas del FAQ no mencionan a FREETOUR", () => {
    for (const { q, a } of cityPage(cdmx.country, cdmx.city, site).faq) expect(`${q} ${a}`).not.toMatch(/freetour/i);
  });
});

describe("REQ-582: ItemList en los hubs con las URLs de las tarjetas", () => {
  const list = (ld: unknown[]) => ld.find((x) => (x as { "@type": string })["@type"] === "ItemList") as { itemListElement: { url: string; name: string }[] };
  it("REQ-582: la ciudad lista sus experiencias con la URL de la tarjeta (absoluta)", () => {
    const urls = list(cityPage(cdmx.country, cdmx.city, site).jsonLd).itemListElement.map((i) => i.url);
    expect(urls).toEqual([...cdmx.city.freeTours, ...cdmx.city.paidTours].map((t) => `${site}${t.href}`));
  });
  it("REQ-582: el país lista sus ciudades; /destinos sus países; La Primera Pieza sus free tours", () => {
    expect(list(countryPage(tree[0], site).jsonLd).itemListElement.map((i) => i.name)).toEqual(tree[0].cities.map((c) => c.name));
    expect(list(destinosPage(tree, site).jsonLd).itemListElement[0].url).toBe(`${site}/destinos/mx`);
    expect(list(primeraPiezaPage(tree, site).jsonLd).itemListElement.every((i) => i.url.startsWith(`${site}/destinos/`))).toBe(true);
  });
});

describe("REQ-101: Actividades destacadas y canonical", () => {
  it("REQ-101: cada hub lleva 3 tours enlazados (más reseñas primero)", () => {
    expect(cityPage(cdmx.country, cdmx.city, site).featured!.items.map((i) => i.title)).toEqual(["Centro Histórico", "Coyoacán", "Xochimilco en trajinera"]);
    expect(destinosPage(tree, site).featured!.items).toHaveLength(3);
    expect(countryPage(tree[0], site).featured!.items).toHaveLength(3);
    expect(primeraPiezaPage(tree, site).featured!.items.every((i) => i.href.startsWith("/destinos/"))).toBe(true);
  });
  it("REQ-101: canonical propio y absoluto", () => {
    expect(cityPage(cdmx.country, cdmx.city, site).meta.canonical).toBe(`${site}/destinos/mx/ciudad-de-mexico`);
    expect(primeraPiezaPage(tree, site).meta.canonical).toBe(`${site}/la-primera-pieza`);
  });
});

describe("REQ-088: /la-primera-pieza agrupa los free tours por país", () => {
  it("REQ-088: solo free tours, por país, con enlace al país", () => {
    const p = primeraPiezaPage(tree, site);
    expect(p.groups.map((g) => g.href)).toEqual(["/destinos/mx", "/destinos/pe"]);
    expect(p.groups[0].tours.every((t) => t.isFreeTour)).toBe(true);
    expect(p.groups[0].total).toBe(4);
  });
});

describe("REQ-094/095/097/098: ficha", () => {
  it("REQ-094: H1 = título real; la colección solo nombra la insignia", () => {
    const p = tourPage({ country: cdmx.country, city: cdmx.city, tour: cdmx.city.freeTours[0], siteUrl: site, lang: "es" });
    expect(p.heading.h1).toBe("Centro Histórico");
    expect(p.heading.collection).toBe("La Primera Pieza");
  });
  it("REQ-095/097: free tour lleva insignia y aviso base; el de pago no lleva insignia y dice 24 h", () => {
    const free = tourPage({ country: cdmx.country, city: cdmx.city, tour: cdmx.city.freeTours[0], siteUrl: site, lang: "es" });
    expect(free.badge).toBe("🧩 Primera Pieza · Tú decides cuánto vale");
    expect(free.notice[0]).toMatch(/^Reservar es gratis/);
    // REQ-10655: el «24 h» es la regla del primer proveedor; un proveedor por API muestra su propio plazo o nada.
    const paid = tourPage({ country: cdmx.country, city: cdmx.city, tour: { ...cdmx.city.paidTours[0], providerId: "freetour" }, siteUrl: site, lang: "es", detail: { providerId: "freetour" } });
    expect(paid.badge).toBeNull();
    expect(paid.notice.join(" ")).toMatch(/24 h/);
    const api = tourPage({ country: cdmx.country, city: cdmx.city, tour: cdmx.city.paidTours[0], siteUrl: site, lang: "es" });
    expect(api.badge).toBeNull();
    expect(api.notice).toEqual([]);
  });
  it("REQ-098: «Operado por un guía local · {proveedor}» sin mencionar FREETOUR", () => {
    // REQ-10651: el contrato de REQ-098 sigue igual para los tours del primer proveedor (providerId "freetour").
    const p = tourPage({ country: cdmx.country, city: cdmx.city, tour: { ...cdmx.city.freeTours[0], providerId: "freetour" }, siteUrl: site, lang: "es" });
    expect(p.operatedBy).toBe("Operado por un guía local · Guía Ana");
    const ft = tourPage({ country: cdmx.country, city: cdmx.city, tour: { ...cdmx.city.freeTours[0], providerId: "freetour", provider: "FREETOUR.com" }, siteUrl: site, lang: "es" });
    expect(ft.operatedBy).toBe("Operado por un guía local");
    // REQ-10651: en un proveedor por API el operador ya no se nombra bajo el título (va en «Opera en destino»).
    const api = tourPage({ country: cdmx.country, city: cdmx.city, tour: cdmx.city.freeTours[0], siteUrl: site, lang: "es" });
    expect(api.operatedBy).toBe("Operado por un guía local");
  });
});

describe("REQ-571…574 / REQ-578 / REQ-570: marcado y datos de servidor de la ficha de tour", () => {
  const detail = { providerId: "freetour", guideLanguages: '["en","sp"]', departureDates: ["2026-11-09"], departuresSyncedAt: "2026-11-05T03:00:00Z", meetingPoint: { title: "Zócalo, frente a la Catedral", lat: 19.4326, lng: -99.1332 } };
  const ld = (p: ReturnType<typeof tourPage>) => p.jsonLd[0] as Record<string, unknown>;
  it("REQ-571: moneda real del tour (no fija en EUR) y availability con salida futura", () => {
    const paid = { ...cdmx.city.paidTours[0], currency: "USD" };
    const p = tourPage({ country: cdmx.country, city: cdmx.city, tour: paid, siteUrl: site, lang: "es", detail, today: "2026-11-06" });
    expect(ld(p).offers).toMatchObject({ price: 25, priceCurrency: "USD", availability: "https://schema.org/InStock" });
    expect(tourPage({ country: cdmx.country, city: cdmx.city, tour: paid, siteUrl: site, lang: "es", detail: { ...detail, departureDates: [] }, today: "2026-11-06" }).jsonLd[0]).not.toHaveProperty("offers.availability");
    // Resumen de salidas viejo (o sin fecha de sync): no se afirma disponibilidad.
    expect(tourPage({ country: cdmx.country, city: cdmx.city, tour: paid, siteUrl: site, lang: "es", detail: { ...detail, departuresSyncedAt: "2026-09-01T00:00:00Z" }, today: "2026-11-06" }).jsonLd[0]).not.toHaveProperty("offers.availability");
    expect(tourPage({ country: cdmx.country, city: cdmx.city, tour: paid, siteUrl: site, lang: "es", detail: { ...detail, departuresSyncedAt: null }, today: "2026-11-06" }).jsonLd[0]).not.toHaveProperty("offers.availability");
  });
  it("REQ-572 / REQ-574: operador real y sin AggregateRating del proveedor aunque tenga reseñas", () => {
    const p = tourPage({ country: cdmx.country, city: cdmx.city, tour: cdmx.city.freeTours[0], siteUrl: site, lang: "es", detail });
    expect(ld(p).provider).toEqual({ "@type": "Organization", name: "Guía Ana" });
    expect(cdmx.city.freeTours[0].reviews).toBeGreaterThan(0);
    expect(ld(p).aggregateRating).toBeUndefined();
    const ft = tourPage({ country: cdmx.country, city: cdmx.city, tour: { ...cdmx.city.freeTours[0], provider: "Don freetour" }, siteUrl: site, lang: "es", detail });
    expect(JSON.stringify(ft.jsonLd).toLowerCase()).not.toContain("freetour");
  });
  it("REQ-573 / REQ-578: con enriquecimiento, duración «2 h 30 min», idioma del guía y punto de encuentro, calculados en el servidor", () => {
    const p = tourPage({ country: cdmx.country, city: cdmx.city, tour: { ...cdmx.city.freeTours[0], duration: "2:30" }, siteUrl: site, lang: "es", detail: { ...detail, providerId: "bemyguest" } });
    expect(p.facts).toEqual({ duration: "2 h 30 min", guideLanguages: "Inglés, Español" });
    expect(ld(p).additionalProperty).toEqual([
      { "@type": "PropertyValue", name: "Duración", value: "2 h 30 min" },
      { "@type": "PropertyValue", name: "Idiomas del guía", value: "Inglés, Español" },
    ]);
    expect(ld(p).tripOrigin).toMatchObject({ "@type": "Place", name: "Zócalo, frente a la Catedral" });
  });
  // REQ-11197 reemplaza a REQ-588 y REQ-570 para FREETOUR: con su permiso escrito, su ficha lleva el mismo marcado que los demás.
  it("REQ-11197: FREETOUR (con enriquecimiento) lleva idiomas y punto de encuentro en el marcado e «Idioma del guía» en el HTML del servidor", () => {
    const p = tourPage({ country: cdmx.country, city: cdmx.city, tour: { ...cdmx.city.freeTours[0], duration: "2:30" }, siteUrl: site, lang: "es", detail });
    expect(p.enrichment).toBe(true);
    expect(p.facts).toEqual({ duration: "2 h 30 min", guideLanguages: "Inglés, Español" });
    expect(ld(p).additionalProperty).toEqual([
      { "@type": "PropertyValue", name: "Duración", value: "2 h 30 min" },
      { "@type": "PropertyValue", name: "Idiomas del guía", value: "Inglés, Español" },
    ]);
    expect(ld(p).tripOrigin).toMatchObject({ "@type": "Place", name: "Zócalo, frente a la Catedral" });
    expect(JSON.stringify(p.jsonLd)).not.toMatch(/freetour/i); // la marca nunca va al marcado
  });
  it("REQ-11197: FREETOUR lleva «En breve» como un proveedor nuevo; sin proveedor conocido también", () => {
    const ft = tourPage({ country: cdmx.country, city: cdmx.city, tour: cdmx.city.freeTours[0], siteUrl: site, lang: "es", detail });
    expect(ft.enBreve).toMatch(/ en Ciudad de México, México\./);
    expect(ft.enBreve).not.toMatch(/freetour/i);
    const sinDetalle = tourPage({ country: cdmx.country, city: cdmx.city, tour: { ...cdmx.city.freeTours[0], providerId: undefined }, siteUrl: site, lang: "es" });
    expect(sinDetalle.enrichment).toBe(true);
    const otro = tourPage({ country: cdmx.country, city: cdmx.city, tour: cdmx.city.paidTours[0], siteUrl: site, lang: "es", detail: { ...detail, providerId: "bemyguest" } });
    expect(otro.enBreve).toMatch(/^.+ en Ciudad de México, México\./);
    expect(otro.enrichment).toBe(true);
  });
});

describe("REQ-820: image del Product en la ficha de tour", () => {
  const ld = (p: ReturnType<typeof tourPage>) => p.jsonLd[0] as Record<string, unknown>;
  it("REQ-820: la principal y hasta 3 más de la galería del tour, en URL absolutas", () => {
    const t = { ...cdmx.city.freeTours[0], image: "https://img.x/portada.jpg" };
    const p = tourPage({ country: cdmx.country, city: cdmx.city, tour: t, siteUrl: site, lang: "es", detail: { providerId: "freetour", images: ["https://img.x/portada.jpg", "https://img.x/2.jpg", "/fotos/3.jpg", "https://img.x/4.jpg", "https://img.x/5.jpg"] } });
    expect(ld(p).image).toEqual(["https://img.x/portada.jpg", "https://img.x/2.jpg", "https://travelpuzzle.com.mx/fotos/3.jpg", "https://img.x/4.jpg"]);
  });
  it("REQ-820: sin galería queda la foto de la tarjeta", () => {
    const t = { ...cdmx.city.freeTours[0], image: "https://img.x/portada.jpg" };
    expect(ld(tourPage({ country: cdmx.country, city: cdmx.city, tour: t, siteUrl: site, lang: "es" })).image).toEqual(["https://img.x/portada.jpg"]);
  });
});

// REQ-11197 reemplaza a REQ-831 y REQ-832: las fichas de FREETOUR se indexan y entran al sitemap; REQ-833 sigue igual.
describe("REQ-11197 / REQ-833: fichas de FREETOUR indexables y en el sitemap; la ciudad no cambia", () => {
  const ftTours = [1, 2, 3, 4].map((i) => tour(30, 1, { title: `FT ${i}`, slug: `ft-${i}`, providerId: "freetour" }));
  const other = tour(30, 1, { title: "Otro proveedor", slug: "otro", providerId: "bemyguest" });
  const own = { id: "trip1", slug: "louvre-ext-mx-t01-001", kind: "tour", title: "Viaje propio", image: null, countries: ["MX"], cities: ["Puebla"], priceLabel: null, updatedAt: "2026-11-01T00:00:00Z", agency: "Extime Travel", agencyId: "ag1" };
  const t2 = destinationTree({ ...fx, cities: [...fx.cities, { id: 30, countryId: 1, translations: { es: "Puebla" }, slug: "puebla", guide: null, guideUpdatedAt: null, indexableSince: "2026-10-01T00:00:00Z", failingSince: null }], tours: [...ftTours, other], trips: [own], now });
  const pue = findCity(t2, "mx", "puebla")!;
  it("REQ-11197: la ficha de FREETOUR sigue la regla de su ciudad, como la de otro proveedor (sin noindex propio)", () => {
    expect(pue.city.indexed).toBe(true);
    const ft = pue.city.freeTours.find((t) => t.title === "FT 1")!;
    expect(tourPage({ country: pue.country, city: pue.city, tour: ft, siteUrl: site, lang: "es" }).meta.index).toBe(true);
    expect(tourPage({ country: pue.country, city: pue.city, tour: ft, siteUrl: site, lang: "es", detail: { providerId: "freetour" } }).meta.index).toBe(true);
    const ot = pue.city.freeTours.find((t) => t.title === "Otro proveedor")!;
    expect(tourPage({ country: pue.country, city: pue.city, tour: ot, siteUrl: site, lang: "es" }).meta.index).toBe(true);
    expect(tourPage({ country: pue.country, city: pue.city, tour: { ...ot, providerId: undefined }, siteUrl: site, lang: "es" }).meta.index).toBe(true);
  });
  it("REQ-11197: el sitemap lista las fichas de FREETOUR, las de otros proveedores, los viajes y la ciudad", () => {
    const { files } = buildSitemaps(sitemapInput(t2, site));
    const all = Object.values(files).join("\n");
    for (const t of ftTours) expect(all).toContain(`/destinos/mx/puebla/${t.slug}<`);
    expect(all).toContain("/destinos/mx/puebla/otro<");
    expect(all).toContain("/destinos/mx/puebla/louvre-ext-mx-t01-001<");
    expect(all).toContain("/destinos/mx/puebla<");
  });
  it("REQ-833: las tarjetas, los enlaces internos y la regla de la ciudad (REQ-089/REQ-407) no cambian", () => {
    expect(pue.city.freeTours.map((t) => t.href)).toEqual(expect.arrayContaining(ftTours.map((t) => `/destinos/mx/puebla/${t.slug}`)));
    expect(pue.city.activeTours).toBe(6);
    expect(cityPage(pue.country, pue.city, site).meta.index).toBe(true);
  });
});

describe("REQ-088: traslados en la ciudad desde el registro de complementos", () => {
  const groups = [{ group: "transporte", title: "Transporte", cards: [
    { id: "kiwitaxi", title: "Traslado", description: "d", chargedByLabel: "Lo reservas con Kiwitaxi", price: null, cta: { kind: "widget" as const, label: "Buscar traslado" as const }, cities: [], provider: "Kiwitaxi", image: null, highlights: [] },
    { id: "bigbus", title: "Bus", description: "d", chargedByLabel: "Lo reservas con Travel Puzzle", price: "A cotizar", cta: { kind: "request" as const, label: "Pedir a Travel Puzzle" as const, url: "https://wa.me/1" }, cities: ["Londres"], provider: "Travel Puzzle", image: null, highlights: [] },
  ] }];
  it("REQ-088: el traslado general va a /traslados; lo de solicitud solo en sus ciudades", () => {
    expect(cityTransportCards(groups, "Ciudad de México", true).map((c) => [c.id, c.href])).toEqual([["kiwitaxi", "/traslados"]]);
    expect(cityTransportCards(groups, "londres", true).map((c) => c.id)).toEqual(["kiwitaxi", "bigbus"]);
  });
  it("REQ-11595: una tarjeta de catálogo va a una ruta interna del sitio, no a una pestaña nueva", () => {
    const cat = [{ group: "transporte", title: "Transporte", cards: [{ ...groups[0].cards[1], cta: { kind: "catalog" as const, label: "Ver experiencia" as const, url: "/traslados#transporte-turistico" } }] }];
    expect(cityTransportCards(cat, "Londres", true).map((c) => [c.href, c.external])).toEqual([["/traslados#transporte-turistico", false]]);
    expect(cityTransportCards(cat, "Londres", true, true)).toEqual([]); // REQ-11715: con los buses de la ciudad ya en la sección, el enlace al listado los repetía
  });
  it("REQ-088: con traslados apagados solo queda lo que tiene forma real de pedirse en esa ciudad", () => {
    expect(cityTransportCards(groups, "Ciudad de México", false)).toEqual([]);
  });
});

describe("REQ-092: página 410 (con el header del sitio)", () => {
  const removed = { status: "removed" as const, title: "Tour viejo", cityName: "Ciudad de México", countrySlug: "mx", citySlug: "ciudad-de-mexico", cityLive: true };
  it("REQ-092: el middleware reescribe a /tour-retirado solo con el id (sin texto en la URL)", () => {
    const u = new URL(goneRewritePath("ck1"), "https://x");
    expect(u.pathname).toBe("/tour-retirado");
    expect(Object.fromEntries(u.searchParams)).toEqual({ id: "ck1" });
  });
  it("REQ-092: el título y la ciudad salen de la base (tour removed)", () => {
    expect(goneViewFromPlace(removed)).toEqual({ title: "Tour viejo", cityName: "Ciudad de México", cityHref: "/destinos/mx/ciudad-de-mexico" });
  });
  it("REQ-092: sin tour, o si el tour sigue activo, se usa el texto fijo (nunca un parámetro)", () => {
    const fixed = { title: "Esta experiencia", cityName: "otros destinos", cityHref: "/destinos" };
    expect(goneViewFromPlace(null)).toEqual(fixed);
    expect(goneViewFromPlace({ ...removed, status: "active" })).toEqual(fixed);
    expect(goneViewFromPlace({ ...removed, status: "missing" })).toEqual(fixed);
  });
  it("REQ-092: si la ciudad ya no tiene tours o no tiene slug, enlaza a /destinos; título vacío o largo con respaldo", () => {
    expect(goneViewFromPlace({ ...removed, cityLive: false })).toMatchObject({ cityName: "otros destinos", cityHref: "/destinos" });
    expect(goneViewFromPlace({ ...removed, citySlug: null })).toMatchObject({ cityHref: "/destinos" });
    expect(goneViewFromPlace({ ...removed, title: "  " }).title).toBe("Esta experiencia");
    expect(goneViewFromPlace({ ...removed, title: "x".repeat(500) }).title).toHaveLength(160);
  });
});

describe("REQ-102: sitemaps desde el árbol", () => {
  it("REQ-102: solo ciudades indexadas y sus fichas, por país, con lastmod del contenido", () => {
    // REQ-832: las fichas de FREETOUR ya no van al sitemap; la regla de REQ-102 se prueba con otro proveedor.
    const { index, files } = buildSitemaps(sitemapInput(tree, site));
    expect(index).toContain(`${site}/sitemap-destinos.xml`);
    expect(index).toContain(`${site}/sitemap-tours-mx.xml`);
    expect(files["sitemap-destinos.xml"]).toContain(`${site}/destinos/mx/ciudad-de-mexico</loc>`);
    expect(files["sitemap-destinos.xml"]).not.toContain("/destinos/mx/oaxaca<");
    expect(files["sitemap-tours-mx.xml"]).not.toContain("/oaxaca/");
    expect(files["sitemap-tours-mx.xml"]).toContain("<lastmod>2026-11-02</lastmod>");
    // REQ-11197 (reemplaza a REQ-832 + REQ-1200 para FREETOUR): con los mismos tours de FREETOUR, la ciudad y sus fichas sí van.
    const ftTree = destinationTree({ ...fx, tours: tours.map((t) => ({ ...t, providerId: "freetour" })), trips: [], now });
    const ft = buildSitemaps(sitemapInput(ftTree, site));
    expect(ft.files["sitemap-destinos.xml"] ?? "").toContain("/destinos/mx/ciudad-de-mexico<");
    expect(Object.values(ft.files).join("\n")).toContain("/destinos/mx/ciudad-de-mexico/");
  });
});

describe("T5 ficha con etiquetas y copy por formato (TAXONOMY_LABELS_ENABLED)", () => {
  const tax = catalogClassifier(DEFAULT_DICTIONARY, DEFAULT_MAPPINGS);
  const t5 = [
    tour(10, 1, { title: "Audioguía del Centro", price: 9, categoryId: 17, provider: "Audio MX" }),
    tour(10, 1, { title: "Excursión a Teotihuacán", price: 60, categoryId: 4, provider: "Guía Luis" }),
    tour(10, 1, { title: "Free tour Zócalo", price: 0, categoryId: 12, provider: "Guía Ana" }),
  ];
  const hit = findCity(destinationTree({ ...fx, tours: t5, trips: [], now, taxonomy: tax }), "mx", "ciudad-de-mexico")!;
  const page = (title: string, labels = true) => {
    const t = [...hit.city.freeTours, ...hit.city.paidTours].find((x) => x.title === title)!;
    return tourPage({ country: hit.country, city: hit.city, tour: t, siteUrl: site, lang: "es", labels });
  };
  it("REQ-415 / REQ-416 audioguía: etiqueta de formato, sin «guía local» en «operado por» ni en la descripción", () => {
    const p = page("Audioguía del Centro");
    expect(p.labels).toEqual(["Autoguiado (audioguía)"]);
    expect(p.operatedBy).toBe("Operado por Audio MX");
    expect(p.meta.description).not.toMatch(/guía local/);
  });
  it("G-T9 excursión: title «– Excursión desde {Ciudad}»; el H1 sigue siendo el título real (REQ-415)", () => {
    const p = page("Excursión a Teotihuacán");
    expect(p.meta.title).toMatch(/^Excursión a Teotihuacán – Excursión desde Ciudad de México/); // REQ-11141: sin marca si pasa de 60
    expect(p.heading.h1).toBe("Excursión a Teotihuacán");
  });
  it("REQ-415 con la bandera apagada la ficha es la de hoy (sin etiquetas, copy de siempre)", () => {
    const p = page("Audioguía del Centro", false);
    expect(p.labels).toEqual([]);
    expect(p.operatedBy).toBe("Operado por un guía local · Audio MX");
  });
});
