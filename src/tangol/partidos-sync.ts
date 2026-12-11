/**
 * REQ-11172 · Paso de las entradas a partidos de Tangol dentro del sync (plan REQ-3403, G5: se refresca con la corrida
 * diaria). Raíz del dominio: hace la lectura y recibe TODO por parámetro (DIP); lo que decide vive en `lib/partidos.ts`.
 *
 *   1. pide `GetAvailableGamesAndTickets` (una llamada: partidos con sus entradas);
 *   2. resuelve la ciudad de cada partido y arma las filas (proveedor `tangol-partidos`);
 *   3. sin ensayo: UPSERT de las filas y, aparte, el SQL que oculta lo que ya no se ofrece.
 *
 * Blindaje: si Tangol falla o no manda ningún partido, no se escribe ni se oculta nada (una caída no vacía la línea).
 * Lo escrito queda tras `TANGOL_PARTIDOS_ENABLED` del sitio: el público no lo ve hasta encenderla.
 */
import type { TranslationRow } from "@/catalog/lib/tour-rows";
import type { ExistingCity } from "./lib/cities";
import { diagnosticoEntradas, lugarDePartido, nombresDeCiudad, type Estadio, type PartidoDispo, ocultarPartidosNoVistosSql, planPartidos, type Partido, type PartidosPlan, type RevisionCrudo } from "./lib/partidos";
import { ownCityPath } from "./lib/sync-plan";
import type { TangolTourRow } from "./lib/tour-rows";

export interface PartidosApi {
  getAvailableGamesAndTickets(p: { languageCode: string; currency: string }): Promise<{ items: Partido[]; discarded: number; revision?: RevisionCrudo }>;
  /** REQ-11172: entradas de un partido; la lista general solo trae las de algunos (10-12-2026: 1 de 44). */
  getWebPartidosDispo?(p: { partidoId: number; languageCode: string; currency: string }): Promise<PartidoDispo[]>;
  /** REQ-11172: estadios, para ubicar el partido cuando su ciudad llega como código («BUE»). */
  getEstadios?(): Promise<{ items: Estadio[]; invalidos: number }>;
}

export interface PartidosRepo {
  existingCities(): Promise<ExistingCity[]>;
  upsertTours(rows: readonly { tour: TangolTourRow; translations: TranslationRow[] }[]): Promise<void>;
}

export interface PartidosSyncDeps {
  api: PartidosApi;
  repo: PartidosRepo;
  /** Ciudades donde Tangol ya tiene tours (desempata nombres repetidos, p. ej. «Buenos Aires»). */
  ciudadesConTangol: ReadonlySet<number>;
  now: Date;
  /** Por omisión SÍ: lee y cuenta, no escribe. */
  ensayo?: boolean;
  languageCode?: string;
  currency?: string;
}

export interface PartidosSyncReport {
  ensayo: boolean;
  invalidos: number;
  conteo: PartidosPlan["conteo"] | null;
  /** Hasta 20 descartes de ejemplo para el resumen (id y motivo; nada de precios). */
  descartados: PartidosPlan["descartados"];
  /** Monedas de las filas escritas (para ver en el resumen qué devolvió Tangol). */
  monedas: Record<string, number>;
  /** SQL que oculta lo no visto; null en ensayo, con error o sin partidos. Lo agrega el script al archivo del sync. */
  ocultarSql: string | null;
  error: string | null;
  /** REQ-11172: qué trajo Tangol y por qué las entradas no se ofrecen (conteos y nombres de campos; sin precios, neto ni comisión). */
  revision: RevisionCrudo | null;
  diagnostico: ReturnType<typeof diagnosticoEntradas> | null;
  /** REQ-11172: partidos cuyas entradas se pidieron aparte, y cuántas de esas llamadas fallaron. */
  entradasAparte: { pedidas: number; fallidas: number };
  /** Nombres de ciudad que no se resolvieron (dato público, para mapearlas). */
  ciudadesSinResolver: string[];
  /** REQ-11172: estadios leídos para ubicar partidos; si fallan, al escribir no se oculta nada. */
  estadios: { recibidos: number; invalidos: number; fallo: boolean };
}

/** Moneda y código de idioma que se le piden a Tangol; los mismos que las tarifas de los tours (REQ-10510). */
export const PARTIDOS_LANGUAGE = "0";
export const PARTIDOS_CURRENCY = "USD";

