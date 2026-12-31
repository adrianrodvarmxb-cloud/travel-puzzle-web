/**
 * Dependencias reales de las páginas de /destinos (D1 de la petición y caché compartida).
 * Solo para server components y route handlers; el middleware usa edge.ts con su propio D1.
 */
import { permanentRedirect, redirect } from "next/navigation";
import { getD1 } from "@/lib/prisma";
import { storedReadVersion } from "@/taxonomy/stored-read";
import { cached, cacheKey, POLICY } from "@/cache/edge";
import { withRetry } from "@/tours/lib/d1-load";
import { isPrimeraPiezaEnabled } from "@/tours/lib/menu";
import { visibilityFromEnv } from "@/trips/lib/visibility";
import { destinationsRepo, loadTree, SITE_URL_DEFAULT } from "./load";
import { taxonomyPublishEnabled } from "@/taxonomy/lib/publish";
import type { D1Read, TourPlaceRow } from "./repository";
import { ciudadDeUnida, destinoSinTours, fichaTours, findCity, findCountry, nonFreetourFirstTree, type CityNode, type CountryNode } from "./lib/catalog";
import { isOrdenNoFreetourPrimero } from "@/tours/lib/orden-origen"; // REQ-11116
import type { SupportedLanguage } from "@/types";
import { routeLanguageState } from "@/i18n/server";
import { localeUrlsEnabled } from "@/i18n/lib/flags";
import { localizeTree } from "./lib/locale";
import { previousVersionKeys } from "@/cache/lib/versions";
import { isDestinationTree } from "./lib/tree-shape";

export const primeraPiezaOn = () => isPrimeraPiezaEnabled(process.env.PRIMERA_PIEZA_ENABLED);
export const siteUrl = () => process.env.SITE_URL || SITE_URL_DEFAULT;

/** Árbol de destinos de la petición. Caché de 3 h (REQ-11454, antes 30 min por REQ-11412; el sync escribe una vez al día). */
export function getDestinations(): Promise<CountryNode[]> {
  const vis = visibilityFromEnv(process.env as Record<string, string | undefined>);
  const taxonomy = taxonomyPublishEnabled(process.env as Record<string, string | undefined>);
  // REQ-11445: sin entrar a la llave de la caché (encender la lectura no obliga a rearmar en frío; la copia vence en 3 h).
  const storedVersion = taxonomy ? storedReadVersion(process.env as Record<string, string | undefined>) : undefined;
  const parts = { v: "14" /* REQ-11573 títulos sin «gratuito»; REQ-11575 nombres de ciudad con su ortografía; REQ-11458 ownPrice de viajes de agencia; REQ-1359 copia anterior al cambiar de versión; REQ-1349 URL canónica de viajes; REQ-1265 «Reino Unido»; REQ-1260 cat. 8, REQ-1264 GB; REQ-1250 Tour / Visita guiada / Caminata; REQ-520; REQ-532…545 formato y atributos recalculados; REQ-662 titleEn y nombres por idioma */, own: String(vis.own), transport: String(vis.transport), tax: String(taxonomy) };
  // REQ-1359 (INC-009): tras subir la versión, la primera petición sirve el árbol de la versión anterior (si tiene la
  // forma de hoy) y el nuevo se arma en segundo plano, en vez de esperar 11–18 s en frío.
  const tree = cached(cacheKey("destinos", parts), POLICY.destinos /* REQ-11412, REQ-11454 */, () =>
    withRetry(() => loadTree(destinationsRepo(getD1() as unknown as D1Read, { storedRead: !!storedVersion }), new Date(), vis, { taxonomy, storedVersion })),
    { previousKeys: previousVersionKeys("destinos", parts, 2), accept: isDestinationTree, swr: true }, // REQ-11454: vencida, copia + rearmado en segundo plano con candado
  );
  // REQ-11116: el orden de la Regla A se aplica después de la caché (la clave versionada de REQ-1359 no cambia).
  return isOrdenNoFreetourPrimero(process.env as Record<string, string | undefined>) ? tree.then(nonFreetourFirstTree) : tree;
}

