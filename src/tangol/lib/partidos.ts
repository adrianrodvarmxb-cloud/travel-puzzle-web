/**
 * REQ-11172 · Entradas a partidos de Tangol (plan REQ-3403, gates G1–G5). Puro: valida la respuesta de
 * `GetAvailableGamesAndTickets` y convierte cada partido en una fila de `Tour` con proveedor propio
 * (`tangol-partidos`), un tipo más del catálogo único (REQ-1605): sale en /tours, el mapa, el buscador y los filtros
 * en cuanto su bandera `TANGOL_PARTIDOS_ENABLED` se enciende (candado de `provider-visibility`).
 *
 * Esquema real (Swagger de Tangol, leído desde la pasarela el 10-12-2026, corrida 48622538470):
 *   WebPartido      Id, Partido, Dia/Mes/Ano, Horario, Comentarios, Activo, VentaOnLine, Fecha, Categoria, Cod_Serv,
 *                   Ciudad, PickUpTime, Estadio, PickUpTangol, PickUpAutomatico, KickOffTime, EquiLocalId,
 *                   EquiVisitanteId, ComId, EstId, Competencia, EquiLocal, EquiVisitante, HorasCancelacion, SubcId,
 *                   CatId, Subcategoria, ImageUrl, Destacado, Link, ListDispo[]
 *   WebPartidoDispo DispoId, PartidoID, Precio, Moneda, Neto, Comision, Comentarios, Activo, VentaOnLine, Capacidad,
 *                   Incluye, UbiId, EstId, Ubicacion, Estadio
 *
 * REQ-3404: `Neto` y `Comision` NO están en el esquema, así que Zod los quita al validar; ninguna fila, opción ni
 * reporte los puede llevar. `Link` (la página del proveedor) tampoco se guarda: el proveedor no se enlaza (REQ-3372).
 *
 * Decisiones (regla del PO del 10-12-2026: como los referentes y lo que define el proveedor):
 *   G1 todas las competencias y países que publique Tangol. G2 un tipo más dentro de /tours (formato «entradas», tema
 *   «deportivo», como GetYourGuide y Viator con sus «sports tickets»). G4 sin reserva en línea: confirma un asesor
 *   (MakeBooking sigue con el error 07). G5 se refresca con el sync diario; partido pasado, inactivo o sin lugares se
 *   oculta (no se pinta «agotado»).
 */
import { ciudadQueQueda } from "@/destinations/lib/ciudades-unidas";
import { z } from "zod";
import type { TranslationRow } from "@/catalog/lib/tour-rows";
import { normalizeCurrency } from "./currency";
import { scrubProviderName } from "./text";
import { normalizeProviderCityName } from "./cities";
import { transferFromDescription } from "./option-transfer";
import { TANGOL_OPERATOR_TITLE, type TangolPlace, type TangolTourRow } from "./tour-rows";
import type { TourOptionRow } from "./option-rows";

/** Proveedor propio de la línea: su bandera, su mapeo de taxonomía y su presencia van aparte de los tours. */
export const TANGOL_PARTIDOS_PROVIDER_ID = "tangol-partidos";
/** Categoría del mapeo `src/taxonomy/data/mapping/tangol-partidos.json` (rango reservado de Tangol, después de 9000034). */
export const CATEGORIA_PARTIDOS = 9_000_035;

const str = z.union([z.string(), z.number()]).nullish().transform((v) => (v === null || v === undefined ? null : String(v).trim() || null));
const int = z.union([z.number(), z.string()]).nullish().transform((v) => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
});

// REQ-3404: sin Neto ni Comision; Zod quita las llaves que no declara.
export const partidoDispoSchema = z.object({
  DispoId: z.number().int().positive(),
  Precio: int,
  Moneda: str,
  Comentarios: str,
  Activo: str,
  VentaOnLine: str,
  Capacidad: int,
  Incluye: str,
  UbiId: int,
  Ubicacion: str,
});

