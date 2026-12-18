/**
 * REQ-11530 (H-53): prueba de carga escalonada con la mezcla de los referentes y freno automático si D1 se satura.
 * Uso: `npx tsx src/scripts/prueba-carga.ts <base> [tope-rps] [cola-larga] [pico]`. «pico» = nota en Milenio (10→30 rps). Con «cola-larga», las fichas salen de los
 * sitemaps de producción y no se repiten (sin caché: carga real sobre D1). Solo GET de páginas públicas; no escribe nada.
 * Sale con 1 si no cumple la meta o si frenó.
 */
import { CARGA, debeFrenar, elegirRuta, resumir, type Muestra } from "../ops/lib/carga";

const base = (process.argv[2] ?? "").replace(/\/$/, "");
const pico = process.argv.includes("pico");
const tope = Math.min(Number(process.argv[3] ?? 6), pico ? 30 : 6);
if (!base.startsWith("https://")) throw new Error("Uso: prueba-carga.ts https://<host> [tope-rps]");
const UA = "Mozilla/5.0 (compatible; TravelPuzzle-carga/1.0; REQ-11530)";

async function pedir(ruta: string): Promise<Muestra> {
  const t0 = Date.now();
  try {
    const r = await fetch(base + ruta, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(CARGA.timeoutMs), redirect: "manual" });
    const cuerpo = r.status >= 500 ? await r.text().catch(() => "") : (await r.arrayBuffer().catch(() => null), "");
    return { ruta, status: r.status, ms: Date.now() - t0, d1Saturada: /D1 DB is overloaded/i.test(cuerpo) };
  } catch {
    return { ruta, status: 0, ms: Date.now() - t0, d1Saturada: false };
  }
}

const PAISES = ["ar", "mx", "fr", "it", "es", "pe", "co", "gb", "jp", "cn", "us", "br"];
async function fichasDelSitemap(): Promise<string[]> {
  const listas = await Promise.all(PAISES.map(async (p) => {
    const xml = await fetch(`https://travelpuzzle.com.mx/sitemap-tours-${p}.xml`).then((r) => r.text()).catch(() => "");
    return [...xml.matchAll(/<loc>https:\/\/travelpuzzle\.com\.mx([^<]+)<\/loc>/g)].map((m) => m[1]);
  }));
  // Intercaladas por país para no cargar un solo destino.
  const out: string[] = [];
  for (let k = 0; out.length < listas.flat().length; k++) for (const l of listas) if (l[k]) out.push(l[k]);
  // Cada corrida empieza en otro punto de la lista: si no, la segunda corrida mide fichas que la primera ya dejó en caché.
  const k = Math.floor(Date.now() / 1000) % (out.length || 1);
  return [...out.slice(k), ...out.slice(0, k)];
}

(async () => {
  const fichas = process.argv.includes("cola-larga") ? await fichasDelSitemap() : [];
  if (process.argv.includes("cola-larga")) console.log(`cola larga: ${fichas.length} fichas de ${PAISES.length} sitemaps`);
  const todas: Muestra[] = [];
  const recientes: { fin: number; s: Muestra }[] = [];
  let i = 0, frenada: string | null = null, cumpleMeta = false;
  console.log(`REQ-11530: carga contra ${base}, tope ${tope} rps`);
  const meta = pico ? CARGA.pico.meta : CARGA.meta;
  for (const etapa of (pico ? CARGA.pico.etapas : CARGA.etapas).filter((e) => e.rps <= tope)) {
    const muestras: Muestra[] = [];
    const pendientes: Promise<void>[] = [];
    const t0 = Date.now();
    while (Date.now() - t0 < etapa.s * 1000 && !frenada) {
      pendientes.push(pedir(elegirRuta(i++, fichas, pico ? CARGA.pico.mezcla : undefined)).then((s) => { muestras.push(s); todas.push(s); recientes.push({ fin: Date.now(), s }); }));
      await new Promise((r) => setTimeout(r, 1000 / etapa.rps));
      const corte = Date.now() - CARGA.freno.ventanaS * 1000;
      while (recientes.length && recientes[0].fin < corte) recientes.shift();
      frenada = debeFrenar(recientes.map((x) => x.s));
    }
    await Promise.all(pendientes);
    const r = resumir(muestras, (Date.now() - t0) / 1000);
    console.log(`etapa ${etapa.rps} rps: n=${r.n} rps=${r.rps.toFixed(2)} p50=${r.p50} p95=${r.p95} p99=${r.p99} ms errores=${r.errores} (${(r.tasaError * 100).toFixed(2)} %) d1=${r.d1Saturada}`);
    if (etapa.rps === meta.rps) cumpleMeta = !frenada && r.p95 <= meta.p95Ms && r.tasaError < meta.tasaError;
    if (frenada) { console.log(`FRENO: ${frenada}`); break; }
  }
  console.log("por ruta: p95 ms | n | errores | ruta");
  const porRuta = fichas.length ? todas.filter((s) => !fichas.includes(s.ruta)) : todas;
  const fichasR = resumir(todas.filter((s) => fichas.includes(s.ruta)), 1);
  if (fichas.length) console.log(`  ${fichasR.p95}\t${fichasR.n}\t${fichasR.errores}\t(fichas de cola larga, p50 ${fichasR.p50}, p99 ${fichasR.p99})`);
  const rutas = [...new Set(porRuta.map((s) => s.ruta))].map((ruta) => ({ ruta, ...resumir(porRuta.filter((s) => s.ruta === ruta), 1) }));
  for (const r of rutas.sort((a, b) => b.p95 - a.p95)) console.log(`  ${r.p95}\t${r.n}\t${r.errores}\t${r.ruta}`);
  console.log(`META (${meta.rps} rps, p95 ≤ ${meta.p95Ms} ms, errores < ${meta.tasaError * 100} %): ${cumpleMeta ? "CUMPLE" : "NO CUMPLE"}`);
  process.exit(cumpleMeta ? 0 : 1);
})();
