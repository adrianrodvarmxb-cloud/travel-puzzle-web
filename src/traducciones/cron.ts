/**
 * REQ-11427 / REQ-11033 / REQ-11529: una corrida del cron de traducciones (cada 3 minutos desde worker.ts → /api/cron/traducciones).
 * Orquesta, con dependencias por parámetro (D1, Workers AI y reloj):
 *  - viajes publicados con textos pendientes en en/pt/de/fr/it → `translateTripLang` (misma IA, glosario y candado
 *    manual que el botón «Traducir» del gestor);
 *  - tours de Tangol sin fila de idioma (o con el español cambiado) → fila `TourTranslation` con la huella del español.
 * Tope por corrida: MAX_LLAMADAS_IA llamadas a la IA y PLAZO_MS de reloj. Si falla un viaje o un tour, sigue con el
 * siguiente y lo reporta. Apagado (interruptor en LOCALE_URLS_ENABLED, ver lib/modo.ts) no lee nada.
 */
import { chunk, parseModelOutput, protectTerms, restoreTerms, type TargetLang } from "@/trips/lib/translation";
import { translateTripLang } from "@/trips/translate";
import { corridaN, elegirViajes, LOTE_SIN_INGLES, MAX_LLAMADAS_IA, offsetPorReloj, ordenDeLados, PAGINA_TOURS, PAGINA_VIAJES, PAGINAS_VIAJES_POR_CORRIDA, PLAZO_MS, turnoN, VENTANA_SIN_INGLES, ventanaPorReloj, type ViajeFuente } from "./lib/plan";
import { armarPractica, fuentePractica, huellaPractica, type PracticaEs, type PracticaTraducida } from "./lib/practica"; // REQ-11704
import { armarTraduccion, fuenteTour, huellaTour, idiomasPendientes, MAX_CARACTERES_TOUR, promptTour, type FilaTraducida, type TourEs } from "./lib/tangol";

type TripDeps = Parameters<typeof translateTripLang>[2];
type Messages = { role: string; content: string }[];

export interface TourLeido {
  tourId: string; es: TourEs & { url: string }; otras: { language: string; srcHash: string | null }[];
  /** REQ-11704: «Incluye», «No incluye», punto de encuentro e información importante en español (columnas de `Tour`). */
  practica?: PracticaEs;
}

export interface CronTraduccionesDeps {
  now: Date;
  modo: { viajes: boolean; tours: boolean };
  /** Milisegundos (Date.now en producción). */
  reloj(): number;
  ai(messages: Messages): Promise<string>;
  viajes: {
    contar(): Promise<number>;
    pagina(offset: number, limit: number): Promise<ViajeFuente[]>;
    load: TripDeps["load"];
    save: TripDeps["save"];
  };
  tours: {
    columnaHuella(): Promise<boolean>;
    faltantes(limit: number): Promise<TourLeido[]>;
    /** REQ-11694: tours sin fila en inglés (opcional para no romper dependencias viejas). */
    sinIngles?(limit: number): Promise<TourLeido[]>;
    /** REQ-11704: piezas prácticas traducidas (tabla de su migración); opcional, sin ella el cron no las toca. */
    practica?: {
      tablaExiste(): Promise<boolean>;
      pendientes(limit: number): Promise<{ tourId: string; language: TargetLang; es: PracticaEs }[]>;
      guardar(g: { tourId: string; language: TargetLang; practica: PracticaTraducida; srcHash: string }): Promise<void>;
    };
    contar(): Promise<number>;
    pagina(offset: number, limit: number): Promise<TourLeido[]>;
    guardar(g: { tourId: string; language: TargetLang; fila: FilaTraducida; url: string; srcHash: string }): Promise<void>;
  };
}

export interface ReporteTraducciones {
  ok: boolean;
  skipped?: boolean;
  llamadas: number;
  viajes: { id: string; lang: TargetLang; translated: number; pending: number }[];
  tours: { tourId: string; lang: TargetLang }[];
  /** REQ-11704: piezas prácticas guardadas. */
  practicas: { tourId: string; lang: TargetLang }[];
  errores: string[];
  saltos: string[];
}

