/**
 * REQ-11232: guardia de la publicación diaria. Solo I/O; las decisiones están en src/ops/lib/guardia-publicacion.ts.
 *
 *   npx tsx src/scripts/guardia-publicacion.ts revisar --reserva <carpeta> [--seco]
 *       Lee main (diario.json y guias.json ya en la copia), las corridas de hoy (CDMX) de blog, guías y redes, y actúa:
 *       relanza la corrida que falló por algo pasajero, publica de la reserva si no hubo corrida o falló el contenido,
 *       lanza las redes si el blog salió sin ellas, y deja cada paso en el issue «Guardia de publicación diaria».
 *   npx tsx src/scripts/guardia-publicacion.ts guardar <blog|guias> <archivo.json> --reserva <carpeta>
 *       Valida la pieza con la fecha de hoy y la guarda en la reserva (la usa reserva-contenido.yml).
 *
 * Funciona aunque la cuenta de Claude esté en su límite: corre en GitHub Actions y la reserva ya está escrita.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { gzipSync } from "node:zlib";
import { validateAgainstSite } from "../blog/diario-run";
import { postPath } from "../blog/lib/registry";
import type { PostInput } from "../blog/lib/schema";
import { validateGuidesAgainstSite } from "../destinations/guias-run";
import { loadGuides } from "../destinations/guias";
import { reserveCityKeys, usefulReserveKeys, type CityGuideInput } from "../destinations/lib/guia";
import { wranglerVars } from "../site/lib/pages";
import { expandirWrangler } from "@/site/lib/banderas";
import {
  avisoReserva, conFechaDeHoy, decidirRedes, decidirTipo, diaCdmx, enVentanaGuardia, fechaParaReserva, ordenReserva,
  type CorridaHoy, type EstadoTipo, type TipoContenido,
} from "../ops/lib/guardia-publicacion";

const args = process.argv.slice(2);
const opt = (k: string) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const repo = process.env.GITHUB_REPOSITORY ?? process.env.REPO ?? "";
const token = process.env.GH_TOKEN ?? process.env.GITHUB_TOKEN ?? "";
const site = (process.env.SITE_URL || "https://travelpuzzle.com.mx").replace(/\/+$/, "");
const seco = args.includes("--seco");
const WF: Record<TipoContenido | "redes", string> = { blog: "blog-diario.yml", guias: "guias-ciudad.yml", redes: "redes-diario.yml" };
const ETIQUETA = "guardia-publicacion";
const TITULO = "Guardia de publicación diaria";

async function gh<T>(ruta: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const r = await fetch(`https://api.github.com/repos/${repo}${ruta}`, {
    method: init.method ?? "GET",
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "Content-Type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  if (!r.ok) throw new Error(`GitHub ${r.status} en ${ruta}: ${(await r.text()).slice(0, 300)}`);
  return (r.status === 204 ? null : await r.json().catch(() => null)) as T;
}

type Run = { id: number; status: string; conclusion: string | null; created_at: string; run_attempt: number };
type Job = { steps?: { name: string; conclusion: string | null }[] };

async function corridasHoy(wf: string, desdeUtc: string): Promise<Run[]> {
  const r = await gh<{ workflow_runs: Run[] }>(`/actions/workflows/${wf}/runs?per_page=30&created=>=${desdeUtc}`);
  return r.workflow_runs.filter((x) => x.created_at >= desdeUtc).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

async function pasoFallido(runId: number): Promise<string | null> {
  const j = await gh<{ jobs: Job[] }>(`/actions/runs/${runId}/jobs?filter=latest`);
  for (const job of j.jobs) for (const s of job.steps ?? []) if (s.conclusion === "failure") return s.name;
  return null;
}

async function estadoTipo(tipo: TipoContenido, publicadoHoy: boolean, desdeUtc: string): Promise<EstadoTipo> {
  const runs = await corridasHoy(WF[tipo], desdeUtc);
  const enCurso = runs.some((r) => r.status !== "completed");
  const ultima = runs[0];
  let fallida: CorridaHoy | null = null;
  if (ultima && ultima.status === "completed" && ultima.conclusion !== "success") {
    fallida = { id: ultima.id, intento: ultima.run_attempt, paso: await pasoFallido(ultima.id) };
  }
  return { publicadoHoy, enCurso, fallida, corridasHoy: runs.length };
}

// ───────── reserva ─────────

function archivosReserva(dir: string, tipo: TipoContenido): string[] {
  const d = join(dir, tipo);
  return existsSync(d) ? ordenReserva(readdirSync(d)).map((n) => join(d, n)) : [];
}

/** REQ-11714: «pais/ciudad» de las guías guardadas en la carpeta de la reserva. */
const ciudadesReserva = (dir: string) => reserveCityKeys(archivosReserva(dir, "guias").map((f) => basename(f)));

