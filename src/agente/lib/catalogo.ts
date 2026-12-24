// Catálogo de Travel Puzzle para el agente de WhatsApp (ZoeFel IA). Funciones puras: sin D1, fetch ni Next.
// Gates firmados por el PO (5 nov 2026): G1 A (FREETOUR apagado y bloqueado hasta autorización escrita, regla B3
// de docs/freetour), G2 C (busca cuando el mensaje trae destino/fecha/tipo; revisa en vivo antes de dar la liga) y
// G3 C (liga a la ficha con fecha y personas ya puestas; se reserva y paga en el sitio).

import { sinCodigoPais } from "@/destinations/lib/ciudad-nombre";
import { precioAgente } from "./precio";
import type { FxRates } from "@/trips/lib/money";
import { tourPath } from "@/destinations/lib/routes";
import { prioridadCosto, pideGratis } from "@/tours/lib/orden-origen"; // REQ-11218 REQ-11248

/** REQ-148: proveedor bloqueado. Un bot no vende tours de FREETOUR sin su autorización escrita (B3). */
export const FREETOUR = "freetour";
const MOTIVO_FREETOUR = "Bloqueado: FREETOUR no permite que un bot venda sus tours sin autorización escrita (pregunta 8 de docs/freetour/autorizaciones.md).";

export interface ViajeAgente {
  slug: string; path: string; title: string; summary: string; places: string; cities: string[]; kind: string;
  agencyId: string | null; price: string | null; durationDays: number | null; dates: string[];
  /** REQ-10849: id del proveedor de un tour con adaptador (`tangol`); los viajes no lo traen (propios o agencia). */
  proveedor?: string;
}
export interface Proveedor { id: string; nombre: string; bloqueado: boolean; motivo?: string }

// REQ-148, REQ-10849
export const proveedorDe = (v: Pick<ViajeAgente, "agencyId" | "proveedor">): string => v.proveedor ?? (v.agencyId ? `agencia:${v.agencyId}` : "propios");

/** REQ-10849: fila ligera del índice de tours (una consulta SQL, sin neto: `priceValue` es la tarifa pública, REQ-1543). */
export interface TourIndiceRow {
  id: string; slug: string | null; providerId: string; title: string; brief: string | null;
  priceValue: number; priceCurrency: string; durationMinutes: number | null; departureDates: unknown;
  citySlug: string | null; cityTranslations: unknown; countryIso2: string | null; countryTranslations: unknown;
}

const etiqueta = (translations: unknown, lang: string): string | null => {
  const t = (typeof translations === "string" ? (() => { try { return JSON.parse(translations); } catch { return {}; } })() : translations ?? {}) as Record<string, string | undefined>;
  return sinCodigoPais(t[lang] ?? t.es ?? t.en ?? "") || null; // REQ-12336
};
const sinHtml = (html: string | null | undefined): string => (html ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
export const fechas = (raw: unknown): string[] => {
  const arr = typeof raw === "string" ? (() => { try { return JSON.parse(raw); } catch { return []; } })() : raw;
  return Array.isArray(arr) ? arr.filter((d): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}/.test(d)).map((d) => d.slice(0, 10)) : [];
};
const precioPublico = (amount: number, currency: string, lang: string): string | null => {
  if (!(amount > 0)) return null;
  const n = new Intl.NumberFormat(lang === "en" ? "en-US" : "es-MX", { maximumFractionDigits: 2 }).format(amount);
  return lang === "en" ? `${currency} ${n} per person` : `${currency} ${n} por persona`;
};

// REQ-11179: un free tour (precio 0) se dice como en su ficha: sin costo, con propina al guía al final.
export function precioTour(providerId: string, amount: number, currency: string, lang: string, rates?: FxRates | null): string | null {
  if (providerId === FREETOUR && !(amount > 0)) return lang === "en" ? "Free tour: at the end, tip the guide what you think is fair" : "Free tour: al final, deja al guía la propina que consideres justa";
  return rates !== undefined ? precioAgente(amount, currency, rates, lang, { providerId }) : precioPublico(amount, currency, lang); // REQ-11206
}

/**
 * REQ-10849 (decisión 40): un tour del índice entra a `buscarViajes` como un `ViajeAgente` más, con la ruta pública de
 * su ficha (`/destinos/<iso2>/<ciudad>/<slug>`) y su proveedor; FREETOUR nunca (decisión 42). Sin slug, ciudad o país → null.
 */