export const webPartidoSchema = z.object({
  Id: z.number().int().positive(),
  Partido: str,
  Dia: int,
  Mes: int,
  Ano: int,
  Horario: str,
  Comentarios: str,
  Activo: str,
  Fecha: str,
  Ciudad: str,
  PickUpTime: str,
  Estadio: str,
  KickOffTime: str,
  Competencia: str,
  EstId: int,
  EquiLocal: str,
  EquiVisitante: str,
  HorasCancelacion: int,
  Subcategoria: str,
  ImageUrl: str,
  ListDispo: z.array(z.unknown()).nullish(),
});

export type PartidoDispo = z.output<typeof partidoDispoSchema>;
export type Partido = Omit<z.output<typeof webPartidoSchema>, "ListDispo"> & { entradas: PartidoDispo[] };

/** La respuesta puede venir como arreglo o envuelta en un objeto; se toma el primer arreglo que haya. */
// REQ-11172
export function listaDePartidos(body: unknown): unknown[] {
  if (Array.isArray(body)) return body;
  if (body && typeof body === "object") {
    for (const v of Object.values(body as Record<string, unknown>)) if (Array.isArray(v)) return v;
  }
  return [];
}

/** REQ-11172: estadio de Tangol; solo lo que sirve para ubicar el partido (la ciudad del partido llega como código, «BUE»). */
export const estadioSchema = z.object({
  EstId: z.coerce.number().int().positive(),
  EstCodCiudad: str,
  EstDestino: str,
  EstLocalidad: str,
  EstPais: str,
});
export type Estadio = z.output<typeof estadioSchema>;

// REQ-11172: un estadio malo se descarta y se cuenta (regla 8).
export function parseEstadios(body: unknown): { items: Estadio[]; invalidos: number } {
  const items: Estadio[] = [];
  let invalidos = 0;
  for (const e of listaDePartidos(body)) {
    const r = estadioSchema.safeParse(e);
    if (r.success) items.push(r.data);
    else invalidos++;
  }
  return { items, invalidos };
}

/**
 * Nombres con que se busca la ciudad del partido: su `Ciudad` y, de su estadio (por `EstId`), el destino y la localidad.
 * Sin estadio útil por id (no está o no trae destino ni localidad), del código de ciudad se toman los destinos de todos sus estadios (no la localidad, que es de cada estadio).
 * Así «BUE» se resuelve con «Buenos Aires» sin adivinar códigos.
 */
// REQ-11172
export function nombresDeCiudad(p: Pick<Partido, "Ciudad" | "EstId">, estadios: readonly Estadio[]): string[] {
  const codigo = (p.Ciudad ?? "").trim().toUpperCase();
  const propio = p.EstId !== null ? estadios.find((e) => e.EstId === p.EstId) : undefined;
  const propioSirve = Boolean(propio?.EstDestino?.trim() || propio?.EstLocalidad?.trim());
  const mismoCodigo = propioSirve || !codigo ? [] : estadios.filter((e) => (e.EstCodCiudad ?? "").trim().toUpperCase() === codigo);
  const nombres = [p.Ciudad, propio?.EstDestino, propio?.EstLocalidad, ...mismoCodigo.map((e) => e.EstDestino)];
  return [...new Set(nombres.map((x) => (x ?? "").trim()).filter(Boolean))];
}

/** REQ-11172: respuesta de `GetWebPartidosDispo` (entradas de un partido). REQ-3404: sin Neto ni Comision. */
// REQ-11172, REQ-3404
export function parseEntradas(body: unknown): PartidoDispo[] {
  const out: PartidoDispo[] = [];
  for (const d of listaDePartidos(body)) {
    const e = partidoDispoSchema.safeParse(d);
    if (e.success) out.push(e.data);
  }
  return out;
}

