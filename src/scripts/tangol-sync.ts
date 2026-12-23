/**
 * REQ-3464: I/O del workflow «Tangol: sync de tours (a mano)». No escribe en la base.
 *
 *   npx tsx src/scripts/tangol-sync.ts <carpeta-export> <carpeta-salida> [--escribir] [--reiniciar] [--lote N]
 *
 * <carpeta-export>: lo que el workflow exportó de D1 EN SOLO LECTURA (countries.json, cities.json,
 * sync.json, con la salida tal cual de `wrangler d1 execute --json`).
 * <carpeta-salida>: reporte.json (y, solo con --escribir, tangol.sql para que el workflow lo aplique).
 *
 * Por omisión es ENSAYO: lee Tangol, planea y cuenta lo que haría; no genera SQL ni toca nada.
 * Con --escribir solo GENERA el archivo .sql; aplicarlo es un paso aparte del workflow, con la
 * casilla marcada y el OK del PO (candado: datos de producción).
 *
 * La bandera de la pasarela es propia del sync (`TANGOL_SYNC_ENABLED`), no la del sitio: la de
 * `wrangler.jsonc` (`TANGOL_ENABLED`) gobierna qué ve el público (gate C, REQ-1625); se enciende en su
 * propio PR (REQ-3506) con preview, humo y OK del PO.
 */
import { codigosConDecisiones, sqlPreguntados } from "../proveedores/lib/decision-tipo"; // REQ-11594
import { claveAviso } from "../taxonomy/lib/tipo-nuevo"; // REQ-11594
import { CODIGOS_TANGOL, categoriaIdDeTangol } from "../tangol/lib/taxonomia"; // REQ-11594
import { metaColumnsPresent } from "../tangol/lib/meta-sql";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createFileRawArchive } from "../ingest/file-raw-archive";
import { archiveTangolResponse } from "../ingest/tangol-archive";
import { createTangolApi, type TangolReadOp } from "../tangol/api";
import { tangolConfig } from "../tangol/lib/config";
import { agencyTripsFromImport, type AgencyTripPlace } from "../tangol/lib/catalog-rules";
import { DEFAULT_RATES_CURRENCY, runTangolSyncStep } from "../tangol/sync";
import { formatTourCountCheck, formatTourCountDetail } from "../tangol/lib/tour-count";
import { formatCurrencyReport } from "../tangol/lib/currency-report";
import { sinPreguntar } from "../proveedores/lib/decision-tipo";
import { avisarTipoNuevo, MAX_DECISIONES_WA, avisoTipoNuevoDeps } from "../taxonomy/aviso-tipo-nuevo";
import { sendEmail } from "../notifications/resend";
import { avisarPO, canalesAvisoPODesdeEntorno } from "../notifications/aviso-po";
import { planCierreTangol, type TourPresenciaRow } from "../tangol/lib/cierre";
import { TANGOL_DAILY_START_HOUR, TANGOL_ESTADO_PARCIAL } from "../tangol/lib/sync-plan";
import { presenceStatements } from "../catalog/lib/sql";
import { renderSqlFile } from "../lib/d1/sql-file";
import { TANGOL_PROVIDER_ID } from "../tangol/lib/tour-rows";
import { formatDiagnosticoPartidos, formatPartidosReport, runPartidosStep } from "../tangol/partidos-sync";
import {
  createTangolSqlRepo,
  readExportRows,
  toExistingCities,
  toExistingCountries,
  toSyncState,
} from "../tangol/repository";

const args = process.argv.slice(2);
const escribir = args.includes("--escribir");
const reiniciar = args.includes("--reiniciar"); // REQ-10518
// REQ-11172: `--partidos` corre el paso de partidos en este mismo modo (ensayo o escritura) aunque no sea el cierre.
const conPartidos = args.includes("--partidos");
const posicionales: string[] = [];
let lote: number | undefined;
let copia: string | undefined;
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--lote") lote = Number(args[++i]);
  else if (args[i] === "--copia") copia = args[++i];
  else if (!args[i].startsWith("--")) posicionales.push(args[i]);
}
const [entrada, salida] = posicionales;

if (!entrada || !salida) {
  console.log("Uso: tangol-sync.ts <carpeta-export> <carpeta-salida> [--escribir] [--reiniciar] [--lote N] [--copia <carpeta>]");
  process.exit(1);
}

const config = tangolConfig({
  TANGOL_ENABLED: process.env.TANGOL_SYNC_ENABLED,
  GATEWAY_URL: process.env.GATEWAY_URL,
  GATEWAY_SECRET: process.env.GATEWAY_SECRET,
});
if (!config) {
  console.log("::error::Sin pasarela: hace falta TANGOL_SYNC_ENABLED=true, GATEWAY_URL y GATEWAY_SECRET. No se corre nada.");
  process.exit(1);
}

