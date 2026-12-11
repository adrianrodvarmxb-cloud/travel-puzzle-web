/**
 * REQ-11095: chequeo horario de la cuenta de Cloudflare (R2, D1, lecturas de D1 del día y sitio). Solo I/O: la decisión
 * está en `src/ops/lib/salud-cuenta.ts`. Por cada causa nueva del día abre un issue `alerta-cuenta` (sirve de candado
 * para avisar una sola vez por causa y día) y avisa al PO por correo y WhatsApp (puente de Mila) con `avisarPO`.
 *   npx tsx src/scripts/salud-cuenta.ts
 * Entorno: CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, D1_DATABASE_ID, GH_TOKEN, REPO y los canales de `avisarPO`.
 */
import { evaluarSaludAgente, type PruebaSalud } from "../agente/lib/salud";
import { evaluarSaludCuenta, causasNuevas, tituloAlerta, type RespuestaApi } from "../ops/lib/salud-cuenta";
import { avisarPO, canalesAvisoPODesdeEntorno } from "../notifications/aviso-po";
import { sendEmail } from "../notifications/resend";

const env = process.env;
const cf = `https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}`;
const auth = { authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}`, "content-type": "application/json" };
const hoy = new Date().toISOString().slice(0, 10);

async function api(url: string, init?: RequestInit): Promise<RespuestaApi> {
  try {
    const r = await fetch(url, { ...init, headers: auth, signal: AbortSignal.timeout(30_000) });
    const j = (await r.json().catch(() => ({}))) as { success?: boolean; errors?: { code?: number }[] };
    return { ok: r.ok && j.success !== false, status: r.status, codigo: j.errors?.[0]?.code };
  } catch { return { ok: false, status: 0 }; }
}

async function lecturasD1(): Promise<number | null> {
  const query = `query($a:string!,$d:Date){viewer{accounts(filter:{accountTag:$a}){d1AnalyticsAdaptiveGroups(limit:10000,filter:{date_geq:$d,date_leq:$d}){sum{rowsRead}}}}}`;
  try {
    const r = await fetch("https://api.cloudflare.com/client/v4/graphql", { method: "POST", headers: auth, signal: AbortSignal.timeout(30_000),
      body: JSON.stringify({ query, variables: { a: env.CLOUDFLARE_ACCOUNT_ID, d: hoy } }) });
    const j = (await r.json()) as { data?: { viewer?: { accounts?: { d1AnalyticsAdaptiveGroups?: { sum: { rowsRead: number } }[] }[] } } };
    const grupos = j.data?.viewer?.accounts?.[0]?.d1AnalyticsAdaptiveGroups;
    return grupos ? grupos.reduce((s, g) => s + (g.sum.rowsRead ?? 0), 0) : null;
  } catch { return null; }
}

/** REQ-11121: lecturas y escrituras de KV del mes en curso (GraphQL `kvOperationsAdaptiveGroups`). */
async function kvMes(): Promise<{ lecturas: number; escrituras: number } | null> {
  const query = `query($a:string!,$d:Date!,$h:Date!){viewer{accounts(filter:{accountTag:$a}){kvOperationsAdaptiveGroups(limit:10000,filter:{date_geq:$d,date_leq:$h}){sum{requests} dimensions{actionType}}}}}`;
  try {
    const r = await fetch("https://api.cloudflare.com/client/v4/graphql", { method: "POST", headers: auth, signal: AbortSignal.timeout(30_000),
      body: JSON.stringify({ query, variables: { a: env.CLOUDFLARE_ACCOUNT_ID, d: `${hoy.slice(0, 7)}-01`, h: hoy } }) });
    const j = (await r.json()) as { data?: { viewer?: { accounts?: { kvOperationsAdaptiveGroups?: { sum: { requests: number }; dimensions: { actionType: string } }[] }[] } } };
    const g = j.data?.viewer?.accounts?.[0]?.kvOperationsAdaptiveGroups;
    if (!g) return null;
    const suma = (t: string) => g.filter((x) => x.dimensions.actionType === t).reduce((s, x) => s + (x.sum.requests ?? 0), 0);
    return { lecturas: suma("read"), escrituras: suma("write") };
  } catch { return null; }
}

// REQ-11236: búsquedas de control de Mila (solo tiempos y conteos).
async function agente(): Promise<string | null> {
  try {
    const r = await fetch("https://travelpuzzle.com.mx/api/agente/salud", { signal: AbortSignal.timeout(30_000) });
    const j = r.ok ? ((await r.json()) as { pruebas?: PruebaSalud[] }) : null;
    return evaluarSaludAgente(r.status, j?.pruebas ?? null);
  } catch { return evaluarSaludAgente(0, null); }
}

async function sitio(): Promise<{ status: number }> {
  try { return { status: (await fetch("https://travelpuzzle.com.mx/robots.txt", { signal: AbortSignal.timeout(30_000) })).status }; }
  catch { return { status: 0 }; }
}

const gh = (path: string, init?: RequestInit) => fetch(`https://api.github.com/repos/${env.REPO}${path}`, { ...init,
  headers: { authorization: `Bearer ${env.GH_TOKEN}`, accept: "application/vnd.github+json", "content-type": "application/json" } });

