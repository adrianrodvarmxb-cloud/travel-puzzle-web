/**
 * REQ-1647: eSIM de Airalo como complemento del carrito (deeplink de Travelpayouts, cobra Airalo).
 * Plantilla documentada por Travelpayouts (support.travelpayouts.com «Data from Airalo»):
 *   https://tp.media/r?marker=…&trs=…&p=8310&u=…&campaign_id=541
 * Marker 800669 (REQ-1639) y proyecto 595791 (no son secretos; el Worker está al tope de variables). SubID por pieza
 * como en Kiwitaxi (marker.cartId_itemId). La página del país es airalo.com/es-419/<país-en-inglés>-esim.
 */
import type { ProviderAdapter } from "../lib/adapter";

export const AIRALO = { marker: "800669", trs: "595791", programId: "8310", campaignId: "541", locale: "es-419" } as const;

/** Airalo usa nombres propios que no coinciden con el inglés de Intl (verificado con curl, 18-12-2026). */
const SLUG_OVERRIDES: Record<string, string> = { CZ: "czech-republic", TR: "turkey", HK: "hong-kong", MK: "macedonia", MO: "macao" }; // MK y MO: 19-12-2026, REQ-11555
/** Sin eSIM de Airalo (404 en su sitio, 18-12-2026): la tarjeta no sale. */
const NOT_SOLD = new Set(["CU"]);
const names = new Intl.DisplayNames(["en"], { type: "region" });

// REQ-1647
export function airaloSlug(country: string): string | null {
  const c = country.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(c) || NOT_SOLD.has(c)) return null;
  if (SLUG_OVERRIDES[c]) return SLUG_OVERRIDES[c];
  const name = names.of(c);
  if (!name || name === c) return null;
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

const safe = (s: string) => s.replace(/[^A-Za-z0-9_]/g, "");

// REQ-1647
export function airaloLink(o: { country: string; cartId: string; itemId: string }): string {
  const slug = airaloSlug(o.country);
  if (!slug) throw new Error("Airalo no vende eSIM para ese país.");
  const tp = new URL("https://tp.media/r");
  tp.searchParams.set("marker", `${AIRALO.marker}.${safe(o.cartId) || "nocart"}_${safe(o.itemId) || "item"}`);
  tp.searchParams.set("trs", AIRALO.trs);
  tp.searchParams.set("p", AIRALO.programId);
  tp.searchParams.set("u", `https://www.airalo.com/${AIRALO.locale}/${slug}-esim`);
  tp.searchParams.set("campaign_id", AIRALO.campaignId);
  return tp.toString();
}

/** REQ-1647: adaptador deeplink; Airalo cobra en su sitio («Lo reservas con Airalo»). */
export function createAiraloAdapter(): ProviderAdapter {
  const countryOf = (cityCode?: string) => (cityCode ?? "").slice(0, 2);
  return {
    id: "airalo",
    mode: "deeplink",
    types: ["esim"],
    chargedBy: "Airalo",
    async search(q) {
      if (q.type !== "esim" || !airaloSlug(q.country)) return [];
      return [{ externalId: `airalo-${q.country.toUpperCase()}`, title: "eSIM", url: airaloLink({ country: q.country, cartId: q.cartId ?? "nocart", itemId: q.itemId ?? "esim" }) }];
    },
    async availability(_id, q) {
      return { available: q.type === "esim" && !!airaloSlug(q.country) };
    },
    async reserve(item) {
      return { kind: "redirect", url: airaloLink({ country: countryOf(item.cityCode), cartId: item.cartId ?? "nocart", itemId: item.id }) };
    },
    async cancel() {
      return { ok: false };
    },
    async charge(item) {
      return { kind: "redirect", url: airaloLink({ country: countryOf(item.cityCode), cartId: item.cartId ?? "nocart", itemId: item.id }) };
    },
  };
}
