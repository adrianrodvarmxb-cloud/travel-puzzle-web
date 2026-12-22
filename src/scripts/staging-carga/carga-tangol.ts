/**
 * REQ-11652: carga de compras de Tangol contra el STAGING local (wrangler dev + D1 local con la ficha de
 * `semilla-tangol.sql` + simuladores), nunca contra producción, Stripe ni Tangol. Como Stripe en la vida real:
 * cada visitante abre la retención, el 85 % paga (aviso `checkout.session.completed` firmado; el 25 % de esos avisos
 * llega repetido y a la vez, como los reintentos de Stripe) y el 15 % abandona (aviso `checkout.session.expired`).
 * Al final cuadra simulador (MakeBooking, capturas) contra D1 con `cuadrarTangol`.
 * Uso: `npx tsx src/scripts/staging-carga/carga-tangol.ts http://127.0.0.1:8787 http://127.0.0.1:3900 [rps...]`
 */
import { execFileSync } from "node:child_process";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { encode } from "@auth/core/jwt";
import { resumir, type Muestra } from "../../ops/lib/carga";
import { cuadrarTangol, type CompraTangol, type FilaTangol } from "../../ops/lib/carga-reservas";

const [sitio, sim] = [process.argv[2] ?? "", process.argv[3] ?? ""];
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(sitio) || !/^http:\/\/(127\.0\.0\.1|localhost)/.test(sim)) throw new Error("Solo contra el staging local (http://127.0.0.1:…): nunca producción.");
const pedidas = process.argv.slice(4).map(Number).filter((x) => x > 0 && x <= 5);
const etapas = (pedidas.length ? pedidas : [0.5, 1, 2]).map((rps) => ({ rps, s: Number(process.env.SEG ?? 60) }));
const devVar = (k: string) => readFileSync(".dev.vars", "utf8").match(new RegExp(`^${k}=(.*)$`, "m"))?.[1]?.trim() ?? "";
const SECRET = devVar("AUTH_SECRET");
const WHSEC = devVar("STRIPE_WEBHOOK_SECRET");
if (!SECRET || !WHSEC.startsWith("whsec_carga")) throw new Error("El .dev.vars no es el del staging de carga (AUTH_SECRET y STRIPE_WEBHOOK_SECRET falsos).");
const COOKIE = "authjs.session-token";
const CORRIDA = Date.now().toString(36);
const FECHA = "2027-01-19"; // martes dentro de la vigencia sembrada; opera de lunes a sábado

const cookie = async (email: string) => `${COOKIE}=${await encode({ token: { email, name: "Carga", sub: email }, secret: SECRET, salt: COOKIE })}`;

async function avisoStripe(tipo: "checkout.session.completed" | "checkout.session.expired", sesion: string, s: { metadata: Record<string, string>; amount_total: number; payment_intent: string }) {
  const payload = JSON.stringify({ id: `evt_${sesion}_${tipo.slice(-7)}`, type: tipo, data: { object: { id: sesion, metadata: s.metadata, amount_total: s.amount_total, payment_intent: s.payment_intent, payment_status: "unpaid" } } });
  const t = Math.floor(Date.now() / 1000);
  const firma = createHmac("sha256", WHSEC).update(`${t}.${payload}`).digest("hex");
  const r = await fetch(`${sitio}/api/stripe/webhook`, { method: "POST", headers: { "content-type": "application/json", "stripe-signature": `t=${t},v1=${firma}` }, body: payload, signal: AbortSignal.timeout(60000) });
  return { status: r.status, result: ((await r.json().catch(() => ({}))) as { result?: string }).result ?? "" };
}

