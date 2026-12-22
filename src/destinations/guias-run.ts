/**
 * Raíz con I/O de las guías de ciudad (REQ-1225, REQ-1226, REQ-1229, REQ-1232). La lógica vive en lib/guia.ts; aquí se
 * juntan rutas publicadas (sitemaps de producción), texto de la página de la ciudad (C2), términos del blog y fecha.
 * REQ-10963 (decisión A del PO, 29-11-2026): «ciudad con página» sale del catálogo del sitio (`/api/guias/ciudades`:
 * ciudades con ≥1 tour activo, estén o no en el sitemap), para candidatas y para el validador; si ese catálogo no
 * responde, se sigue con los sitemaps como antes y se avisa. Las ciudades del calendario del blog van primero.
 * REQ-10965 (PO, 30-11-2026): con el catálogo, las ciudades con al menos un proveedor distinto de FREETOUR van antes;
 * dentro de cada grupo, el orden de siempre. Solo cambia la elección del agente; nada visible para el cliente.
 */
import { guideProblems, guideCityPath, nextGuideCities, reserveCityKeys, GUIDES_PER_DAY, type CityGuide, type CityGuideInput } from "./lib/guia";
import { calendarCities, citiesByTours, parseCityPages, prioritizeOtherProviders, priorityProblem, type CityPage } from "./lib/guias-catalog";
import { loadGuides } from "./guias";
import { ORDEN_GUIAS } from "./content/guias-orden";
import { knownPathsFromSitemaps, visibleText, todayCdmx, registryPosts } from "@/blog/diario-run";
import { PILLARS } from "@/blog/lib/pillars";
import { CALENDARIO } from "@/blog/content/calendario";

type Fetch = (url: string) => Promise<{ ok: boolean; status: number; text: () => Promise<string> }>;

/** Términos que una guía no puede repetir: artículos del blog, pilares y calendario. */
export function blogTerms(): { term: string; label: string }[] {
  return [
    ...registryPosts().map((p) => ({ term: p.targetTerm, label: p.slug })),
    ...PILLARS.map((p) => ({ term: p.term, label: `pilar ${p.slug}` })),
    ...CALENDARIO.map((c) => ({ term: c.term, label: c.id })),
  ];
}

/** REQ-10963: ruta del catálogo de ciudades con página (solo lectura, pública). */
export const CITY_PAGES_PATH = "/api/guias/ciudades";

/** REQ-10963: ciudades con página según el catálogo del sitio; null si no se pudo leer (se avisa y se sigue con los sitemaps). */
export async function cityPagesFromSite(siteUrl: string, fetchFn: Fetch, log: (l: string) => void = console.error): Promise<CityPage[] | null> {
  const site = siteUrl.replace(/\/+$/, "");
  try {
    const r = await fetchFn(`${site}${CITY_PAGES_PATH}`);
    if (!r.ok) { log(`[guías] catálogo de ciudades ${CITY_PAGES_PATH} respondió ${r.status}; se usan los sitemaps`); return null; }
    const pages = parseCityPages(JSON.parse(await r.text()));
    if (!pages.length) { log(`[guías] catálogo de ciudades ${CITY_PAGES_PATH} vacío; se usan los sitemaps`); return null; }
    return pages;
  } catch (e) {
    log(`[guías] catálogo de ciudades ${CITY_PAGES_PATH} no se pudo leer (${(e as Error)?.message ?? e}); se usan los sitemaps`);
    return null;
  }
}

// REQ-1232 + REQ-1236: valida de 1 a 5 guías contra el sitio y entre sí (cada una ve a las anteriores como existentes).
// REQ-10963: la ciudad puede estar solo en el catálogo (fuera del sitemap).
export async function validateGuidesAgainstSite(inputs: CityGuideInput[], o: { siteUrl: string; fetch: Fetch; now: Date; today?: string; existing?: CityGuide[]; log?: (l: string) => void; reservadas?: readonly string[] }): Promise<{ ok: true; guides: CityGuide[] } | { ok: false; problems: string[] }> {
  const site = o.siteUrl.replace(/\/+$/, "");
  if (!Array.isArray(inputs) || inputs.length < 1 || inputs.length > GUIDES_PER_DAY) return { ok: false, problems: [`el archivo trae de 1 a ${GUIDES_PER_DAY} guías (arreglo JSON)`] };
  const [knownPaths, catalogo] = await Promise.all([knownPathsFromSitemaps(site, o.fetch), cityPagesFromSite(site, o.fetch, o.log)]);
  const cityPages = catalogo ? new Set(catalogo.map((p) => p.path)) : undefined;
  const today = o.today ?? todayCdmx(o.now);
  const existing = [...(o.existing ?? loadGuides())];
  const otherTerms = blogTerms();
  const problems: string[] = [];
  const ok: CityGuide[] = [];
  for (const [i, input] of inputs.entries()) {
    const path = `/destinos/${(input as { pais?: string }).pais}/${(input as { ciudad?: string }).ciudad}`;
    const page = await o.fetch(`${site}${path}`).catch(() => null);
    const cityText = page?.ok ? visibleText(await page.text()) : undefined;
    const r = guideProblems(input, { today, existing, knownPaths, cityPages, otherTerms, cityText });
    if (r.ok) { ok.push(r.guide); existing.push(r.guide); } else problems.push(...r.problems.map((p) => `guía ${i + 1} (${path}): ${p}`));
  }
  // REQ-11115: misma prioridad que el agente (REQ-10965). Cubiertas = ya publicadas + todas las de esta entrada
  // + las escritas en la reserva (REQ-11714): el agente las salta (REQ-11447), así que exigirlas aquí lo dejaba sin salida.
  if (catalogo) {
    const covered = new Set([...(o.reservadas ?? []), ...existing.map((g) => `${g.pais}/${g.ciudad}`), ...inputs.map((x) => `${(x as { pais?: string }).pais}/${(x as { ciudad?: string }).ciudad}`)]);
    for (const [i, input] of inputs.entries()) {
      const key = `${(input as { pais?: string }).pais}/${(input as { ciudad?: string }).ciudad}`;
      const p = priorityProblem(key, catalogo, covered);
      if (p) problems.push(`guía ${i + 1} (/destinos/${key}): ${p}`);
    }
  }
  return problems.length ? { ok: false, problems } : { ok: true, guides: ok };
}