// REQ-11172
export async function runPartidosStep(deps: PartidosSyncDeps): Promise<PartidosSyncReport> {
  const { api, repo, ciudadesConTangol, now, ensayo = true, languageCode = PARTIDOS_LANGUAGE, currency = PARTIDOS_CURRENCY } = deps;
  const base: PartidosSyncReport = { ensayo, invalidos: 0, conteo: null, descartados: [], monedas: {}, ocultarSql: null, error: null, revision: null, diagnostico: null, entradasAparte: { pedidas: 0, fallidas: 0 }, ciudadesSinResolver: [], estadios: { recibidos: 0, invalidos: 0, fallo: false } };

  let lista: Awaited<ReturnType<PartidosApi["getAvailableGamesAndTickets"]>>;
  try {
    lista = await api.getAvailableGamesAndTickets({ languageCode, currency });
  } catch (e) {
    return { ...base, error: e instanceof Error ? e.message : String(e) };
  }

  // REQ-11172: lo que la lista trae sin entradas se completa partido por partido; un fallo deja ese partido sin entradas (se oculta) y no tumba el paso.
  const entradasAparte = { pedidas: 0, fallidas: 0 };
  if (api.getWebPartidosDispo) {
    for (const p of lista.items) {
      if (p.entradas.length) continue;
      entradasAparte.pedidas++;
      try {
        p.entradas = await api.getWebPartidosDispo({ partidoId: p.Id, languageCode, currency });
      } catch {
        entradasAparte.fallidas++;
      }
    }
  }

  // REQ-11172: con los estadios, la ciudad en código se resuelve por el destino o la localidad del estadio. Si fallan, se sigue con `Ciudad`.
  let estadios: Estadio[] = [];
  const lecturaEstadios = { recibidos: 0, invalidos: 0, fallo: false };
  if (api.getEstadios) {
    try {
      const r = await api.getEstadios();
      estadios = r.items;
      lecturaEstadios.recibidos = r.items.length;
      lecturaEstadios.invalidos = r.invalidos;
      lecturaEstadios.fallo = r.items.length === 0; // lista vacía o toda inválida = lectura fallida
    } catch {
      lecturaEstadios.fallo = true;
    }
  }
  const cities = await repo.existingCities();
  const lugar = (p: Partido) => {
    for (const nombre of nombresDeCiudad(p, estadios)) {
      const c = lugarDePartido(nombre, cities, ciudadesConTangol);
      if (c) return c;
    }
    return null;
  };
  const plan = planPartidos(lista.items, {
    place: lugar,
    url: (p) => {
      const c = lugar(p);
      return c ? ownCityPath(c) : "/tours";
    },
    seenAt: now,
    hoy: now.toISOString().slice(0, 10),
  });
  const monedas: Record<string, number> = {};
  for (const r of plan.rows) monedas[r.tour.priceCurrency ?? "sin-moneda"] = (monedas[r.tour.priceCurrency ?? "sin-moneda"] ?? 0) + 1;

  const report: PartidosSyncReport = {
    ...base, invalidos: lista.discarded, conteo: plan.conteo, descartados: plan.descartados.slice(0, 20), monedas,
    revision: lista.revision ?? null, diagnostico: diagnosticoEntradas(lista.items), entradasAparte,
    ciudadesSinResolver: [...new Set(lista.items.filter((p) => plan.descartados.some((d) => d.id === p.Id && d.reason === "sin-ciudad")).map((p) => nombresDeCiudad(p, estadios).join(" / ") || "(vacía)"))],
    estadios: lecturaEstadios,
  };
  if (ensayo || lista.items.length === 0) return report;

  if (plan.rows.length) await repo.upsertTours(plan.rows);
  // REQ-11172: sin estadios, un partido con ciudad en código queda «sin-ciudad» solo por la falla; no se oculta nada ese día.
  // Tampoco se oculta un partido descartado solo por «sin-ciudad» (estadios incompletos): queda como estaba.
  const ocultar = plan.rows.length && !lecturaEstadios.fallo;
  const sinCiudad = plan.descartados.filter((d) => d.reason === "sin-ciudad").map((d) => d.id);
  const vistos = [...plan.rows.map((r) => r.tour.externalId), ...sinCiudad];
  return { ...report, ocultarSql: ocultar ? ocultarPartidosNoVistosSql(vistos) : null };
}

/** Una línea legible para el resumen del workflow. */
// REQ-11172
export function formatPartidosReport(r: PartidosSyncReport): string {
  if (r.error) return `Partidos: Tangol falló (${r.error}); no se escribe ni se oculta nada.`;
  if (!r.conteo) return "Partidos: sin datos.";
  const c = r.conteo;
  const motivos = (["pasado", "inactivo", "sin-entradas", "sin-ciudad", "sin-moneda", "sin-fecha", "sin-titulo"] as const)
    .filter((k) => c[k] > 0)
    .map((k) => `${k} ${c[k]}`)
    .join(", ");
  const monedas = Object.entries(r.monedas).map(([m, n]) => `${m} ${n}`).join(", ");
  return `Partidos (${r.ensayo ? "ensayo" : "escritura"}): recibidos ${c.recibidos}, ${r.ensayo ? "se escribirían" : "escritos"} ${c.escritos}${motivos ? `; descartados: ${motivos}` : ""}${r.invalidos ? `; inválidos ${r.invalidos}` : ""}${monedas ? `; monedas: ${monedas}` : ""}.`;
}

/** Segunda línea del resumen: por qué no se ofrecen las entradas (para afinar la regla con datos reales). */
// REQ-11172
export function formatDiagnosticoPartidos(r: PartidosSyncReport): string | null {
  if (!r.diagnostico) return null;
  const d = r.diagnostico;
  const v = r.revision;
  const crudo = v
    ? ` · crudo: ${v.entradasCrudas} entradas, ${v.entradasInvalidas} inválidas${Object.keys(v.camposInvalidos).length ? ` (${Object.entries(v.camposInvalidos).map(([k, n]) => `${k} ${n}`).join(", ")})` : ""}; campos de partido: ${v.llavesPartido.join(", ") || "—"}; campos de entrada: ${v.llavesEntrada.join(", ") || "—"}`
    : "";
  const aparte = r.entradasAparte.pedidas ? ` · entradas pedidas aparte: ${r.entradasAparte.pedidas} (fallidas ${r.entradasAparte.fallidas})` : "";
  const sinCiudad = r.ciudadesSinResolver.length ? ` · ciudades sin resolver: ${r.ciudadesSinResolver.join(", ")}` : "";
  const e = r.estadios;
  const est = e.fallo ? " · estadios: falló (no se oculta nada)" : e.recibidos || e.invalidos ? ` · estadios: ${e.recibidos}${e.invalidos ? ` (inválidos ${e.invalidos})` : ""}` : "";
  return `Partidos, entradas: ${JSON.stringify(d)}${aparte}${sinCiudad}${est}${crudo}`;
}
