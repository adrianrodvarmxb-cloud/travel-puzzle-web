import { describe, expect, it } from "vitest";
import { createGoCityAdapter, createTiqetsAdapter, createYesimAdapter, goCityLink, goCitySlug, GETTRANSFER_HUB_URL, tiqetsLink, tiqetsPath, tpLink } from "./travelpayouts";
import { chooseAction, probeAdapter } from "../lib/switch";
import { buildRegistryAdapters } from ".";
import { DEFAULT_REGISTRY, hubModel, probeRegistry } from "@/companions/lib/registry";
import { buildArmaTuViajeModel, parseTripQuery } from "../lib/page-model";
import { transportCardIn } from "@/destinations/lib/transport-copy";

const people = { adults: 2, children: 0 };
const q = { type: "tickets" as const, cityCode: "us-nueva-york", cityName: "Nueva York", country: "US", date: "2026-12-20", people, cartId: "c42", itemId: "gocity" };
const adapters = () => buildRegistryAdapters(DEFAULT_REGISTRY, { whatsapp: "525536490320", citiesFor: async () => [] });

describe("Go City y GetTransfer por Travelpayouts", () => {
  it("REQ-11545: liga tp.media de Go City con marker 800669, proyecto 595791, p=1942, campaign_id=62 y SubID por pieza", () => {
    const u = new URL(goCityLink({ cityName: "Nueva York", cartId: "c-4/2", itemId: "go city" }));
    expect(u.origin + u.pathname).toBe("https://tp.media/r");
    expect(u.searchParams.get("marker")).toBe("800669.c42_gocity");
    expect(u.searchParams.get("trs")).toBe("595791");
    expect(u.searchParams.get("p")).toBe("1942");
    expect(u.searchParams.get("campaign_id")).toBe("62");
    expect(u.searchParams.get("u")).toBe("https://gocity.com/es/new-york");
  });

  it("REQ-11545: reconoce la ciudad en español o inglés, con o sin acentos; fuera de sus 24 ciudades no hay pase", () => {
    expect(goCitySlug("Londres")).toBe("london");
    expect(goCitySlug("Roma")).toBe("rome");
    expect(goCitySlug("Dubái")).toBe("dubai");
    expect(goCitySlug("Sídney")).toBe("sydney");
    expect(goCitySlug("Lima")).toBeNull();
    expect(goCitySlug(undefined)).toBeNull();
  });

  it("REQ-11545: la tarjeta de entradas es «Ver opciones» con Go City en Nueva York; en Lima no hay inventario", async () => {
    const a = createGoCityAdapter();
    const probe = await probeAdapter(a, q);
    expect(probe.result).toBe("inventory");
    expect(chooseAction("tickets", [probe], { whatsapp: "525536490320" }, { cityName: "Nueva York", dateFrom: "2026-12-20", people })).toMatchObject({ kind: "deeplink", adapterId: "gocity" });
    expect((await probeAdapter(a, { ...q, cityName: "Lima" })).result).toBe("empty");
  });

  it("REQ-11545: en Arma tu viaje la tarjeta de entradas sale con Go City en Roma", async () => {
    const probes = await probeRegistry(DEFAULT_REGISTRY, adapters(), { ...q, type: "tour", cityName: "Roma", country: "IT", cityCode: "it-roma" });
    const piece = { title: "Tour", date: "2026-12-20T08:00:00Z", cityName: "Roma", people, country: "IT" };
    const m = buildArmaTuViajeModel({ piece, query: parseTripQuery({}), advisor: { whatsapp: "525536490320" }, probes, flags: {}, now: Date.parse("2026-12-18T12:00:00Z") });
    const tickets = m.cards.find((c) => c.type === "tickets");
    expect(tickets?.action).toMatchObject({ kind: "deeplink", adapterId: "gocity" });
    expect(tickets?.chargedBy).toBe("Go City");
  });

  it("REQ-11546: GetTransfer sale en la sección Traslados con su liga de Travelpayouts (p=4439, campaign_id=147) y traducida", () => {
    const u = new URL(GETTRANSFER_HUB_URL);
    expect([u.searchParams.get("marker"), u.searchParams.get("p"), u.searchParams.get("campaign_id"), u.searchParams.get("u")]).toEqual(["800669", "4439", "147", "https://gettransfer.com/es"]);
    expect(tpLink("gettransfer", "https://gettransfer.com/es")).toBe(GETTRANSFER_HUB_URL);
    const card = hubModel(DEFAULT_REGISTRY, { whatsapp: "525536490320", citiesByEntry: {} }).flatMap((g) => g.cards).find((c) => c.id === "gettransfer");
    expect(card?.cta).toEqual({ kind: "deeplink", label: "Ver opciones", url: GETTRANSFER_HUB_URL });
    expect(card?.chargedByLabel).toBe("Lo reservas con GetTransfer");
    const en = transportCardIn({ id: "gettransfer", title: card!.title, description: card!.description, chargedByLabel: card!.chargedByLabel, price: null, label: "Ver opciones", url: GETTRANSFER_HUB_URL } as never, "en");
    expect(en.title).toBe("Transfers in over 150 countries");
  });

  it("REQ-11546: GetTransfer no entra al carrusel; el traslado sigue con Kiwitaxi (búsqueda prellenada)", async () => {
    expect(adapters().gettransfer).toBeUndefined();
    const probes = await probeRegistry(DEFAULT_REGISTRY, adapters(), { ...q, type: "tour", cityName: "Lima", country: "PE", cityCode: "pe-lima" });
    expect(probes.transfer?.map((p) => p.adapterId)).toEqual(["kiwitaxi"]);
  });
});