/**
 * REQ-667 (Gate 3): idioma de las páginas de /destinos. Con LOCALE_URLS_ENABLED y ruta en alcance, el de la URL;
 * sin la bandera, español fijo (como hoy: estas páginas no seguían la cookie). `hreflang` = se pintan los alternates.
 */
export async function destinosLanguage(): Promise<{ lang: SupportedLanguage; hreflang: boolean }> {
  if (!localeUrlsEnabled(process.env as Record<string, string | undefined>)) return { lang: "es", hreflang: false };
  const s = await routeLanguageState();
  return s.locked ? { lang: s.lang, hreflang: true } : { lang: "es", hreflang: false };
}

/** REQ-665: el árbol (en caché, en español) traducido al idioma de la página, sin mutarlo. */
export async function getDestinationsIn(lang: SupportedLanguage): Promise<CountryNode[]> {
  return localizeTree(await getDestinations(), lang);
}

/**
 * La ciudad de la URL, o null si no existe. REQ-12335: si existe pero hoy no tiene nada publicado, redirige. Es 307 y no
 * 301 porque sus viajes pueden volver (temporada, tarifa vencida): Google conserva la URL.
 */
export async function cityOrRedirect(pais: string, ciudad: string, lang: SupportedLanguage, hreflang: boolean): Promise<{ country: CountryNode; city: CityNode } | null> {
  const tree = await getDestinationsIn(lang);
  const hit = findCity(tree, pais, ciudad);
  const country = hit ? null : findCountry(tree, pais);
  if (!country) return hit;
  const cities = await withRetry(() => destinationsRepo(getD1() as unknown as D1Read).citiesOf([country.iso2]));
  const conIdioma = (h: string) => (hreflang && lang !== "es" ? `/${lang}${h}` : h);
  const unida = ciudadDeUnida(tree, pais, ciudad, cities);
  if (unida) permanentRedirect(conIdioma(unida.href)); // REQ-12336: aquí sí es para siempre
  const href = destinoSinTours(tree, pais, ciudad, cities);
  if (href) redirect(conIdioma(href));
  return null;
}

/** REQ-12336: la misma ficha en la ciudad que queda, si la de la URL se unió a otra; null si no. */
export async function fichaEnCiudadUnida(tree: CountryNode[], pais: string, ciudad: string, slug: string): Promise<string | null> {
  const country = findCountry(tree, pais);
  if (!country) return null;
  const cities = await withRetry(() => destinationsRepo(getD1() as unknown as D1Read).citiesOf([country.iso2]));
  const city = ciudadDeUnida(tree, pais, ciudad, cities);
  return (city && fichaTours(city).find((t) => t.href.endsWith(`/${slug}`))?.href) || null;
}

/** REQ-092: el tour de la página 410, leído de D1 por id. Si la base falla, null (la página usa su texto fijo). */
export async function getGonePlace(id: string): Promise<TourPlaceRow | null> {
  if (!id || id.length > 64) return null;
  try {
    return await withRetry(() => destinationsRepo(getD1() as unknown as D1Read).tourPlaceById(id));
  } catch (error) {
    console.error("[destinos] tour retirado sin datos:", (error as Error).message);
    return null;
  }
}

/** REQ-584: viajes publicados (para sitemap-viajes.xml). Caché como el árbol; si D1 falla, lista vacía (el sitemap sigue). */
export async function getPublishedTripRows() {
  try {
    return await cached(cacheKey("viajes-sitemap", { v: "1" }), POLICY.sitemapViajes /* REQ-11454 */, () =>
      withRetry(() => destinationsRepo(getD1() as unknown as D1Read).trips()), { swr: true });
  } catch (error) {
    console.error("[sitemap] viajes sin datos:", (error as Error).message);
    return [];
  }
}