let k = 0;
const avisos: Record<string, number> = {};
async function comprar(): Promise<{ compra: CompraTangol; muestras: Muestra[] }> {
  const i = ++k, email = `carga-${CORRIDA}-${i}@example.com`, abandono = i % 7 === 0, repetido = !abandono && i % 4 === 0;
  const muestras: Muestra[] = [];
  const form = new URLSearchParams({ slug: "cementerio-de-la-recoleta-walking-tour", fecha: FECHA, opcion: "59269", adultos: "2", ninos: "0", bebes: "0", total: "30", nombre: "Carga", apellido: `Prueba ${i}`, correo: email, telefono: "5512345678", idioma: "es" });
  for (const n of [0, 1]) { form.set(`viajero_${n}_tipo`, "adult"); form.set(`viajero_${n}_nombre`, "Carga"); form.set(`viajero_${n}_apellido`, `Prueba ${i}-${n}`); form.set(`viajero_${n}_nacimiento`, "1990-01-01"); }
  let t0 = Date.now();
  try {
    const res = await fetch(`${sitio}/api/tangol/compra`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", cookie: await cookie(email) }, body: form, redirect: "manual", signal: AbortSignal.timeout(60000) });
    const destino = res.headers.get("location") ?? "";
    const sesion = /\/c\/pay\/(cs_test_[a-z0-9]+)/.exec(destino)?.[1];
    const ok = res.status === 303 && !!sesion;
    muestras.push({ ruta: "compra (retención)", status: ok ? 200 : res.status === 303 ? 409 : res.status, ms: Date.now() - t0, d1Saturada: false });
    if (!ok) { if (res.status === 303) console.log(`  compra ${i} regresó al paso: ${destino.replace(/^.*\?/, "?")}`); return { compra: { paymentId: null, abandono }, muestras }; }
    const s = (await (await fetch(`${sim}/__sesion/${sesion}`)).json()) as { metadata: Record<string, string>; amount_total: number; payment_intent: string };
    const tipo = abandono ? "checkout.session.expired" : "checkout.session.completed";
    t0 = Date.now();
    const rs = await Promise.all((repetido ? [1, 2] : [1]).map(() => avisoStripe(tipo, sesion!, s)));
    for (const r of rs) { avisos[`${r.status} ${r.result}`] = (avisos[`${r.status} ${r.result}`] ?? 0) + 1; muestras.push({ ruta: `aviso ${abandono ? "vencida" : "retenida"}`, status: r.status, ms: Date.now() - t0, d1Saturada: false }); }
    return { compra: { paymentId: s.metadata.payment_id ?? null, abandono }, muestras };
  } catch (e) {
    muestras.push({ ruta: "sin respuesta", status: 0, ms: Date.now() - t0, d1Saturada: false });
    console.log(`  compra ${i}: ${(e as Error).message}`);
    return { compra: { paymentId: null, abandono }, muestras };
  }
}

const sql = (q: string) => (JSON.parse(execFileSync("npx", ["wrangler", "d1", "execute", "DB", "--local", "--json", "--command", q], { encoding: "utf8" }))[0]?.results ?? []) as Record<string, unknown>[];

(async () => {
  const compras: CompraTangol[] = [], todas: Muestra[] = [];
  for (const e of etapas) {
    const t0 = Date.now(), pendientes: Promise<void>[] = [], de: Muestra[] = [];
    while (Date.now() - t0 < e.s * 1000) {
      pendientes.push(comprar().then((r) => { compras.push(r.compra); de.push(...r.muestras); todas.push(...r.muestras); }));
      await new Promise((r) => setTimeout(r, 1000 / e.rps));
    }
    await Promise.all(pendientes);
    for (const ruta of [...new Set(de.map((m) => m.ruta))]) {
      const r = resumir(de.filter((m) => m.ruta === ruta), (Date.now() - t0) / 1000);
      console.log(`etapa ${e.rps} compras/s · ${ruta}: n=${r.n} p50=${r.p50} p95=${r.p95} p99=${r.p99} ms errores=${r.errores} (${(r.tasaError * 100).toFixed(2)} %)`);
    }
  }
  const stats = (await (await fetch(`${sim}/__stats`)).json()) as { tangolMakeBooking: Record<string, number>; capturas: string[]; liberaciones: string[]; llamadas: Record<string, number>; fallosInyectados: number };
  const filas = sql(`SELECT p.id paymentId, t.ref ref, p.paymentIntent paymentIntent, p.status paymentStatus, o.status bookingStatus FROM Payment p JOIN TripRequest t ON t.id = p.requestId LEFT JOIN OctoBooking o ON o.paymentId = p.id AND o.provider = 'tangol' WHERE t.email LIKE 'carga-${CORRIDA}-%'`) as unknown as FilaTangol[];
  const c = cuadrarTangol(compras, { makeBooking: stats.tangolMakeBooking, capturas: stats.capturas }, filas);
  const cuenta = (xs: (string | null)[]) => xs.reduce<Record<string, number>>((a, x) => ((a[String(x)] = (a[String(x)] ?? 0) + 1), a), {});
  console.log(`compras: ${compras.length} (abandonadas ${compras.filter((x) => x.abandono).length}); con retención: ${compras.filter((x) => x.paymentId).length}; filas en D1: ${filas.length}`);
  console.log(`avisos de Stripe → ${JSON.stringify(avisos)}`);
  console.log(`pagos en D1: ${JSON.stringify(cuenta(filas.map((f) => f.paymentStatus)))} · reservas: ${JSON.stringify(cuenta(filas.map((f) => f.bookingStatus)))}`);
  console.log(`simulador: MakeBooking ${Object.values(stats.tangolMakeBooking).reduce((a, x) => a + x, 0)} llamadas para ${Object.keys(stats.tangolMakeBooking).length} solicitudes, ${stats.capturas.length} capturas, ${stats.liberaciones.length} liberaciones, ${stats.fallosInyectados} fallos inyectados`);
  console.log(`llamadas: ${JSON.stringify(stats.llamadas)}`);
  console.log(`CUADRE: confirmadas=${c.confirmadas} capturadas=${c.capturadas} enRevision=${c.enRevision} cobroManual=${c.cobroManual} problemas=${c.problemas.length}`);
  for (const p of c.problemas.slice(0, 20)) console.log(`  PROBLEMA ${p}`);
  process.exit(c.problemas.length ? 1 : 0);
})();