describe("REQ-11550: Tiqets por Travelpayouts", () => {
  const piece = (cityName: string, country: string) => ({ title: "Tour", date: "2026-12-20T08:00:00Z", cityName, people, country });
  const ticketsIn = async (cityName: string, country: string) => {
    const probes = await probeRegistry(DEFAULT_REGISTRY, adapters(), { ...q, type: "tour", cityName, country, cityCode: "" });
    return buildArmaTuViajeModel({ piece: piece(cityName, country), query: parseTripQuery({}), advisor: { whatsapp: "525536490320" }, probes, flags: {}, now: Date.parse("2026-12-18T12:00:00Z") }).cards.find((c) => c.type === "tickets");
  };

  it("REQ-11550: liga tp.media de Tiqets con p=2074, campaign_id=89 y SubID por pieza, a la página de la ciudad", () => {
    const u = new URL(tiqetsLink("atracciones-lisboa-c76528", { cartId: "c42", itemId: "tiqets" }));
    expect([u.searchParams.get("marker"), u.searchParams.get("trs"), u.searchParams.get("p"), u.searchParams.get("campaign_id"), u.searchParams.get("u")])
      .toEqual(["800669.c42_tiqets", "595791", "2074", "89", "https://www.tiqets.com/es/atracciones-lisboa-c76528/"]);
  });

  it("REQ-11550: la ciudad se busca por país y nombre, con o sin acentos; una ciudad homónima de otro país no se confunde", () => {
    expect(tiqetsPath("PT", "Lisboa")).toBe("atracciones-lisboa-c76528");
    expect(tiqetsPath("ES", "Granada")).toBe("atracciones-granada-c66003");
    expect(tiqetsPath("NI", "Granada")).toBeNull();
    expect(tiqetsPath("PE", "Lima")).toBe("atracciones-lima-c75306");
    expect(tiqetsPath("PE", "Puno")).toBeNull();
    expect(tiqetsPath(undefined, undefined)).toBeNull();
  });

  it("REQ-11550: en Lisboa (sin Go City) la tarjeta de entradas sale con Tiqets; en Roma gana el pase de Go City", async () => {
    const lis = await ticketsIn("Lisboa", "PT");
    expect(lis?.action).toMatchObject({ kind: "deeplink", adapterId: "tiqets" });
    expect(lis?.chargedBy).toBe("Tiqets");
    expect((await ticketsIn("Roma", "IT"))?.action).toMatchObject({ adapterId: "gocity" });
  });

  it("REQ-11550: reservar y cobrar llevan a la misma liga de Tiqets con la pieza del carrito", async () => {
    const a = createTiqetsAdapter();
    const [offer] = await a.search({ ...q, cityName: "Lisboa", country: "PT" });
    const r = await a.reserve({ id: "it9", externalId: offer.externalId, cartId: "c42" } as never);
    expect(r).toEqual({ kind: "redirect", url: tiqetsLink("atracciones-lisboa-c76528", { cartId: "c42", itemId: "it9" }) });
    expect(await a.search({ ...q, type: "transfer", cityName: "Lisboa", country: "PT" })).toEqual([]);
  });
});