export function aTourAgente(r: TourIndiceRow, lang: string, o: { freetour?: boolean; rates?: FxRates | null } = {}): ViajeAgente | null {
  const providerId = (r.providerId ?? "").trim().toLowerCase();
  const iso2 = (r.countryIso2 ?? "").trim().toLowerCase();
  if (!providerId || (providerId === FREETOUR && o.freetour !== true) || !r.slug || !r.citySlug || !iso2) return null;
  let path: string;
  try { path = tourPath(iso2, r.citySlug, r.slug); } catch { return null; }
  const city = etiqueta(r.cityTranslations, lang);
  const country = etiqueta(r.countryTranslations, lang);
  const calcula = () => precioTour(providerId, Number(r.priceValue), r.priceCurrency, lang, o.rates);
  const v = {
    slug: r.slug, path, title: sinHtml(r.title), summary: sinHtml(r.brief),
    places: country ?? "", cities: city ? [city] : [], kind: "tour", agencyId: null, proveedor: providerId,
    price: null as string | null,
    durationDays: r.durationMinutes ? Math.max(1, Math.ceil(r.durationMinutes / 1440)) : null,
    dates: fechas(r.departureDates),
  };
  // REQ-11233: el precio se calcula solo al leerlo (la búsqueda puntúa ~10 mil tours y responde 5); mismo valor.
  let precio: string | null | undefined;
  Object.defineProperty(v, "price", { enumerable: true, configurable: true, get: () => (precio === undefined ? (precio = calcula()) : precio) });
  return v;
}

/** REQ-10845 (decisión 40): proveedor de tours con adaptador en el modelo común; sale solo si el sitio lo tiene encendido. */
export const TANGOL_PROVEEDOR: Proveedor = { id: "tangol", nombre: "Tangol (tours y excursiones en Sudamérica)", bloqueado: false };

// REQ-148, REQ-10845
export function listaProveedores(agencias: { id: string; name: string }[], tours: { tangol?: boolean; freetour?: boolean } = {}): Proveedor[] {
  return [
    { id: "propios", nombre: "Viajes propios de Travel Puzzle", bloqueado: false },
    ...agencias.map((a) => ({ id: `agencia:${a.id}`, nombre: a.name, bloqueado: false })),
    ...(tours.tangol ? [TANGOL_PROVEEDOR] : []),
    // REQ-11179: con FREETOUR_CHATBOT_ENABLED se desbloquea (autorización del soporte de FREETOUR, 2-12-2026).
    tours.freetour === true ? { id: FREETOUR, nombre: "FREETOUR.com (free tours y tours de pago)", bloqueado: false } : { id: FREETOUR, nombre: "FREETOUR.com", bloqueado: true, motivo: MOTIVO_FREETOUR },
  ];
}

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const VACIAS = new Set("a al algo alguna alguno con de del el en es hay hola la las lo los me mi para por que quiero quisiera tienen tour tours un una unos viaje viajes y ir buenas buenos dias tardes noches gracias info informacion".split(" "));
const palabras = (s: string) => norm(s).split(/[^a-z0-9ñ]+/).filter((w) => w.length >= 3 && !VACIAS.has(w));

const nombresDe = (x: unknown): string => {
  const t = typeof x === "string" ? (() => { try { return JSON.parse(x); } catch { return x; } })() : x;
  return t && typeof t === "object" ? Object.values(t).filter((v) => typeof v === "string").join(" ") : String(t ?? "");
};
type FilaBuscable = Pick<TourIndiceRow, "title" | "brief" | "cityTranslations" | "countryTranslations">;

/**
 * REQ-11236: índice de búsqueda: el texto de cada fila (título, resumen, ciudad y país, sin acentos) se normaliza UNA
 * vez; cada búsqueda solo compara palabras. `filtra(q)` = `prefiltroTours(filas, q)`.
 */
export interface IndiceTours<R> { filtra(q: string): R[]; size: number }
export function indiceTours<R extends FilaBuscable>(rows: R[]): IndiceTours<R> {
  const textos = rows.map((r) => norm(`${r.title ?? ""} ${r.brief ?? ""} ${nombresDe(r.cityTranslations)} ${nombresDe(r.countryTranslations)}`));
  return {
    size: rows.length,
    filtra: (q) => {
      const terms = palabras(q);
      if (!terms.length) return [];
      const out: R[] = [];
      for (let i = 0; i < rows.length; i++) if (terms.some((t) => textos[i].includes(t))) out.push(rows[i]);
      return out;
    },
  };
}

/**
 * REQ-11233: antes de convertir ~10 mil filas de tours, deja solo las que contienen alguna palabra de la búsqueda en
 * su título, resumen, ciudad o país (texto crudo, sin acentos). Es un superconjunto de lo que `buscarViajes` puntúa > 0,
 * así que el resultado de la búsqueda no cambia; solo se ahorra CPU. Sin palabras útiles → ninguna fila.
 */
export function prefiltroTours<R extends FilaBuscable>(rows: R[], q: string): R[] {
  return indiceTours(rows).filtra(q);
}

