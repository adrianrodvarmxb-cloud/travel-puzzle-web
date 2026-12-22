/**
 * REQ-11545 / REQ-11546: ligas de Travelpayouts (tp.media) para Go City y GetTransfer.
 * p y campaign_id de cada programa salen del generador de ligas del panel (proyecto «Travelpuzzle», 18-12-2026):
 *   Go City → p=1942, campaign_id=62 · GetTransfer → p=4439, campaign_id=147 (Airalo: ver airalo.ts).
 * Marker 800669 (REQ-1639) y proyecto 595791: no son secretos. SubID por pieza como en Kiwitaxi y Airalo.
 */
import type { ProviderAdapter } from "../lib/adapter";
import tiqetsCities from "../data/tiqets-ciudades.json";
import klookCities from "../data/klook-ciudades.json";

export const TP = { marker: "800669", trs: "595791" } as const;
// REQ-11550…11555: el resto de la cola, del mismo generador (19-12-2026).
export const PROGRAMS = {
  gocity: { p: "1942", campaignId: "62" }, gettransfer: { p: "4439", campaignId: "147" },
  tiqets: { p: "2074", campaignId: "89" }, klook: { p: "4110", campaignId: "137" }, welcomepickups: { p: "8919", campaignId: "627" },
  yesim: { p: "5998", campaignId: "224" }, radicalstorage: { p: "5867", campaignId: "209" }, compensair: { p: "4129", campaignId: "86" },
  airhelp: { p: "9139", campaignId: "120" },
} as const;

const safe = (s: string) => s.replace(/[^A-Za-z0-9_]/g, "");

// REQ-11545 / REQ-11546
export function tpLink(program: keyof typeof PROGRAMS, url: string, sub?: { cartId: string; itemId: string }): string {
  const { p, campaignId } = PROGRAMS[program];
  const tp = new URL("https://tp.media/r");
  tp.searchParams.set("marker", sub ? `${TP.marker}.${safe(sub.cartId) || "nocart"}_${safe(sub.itemId) || "item"}` : TP.marker);
  tp.searchParams.set("trs", TP.trs);
  tp.searchParams.set("p", p);
  tp.searchParams.set("u", url);
  tp.searchParams.set("campaign_id", campaignId);
  return tp.toString();
}

/** Los 24 destinos de gocity.com/es (leídos de su portada, 18-12-2026), por nombre en español o inglés. */
const GOCITY: Record<string, string> = {
  "nueva york": "new-york", "new york": "new-york", paris: "paris", "san diego": "san-diego", "las vegas": "las-vegas",
  londres: "london", london: "london", oahu: "oahu", honolulu: "oahu", chicago: "chicago", boston: "boston",
  filadelfia: "philadelphia", philadelphia: "philadelphia", "los angeles": "los-angeles", miami: "miami",
  "nueva orleans": "new-orleans", "new orleans": "new-orleans", orlando: "orlando", "san antonio": "san-antonio",
  "san francisco": "san-francisco", barcelona: "barcelona", dublin: "dublin", estocolmo: "stockholm", stockholm: "stockholm",
  madrid: "madrid", roma: "rome", rome: "rome", dubai: "dubai", "hong kong": "hong-kong", sidney: "sydney", sydney: "sydney",
  singapur: "singapore", singapore: "singapore",
};
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

// REQ-11545
export function goCitySlug(cityName: string | undefined): string | null {
  return GOCITY[norm(cityName ?? "")] ?? null;
}

// REQ-11545
export function goCityLink(o: { cityName: string; cartId: string; itemId: string }): string {
  const slug = goCitySlug(o.cityName);
  if (!slug) throw new Error("Go City no tiene pase en esa ciudad.");
  return tpLink("gocity", `https://gocity.com/es/${slug}`, { cartId: o.cartId, itemId: o.itemId });
}

/** REQ-11545: pase de atracciones de Go City en el carrusel (tickets); solo en sus 24 ciudades. Cobra Go City. */
export function createGoCityAdapter(): ProviderAdapter {
  return {
    id: "gocity",
    mode: "deeplink",
    types: ["tickets"],
    chargedBy: "Go City",
    async search(q) {
      if (q.type !== "tickets" || !goCitySlug(q.cityName)) return [];
      return [{ externalId: `gocity-${goCitySlug(q.cityName)}`, title: "Pase de atracciones", url: goCityLink({ cityName: q.cityName!, cartId: q.cartId ?? "nocart", itemId: q.itemId ?? "tickets" }) }];
    },
    async availability(_id, q) {
      return { available: q.type === "tickets" && !!goCitySlug(q.cityName) };
    },
    async reserve(item) {
      return { kind: "redirect", url: goCityLink({ cityName: item.cityName ?? "", cartId: item.cartId ?? "nocart", itemId: item.id }) };
    },
    async cancel() {
      return { ok: false };
    },
    async charge(item) {
      return { kind: "redirect", url: goCityLink({ cityName: item.cityName ?? "", cartId: item.cartId ?? "nocart", itemId: item.id }) };
    },
  };
}

/** REQ-11546: GetTransfer en la sección Traslados (sin búsqueda prellenada: no la documentan). */
export const GETTRANSFER_HUB_URL = tpLink("gettransfer", "https://gettransfer.com/es");