describe("REQ-11552: Welcome Pickups en Traslados", () => {
  it("REQ-11552: sale en /traslados junto a Kiwitaxi y GetTransfer, con su liga de Travelpayouts (p=8919, campaign_id=627), foto propia y traducida", () => {
    const cards = hubModel(DEFAULT_REGISTRY, { whatsapp: "525536490320", citiesByEntry: {} }).find((g) => g.group === "transporte")!.cards;
    expect(cards.map((c) => c.id)).toEqual(expect.arrayContaining(["kiwitaxi", "gettransfer", "welcomepickups"]));
    const wp = cards.find((c) => c.id === "welcomepickups")!;
    expect(wp.cta).toEqual({ kind: "deeplink", label: "Ver opciones", url: tpLink("welcomepickups", "https://www.welcomepickups.com/es/") });
    expect(wp.chargedByLabel).toBe("Lo reservas con Welcome Pickups");
    expect(wp.image).toBe("/traslados/puerto");
    const de = transportCardIn({ id: "welcomepickups", title: wp.title, description: wp.description, chargedByLabel: wp.chargedByLabel, price: null, label: "Ver opciones", href: "x", external: true }, "de");
    expect(de.title).toBe("Transfers ab Flughäfen und Häfen");
    expect(de.chargedByLabel).toBe("Sie buchen bei Welcome Pickups");
  });
});

describe("REQ-11555: Yesim donde Airalo no vende", () => {
  it("REQ-11555: en Cuba la eSIM sale con Yesim (p=5998, campaign_id=224); donde Airalo vende, sigue Airalo", async () => {
    const y = createYesimAdapter();
    const [offer] = await y.search({ ...q, type: "esim", country: "CU" });
    const u = new URL(offer.url!);
    expect([u.searchParams.get("p"), u.searchParams.get("campaign_id"), u.searchParams.get("u")]).toEqual(["5998", "224", "https://yesim.app/es/country/cuba/"]);
    expect(await y.search({ ...q, type: "esim", country: "FR" })).toEqual([]);
    const pick = async (country: string) => {
      const probes = await probeRegistry(DEFAULT_REGISTRY, adapters(), { ...q, type: "tour", cityName: "Ciudad", country, cityCode: "" });
      return chooseAction("esim", probes.esim ?? [], { whatsapp: "525536490320" }, { cityName: "Ciudad", dateFrom: "2026-12-20", people });
    };
    expect(await pick("CU")).toMatchObject({ kind: "deeplink", adapterId: "yesim" });
    expect(await pick("FR")).toMatchObject({ kind: "deeplink", adapterId: "airalo" });
  });
});

describe("REQ-11554: Radical Storage, guarda equipaje", () => {
  it("REQ-11554: sale en /traslados en su propio grupo «Guarda equipaje», con su liga de Travelpayouts (p=5867, campaign_id=209) y foto; no entra al carrusel", async () => {
    const g = hubModel(DEFAULT_REGISTRY, { whatsapp: "525536490320", citiesByEntry: {} }).find((x) => x.group === "equipaje")!;
    expect(g.title).toBe("Guarda equipaje");
    const rs = g.cards.find((c) => c.id === "radicalstorage")!;
    expect(rs.cta).toEqual({ kind: "deeplink", label: "Ver opciones", url: tpLink("radicalstorage", "https://radicalstorage.com/es") });
    expect(rs.chargedByLabel).toBe("Lo reservas con Radical Storage");
    expect(rs.image).toBe("/traslados/equipaje");
    expect(adapters().radicalstorage).toBeUndefined();
  });
});

describe("REQ-11568: Holafly, eSIM por afiliado", () => {
  it("REQ-11568: sale en /traslados en «Conectividad» con su liga y su código; en el carrusel siguen Airalo y, en Cuba, Yesim", () => {
    const g = hubModel(DEFAULT_REGISTRY, { whatsapp: "525536490320", citiesByEntry: {} }).find((x) => x.group === "conectividad")!;
    expect(g.cards.map((c) => c.id)).toEqual(["holafly"]);
    const [h] = g.cards;
    expect(h.cta).toEqual({ kind: "deeplink", label: "Ver opciones", url: "https://holafly.sjv.io/yZ70B3" });
    expect(h.chargedByLabel).toBe("Lo reservas con Holafly");
    expect(h.highlights.join(" ")).toContain("TRAVELPUZZLE");
    expect(h.image).toBe("/traslados/conexion");
    expect(adapters().holafly).toBeUndefined(); // no vende Cuba (22-12-2026) y donde vende ya está Airalo
  });
});
