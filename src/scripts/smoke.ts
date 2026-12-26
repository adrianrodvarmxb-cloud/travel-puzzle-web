/**
 * REQ-003 — Prueba de humo con navegador real (Playwright) a 390 y 1366 px.
 * Uso: npx tsx src/scripts/smoke.ts <url-base>   → sale con código 1 si algo falla.
 * Páginas: tests/smoke/pages.json (REQ-305): fijas + fichas reales descubiertas en las páginas de `discover`
 * + URL viejas (`legacy`) que se piden sin seguir la redirección.
 * REQ-242: las de `flagged` entran como fijas solo si su bandera está en "true" (en el entorno del runner o en wrangler.jsonc).
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium, devices, type Browser, type BrowserContext, type BrowserContextOptions, type Page } from "playwright";
import { discoverPages, edgeTrace, flaggedDiscoverRules, isErrorScreen, isHydrationError, legacyFailures, localeContractPages, parseSmokeConfig, rawWithRetry, smokeVerdict, withOptionalPages, type SmokeResult } from "../ops/lib/smoke";
import { hreflangContractFailures, parseLocaleHead } from "../i18n/lib/contract";
import { evidenceSlug, firstDifference, loadFailed, peticionesAbiertas } from "../ops/lib/smoke-evidence";
import { flaggedSmokePages, wranglerVars } from "../site/lib/pages";
import { isPreviewHost } from "../ficha/lib/flags";
import { fichaContractFailures, isFichaPath } from "../seo/lib/ficha-contract";
import { blogSmokePaths } from "../blog/lib/seo";
import { loadPosts } from "../blog/load";
import { guideSmokePaths } from "../destinations/lib/guia";
import { HTML_TIMEOUT_MS, RESOURCE_WAIT_MS } from "../ops/lib/calentado";
import { loadGuides } from "../destinations/guias";
import { createRequire } from "node:module";
import { A11Y_TAGS, a11yVerdict, type AxeViolation } from "../ops/lib/a11y";

import { expandirWrangler } from "@/site/lib/banderas";
import { CABECERA_VERSION, cabeceraDeVersion } from "../ops/lib/version-humo";
// REQ-10641: axe-core (WCAG 2.1 AA) se inyecta en cada ficha que respondió 200.
const AXE_SOURCE = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

/** REQ-500: carpeta de evidencia (el workflow la sube como artefacto). */
const EVIDENCE_DIR = process.env.SMOKE_EVIDENCE_DIR || "smoke-evidencia";
let savedEvidence = 0;
/** REQ-500: se ejecuta en el navegador antes que el sitio. Solo observa; no cambia nada de la página. */
const EVIDENCE_INIT = `(() => {
  window.__smokeErrors = []; window.__smokeDomAtError = null;
  const keep = (er, msg) => {
    try {
      const c = er && er.cause;
      window.__smokeErrors.push({ message: String((er && er.message) || msg || er), stack: (er && er.stack) || null,
        cause: c ? String(c.message || c) : null, componentStack: (er && er.componentStack) || (c && c.componentStack) || null,
        digest: (er && er.digest) || null, at: performance.now() });
      if (window.__smokeDomAtError === null && /#(418|423|425)\\b|Hydration|hydrat/i.test(String((er && er.message) || msg)))
        window.__smokeDomAtError = document.documentElement.outerHTML;
    } catch (_) {}
  };
  addEventListener("error", (e) => keep(e.error, e.message), true);
  addEventListener("unhandledrejection", (e) => keep(e.reason, ""), true);
  const ce = console.error;
  console.error = function (...a) { try { if (/#(418|423|425)\\b|Hydration|hydrat/i.test(a.map(String).join(" "))) keep(a.find((x) => x instanceof Error) || null, a.map(String).join(" ")); } catch (_) {} return ce.apply(this, a); };
})();`;