const msg = (e: unknown) => (e as Error)?.message ?? String(e);

// REQ-11427 / REQ-11033 / REQ-11529
export async function correrTraducciones(d: CronTraduccionesDeps): Promise<ReporteTraducciones> {
  const rep: ReporteTraducciones = { ok: true, llamadas: 0, viajes: [], tours: [], practicas: [], errores: [], saltos: [] };
  if (!d.modo.viajes && !d.modo.tours) return { ...rep, skipped: true };

  const n = corridaN(d.now);
  const turno = turnoN(n); // REQ-11733
  const limite = d.reloj() + PLAZO_MS;
  const quedan = () => MAX_LLAMADAS_IA - rep.llamadas;
  const hayTiempo = () => quedan() > 0 && d.reloj() < limite;
  const ai = async (m: Messages) => { rep.llamadas++; return d.ai(m); };

  // REQ-11427 REQ-11529 REQ-11733: viajes publicados de la página que toca; si no tiene pendientes, las siguientes.
  async function viajes() {
    const total = await d.viajes.contar();
    const paginas = Math.min(PAGINAS_VIAJES_POR_CORRIDA, Math.ceil(total / PAGINA_VIAJES));
    for (let k = 0; k < paginas && hayTiempo(); k++) {
      const rows = await d.viajes.pagina(offsetPorReloj(turno + k, total, PAGINA_VIAJES), PAGINA_VIAJES);
      for (const { id, langs } of elegirViajes(rows)) {
        for (const lang of langs) {
          if (!hayTiempo()) return;
          try {
            const r = await translateTripLang(id, lang, { load: d.viajes.load, save: d.viajes.save, ai }, { maxLotes: quedan() });
            rep.viajes.push({ id, lang, translated: r.translated, pending: r.pending });
          } catch (e) {
            rep.errores.push(`viaje ${id} ${lang}: ${msg(e)}`);
            break; // sigue con el siguiente viaje
          }
        }
      }
    }
  }

  // REQ-11033 REQ-11529: un tour en un idioma; true si se guardó.
  // Traduce un juego de piezas con el prompt de tours (glosario, HTML y sin proveedor).
  async function traducirPiezas(lang: TargetLang, fuente: Record<string, string>): Promise<Record<string, string>> {
    const protegidos = Object.fromEntries(Object.entries(fuente).map(([k, v]) => [k, protectTerms(v)]));
    const resultados: Record<string, string> = {};
    for (const lote of chunk(Object.fromEntries(Object.entries(protegidos).map(([k, p]) => [k, p.text])), 15, 5000)) {
      const raw = parseModelOutput(await ai(promptTour(lang, lote)), Object.keys(lote));
      for (const [k, v] of Object.entries(raw)) {
        const repuesto = restoreTerms(v, protegidos[k].terms);
        if (repuesto !== null) resultados[k] = repuesto;
      }
    }
    return resultados;
  }

  // REQ-11704: guarda las piezas prácticas si llegaron todas; si no, lo reporta y el tour sigue con el español.
  async function guardarPractica(tourId: string, lang: TargetLang, es: PracticaEs, fuente: Record<string, string>, resultados: Record<string, string>) {
    const practica = armarPractica(fuente, resultados);
    if (!practica) { rep.errores.push(`tour ${tourId} ${lang}: piezas prácticas incompletas`); return; }
    await d.tours.practica?.guardar({ tourId, language: lang, practica, srcHash: huellaPractica(es) });
    rep.practicas.push({ tourId, lang });
  }

  // REQ-11033 REQ-11529: un tour en un idioma; true si se guardó. REQ-11704: con la tabla, sus piezas prácticas van en la misma llamada.
  async function traducirTour(t: TourLeido, lang: TargetLang, fuente: Record<string, string>, huella: string, conPractica: boolean): Promise<boolean> {
    const fuentePr = conPractica && t.practica ? fuentePractica(t.practica) : null;
    const todo = { ...fuente, ...Object.fromEntries(Object.entries(fuentePr ?? {}).map(([k, v]) => [`pr:${k}`, v])) };
    const resultados = await traducirPiezas(lang, todo);
    const fila = armarTraduccion(fuente, resultados);
    if (!fila) { rep.errores.push(`tour ${t.tourId} ${lang}: traducción incompleta`); return false; }
    await d.tours.guardar({ tourId: t.tourId, language: lang, fila, url: t.es.url, srcHash: huella });
    rep.tours.push({ tourId: t.tourId, lang });
    if (fuentePr && t.practica) {
      const pr = Object.fromEntries(Object.entries(resultados).filter(([k]) => k.startsWith("pr:")).map(([k, v]) => [k.slice(3), v]));
      await guardarPractica(t.tourId, lang, t.practica, fuentePr, pr);
    }
    return true;
  }

  // REQ-11704: las piezas prácticas de tours que ya tenían el idioma (primero el inglés), con el tiempo que sobre.
  async function practicasPendientes() {
    for (const p of await d.tours.practica!.pendientes(5)) {
      if (!hayTiempo()) return;
      try {
        const fuente = fuentePractica(p.es);
        const resultados = Object.keys(fuente).length ? await traducirPiezas(p.language, fuente) : {};
        await guardarPractica(p.tourId, p.language, p.es, fuente, resultados);
      } catch (e) {
        rep.errores.push(`tour ${p.tourId} ${p.language} (piezas prácticas): ${msg(e)}`);
      }
    }
  }

  // REQ-11033 REQ-11529 REQ-11694: tours de Tangol; primero el inglés que falta, luego los que nunca se tradujeron, si no, la página de revisión del reloj.
  async function tours() {
    if (!(await d.tours.columnaHuella())) { rep.saltos.push("tours: falta la migración 0049 (srcHash)"); return; }
    const conPractica = d.tours.practica ? await d.tours.practica.tablaExiste().catch(() => false) : false; // REQ-11704
    // REQ-11694: el inglés primero; mientras haya tours sin inglés, cada tour recibe solo el inglés y se pasa al siguiente.
    // REQ-11694: ventana que avanza con el reloj sobre un lote, para no atorarse en tours que la IA no termina.
    const sinIngles = d.tours.sinIngles ? ventanaPorReloj(await d.tours.sinIngles(LOTE_SIN_INGLES), turno, VENTANA_SIN_INGLES) : [];
    const soloIngles = sinIngles.length > 0;
    let lista = soloIngles ? sinIngles : ventanaPorReloj(await d.tours.faltantes(LOTE_SIN_INGLES), turno, VENTANA_SIN_INGLES); // REQ-11454: misma ventana
    if (!lista.length) lista = await d.tours.pagina(offsetPorReloj(turno, await d.tours.contar(), PAGINA_TOURS), PAGINA_TOURS);
    for (const t of lista) {
      const huella = huellaTour(t.es);
      const pendientes = idiomasPendientes(huella, t.otras).filter((l) => !soloIngles || l === "en");
      if (!pendientes.length) continue;
      const fuente = fuenteTour(t.es);
      if (!fuente.title) { rep.saltos.push(`tour ${t.tourId}: sin título en español`); continue; }
      if (Object.values(fuente).reduce((s, v) => s + v.length, 0) > MAX_CARACTERES_TOUR) { rep.saltos.push(`tour ${t.tourId}: texto demasiado largo`); continue; }
      for (const lang of pendientes) {
        if (!hayTiempo()) return;
        try {
          if (!(await traducirTour(t, lang, fuente, huella, conPractica))) break;
        } catch (e) {
          rep.errores.push(`tour ${t.tourId} ${lang}: ${msg(e)}`);
          break; // sigue con el siguiente tour
        }
      }
    }
    if (conPractica && hayTiempo()) await practicasPendientes(); // REQ-11704
  }

  for (const lado of ordenDeLados(n, d.modo)) {
    if (!hayTiempo()) break;
    try {
      await (lado === "viajes" ? viajes() : tours());
    } catch (e) {
      rep.errores.push(`${lado}: ${msg(e)}`);
    }
  }
  rep.ok = rep.errores.length === 0;
  return rep;
}