/** Valida partido por partido: uno malo se descarta y se cuenta (regla 8); una entrada mala se descarta sola. */
// REQ-11172, REQ-3404
export function parsePartidos(body: unknown): { items: Partido[]; discarded: number; revision: RevisionCrudo } {
  const items: Partido[] = [];
  let discarded = 0;
  const revision: RevisionCrudo = { entradasCrudas: 0, entradasInvalidas: 0, camposInvalidos: {}, llavesPartido: [], llavesEntrada: [] };
  const llavesP = new Set<string>();
  const llavesE = new Set<string>();
  for (const raw of listaDePartidos(body)) {
    if (raw && typeof raw === "object") for (const k of Object.keys(raw)) llavesP.add(k);
    const r = webPartidoSchema.safeParse(raw);
    if (!r.success) {
      discarded++;
      continue;
    }
    const { ListDispo, ...rest } = r.data;
    const entradas: PartidoDispo[] = [];
    for (const d of ListDispo ?? []) {
      revision.entradasCrudas++;
      if (d && typeof d === "object") for (const k of Object.keys(d)) llavesE.add(k);
      const e = partidoDispoSchema.safeParse(d);
      if (e.success) entradas.push(e.data);
      else {
        revision.entradasInvalidas++;
        for (const issue of e.error.issues) {
          const campo = String(issue.path[0] ?? "?");
          revision.camposInvalidos[campo] = (revision.camposInvalidos[campo] ?? 0) + 1;
        }
      }
    }
    items.push({ ...rest, entradas });
  }
  // REQ-3404: solo NOMBRES de campos y nunca los del neto o la comisión.
  const publicas = (s: Set<string>) => [...s].filter((k) => !/neto|comision|commission|nett/i.test(k)).sort();
  revision.llavesPartido = publicas(llavesP);
  revision.llavesEntrada = publicas(llavesE);
  return { items, discarded, revision };
}

/** REQ-11172: qué trajo la respuesta cruda, sin valores: cuántas entradas, cuántas inválidas, por qué campo, y los nombres de los campos. */
export interface RevisionCrudo {
  entradasCrudas: number;
  entradasInvalidas: number;
  camposInvalidos: Record<string, number>;
  llavesPartido: string[];
  llavesEntrada: string[];
}

/** Por qué las entradas válidas no se ofrecen (conteos, sin precios): para afinar la regla con datos reales. */
// REQ-11172
export function diagnosticoEntradas(partidos: readonly Pick<Partido, "entradas">[]): Record<string, number | Record<string, number>> {
  let sinEntradas = 0, entradas = 0, inactivas = 0, sinPrecio = 0, sinLugares = 0, capacidadNula = 0, ofrecibles = 0;
  const activo: Record<string, number> = {};
  const monedas: Record<string, number> = {};
  for (const p of partidos) {
    if (!p.entradas.length) sinEntradas++;
    for (const e of p.entradas) {
      entradas++;
      activo[e.Activo ?? "(vacío)"] = (activo[e.Activo ?? "(vacío)"] ?? 0) + 1;
      monedas[e.Moneda ?? "(vacío)"] = (monedas[e.Moneda ?? "(vacío)"] ?? 0) + 1;
      if (!siTangol(e.Activo)) inactivas++;
      if (!((e.Precio ?? 0) > 0)) sinPrecio++;
      if (e.Capacidad === null) capacidadNula++;
      else if (e.Capacidad <= 0) sinLugares++;
    }
    ofrecibles += entradasDisponibles(p).length;
  }
  return { partidosSinEntradas: sinEntradas, entradas, ofrecibles, inactivas, sinPrecio, sinLugares, capacidadNula, activo, monedas };
}

const NO = /^(n|no|0|false|f|inactivo)$/i;
/** «S», «1», vacío… cuentan como sí; solo una negativa explícita apaga (el proveedor no documenta los valores). */
// REQ-11172
export function siTangol(v: string | null): boolean {
  return !(v && NO.test(v.trim()));
}

/** Entradas que se pueden ofrecer: activas, con precio público y con lugares (G5). La más barata primero. */
// REQ-11172
export function entradasDisponibles(p: Pick<Partido, "entradas">): PartidoDispo[] {
  return p.entradas
    .filter((e) => siTangol(e.Activo) && (e.Precio ?? 0) > 0 && (e.Capacidad === null || e.Capacidad > 0))
    .sort((a, b) => (a.Precio ?? 0) - (b.Precio ?? 0) || a.DispoId - b.DispoId);
}