const base = (process.argv[2] ?? "").replace(/\/$/, "");
if (!/^https?:\/\//.test(base)) { console.error("Uso: npx tsx src/scripts/smoke.ts <url-base>"); process.exit(2); }
// REQ-223: `optional` = páginas tras bandera; un 404 ahí es válido (bandera apagada). REQ-305: discover y legacy.
const config = parseSmokeConfig(JSON.parse(readFileSync("tests/smoke/pages.json", "utf8")));
const optional = config.optional;
// REQ-242: páginas institucionales tras bandera; con la bandera encendida se exigen como fijas (200, sin errores).
const vars = wranglerVars(expandirWrangler(readFileSync("wrangler.jsonc", "utf8")));
// REQ-976: con BLOG_ENABLED encendida, /blog, los pilares con artículos y las 5 entradas más recientes son fijas.
const blogOn = (process.env.BLOG_ENABLED ?? vars.BLOG_ENABLED) === "true";
// REQ-1231 + REQ-1236: con PRIMERA_PIEZA encendida, las páginas de ciudad de las guías más recientes (hasta 5) son fijas.
const guidesOn = (process.env.PRIMERA_PIEZA_ENABLED ?? vars.PRIMERA_PIEZA_ENABLED) === "true";
// REQ-10959: contra un preview (`.workers.dev`), las banderas en "preview" también suman sus páginas.
const previewHost = isPreviewHost(new URL(base).host);
const fixed = [...new Set([...config.fixed, ...flaggedSmokePages(config.flagged, vars, process.env, { previewHost }), ...(blogOn ? blogSmokePaths(loadPosts()) : []), ...(guidesOn ? guideSmokePaths(loadGuides()) : [])])];
// REQ-675: con LOCALE_URLS_ENABLED también se descubre una ficha en inglés.
const discoverRules = [...config.discover, ...flaggedDiscoverRules(config, vars, process.env)];
// REQ-676: el contrato de idioma lee el HTML como lo recibe un buscador.
const BOT_UA = "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)";

// REQ-12236: en el deploy, la versión a probar está al 0 % y se pide con la cabecera; solo a este sitio.
const VERSION = process.env.SMOKE_VERSION ?? "";
async function contexto(browser: Browser, opts: BrowserContextOptions = {}): Promise<BrowserContext> {
  const ctx = await browser.newContext(opts);
  if (VERSION) await ctx.route((u) => u.origin === new URL(base).origin, (r) => r.continue({ headers: { ...r.request().headers(), ...cabeceraDeVersion(VERSION) } }));
  return ctx;
}

(async () => {
  const browser = await chromium.launch();
  // REQ-305: cada página de origen se reintenta (recién publicada puede tardar en traer el catálogo).
  const linksByPage: Record<string, string[]> = {};
  for (const rule of discoverRules) {
    const re = new RegExp(rule.pattern);
    for (let attempt = 1; attempt <= 3; attempt++) {
      const ctxDiscover = await contexto(browser);
      const discover = await ctxDiscover.newPage();
      await discover.goto(`${base}${rule.from}`, { waitUntil: "networkidle", timeout: 90_000 }).catch(() => null);
      const links = await discover.$$eval("a[href^='/']", (as) => as.map((a) => a.getAttribute("href") ?? "")).catch(() => [] as string[]);
      await ctxDiscover.close();
      linksByPage[rule.from] = [...(linksByPage[rule.from] ?? []), ...links];
      const n = links.filter((h) => re.test(h)).length;
      if (n >= rule.take) break;
      console.log(`Descubrimiento ${rule.from}: ${n} fichas en el intento ${attempt}; reintento en 15 s.`);
      if (attempt < 3) await new Promise((r) => setTimeout(r, 15_000));
    }
  }
  const discovered = discoverPages(discoverRules, linksByPage);
  const pages = withOptionalPages([...new Set([...fixed, ...discovered.pages])], optional);

  // REQ-305: URL viejas sin seguir la redirección (301/410 esperados; 5xx nunca).
  const legacyStatus: Record<string, number | null> = {};
  // El contexto de peticiones no pasa por route: la cabecera va como fija.
  const req = await browser.newContext(VERSION ? { extraHTTPHeaders: cabeceraDeVersion(VERSION) } : {});
  for (const l of config.legacy) {
    const r = await req.request.get(`${base}${l.path}`, { maxRedirects: 0, timeout: 60_000 }).catch(() => null);
    legacyStatus[l.path] = r?.status() ?? null;
    console.log(`${legacyStatus[l.path] ?? "---"} (sin seguir) ${l.path} → ${r?.headers()["location"] ?? ""}`);
  }

  // REQ-676 (Gate 3): contrato hreflang/canonical sobre el <head> crudo (sin cookie, sin JS), más las alternas que anuncian.
  const localeFailures: string[] = [];
  const contractPages = localeContractPages(config, vars, process.env, discovered.pages);
  if (contractPages.length) {
    const html: Record<string, string> = {};
    const fetchRaw = async (p: string, headers: Record<string, string> = {}) => {
      // Como Bingbot (htmlLimitedBots): Next 15 le manda los metadatos en el <head>; a los demás (Googlebot incluido) los transmite al final.
      const once = async () => {
        let error: string | null = null;
        const r = await req.request
          .get(`${base}${p}`, { maxRedirects: 0, timeout: 60_000, headers: { "user-agent": BOT_UA, ...headers } })
          .catch((e: unknown) => { error = e instanceof Error ? e.message : String(e); return null; });
        // REQ-10956 (INC-030): el rastro del borde (x-tp-cache y cf-ray) acompaña a cada respuesta cruda.
        return { status: r?.status() ?? null, body: r ? await r.text().catch(() => "") : "", error, trace: edgeTrace(r?.headers() ?? {}) };
      };
      // REQ-1579 (INC-010): solo el fallo de transporte se reintenta; un código real cuenta a la primera.
      const { last, attempts } = await rawWithRetry(once, {
        onRetry: (n, previo) => console.log(`contrato de idioma ${p}: sin respuesta (${previo.error ?? "sin detalle"}); reintento ${n}`),
      });
      if (attempts > 1 && last.status === 200) console.log(`✓ contrato de idioma ${p}: pasó en el intento ${attempts} (fallo de transporte intermitente)`);
      return last;
    };
    for (const p of contractPages) {
      const r = await fetchRaw(p);
      // REQ-10956 (INC-030): cada página del contrato deja su estado y su rastro del borde en el registro del humo.
      console.log(`${r.status === 200 ? "✓" : "✗"} contrato de idioma ${p}: ${r.status ?? "---"} ${r.trace}`);
      if (r.status === 200) html[p] = r.body; else localeFailures.push(`contrato de idioma ${p}: estado ${r.status}${r.error ? ` (${r.error})` : ""} [${r.trace}]`);
    }
    const extra = new Set(Object.values(html).flatMap((h) => Object.values(parseLocaleHead(h).alternates)).filter((p) => !(p in html) && !(`${p}/` in html)));
    for (const p of extra) { const r = await fetchRaw(p); if (r.status === 200) html[p] = r.body; }
    const fails = hreflangContractFailures(html);
    console.log(`${fails.length ? "✗" : "✓"} contrato hreflang/canonical: ${Object.keys(html).length} páginas`);
    localeFailures.push(...fails.map((x) => `contrato de idioma ${x}`));
    // Plan §6: una URL vieja (sin prefijo) con la cookie en inglés no redirige ni se rompe: 200, español y canonical propio.
    for (const p of contractPages.filter((x) => !/^\/[a-z]{2}(\/|$)/.test(x))) {
      const r = await fetchRaw(p, { cookie: "preferredLanguage=en" });
      const h = parseLocaleHead(r.body);
      const okCookie = r.status === 200 && h.lang === "es" && (h.canonical ?? "") === (p.length > 1 ? p.replace(/\/+$/, "") : p);
      console.log(`${okCookie ? "✓" : "✗"} cookie en inglés ${p}: ${r.status} lang=${h.lang} canonical=${h.canonical}`);
      if (!okCookie) localeFailures.push(`cookie en inglés ${p}: estado ${r.status}, lang ${h.lang}, canonical ${h.canonical}`);
    }
  }
  await req.close();

  const results: SmokeResult[] = [];
  // REQ-580: contrato de las fichas de producto sobre el HTML crudo del servidor (lo que leen los bots sin JS).
  const contractFailures: string[] = [];
  // REQ-10641: accesibilidad de las fichas a 390 y 1366 (fallas tumban el humo; avisos solo se listan).
  const a11yFailures: string[] = [];
  const a11yWarnings: string[] = [];
  for (const [viewport, opts] of [[390, { ...devices["Pixel 7"] }], [1366, { viewport: { width: 1366, height: 900 } }]] as const) {
    const ctx = await contexto(browser, { ...opts, locale: "es-MX" });
    // INC-001: el navegador del cliente puede traducir países distinto que el servidor.
    // Se altera Intl.DisplayNames en el navegador: si algún componente lo usa al hidratar, aparece el error.
    await ctx.addInitScript({ content: `(() => { const O = Intl.DisplayNames; const P = function (l, o) { const d = new O(l, o); return { of: (c) => { const v = d.of(c); return v ? v + "\\u200b" : v; }, resolvedOptions: () => d.resolvedOptions() }; }; Object.defineProperty(Intl, "DisplayNames", { value: P }); })();` });
    // REQ-500: en el navegador se guarda cada error (stack, cause, componentStack si React lo trae) y, en el
    // momento exacto de un error de hidratación, el DOM que dejó React (antes de que los efectos lo cambien).
    await ctx.addInitScript({ content: EVIDENCE_INIT });
    for (const path of pages) {
      const first = await loadPage(ctx, path);
      const result: SmokeResult = { path, viewport, ...first.outcome, optional: optional.includes(path) };
      if (loadFailed(result)) {
        await saveEvidence(path, viewport, first, "1");
        // REQ-500: se recarga una vez para anotar si es intermitente. La falla original cuenta igual.
        const second = await loadPage(ctx, path);
        result.retry = { ...second.outcome, optional: result.optional };
        await saveEvidence(path, viewport, second, "2-reintento");
        await second.page.close();
      }
      if (viewport === 1366 && result.status === 200 && first.raw && isFichaPath(path)) {
        const enrichment = /data-enriquecimiento="true"/.test(first.raw);
        // REQ-834: hoy las dos tablas por proveedor apagan a los mismos (FREETOUR); su test REQ-834 falla si se separan.
        const fails = fichaContractFailures(first.raw, { enrichment, noindex: !enrichment });
        console.log(`${fails.length ? "✗" : "✓"} contrato de ficha (enriquecimiento ${enrichment}) ${path}`);
        contractFailures.push(...fails.map((x) => `contrato de ficha ${path}: ${x}`));
      }
      if (result.status === 200 && !result.appError && isFichaPath(path)) {
        try {
          await first.page.addScriptTag({ content: AXE_SOURCE });
          const violations = (await first.page.evaluate(async (tags) => {
            const r = await (window as unknown as { axe: { run: (c: Document, o: unknown) => Promise<{ violations: unknown[] }> } }).axe.run(document, { runOnly: { type: "tag", values: tags } });
            return r.violations;
          }, [...A11Y_TAGS])) as AxeViolation[];
          const a = a11yVerdict(path, viewport, violations);
          console.log(`${a.failures.length ? "✗" : "✓"} accesibilidad @${viewport} ${path}: ${a.failures.length} falla(s), ${a.warnings.length} aviso(s)`);
          a11yFailures.push(...a.failures);
          a11yWarnings.push(...a.warnings);
        } catch (e) {
          a11yFailures.push(`accesibilidad @${viewport} ${path}: axe no corrió (${(e as Error).message})`);
        }
      }
      await first.page.close();
      results.push(result);
    }
    await ctx.close();
  }
  await browser.close();

  for (const r of results) console.log(`${r.status ?? "---"} @${r.viewport} ${r.path}${r.appError || r.pageErrors.length ? "  ✗" : "  ✓"}`);
  if (a11yWarnings.length) console.log(`\nAvisos de accesibilidad (REQ-10641, no tumban el humo):\n- ${a11yWarnings.join("\n- ")}`);
  const v = smokeVerdict(results, [...discovered.failures, ...legacyFailures(config.legacy, legacyStatus), ...contractFailures, ...localeFailures, ...a11yFailures]);
  if (!v.ok) {
    console.error(`\nPRUEBA DE HUMO FALLIDA (${v.failures.length}):\n- ${v.failures.join("\n- ")}`);
    if (savedEvidence > 0) console.error(`\nEvidencia (REQ-500): ${savedEvidence} carga(s) guardada(s) en ${EVIDENCE_DIR}/ (artefacto del job).`);
    process.exit(1);
  }
  console.log(`\nPrueba de humo OK: ${results.length} cargas sin errores.`);
})();

// ───────────── REQ-500 (INC-007): evidencia de cada carga que falla ─────────────

type BrowserError = { message: string; stack: string | null; cause: string | null; componentStack: string | null; digest: string | null; at: number };
type Loaded = {
  page: Page;
  outcome: { status: number | null; pageErrors: string[]; appError: boolean };
  raw: string | null;
  consoleErrors: string[];
  pageErrorStacks: { message: string; stack: string | null }[];
  /** REQ-10665 */
  carga: { principal: { status: number; ms: number } | "sin respuesta principal"; abiertas: { url: string; ms: number }[] };
};

/** Carga una página con los mismos criterios de siempre (REQ-003, REQ-001) y guarda lo necesario por si falla. */
async function loadPage(ctx: BrowserContext, path: string): Promise<Loaded> {
  const page = await ctx.newPage();
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  const pageErrorStacks: { message: string; stack: string | null }[] = [];
  page.on("pageerror", (e) => { pageErrors.push(e.message); pageErrorStacks.push({ message: e.message, stack: e.stack ?? null }); });
  // En producción React reporta la hidratación fallida por consola (#418/#423/#425), no como excepción.
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    consoleErrors.push(m.text());
    if (isHydrationError(m.text())) pageErrors.push(m.text());
  });
  const enCurso = new Map<unknown, { url: string; at: number }>(); // REQ-10665
  page.on("request", (r) => enCurso.set(r, { url: r.url(), at: Date.now() }));
  page.on("requestfinished", (r) => enCurso.delete(r));
  page.on("requestfailed", (r) => enCurso.delete(r));
  const inicio = Date.now();
  // REQ-10868 (INC-028, corrección A): el HTML se mide aparte (domcontentloaded, 90 s) y los recursos se esperan poco y
  // con tope propio (networkidle, RESOURCE_WAIT_MS): un mapa o una fuente lentos ya no cuentan como «sin respuesta».
  // Un 5xx o una página en blanco siguen tumbando el deploy (status y pantalla de error, abajo).
  const res = await page.goto(`${base}${path}${path.includes("?") ? "&" : "?"}smoke=${Date.now()}`, { waitUntil: "domcontentloaded", timeout: HTML_TIMEOUT_MS }).catch(() => null);
  const msPrincipal = Date.now() - inicio;
  const quiet = await page.waitForLoadState("networkidle", { timeout: RESOURCE_WAIT_MS }).then(() => true).catch(() => false);
  if (res && !quiet) console.log(`recursos lentos (sin networkidle en ${RESOURCE_WAIT_MS / 1000} s): ${path}`);
  const carga: Loaded["carga"] = { principal: res ? { status: res.status(), ms: msPrincipal } : "sin respuesta principal", abiertas: quiet ? [] : peticionesAbiertas(enCurso, Date.now()) };
  await page.waitForTimeout(1500);
  const appError = isErrorScreen(await page.evaluate(() => document.body?.innerText ?? "").catch(() => ""));
  const raw = res ? await res.text().catch(() => null) : null;
  // REQ-12236: si contestó otra versión, el humo no probó la que se va a publicar.
  if (VERSION && res && res.headers()[CABECERA_VERSION] !== VERSION) pageErrors.push(`contestó otra versión (${res.headers()[CABECERA_VERSION] ?? "sin cabecera"})`);
  return { page, outcome: { status: res?.status() ?? null, pageErrors, appError }, raw, consoleErrors, pageErrorStacks, carga };
}

