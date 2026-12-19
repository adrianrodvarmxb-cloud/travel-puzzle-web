// REQ-11144: arma el tablero en vivo y lo escribe en el issue con etiqueta «tablero-en-vivo» (lo crea si no existe).
// Uso: GITHUB_TOKEN=… GITHUB_REPOSITORY=dueño/repo npx tsx src/scripts/tablero-en-vivo.ts [--seco]
import { readFileSync } from "node:fs";
import { armarTablero, contarEstados, leerBanderas, type Corrida, type PR, type Push } from "../ops/lib/tablero-en-vivo";

import { expandirWrangler } from "@/site/lib/banderas";
const repo = process.env.GITHUB_REPOSITORY ?? "adrianrodvarmxb-cloud/travel-puzzle-web";
const token = process.env.GITHUB_TOKEN;
const seco = process.argv.includes("--seco");
const API = `https://api.github.com/repos/${repo}`;

async function gh<T>(ruta: string, init?: RequestInit): Promise<T> {
  const r = await fetch(ruta.startsWith("http") ? ruta : `${API}${ruta}`, {
    ...init,
    headers: { Accept: "application/vnd.github+json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(init?.headers ?? {}) },
  });
  if (!r.ok) throw new Error(`${init?.method ?? "GET"} ${ruta}: ${r.status} ${await r.text()}`);
  return (await r.json()) as T;
}

async function main() {
  const ahora = new Date().toISOString();
  const hace24 = Date.now() - 24 * 3600e3;
  const hace6 = Date.now() - 6 * 3600e3;

  const abiertos = await gh<PR[]>("/pulls?state=open&sort=updated&direction=desc&per_page=100");
  const cerrados = await gh<PR[]>("/pulls?state=closed&sort=updated&direction=desc&per_page=100");
  const fusionados24h = cerrados
    .filter((p) => p.merged_at && Date.parse(p.merged_at) >= hace24)
    .sort((a, b) => Date.parse(b.merged_at!) - Date.parse(a.merged_at!));

  const eventos = await gh<{ type: string; created_at: string; payload: { ref?: string } }[]>("/events?per_page=100");
  const pushes: Push[] = eventos
    .filter((e) => e.type === "PushEvent" && Date.parse(e.created_at) >= hace6)
    .map((e) => ({ rama: (e.payload.ref ?? "").replace("refs/heads/", ""), fecha: e.created_at }))
    .filter((p) => p.rama !== "folios/registro");

  const runs = await gh<{ workflow_runs: { name: string; conclusion: string | null; status: string; created_at: string; html_url: string; workflow_id: number }[] }>(
    "/actions/runs?per_page=100&exclude_pull_requests=true",
  );
  const ultimo = new Map<number, Corrida>();
  for (const r of runs.workflow_runs) {
    if (r.status !== "completed" || ultimo.has(r.workflow_id)) continue;
    ultimo.set(r.workflow_id, { nombre: r.name, conclusion: r.conclusion, fecha: r.created_at, url: r.html_url });
  }
  const fallando = [...ultimo.values()].filter((c) => c.conclusion === "failure");

  const md = armarTablero({
    ahora,
    banderas: leerBanderas(expandirWrangler(readFileSync("wrangler.jsonc", "utf8"))),
    estados: contarEstados(readFileSync("docs/requisitos.md", "utf8")),
    abiertos: abiertos.map((p) => ({ ...p, title: p.title })),
    fusionados24h,
    pushes,
    fallando,
  });

  if (seco) { console.log(md); return; }
  const issues = await gh<{ number: number; html_url: string }[]>("/issues?state=open&labels=tablero-en-vivo&per_page=5");
  if (issues[0]) {
    await gh(`/issues/${issues[0].number}`, { method: "PATCH", body: JSON.stringify({ body: md }) });
    console.log(`Actualizado ${issues[0].html_url}`);
  } else {
    const nuevo = await gh<{ html_url: string }>("/issues", {
      method: "POST",
      body: JSON.stringify({ title: "📊 Tablero en vivo (se actualiza solo)", body: md, labels: ["tablero-en-vivo"] }),
    });
    console.log(`Creado ${nuevo.html_url}`);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