const json = (file: string) => JSON.parse(readFileSync(join(entrada, file), "utf8"));

/** Viajes de agencia que ya existen (REQ-3374). Salen de los archivos de carga versionados. */
function agencyTrips(): AgencyTripPlace[] {
  const dir = "imports";
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .flatMap((f) => {
      try {
        return agencyTripsFromImport(JSON.parse(readFileSync(join(dir, f), "utf8")));
      } catch {
        console.log(`Aviso: no se pudo leer imports/${f}; se ignora.`);
        return [];
      }
    });
}

(async () => {
  const estadoPrevio = toSyncState(readExportRows(json("sync.json")));
  // REQ-10944: `TourOption` (0036) se escribe solo con TANGOL_OPTIONS_TABLE_ON=true, después de que el PO aplique la migración.
  const optionsTable = (process.env.TANGOL_OPTIONS_TABLE_ON ?? "").trim() === "true";
  // REQ-11433: temporada, popularidad y categoría original (0047) solo si el export confirma que las columnas existen.
  const metaColumns = existsSync(join(entrada, "tour-columns.json")) && metaColumnsPresent(readExportRows(json("tour-columns.json")));
  console.log(`Temporada y popularidad (0047): ${metaColumns ? "se escriben" : "columnas ausentes, no se escriben"}`);
  const repo = createTangolSqlRepo({
    countries: toExistingCountries(readExportRows(json("countries.json"))),
    cities: toExistingCities(readExportRows(json("cities.json"))),
    state: estadoPrevio,
  }, undefined, { optionsTable, metaColumns });

  // REQ-3519: copia exacta (solo con --escribir y --copia). Los objetos van a <copia>/objetos (fuera del
  // artefacto público: llevan el neto) y el índice a <copia>/provider-record.sql; el workflow los aplica después.
  const runId = `tangol-${process.env.GITHUB_RUN_ID ?? Date.now()}`;
  const ahora = new Date();
  const archivo =
    escribir && copia
      ? createFileRawArchive({
          exportRows: existsSync(join(entrada, "provider-record.json")) ? json("provider-record.json") : [],
          writeObject: (key, body) => {
            const destino = join(copia!, "objetos", key);
            mkdirSync(dirname(destino), { recursive: true });
            writeFileSync(destino, body);
          },
        })
      : null;
  const copiaReporte = { written: 0, revisited: 0, same: 0, failed: 0 };
  const onRaw = archivo
    ? async (op: TangolReadOp, params: Record<string, unknown>, body: unknown) => {
        // REQ-10528: el detalle aún no se archiva en R2 (TangolOperation no lo conoce); se lee y se usa, sin copia.
        if (op === "getTourDetailsList" || op === "getAvailableGamesAndTickets" || op === "getWebPartidosDispo" || op === "getEstadios") return; // REQ-11172: igual con los partidos
        const r = await archiveTangolResponse(archivo.archive, {
          operation: op,
          body,
          params: params as Record<string, string | number | null | undefined>,
          runId,
          now: ahora,
        });
        if (r) for (const k of ["written", "revisited", "same", "failed"] as const) copiaReporte[k] += r[k];
      }
    : undefined;

  // REQ-10510: moneda de las tarifas; por omisión USD (DEFAULT_RATES_CURRENCY). Se cambia con la casilla «moneda» del workflow.
  const ratesCurrency = (process.env.TANGOL_RATES_CURRENCY ?? "").trim() || DEFAULT_RATES_CURRENCY;
  const api = createTangolApi({ config, fetch, onRaw });
  // REQ-11594: lo que Adri eligió por WhatsApp para los tipos nuevos (tabla "TaxonomiaPar", export de solo lectura). Sin el
  // export (migración 0051 sin aplicar) todo sigue como hoy.
  const pares = existsSync(join(entrada, "taxonomia-pares.json")) ? readExportRows(json("taxonomia-pares.json")) as { clave: string; categoriaId: string | null; nueva: number }[] : [];
  const codigosTangol = codigosConDecisiones(CODIGOS_TANGOL, pares.map((p) => ({ clave: p.clave, categoriaId: p.categoriaId == null ? null : Number(p.categoriaId) })));
  if (pares.length) console.log(`Tipos decididos por el PO: ${pares.filter((p) => p.categoriaId != null).length} con categoría · ${pares.filter((p) => Number(p.nueva) === 1).length} piden categoría nueva`);
  const report = await runTangolSyncStep({
    api,
    repo,
    categoryId: (tour) => categoriaIdDeTangol(tour, codigosTangol), // REQ-11594
    tiposYaAvisados: pares.map((p) => claveAviso("tangol", p.clave)), // REQ-11594, REQ-11794: decidido o ya preguntado
    now: new Date(),
    agencyTrips: agencyTrips(),
    ensayo: !escribir,
    reiniciar,
    ratesCurrency,
    startHour: TANGOL_DAILY_START_HOUR, // REQ-10878 (G-D1): la corrida del día puede arrancar desde la 1:00 de CDMX
    ...(lote !== undefined && Number.isFinite(lote) && lote > 0 ? { batch: lote } : {}),
  });

  mkdirSync(salida, { recursive: true });
  writeFileSync(join(salida, "reporte.json"), JSON.stringify(report, null, 2));

  const c = report.conteo;
  console.log(`Modo: ${escribir ? "ESCRIBIR (genera el SQL; aplicarlo es otro paso)" : "ENSAYO (no escribe nada)"}`);
  console.log(`Acción: ${report.action}${report.lote ? ` · destinos ${report.lote.from}-${report.lote.to} de ${report.totalDestinos}` : ` · ${report.totalDestinos} destinos`}`);
  if (c) {
    console.log(`Destinos del lote: ${c.destinos} (pendientes ${c.destinosPendientes}) · ciudades nuevas: ${c.ciudadesNuevas}`);
    console.log(`Tours vistos: ${c.tours} → se escribirían ${c.escritos}; excluidos por reglas ${c.excluidos}; descartados ${c.descartados}; inválidos ${report.invalidos}`);
  }
  // REQ-10510: la moneda que devolvió Tangol se ve en el resumen (la pedida no garantiza la devuelta).
  console.log(formatCurrencyReport(report));
  // REQ-3505: la diferencia entre lo que dice cada destino y lo que llegó nunca pasa callada.
  if (report.cuadre) {
    console.log(formatTourCountCheck(report.cuadre));
    for (const l of formatTourCountDetail(report.cuadre)) console.log(l);
    if (report.cuadre.destinos.length) console.log(`::warning::${formatTourCountCheck(report.cuadre)}`);
  }
  console.log(`Países nuevos:${report.paisesNuevos.map((p) => p.iso2).join(", ") || "ninguno"}`);
  for (const p of report.ciudadesPendientes) console.log(`Pendiente: destino ${p.externalId} «${p.name}» (${p.countryCode}) — ${p.reason}`);
  for (const e of report.errores) console.log(`Error contenido: ${e.donde} — ${e.error}`);
  // REQ-10730 (regla REQ-10698): tipos nuevos que no encajan en la taxonomía: siempre en el resumen; correo y WhatsApp al PO tras AVISO_TIPO_NUEVO_ENABLED (REQ-10731).
  for (const t of report.tiposNuevos) console.log(`::warning::Tipo nuevo de Tangol sin mapear: ${t.clave} · ${t.tours} tour(s) (p. ej. ${t.ejemplos.join("; ")})`);
  const aviso = await avisarTipoNuevo(report.tiposNuevos, sinPreguntar(avisoTipoNuevoDeps(process.env, { fetch, sendEmail, log: console.log })));
  if (aviso.tipos > 0) console.log(`Aviso al PO: canales ${aviso.canales.join(", ") || "ninguno"}${aviso.omitidos.length ? ` · omitidos: ${aviso.omitidos.join(", ")}` : ""}${aviso.errores.length ? ` · errores: ${aviso.errores.join(" | ")}` : ""}`);

  // REQ-10876 / REQ-10877 (plan de actualización diaria, D1): al cerrar la corrida («finish»), tope del 80 % y presencia
  // (ocultar tras dos corridas sin ver el tour, G-D2). Necesita las filas de presencia que el workflow exporta en solo
  // lectura (tangol-tours.json); sin ellas no se oculta nada y se dice. En ensayo solo se cuenta.
  let cierreSql = "";
  if (report.action === "finish") {
    const archivoTours = join(entrada, "tangol-tours.json");
    if (!existsSync(archivoTours)) {
      console.log("::warning::Cierre: sin tangol-tours.json en el export; no se evalúa el tope ni se oculta nada.");
    } else {
      const cierre = planCierreTangol({ tours: readExportRows<TourPresenciaRow>(json("tangol-tours.json")), runStartedAt: estadoPrevio?.runStartedAt ?? null, parcial: estadoPrevio?.status === TANGOL_ESTADO_PARCIAL }); // REQ-11514
      console.log(`Cierre (tope 80 %, G-D2): ${cierre.resumen}`);
      if (cierre.aviso) {
        console.log(`::warning::${cierre.aviso.asunto}`);
        const r = await avisarPO(cierre.aviso, canalesAvisoPODesdeEntorno(process.env, { fetch, sendEmail, log: console.log }));
        console.log(`Aviso del tope al PO: canales ${r.canales.join(", ") || "ninguno"}${r.omitidos.length ? ` · omitidos: ${r.omitidos.join(", ")}` : ""}${r.errores.length ? ` · errores: ${r.errores.join(" | ")}` : ""}`);
      }
      if (escribir && cierre.updates.length > 0) {
        cierreSql = renderSqlFile(presenceStatements(cierre.updates, TANGOL_PROVIDER_ID), `Tangol REQ-10877: presencia al cierre · ${cierre.counts.missing} faltante(s), ${cierre.counts.removed} oculto(s), ${cierre.counts.reactivated} de vuelta`);
      }
      writeFileSync(join(salida, "cierre.json"), JSON.stringify({ decision: cierre.decision, conteo: cierre.conteo, counts: cierre.counts, aviso: cierre.aviso?.asunto ?? null }, null, 2));
    }
  }

  // REQ-11172 (plan REQ-3403, G5): entradas a partidos, una vez por corrida (al cierre) o a mano con --partidos. Escribir
  // pide además la variable de GitHub TANGOL_PARTIDOS_SYNC_ENABLED = 'true'; sin ella el paso solo cuenta. Lo escrito
  // queda oculto al público mientras TANGOL_PARTIDOS_ENABLED (wrangler.jsonc) no sea "true".
  let partidosSql = "";
  const partidosSync = (process.env.TANGOL_PARTIDOS_SYNC_ENABLED ?? "").trim() === "true";
  if (conPartidos || (report.action === "finish" && partidosSync)) {
    const archivoTours = join(entrada, "tangol-tours.json");
    const ciudadesConTangol = new Set(
      existsSync(archivoTours) ? readExportRows<{ cityId?: unknown }>(json("tangol-tours.json")).map((r) => Number(r.cityId)).filter((n) => Number.isInteger(n) && n > 0) : [],
    );
    const partidos = await runPartidosStep({ api, repo, ciudadesConTangol, now: new Date(), ensayo: !(escribir && partidosSync) });
    console.log(formatPartidosReport(partidos));
    const diag = formatDiagnosticoPartidos(partidos); // REQ-11172: por qué no se ofrecen las entradas (sin precios)
    if (diag) console.log(diag);
    if (partidos.error) console.log(`::warning::${formatPartidosReport(partidos)}`);
    if (partidos.ocultarSql) partidosSql = `\n-- REQ-11172: partidos que Tangol ya no ofrece (se ocultan, no se borran)\n${partidos.ocultarSql}\n`;
    writeFileSync(join(salida, "partidos.json"), JSON.stringify({ ...partidos, ocultarSql: partidos.ocultarSql ? "sí" : null }, null, 2));
  }

  if (escribir) {
    // REQ-11794: solo si el aviso salió y existe la tabla (export presente); van las preguntas que sí se mandaron.
    const preguntadosSql = aviso.canales.length && existsSync(join(entrada, "taxonomia-pares.json"))
      ? sqlPreguntados(report.tiposNuevos.slice(0, MAX_DECISIONES_WA), new Date().toISOString()) : "";
    const stmts = repo.statements();
    const cabecera = `Tangol REQ-3463: ${stmts.length} sentencias · destinos ${report.lote?.from ?? "-"}-${report.lote?.to ?? "-"} de ${report.totalDestinos} · generado ${new Date().toISOString()}`;
    writeFileSync(join(salida, "tangol.sql"), repo.sql(cabecera) + cierreSql + partidosSql + preguntadosSql);
    console.log(`SQL generado: ${stmts.length} sentencias en ${join(salida, "tangol.sql")} (NO aplicado).${cierreSql ? " Incluye la presencia del cierre (REQ-10877)." : ""}`);
  }

  if (archivo && copia) {
    mkdirSync(copia, { recursive: true });
    writeFileSync(join(copia, "llaves.txt"), archivo.keys().join("\n") + (archivo.keys().length ? "\n" : ""));
    writeFileSync(join(copia, "provider-record.sql"), archivo.sql(`Copia exacta de Tangol REQ-3519 · ${runId}`));
    console.log(`Copia exacta: ${copiaReporte.written} nuevas · ${copiaReporte.same} sin cambios · ${copiaReporte.failed} fallas (objetos en ${copia}/objetos; NO subidos todavía).`);
  }

  if (report.abortReason) {
    console.log(`::error::Paso detenido sin escribir: ${report.abortReason}`);
    process.exit(1);
  }
})();