async function validarBlog(p: PostInput, hoy: string) {
  const vars = wranglerVars(expandirWrangler(readFileSync("wrangler.jsonc", "utf8")));
  return validateAgainstSite(p, { siteUrl: site, fetch: (u) => fetch(u), now: new Date(), today: hoy, primeraPieza: vars.PRIMERA_PIEZA_ENABLED === "true" });
}

/** Primera entrada de la reserva que pasa el validador con la fecha de hoy (las ya usadas o vencidas se saltan). */
async function elegirBlog(dir: string, hoy: string): Promise<{ entrada: PostInput; archivo: string } | null> {
  for (const f of archivosReserva(dir, "blog")) {
    const entrada = conFechaDeHoy(JSON.parse(readFileSync(f, "utf8")) as PostInput & { publishedAt: string }, hoy);
    const r = await validarBlog(entrada, hoy);
    if (r.ok) return { entrada, archivo: f };
    console.log(`reserva ${f}: no pasa hoy (${r.problems.slice(0, 3).join("; ")})`);
  }
  return null;
}

/** Hasta 5 guías de la reserva que pasan juntas el validador con la fecha de hoy. */
async function elegirGuias(dir: string, hoy: string): Promise<CityGuideInput[]> {
  const elegidas: CityGuideInput[] = [];
  for (const f of archivosReserva(dir, "guias")) {
    if (elegidas.length >= 5) break;
    const g = conFechaDeHoy(JSON.parse(readFileSync(f, "utf8")) as CityGuideInput & { publishedAt: string }, hoy);
    const r = await validateGuidesAgainstSite([...elegidas, g], { siteUrl: site, fetch: (u) => fetch(u), now: new Date(), today: hoy, reservadas: ciudadesReserva(dir) });
    if (r.ok) elegidas.push(g);
    else console.log(`reserva ${f}: no pasa hoy (${r.problems.slice(0, 3).join("; ")})`);
  }
  return elegidas;
}

// ───────── aviso ─────────

async function avisar(lineas: string[]) {
  const cuerpo = [...lineas, "", `Corrida de la guardia: ${process.env.RUN_URL ?? "(local)"}`, "", "---", "_Generated by [Claude Code](https://claude.ai/code)_"].join("\n");
  console.log(cuerpo);
  if (seco) return;
  const abiertos = await gh<{ number: number; title: string }[]>(`/issues?state=open&labels=${ETIQUETA}&per_page=10`);
  const n = abiertos.find((i) => i.title === TITULO)?.number;
  if (n) await gh(`/issues/${n}/comments`, { method: "POST", body: { body: cuerpo } });
  else {
    await gh(`/labels`, { method: "POST", body: { name: ETIQUETA, color: "0e8a16", description: "Guardia de la publicación diaria (REQ-11232)" } }).catch(() => null);
    await gh(`/issues`, { method: "POST", body: { title: TITULO, body: cuerpo, labels: [ETIQUETA] } });
  }
}

async function despachar(wf: string, inputs: Record<string, string>) {
  if (seco) { console.log(`[seco] despacharía ${wf}`); return; }
  await gh(`/actions/workflows/${wf}/dispatches`, { method: "POST", body: { ref: "main", inputs } });
}

// ───────── comandos ─────────