/** REQ-11550: página de ciudad de Tiqets por país y ciudad («es-granada»); solo las 146 de nuestro catálogo que Tiqets tiene (19-12-2026). */
const TIQETS: Record<string, string> = tiqetsCities;
export function tiqetsPath(country: string | undefined, cityName: string | undefined): string | null {
  const key = `${(country ?? "").toLowerCase()}-${norm(cityName ?? "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
  return TIQETS[key] ?? null;
}

// REQ-11550
export const tiqetsLink = (path: string, sub: { cartId: string; itemId: string }) => tpLink("tiqets", `https://www.tiqets.com/es/${path}/`, sub);

/** REQ-11550: entradas de Tiqets en el carrusel (tickets). Va después de Go City en el registro: donde hay pase, gana el pase. Cobra Tiqets. */
export function createTiqetsAdapter(): ProviderAdapter {
  const path = (externalId: string) => externalId.replace(/^tiqets-/, "");
  const link = (externalId: string, cartId: string | undefined, itemId: string) => tiqetsLink(path(externalId), { cartId: cartId ?? "nocart", itemId });
  return {
    id: "tiqets",
    mode: "deeplink",
    types: ["tickets"],
    chargedBy: "Tiqets",
    async search(q) {
      const p = q.type === "tickets" ? tiqetsPath(q.country, q.cityName) : null;
      return p ? [{ externalId: `tiqets-${p}`, title: "Entradas a atracciones", url: link(p, q.cartId, q.itemId ?? "tickets") }] : [];
    },
    async availability(_id, q) {
      return { available: q.type === "tickets" && !!tiqetsPath(q.country, q.cityName) };
    },
    async reserve(item) {
      return { kind: "redirect", url: link(item.externalId, item.cartId, item.id) };
    },
    async cancel() {
      return { ok: false };
    },
    async charge(item) {
      return { kind: "redirect", url: link(item.externalId, item.cartId, item.id) };
    },
  };
}

/**
 * REQ-11551: entradas de Klook solo en ciudades del catálogo sin Tiqets ni Go City. La lista (`klook-ciudades.json`)
 * lleva solo páginas de ciudad verificadas en klook.com; vacía, Klook no sale en ningún lado (sin fachada).
 */
export function klookPath(country: string | undefined, cityName: string | undefined, lista: Record<string, string> = klookCities): string | null {
  if (tiqetsPath(country, cityName) || goCitySlug(cityName)) return null;
  const key = `${(country ?? "").toLowerCase()}-${norm(cityName ?? "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
  return lista[key] ?? null;
}

// REQ-11551
export const klookLink = (path: string, sub: { cartId: string; itemId: string }) => tpLink("klook", `https://www.klook.com/es/${path}/`, sub);

/** REQ-11551: va después de Go City y Tiqets en el registro y solo en la categoría entradas: nunca desplaza tours. Cobra Klook. */
export function createKlookAdapter(lista: Record<string, string> = klookCities): ProviderAdapter {
  const link = (externalId: string, cartId: string | undefined, itemId: string) => klookLink(externalId.replace(/^klook-/, ""), { cartId: cartId ?? "nocart", itemId });
  return {
    id: "klook",
    mode: "deeplink",
    types: ["tickets"],
    chargedBy: "Klook",
    async search(q) {
      const p = q.type === "tickets" ? klookPath(q.country, q.cityName, lista) : null;
      return p ? [{ externalId: `klook-${p}`, title: "Entradas y actividades", url: link(p, q.cartId, q.itemId ?? "tickets") }] : [];
    },
    async availability(_id, q) {
      return { available: q.type === "tickets" && !!klookPath(q.country, q.cityName, lista) };
    },
    async reserve(item) {
      return { kind: "redirect", url: link(item.externalId, item.cartId, item.id) };
    },
    async cancel() {
      return { ok: false };
    },
    async charge(item) {
      return { kind: "redirect", url: link(item.externalId, item.cartId, item.id) };
    },
  };
}

/** REQ-11555: eSIM de Yesim solo donde Airalo no vende y Yesim sí (verificado en yesim.app/es/country/<país>/, 19-12-2026). */
const YESIM: Record<string, string> = { CU: "cuba" };
export const yesimCountry = (country: string | undefined) => YESIM[(country ?? "").toUpperCase()] ?? null;

// REQ-11555
export function createYesimAdapter(): ProviderAdapter {
  const link = (c: string, cartId: string | undefined, itemId: string) => tpLink("yesim", `https://yesim.app/es/country/${YESIM[c]}/`, { cartId: cartId ?? "nocart", itemId });
  const countryOf = (externalId: string) => externalId.replace(/^yesim-/, "");
  return {
    id: "yesim",
    mode: "deeplink",
    types: ["esim"],
    chargedBy: "Yesim",
    async search(q) {
      const c = q.type === "esim" && yesimCountry(q.country) ? q.country.toUpperCase() : null;
      return c ? [{ externalId: `yesim-${c}`, title: "eSIM", url: link(c, q.cartId, q.itemId ?? "esim") }] : [];
    },
    async availability(_id, q) {
      return { available: q.type === "esim" && !!yesimCountry(q.country) };
    },
    async reserve(item) {
      return { kind: "redirect", url: link(countryOf(item.externalId), item.cartId, item.id) };
    },
    async cancel() {
      return { ok: false };
    },
    async charge(item) {
      return { kind: "redirect", url: link(countryOf(item.externalId), item.cartId, item.id) };
    },
  };
}