/** Guarda HTML crudo, DOM tras hidratar (y en el momento del error), errores con stack y captura. Nunca tumba la prueba. */
async function saveEvidence(path: string, viewport: number, l: Loaded, attempt: string) {
  try {
    const dir = join(EVIDENCE_DIR, evidenceSlug(path, viewport), attempt);
    mkdirSync(dir, { recursive: true });
    const domAfter = await l.page.content().catch(() => "");
    const inPage = await l.page.evaluate(() => {
      const w = window as unknown as { __smokeErrors?: unknown[]; __smokeDomAtError?: string | null };
      return { errors: w.__smokeErrors ?? [], domAtError: w.__smokeDomAtError ?? null };
    }).catch(() => ({ errors: [] as unknown[], domAtError: null as string | null }));
    if (l.raw !== null) writeFileSync(join(dir, "servidor.html"), l.raw);
    writeFileSync(join(dir, "dom-tras-hidratar.html"), domAfter);
    if (inPage.domAtError) writeFileSync(join(dir, "dom-al-error.html"), inPage.domAtError);
    await l.page.screenshot({ path: join(dir, "captura.png"), fullPage: false }).catch(() => null);
    const clientDom = inPage.domAtError ?? domAfter;
    const summary = {
      url: `${base}${path}`, viewport, attempt, at: new Date().toISOString(),
      ...l.outcome,
      carga: l.carga,
      falla: loadFailed(l.outcome),
      pageErrors: l.pageErrorStacks,
      consola: l.consoleErrors,
      erroresEnNavegador: inPage.errors as BrowserError[],
      // React en producción casi nunca trae componentStack (Next no lo pasa a reportError): por eso va también el diff.
      componentStack: (inPage.errors as BrowserError[]).map((e) => e.componentStack).filter(Boolean),
      primeraDiferencia: l.raw !== null && clientDom ? firstDifference(l.raw, clientDom) : null,
      domComparado: inPage.domAtError ? "dom-al-error.html" : "dom-tras-hidratar.html",
    };
    writeFileSync(join(dir, "errores.json"), JSON.stringify(summary, null, 2));
    savedEvidence++;
    console.log(`Evidencia guardada: ${dir}`);
  } catch (e) {
    console.error(`No se pudo guardar la evidencia de ${path} @${viewport}: ${(e as Error).message}`);
  }
}