async function revisar() {
  const dir = opt("--reserva") ?? "reserva";
  // REQ-11400: un turno programado que GitHub entrega tarde (en la mañana) no se adelanta a la tarea del día.
  const ventana = enVentanaGuardia(new Date(), args.includes("--manual"));
  if (!ventana.actua) { console.log(ventana.motivo); return; }
  const { hoy, desdeUtc } = diaCdmx(new Date());
  const posts = JSON.parse(readFileSync("src/blog/content/diario.json", "utf8")) as (PostInput & { publishedAt: string; draft?: boolean })[];
  const guias = JSON.parse(readFileSync("src/destinations/content/guias.json", "utf8")) as { publishedAt: string }[];
  const postHoy = posts.find((p) => !p.draft && p.publishedAt === hoy) ?? null;
  const pasos: string[] = [];

  for (const tipo of ["guias", "blog"] as TipoContenido[]) {
    const publicadoHoy = tipo === "blog" ? postHoy !== null : guias.some((g) => g.publishedAt === hoy);
    const e = await estadoTipo(tipo, publicadoHoy, desdeUtc);
    const d = decidirTipo(tipo, e);
    console.log(`${tipo}: ${d.accion} — ${d.motivo}`);
    if (d.accion === "nada" || d.accion === "esperar") continue;
    if (d.accion === "alerta") { pasos.push(`- ⚠️ ${d.motivo}. Hace falta revisar a mano.`); continue; }
    if (d.accion === "relanzar") {
      if (!seco) await gh(`/actions/runs/${d.runId}/rerun-failed-jobs`, { method: "POST" });
      pasos.push(`- 🔁 ${d.motivo}.`);
      continue;
    }
    // reserva
    if (tipo === "blog") {
      const r = await elegirBlog(dir, hoy);
      if (!r) { pasos.push(`- ⚠️ ${d.motivo}, pero la reserva del blog no tiene ninguna entrada que pase hoy. Hoy NO se publica el blog.`); continue; }
      // REQ-11521: con los 6 idiomas la entrada pasa el tope de 65,535 caracteres del input; va con gzip (el workflow la descomprime).
      await despachar(WF.blog, { entrada: gzipSync(Buffer.from(JSON.stringify(r.entrada))).toString("base64") });
      pasos.push(`- 📦 ${d.motivo}: «${(r.entrada as { title?: string }).title ?? r.archivo}» (${r.archivo}).`);
    } else {
      const gs = await elegirGuias(dir, hoy);
      if (!gs.length) { pasos.push(`- ⚠️ ${d.motivo}, pero la reserva de guías no tiene ninguna que pase hoy. Hoy NO se publican guías.`); continue; }
      await despachar(WF.guias, { guias: Buffer.from(JSON.stringify(gs)).toString("base64") });
      pasos.push(`- 📦 ${d.motivo}: ${gs.map((g) => (g as { nombre?: string }).nombre).join(", ")}.`);
    }
  }

  const redesRuns = await corridasHoy(WF.redes, desdeUtc);
  const blogRuns = await corridasHoy(WF.blog, desdeUtc);
  const rutaBlogHoy = postHoy ? postPath(postHoy as never) : null;
  const dr = decidirRedes({ rutaBlogHoy, corridaHoy: redesRuns.length > 0, blogEnCurso: blogRuns.some((r) => r.status !== "completed") });
  console.log(`redes: ${dr.accion} — ${dr.motivo}`);
  if (dr.accion === "lanzar" && rutaBlogHoy) {
    await despachar(WF.redes, { ruta: rutaBlogHoy });
    pasos.push(`- 📣 ${dr.motivo}: se lanzaron.`);
  }

  if (args.includes("--ultimo-turno")) {
    const aviso = avisoReserva({ blog: archivosReserva(dir, "blog").length, guias: usefulReserveKeys(ciudadesReserva(dir), loadGuides()).length });
    if (aviso) pasos.push(`- ${aviso}`);
  }
  if (pasos.length) await avisar([`**${hoy}** (CDMX)`, "", ...pasos]);
  else console.log("Nada que hacer.");
}

async function guardar() {
  const tipo = args[1] as TipoContenido;
  const file = args[2];
  const dir = opt("--reserva") ?? "reserva";
  if ((tipo !== "blog" && tipo !== "guias") || !file) { console.error("Uso: guardar <blog|guias> <archivo.json> --reserva <carpeta>"); process.exit(2); }
  const { hoy: diaDeGuardado } = diaCdmx(new Date());
  // REQ-11232 (12 dic): se valida con la fecha de MAÑANA. Con la de hoy chocaba con lo ya publicado hoy
  // («ya hay 5 guías publicadas», «ya hay una entrada publicada»), justo cuando el agente guarda su pieza extra.
  const hoy = fechaParaReserva(diaDeGuardado);
  const crudo = JSON.parse(readFileSync(file, "utf8")) as unknown;
  mkdirSync(join(dir, tipo), { recursive: true });
  const guardados: string[] = [];
  if (tipo === "blog") {
    const entrada = conFechaDeHoy(crudo as PostInput & { publishedAt: string }, hoy);
    if ((entrada as { tema?: { tipo?: string } }).tema?.tipo !== "calendario") { console.error("La reserva del blog solo acepta temas de calendario (un trending caduca en días)."); process.exit(1); }
    const r = await validarBlog(entrada, hoy);
    if (!r.ok) { console.error(`No pasa el validador:\n- ${r.problems.join("\n- ")}`); process.exit(1); }
    const f = join(dir, "blog", `${diaDeGuardado}-${r.post.slug}.json`);
    writeFileSync(f, `${JSON.stringify(crudo, null, 2)}\n`);
    guardados.push(f);
  } else {
    const lista = (Array.isArray(crudo) ? crudo : [crudo]) as (CityGuideInput & { publishedAt: string })[];
    const conHoy = lista.map((g) => conFechaDeHoy(g, hoy));
    const r = await validateGuidesAgainstSite(conHoy, { siteUrl: site, fetch: (u) => fetch(u), now: new Date(), today: hoy, reservadas: ciudadesReserva(dir) });
    if (!r.ok) { console.error(`No pasa el validador:\n- ${r.problems.join("\n- ")}`); process.exit(1); }
    for (const g of lista) {
      const f = join(dir, "guias", `${diaDeGuardado}-${(g as { pais: string }).pais}-${(g as { ciudad: string }).ciudad}.json`);
      writeFileSync(f, `${JSON.stringify(g, null, 2)}\n`);
      guardados.push(f);
    }
  }
  console.log(guardados.join("\n"));
}

(async () => {
  if (args[0] === "revisar") await revisar();
  else if (args[0] === "guardar") await guardar();
  else { console.error("Uso: guardia-publicacion.ts revisar|guardar …"); process.exit(2); }
})().catch((e) => { console.error(`guardia: ${(e as Error).message}`); process.exit(1); });
