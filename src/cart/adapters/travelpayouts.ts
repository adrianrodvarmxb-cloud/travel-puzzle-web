/**
 * REQ-11545 / REQ-11546: ligas de Travelpayouts (tp.media) para Go City y GetTransfer.
 * p y campaign_id de cada programa salen del generador de ligas del panel (proyecto «Travelpuzzle», 18-12-2026):
 *   Go City → p=1942, campaign_id=62 · GetTransfer → p=4439, campaign_id=147 (Airalo: ver airalo.ts).
 * Marker 800669 (REQ-1639) y proyecto 595791: no son secretos. SubID por pieza como en Kiwitaxi y Airalo.
 */
import type { ProviderAdapter } from "../lib/adapter";

export const TP = { marker: "800669", trs: "595791" } as const;
export const PROGRAMS = { gocity: { p: "1942", campaignId: "62" }, gettransfer: { p: "4439", campaignId: "147" } } as const;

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