// tsx compila los scripts a CJS: sin await de nivel superior (REQ-11095, run 47580185124).
async function main(): Promise<void> {
  const faltan = ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID", "D1_DATABASE_ID", "GH_TOKEN", "REPO"].filter((k) => !env[k]);
  if (faltan.length) { console.error(`[salud-cuenta] Faltan variables: ${faltan.join(", ")}`); process.exitCode = 2; return; }
  const obs = {
    r2: await api(`${cf}/r2/buckets`),
    d1: await api(`${cf}/d1/database/${env.D1_DATABASE_ID}/query`, { method: "POST", body: JSON.stringify({ sql: "SELECT 1" }) }),
    lecturasD1Hoy: await lecturasD1(),
    sitio: await sitio(),
    kvMes: await kvMes(), // REQ-11121
    agente: await agente(), // REQ-11236
  };
  console.log(`[salud-cuenta] ${hoy} ${JSON.stringify(obs)}`);
  const alertas = evaluarSaludCuenta(obs);
  const abiertos = (await (await gh("/issues?labels=alerta-cuenta&state=all&per_page=100")).json()) as { title: string }[];
  const nuevas = causasNuevas(alertas, abiertos.map((i) => i.title), hoy);
  for (const a of nuevas) {
    const r = await gh("/issues", { method: "POST", body: JSON.stringify({ title: tituloAlerta(hoy, a.causa), labels: ["alerta-cuenta"],
      body: `REQ-11095 · ${a.evidencia}\n\nRevisa Cloudflare → Billing y R2 (ver INC-033).` }) });
    if (!r.ok) console.error(`[salud-cuenta] no se pudo abrir el issue de ${a.causa}: ${r.status}`);
  }
  if (nuevas.length) {
    const texto = `Travel Puzzle: alerta de la cuenta de Cloudflare (${hoy}).\n${nuevas.map((a) => `• ${a.evidencia}`).join("\n")}\nRevisa Billing y R2 en Cloudflare (o la búsqueda de Mila si la causa es «agente»).`;
    const r = await avisarPO({ asunto: `Alerta de cuenta Cloudflare (${hoy})`, texto }, canalesAvisoPODesdeEntorno(env, { fetch, sendEmail, log: console.log }));
    if (!r.canales.length) process.exitCode = 1; // nadie recibió el aviso: que el run quede en rojo
  }
  console.log(`[salud-cuenta] causas=${alertas.map((a) => a.causa).join(",") || "ninguna"} nuevas=${nuevas.length}`);
}

main().catch((e) => { console.error("[salud-cuenta] falló:", e); process.exitCode = 1; });