// REQ-11218: un free tour de FREETOUR trae en `price` el texto «Free tour: …» (REQ-11179); el resto, su precio.
const costoDe = (v: ViajeAgente) => ({ providerId: proveedorDe(v), kind: v.proveedor ? "tour" : "own", free: (v.price ?? "").startsWith("Free tour"), price: v.price ? 1 : 0 });

// REQ-149: los 5 viajes que mejor coinciden, solo de proveedores encendidos y nunca de FREETOUR.
export function buscarViajes(viajes: ViajeAgente[], { q, proveedores, limite = 5, freetour = false }: { q: string; proveedores: string[]; limite?: number; freetour?: boolean }): ViajeAgente[] {
  const permitidos = new Set(proveedores.filter((p) => freetour || p !== FREETOUR)); // REQ-11179
  const terms = palabras(q);
  // REQ-11248: si el cliente pide un free tour, los free tours van primero (es un orden, no un filtro).
  const gratis = pideGratis(q);
  const nivel = (v: ViajeAgente) => { const n = prioridadCosto(costoDe(v)); return gratis ? (n === 2 ? -1 : n) : n; };
  if (!terms.length || !permitidos.size) return [];
  const puntua = (v: ViajeAgente) => {
    const fuerte = norm([v.title, v.places, ...v.cities].join(" "));
    const debil = norm(v.summary);
    return terms.reduce((s, t) => s + (fuerte.includes(t) ? 3 : debil.includes(t) ? 1 : 0), 0);
  };
  return viajes
    .filter((v) => permitidos.has(proveedorDe(v)))
    .map((v) => ({ v, s: puntua(v) }))
    .filter((x) => x.s > 0)
    // REQ-11218 (PO, 11-12-2026): primero lo con costo de otros proveedores y los viajes, luego FREETOUR con costo y al
    // final los free tours; dentro de cada nivel, la mejor coincidencia primero.
    .sort((a, b) => nivel(a.v) - nivel(b.v) || b.s - a.s)
    .slice(0, Math.max(1, Math.min(limite, 5)))
    .map((x) => x.v);
}

export interface Prellenado { fecha?: string; adultos?: number; ninos?: number }
const fechaValida = (f: unknown): f is string => typeof f === "string" && /^\d{4}-\d{2}-\d{2}$/.test(f) && !Number.isNaN(Date.parse(`${f}T00:00:00Z`)) && new Date(`${f}T00:00:00Z`).toISOString().slice(0, 10) === f;
const entero = (x: unknown, min: number, max: number) => { const n = Number(x); return Number.isInteger(n) && n >= min && n <= max ? n : undefined; };

// REQ-150: liga a la ficha con fecha y personas; el ancla #solicitar abre el formulario.
export function enlacePrellenado(base: string, path: string, p: Prellenado): string {
  const qs = new URLSearchParams();
  if (fechaValida(p.fecha)) qs.set("fecha", p.fecha);
  const a = entero(p.adultos, 1, 20), n = entero(p.ninos, 0, 20);
  if (a !== undefined) qs.set("adultos", String(a));
  if (n !== undefined) qs.set("ninos", String(n));
  const s = qs.toString();
  return `${base.replace(/\/+$/, "")}${path}${s ? `?${s}` : ""}#solicitar`;
}

// REQ-150: la ficha solo acepta valores válidos (lo demás se ignora).
export function leerPrellenado(q: Record<string, string | string[] | undefined>): Prellenado {
  const uno = (k: string) => (Array.isArray(q[k]) ? q[k]![0] : q[k]);
  const out: Prellenado = {};
  const f = uno("fecha"); if (fechaValida(f)) out.fecha = f;
  const a = entero(uno("adultos"), 1, 20); if (a !== undefined) out.adultos = a;
  const n = entero(uno("ninos"), 0, 20); if (n !== undefined && (out.fecha || out.adultos)) out.ninos = n;
  return out;
}

// REQ-151: antes de dar la liga, la fecha se revisa contra las salidas vigentes.
export function revisarFecha(v: Pick<ViajeAgente, "dates">, fecha: string): { disponible: boolean; alternativas: string[]; aSolicitud?: true } {
  if (!v.dates.length) return { disponible: true, alternativas: [], aSolicitud: true };
  if (v.dates.includes(fecha)) return { disponible: true, alternativas: [] };
  return { disponible: false, alternativas: v.dates.slice(0, 3) };
}

// REQ-152: la llave es un secreto de al menos 24 caracteres; comparación de tiempo constante.
export function autorizado(header: string | null | undefined, secreto: string | undefined): boolean {
  if (!secreto || secreto.length < 24 || !header?.startsWith("Bearer ")) return false;
  const dado = header.slice(7);
  if (dado.length !== secreto.length) return false;
  let d = 0;
  for (let i = 0; i < dado.length; i++) d |= dado.charCodeAt(i) ^ secreto.charCodeAt(i);
  return d === 0;
}