/** Fecha del partido (día local del estadio) como `AAAA-MM-DD`; primero Dia/Mes/Ano, si no, `Fecha`. */
// REQ-11172
export function fechaPartido(p: Pick<Partido, "Dia" | "Mes" | "Ano" | "Fecha">): string | null {
  const { Dia: d, Mes: m, Ano: a } = p;
  if (d && m && a && a > 2000 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
    return `${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }
  const f = /^(\d{4})-(\d{2})-(\d{2})/.exec(p.Fecha ?? "");
  return f ? `${f[1]}-${f[2]}-${f[3]}` : null;
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
/** «2026-12-14» → «14 de diciembre de 2026» (texto fijo en español, sin Intl: se calcula en el sync, INC-001). */
// REQ-11172
export function fechaLarga(iso: string): string {
  const [a, m, d] = iso.split("-").map(Number);
  return `${d} de ${MESES[m - 1]} de ${a}`;
}

/** Hora «20:30» de «20:30», «20:30:00» o «8:30 PM»; lo que no se entiende se devuelve limpio tal cual. */
function hora(v: string | null): string | null {
  if (!v) return null;
  const m = /^(\d{1,2}):(\d{2})/.exec(v);
  return m ? `${m[1].padStart(2, "0")}:${m[2]}` : v;
}

/** «Boca Juniors vs River Plate»; si falta un equipo, el texto `Partido` del proveedor. */
// REQ-11172
export function tituloPartido(p: Pick<Partido, "EquiLocal" | "EquiVisitante" | "Partido">): string {
  const local = scrubProviderName(p.EquiLocal);
  const visita = scrubProviderName(p.EquiVisitante);
  const igual = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  if (local && visita && !igual(local, visita)) return `${local} vs ${visita}`;
  // REQ-11172: mismo nombre en los dos equipos (partido homenaje): su nombre propio, si no es otro «X vs X»; si no, el equipo.
  const partido = scrubProviderName(p.Partido);
  if (partido && !(local && igual(partido, `${local} vs ${visita}`))) return partido;
  return local || visita || partido;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const renglones = (v: string | null) =>
  (v ?? "")
    .split(/\r?\n|<br\s*\/?>|;|•/i)
    .map((l) => l.replace(/<[^>]+>/g, "").trim())
    .filter(Boolean);

/** Lo que trae «Incluye» ya está incluido: un renglón con traslado = con traslado; si no, la regla de las opciones. */
// REQ-11172
export function trasladoIncluido(incluye: string | null): boolean | null {
  const dicho = transferFromDescription(incluye);
  if (dicho !== null) return dicho;
  return renglones(incluye).some((l) => /traslado|transfer|pick-?up|recogida|transporte/i.test(l)) ? true : null;
}

export type PartidoDescarte = "inactivo" | "sin-fecha" | "pasado" | "sin-titulo" | "sin-entradas" | "sin-moneda" | "sin-ciudad";

export interface PartidoRowDeps {
  /** Ciudad y país del partido; null = no se resolvió y se descarta (nunca se inventa un cityId). */
  place: (p: Partido) => TangolPlace | null;
  /** URL propia de Travel Puzzle (la de la ciudad); nunca `Link`. */
  url: (p: Partido, place: TangolPlace) => string;
  seenAt: Date;
  /** Hoy en `AAAA-MM-DD`: un partido de antes de hoy ya no se ofrece. */
  hoy: string;
}

export type PartidoConvertido =
  | { ok: true; tour: TangolTourRow; translations: TranslationRow[] }
  | { ok: false; reason: PartidoDescarte };

/** Un partido → fila de `Tour` + traducción en español + una opción por ubicación con su precio público. */
// REQ-11172, REQ-3404
export function partidoToRow(p: Partido, deps: PartidoRowDeps): PartidoConvertido {
  if (!siTangol(p.Activo)) return { ok: false, reason: "inactivo" };
  const fecha = fechaPartido(p);
  if (!fecha) return { ok: false, reason: "sin-fecha" };
  if (fecha < deps.hoy) return { ok: false, reason: "pasado" };
  const title = tituloPartido(p);
  if (!title) return { ok: false, reason: "sin-titulo" };
  const entradas = entradasDisponibles(p);
  if (!entradas.length) return { ok: false, reason: "sin-entradas" };
  const currency = normalizeCurrency(entradas[0].Moneda);
  if (!currency) return { ok: false, reason: "sin-moneda" };
  const place = deps.place(p);
  if (!place) return { ok: false, reason: "sin-ciudad" };

  const competencia = scrubProviderName(p.Competencia) || null;
  const estadio = scrubProviderName(p.Estadio) || null;
  const horario = hora(p.Horario) ?? hora(p.KickOffTime);
  const recogida = hora(p.PickUpTime);
  const horas = p.HorasCancelacion !== null && p.HorasCancelacion > 0 ? p.HorasCancelacion : null;

  // Solo las ubicaciones con la MISMA moneda que el precio «desde»: no se mezclan monedas en una ficha.
  const mismas = entradas.filter((e) => normalizeCurrency(e.Moneda) === currency);
  const options: TourOptionRow[] = mismas.map((e) => ({
    code: String(e.DispoId),
    description: [scrubProviderName(e.Ubicacion), renglones(e.Incluye).join(" · ")].filter(Boolean).join(" — ") || null,
    startTime: horario,
    currency,
    rackAdult: e.Precio,
    transferIncluded: trasladoIncluido(e.Incluye),
    hoursBooking: null,
    hoursCancelation: horas,
  }));
  // Lo que incluyen TODAS las ubicaciones; lo propio de cada una va en su opción.
  const listas = mismas.map((e) => renglones(e.Incluye));
  const includes = listas.length ? listas[0].filter((l) => listas.every((x) => x.includes(l))) : [];

  const cuando = `${fechaLarga(fecha)}${horario ? `, ${horario} h` : ""}`;
  const brief = [competencia, estadio, cuando].filter(Boolean).join(" · ");
  const parrafos = [
    `Entradas para ${title}${competencia ? ` (${competencia})` : ""}${estadio ? ` en ${estadio}` : ""}, el ${cuando} (hora local).`,
    recogida ? `Hora de recogida: ${recogida} h.` : null,
    mismas.length > 1 ? `Ubicaciones disponibles: ${mismas.map((e) => scrubProviderName(e.Ubicacion)).filter(Boolean).join(", ")}.` : null,
    scrubProviderName(p.Comentarios) || null,
    "Un asesor de Travel Puzzle confirma la ubicación y el lugar antes de cobrar.",
  ].filter((x): x is string => !!x);

  const image = p.ImageUrl && /^https:\/\//i.test(p.ImageUrl) ? p.ImageUrl : null;

  const tour: TangolTourRow = {
    providerId: TANGOL_PARTIDOS_PROVIDER_ID,
    externalId: p.Id,
    providerTitle: TANGOL_OPERATOR_TITLE, // REQ-10542: dice quién opera, sin contacto ni URL
    providerPhone: null,
    priceValue: entradas[0].Precio as number,
    priceCurrency: currency,
    duration: "",
    durationMinutes: null,
    titleImageURL: image,
    categoryId: CATEGORIA_PARTIDOS,
    rating: null,
    reviewsNumber: 0,
    cityId: place.cityId,
    countryId: place.countryId,
    meetingPoint: estadio ? { title: estadio, coordinates: "", googlePlaceId: "" } : {},
    includes,
    POIs: null,
    images: image ? [image] : [],
    videoURL: null,
    isActive: true,
    lastSeenAt: deps.seenAt,
    excludes: [],
    cancellationPolicy: horas ? `Cancelación sin cargo hasta ${horas} horas antes del partido.` : null,
    availabilityRules: null,
    guideLanguages: [],
    endPoint: null,
    whatToBring: null,
    physicalRequirements: null,
    difficulty: null,
    providerNotes: null,
    childAgeFrom: null,
    childAgeTo: null,
    infantAgeFrom: null,
    infantAgeTo: null,
    options,
    // REQ-11432: un partido es un boleto con fecha fija: sin temporada, popularidad ni categoría original del detalle.
    seasonMonths: null, providerPopularity: null, providerTypeDesc: null, providerSubTypeDesc: null,
  };
  const translations: TranslationRow[] = [
    { language: "es", title, brief, description: parrafos.map((t) => `<p>${esc(t)}</p>`).join(""), url: deps.url(p, place) },
  ];
  return { ok: true, tour, translations };
}

export interface PartidosPlan {
  rows: { tour: TangolTourRow; translations: TranslationRow[] }[];
  descartados: { id: number; reason: PartidoDescarte }[];
  conteo: Record<PartidoDescarte | "escritos" | "recibidos", number>;
}

/** Lista completa → filas y descartes contados por motivo (para el resumen del workflow). */
// REQ-11172
export function planPartidos(partidos: readonly Partido[], deps: PartidoRowDeps): PartidosPlan {
  const conteo: PartidosPlan["conteo"] = { recibidos: partidos.length, escritos: 0, inactivo: 0, "sin-fecha": 0, pasado: 0, "sin-titulo": 0, "sin-entradas": 0, "sin-moneda": 0, "sin-ciudad": 0 };
  const rows: PartidosPlan["rows"] = [];
  const descartados: PartidosPlan["descartados"] = [];
  const vistos = new Set<number>();
  for (const p of partidos) {
    if (vistos.has(p.Id)) continue;
    vistos.add(p.Id);
    const r = partidoToRow(p, deps);
    if (r.ok) {
      rows.push({ tour: r.tour, translations: r.translations });
      conteo.escritos++;
    } else {
      descartados.push({ id: p.Id, reason: r.reason });
      conteo[r.reason]++;
    }
  }
  return { rows, descartados, conteo };
}

/**
 * G5: lo que Tangol ya no ofrece (o se descartó hoy) se oculta, sin borrar: una sola sentencia con los ids vistos
 * como enteros literales (validados), para no topar con el límite de parámetros de D1. Si el sync vuelve a ver el
 * partido, su UPSERT lo reactiva. Con la lista vacía NO se genera nada: una respuesta vacía de Tangol no vacía la línea.
 */
// REQ-11172
export function ocultarPartidosNoVistosSql(idsVistos: readonly number[]): string | null {
  const ids = [...new Set(idsVistos)].filter((n) => Number.isSafeInteger(n) && n > 0).sort((a, b) => a - b);
  if (!ids.length) return null;
  return `UPDATE "Tour" SET "isActive" = 0, "syncStatus" = 'removed' WHERE "providerId" = '${TANGOL_PARTIDOS_PROVIDER_ID}' AND "isActive" = 1 AND "externalId" NOT IN (${ids.join(", ")});`;
}

/**
 * Ciudad del partido desde su `Ciudad` (texto; el partido no trae destino ni país). Cruce por nombre normalizado
 * (`normalizeProviderCityName`, la misma regla del proveedor que el sync de tours) contra cualquier traducción de la
 * ciudad. Primero entre las ciudades donde Tangol ya tiene tours (así «Buenos Aires» es la de Argentina y no la de
 * Costa Rica); si no, en todo el catálogo. Dos candidatas posibles = null: no se adivina (se descarta y se cuenta).
 */
// REQ-11172
export function lugarDePartido(
  ciudad: string | null,
  cities: readonly { id: number; countryId: number; iso2: string | null; slug: string | null; translations: unknown }[],
  ciudadesConTangol: ReadonlySet<number>,
): { cityId: number; countryId: number; iso2: string | null; slug: string | null } | null {
  const buscado = normalizeProviderCityName(ciudad ?? "");
  if (!buscado) return null;
  const nombres = (t: unknown): string[] => {
    let v: unknown = t;
    if (typeof v === "string") { try { v = JSON.parse(v); } catch { v = null; } }
    if (!v || typeof v !== "object") return [];
    return Object.values(v as Record<string, unknown>).filter((x): x is string => typeof x === "string").map(normalizeProviderCityName);
  };
  const todas = cities.filter((c) => nombres(c.translations).includes(buscado));
  const unica = (lista: typeof todas) => (new Set(lista.map((c) => c.id)).size === 1 ? lista[0] : null);
  const conTangol = todas.filter((c) => ciudadesConTangol.has(c.id));
  const hit = conTangol.length ? unica(conTangol) : unica(todas);
  const c = hit && (cities.find((x) => x.id === ciudadQueQueda(hit.id)) ?? hit); // REQ-12336
  return c ? { cityId: c.id, countryId: c.countryId, iso2: c.iso2, slug: c.slug } : null;
}