/** REQ-1229: ciudades por número de experiencias publicadas (fichas en los sitemaps), de más a menos. */
export function citiesByExperiences(paths: Set<string>): string[] {
  const n = new Map<string, number>();
  for (const p of paths) { const m = /^\/destinos\/([a-z]{2})\/([a-z0-9-]+)\/[^/]+$/.exec(p); if (m) n.set(`${m[1]}/${m[2]}`, (n.get(`${m[1]}/${m[2]}`) ?? 0) + 1); }
  return [...n.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k]) => k);
}

// REQ-1229 + REQ-1236: las 5 ciudades que tocan hoy.
// REQ-10963: primero las del calendario del blog, luego las 37 con viaje propio, luego por tours activos del catálogo;
// «con página» = en el catálogo (o en el sitemap si el catálogo no respondió).
// REQ-10965: sobre esa secuencia, las ciudades con proveedores distintos de FREETOUR pasan al frente (orden estable).
// REQ-10969: las guías ya publicadas se pueden inyectar (`existing`); por omisión, las de guias.json.
// REQ-11115: devuelve además los providerIds de cada ciudad del día (vacío = solo FREETOUR) para que el agente los vea.
// REQ-11447: `reservadas` = ciudades guardadas en la reserva; no se eligen para el día (su copia quedaría inservible).
export async function guidesForToday(o: { siteUrl: string; fetch: Fetch; log?: (l: string) => void; existing?: ReturnType<typeof loadGuides>; reservadas?: string[] }): Promise<{ ciudades: string[]; publicadas: number; proveedores: Record<string, string[]> }> {
  const [paths, catalogo] = await Promise.all([knownPathsFromSitemaps(o.siteUrl, o.fetch, o.log), cityPagesFromSite(o.siteUrl, o.fetch, o.log)]);
  const existing = o.existing ?? loadGuides();
  const keys = catalogo ? new Set(catalogo.map((p) => p.key)) : null;
  const withPage = (k: string) => (keys ? keys.has(k) : paths.has(`/destinos/${k}`));
  const order = [...calendarCities(CALENDARIO), ...ORDEN_GUIAS].filter(withPage);
  const byExperiences = catalogo ? citiesByTours(catalogo) : citiesByExperiences(paths);
  const sequence = catalogo ? prioritizeOtherProviders([...new Set([...order, ...byExperiences])], catalogo) : null; // REQ-10965
  const ciudades = nextGuideCities(sequence ? { order: sequence, byExperiences: [], existing, skip: o.reservadas } : { order, byExperiences, existing, skip: o.reservadas });
  const ids = new Map((catalogo ?? []).map((p) => [p.key, p.providerIds]));
  return { ciudades, publicadas: existing.length, proveedores: Object.fromEntries(ciudades.map((k) => [k, ids.get(k) ?? []])) };
}

// REQ-11447: ciudades de la reserva de guías (carpeta guias/ de la rama reserva/contenido, repo público: API REST sin token).
// Si GitHub no responde, null y aviso: la elección del día sigue como antes.
// Con el repo privado, GitHub responde 404 a quien no trae credencial: solo un 404 autenticado es «reserva vacía».
export async function reserveCitiesFromGitHub(repo: string, fetch: Fetch, log: (l: string) => void = console.error, o: { autenticado?: boolean } = {}): Promise<string[] | null> {
  try {
    const r = await fetch(`https://api.github.com/repos/${repo}/contents/guias?ref=reserva/contenido`);
    if (r.status === 404 && o.autenticado === false) {
      log("No pude leer la reserva de guías (HTTP 404 sin credencial: el repo puede ser privado; pasa GITHUB_TOKEN o usa gh); se eligen las ciudades sin saltar las de la reserva.");
      return null;
    }
    if (r.status === 404) return [];
    if (!r.ok) { log(`No pude leer la reserva de guías (HTTP ${r.status}); se eligen las ciudades sin saltar las de la reserva.`); return null; }
    const lista = JSON.parse(await r.text()) as { name?: string }[];
    return reserveCityKeys(lista.map((x) => x.name ?? ""));
  } catch (e) {
    log(`No pude leer la reserva de guías (${(e as Error).message}); se eligen las ciudades sin saltar las de la reserva.`);
    return null;
  }
}

export { guideCityPath };
