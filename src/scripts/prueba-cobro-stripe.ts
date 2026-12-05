/**
 * REQ-11081 · Prueba automática de cobro con Stripe en MODO DE PRUEBAS (firma 2 del PO, 5-12-2026; REQ-10986 §B).
 * La corre el workflow «Prueba de cobro Stripe (modo pruebas)» en GitHub Actions; no necesita la sesión del PO.
 *
 *   PRUEBA_COBRO_TOKEN=… npx tsx src/scripts/prueba-cobro-stripe.ts [--url https://travelpuzzle.com.mx] [--code IWP-PE-T01-029] [--salida tmp/prueba-cobro]
 *
 * Pasos (los del runbook docs/runbook/prueba-cobro-stripe-proveedores.md):
 *   1. crear: solicitud «Prueba TP» + enlace de $10 MXN anticipo (ruta interna protegida).
 *   2. Si la sesión NO es cs_test_ → SE DETIENE SIN PAGAR y lo reporta (salida 2). Nunca paga en vivo.
 *   3. Abre el Checkout a 390 y 1366 px (capturas), verifica «$10.00» y paga con la tarjeta 4242.
 *   4. Espera el webhook: pago «paid» y solicitud «paid».
 *   5. Reembolsa por la misma ruta interna y verifica «refunded».
 * Escribe tmp/prueba-cobro/reporte.md (sin secretos) y sale 0 solo si TODO salió verde.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Frame, type Locator, type Page } from "playwright";
import { hayElegirDivisa, modoDeSesion, muestraDiezPesos } from "../payments/lib/prueba-cobro";

type Paso = { n: number; nombre: string; estado: "VERDE" | "ROJO" | "NO CORRIDO" | "DETENIDO"; detalle: string; hora: string };

const arg = (k: string, def: string) => { const i = process.argv.indexOf(`--${k}`); return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : def; };
const URL_BASE = arg("url", "https://travelpuzzle.com.mx").replace(/\/+$/, "");
const CODE = arg("code", "IWP-PE-T01-029");
const SALIDA = arg("salida", "tmp/prueba-cobro");
const TOKEN = process.env.PRUEBA_COBRO_TOKEN ?? "";
const TARJETA_PRUEBA = "4242424242424242"; // tarjeta de prueba de Stripe: solo funciona con llaves de prueba
const ESPERA_WEBHOOK_MS = 120_000;
// REQ-11120: prueba en REAL en dos corridas: «vivo-crear» deja el enlace de $10 MXN para que lo pague el PO con su tarjeta;
// «vivo-verificar» (con --pago pay_…) revisa que el webhook real lo marque pagado y lo reembolsa. El robot nunca paga en real.
const MODO = arg("modo", "prueba");
const PAGO_VIVO = arg("pago", "");

const hora = () => new Date().toISOString();
const pasos: Paso[] = [];
const anota = (n: number, nombre: string, estado: Paso["estado"], detalle = "") => { pasos.push({ n, nombre, estado, detalle, hora: hora() }); console.log(`[${estado}] ${n}. ${nombre} ${detalle}`); };

async function api<T>(body: Record<string, unknown>): Promise<{ status: number; json: T }> {
  const res = await fetch(`${URL_BASE}/api/ops/prueba-cobro`, {
    method: "POST", headers: { authorization: `Bearer ${TOKEN}`, "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(60_000),
  });
  return { status: res.status, json: (await res.json().catch(() => ({}))) as T };
}

type Crear = { ok: true; ref: string; requestId: string; paymentId: string; sessionId: string; checkoutUrl: string; modo: string; centavos: number } | { ok: false; code: string; detail?: string; error?: string };
type Estado = { ok: true; paymentStatus: string; requestStatus: string; paymentIntent: string | null; modo: string } | { ok: false; code: string };
type Reembolso = { ok: true; refundId: string; yaReembolsado: boolean } | { ok: false; code: string; detail?: string };

async function pagarEnCheckout(page: Page, url: string, ancho: number, alto: number, captura: string): Promise<void> {
  await page.setViewportSize({ width: ancho, height: alto });
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.waitForSelector("#cardNumber, [name='cardNumber'], iframe[name^='__privateStripeFrame']", { timeout: 60_000 }).catch(() => undefined);
  await page.screenshot({ path: captura, fullPage: true });
}

// REQ-11110: con Adaptive Pricing, Stripe muestra primero la divisa del visitante (el runner está en EE. UU.).
// Espera el monto; si Stripe pide «Elige divisa», elige pesos (MXN) y vuelve a revisar. Nunca paga en otra divisa.

// Stripe Checkout ahora pinta el selector de divisa, la tarjeta y el botón dentro de iframes: todo se busca en cada marco.
async function textoDe(page: Page): Promise<string> {
  const partes = await Promise.all(page.frames().map((f) => f.evaluate(() => document.body?.innerText ?? "").catch(() => "")));
  return partes.join("\n");
}

type Buscar = (f: Frame) => Locator;
async function enMarcos(page: Page, buscar: Buscar): Promise<Locator | null> {
  for (const f of page.frames()) {
    const l = buscar(f).first();
    if (await l.count().catch(() => 0)) return l;
  }
  return null;
}

async function esperarPesos(page: Page, ms: number): Promise<boolean> {
  const fin = Date.now() + ms;
  while (Date.now() < fin) {
    if (muestraDiezPesos(await textoDe(page))) return true;
    await page.waitForTimeout(500);
  }
  return muestraDiezPesos(await textoDe(page));
}

async function diagnostico(page: Page): Promise<void> {
  const marcos = await Promise.all(page.frames().map(async (f) => ({
    nombre: f.name(),
    url: f.url().split("?")[0].split("#")[0],
    texto: (await f.evaluate(() => document.body?.innerText ?? "").catch(() => "")).slice(0, 1500),
    controles: await f.evaluate(() => Array.from(document.querySelectorAll("button, [role=radio], [role=tab], [role=button], input, select, label"))
      .map((e) => `${e.tagName.toLowerCase()}#${e.id}[${e.getAttribute("role") ?? ""}|${e.getAttribute("name") ?? ""}|${e.getAttribute("autocomplete") ?? ""}] ${e.getAttribute("aria-label") ?? ""} | ${((e as HTMLElement).innerText ?? "").slice(0, 60)}`.replace(/\s+/g, " ").trim())
      .slice(0, 60)).catch(() => [] as string[]),
  })));
  writeFileSync(join(SALIDA, "checkout-diagnostico.json"), JSON.stringify(marcos, null, 2));
}

async function asegurarPesos(page: Page): Promise<void> {
  if (await esperarPesos(page, 15_000)) return;
  if (hayElegirDivisa(await textoDe(page))) {
    const opciones: Buscar[] = [
      (f) => f.getByRole("radio", { name: /MXN|MX\$|peso|10[.,]00/i }),
      (f) => f.getByRole("button", { name: /MXN|MX\$|peso|10[.,]00/i }),
      (f) => f.getByRole("tab", { name: /MXN|MX\$|peso|10[.,]00/i }),
      (f) => f.getByText(/MXN|MX\$|\$\s?10[.,]00/),
    ];
    for (const o of opciones) {
      const l = await enMarcos(page, o);
      if (l) { await l.click({ timeout: 10_000 }).catch(() => undefined); if (await esperarPesos(page, 10_000)) return; }
    }
  }
  await diagnostico(page);
  const visible = (await textoDe(page)).replace(/\s+/g, " ").match(/[A-Z]{0,3}\$?\s?\d+[.,]\d{2}\s?[A-Z$]{0,3}/g)?.slice(0, 3).join(" · ") ?? "sin montos";
  throw new Error(`El Checkout no muestra $10.00 MXN (muestra: ${visible})`);
}

async function llenar(page: Page, buscar: Buscar, valor: string, obligatorio: boolean): Promise<void> {
  const l = await enMarcos(page, buscar);
  if (!l) { if (obligatorio) { await diagnostico(page); throw new Error("No encontré un campo del Checkout (ver checkout-diagnostico.json)"); } return; }
  await l.fill(valor).catch(async () => { await l.click(); await l.pressSequentially(valor); });
}

async function llenarYPagar(page: Page): Promise<void> {
  await asegurarPesos(page);
  const email = await enMarcos(page, (f) => f.locator("#email, input[autocomplete='email']"));
  if (email) { const v = await email.inputValue().catch(() => ""); if (!v) await email.fill("info@travelpuzzle.com.mx"); }
  await llenar(page, (f) => f.locator("#cardNumber, input[name='cardnumber'], input[name='number'], input[autocomplete='cc-number']"), TARJETA_PRUEBA, true);
  await llenar(page, (f) => f.locator("#cardExpiry, input[name='exp-date'], input[name='expiry'], input[autocomplete='cc-exp']"), "12 / 34", true);
  await llenar(page, (f) => f.locator("#cardCvc, input[name='cvc'], input[autocomplete='cc-csc']"), "123", true);
  await llenar(page, (f) => f.locator("#billingName, input[autocomplete='cc-name'], input[name='name']"), "Prueba TP Automática", false);
  const country = await enMarcos(page, (f) => f.locator("#billingCountry, select[autocomplete='country'], select[name='country']"));
  if (country) await country.selectOption("MX").catch(() => undefined);
  await llenar(page, (f) => f.locator("#billingPostalCode, input[autocomplete='postal-code'], input[name='postalCode']"), "06600", false);
  const pagar = await enMarcos(page, (f) => f.locator("button.SubmitButton, button[type='submit']"))
    ?? await enMarcos(page, (f) => f.getByRole("button", { name: /^(Pagar|Pay)\b/i }));
  if (!pagar) { await diagnostico(page); throw new Error("No encontré el botón Pagar (ver checkout-diagnostico.json)"); }
  await pagar.click();
  // Éxito = redirección a la success_url del sitio (?pago=recibido) o pantalla de confirmación de Stripe.
  await page.waitForURL((u) => u.toString().includes("pago=recibido") || u.toString().includes("/success"), { timeout: 90_000 })
    .catch(async (e) => { await diagnostico(page); await page.screenshot({ path: join(SALIDA, "sin-confirmar-1366.png"), fullPage: true }); throw e; });
}

async function esperarPagado(paymentId: string): Promise<Estado> {
  const fin = Date.now() + ESPERA_WEBHOOK_MS;
  let ultimo: Estado = { ok: false, code: "sin_respuesta" };
  while (Date.now() < fin) {
    ultimo = (await api<Estado>({ action: "estado", paymentId })).json;
    if (ultimo.ok && ultimo.paymentStatus === "paid" && ultimo.requestStatus === "paid") return ultimo;
    await new Promise((r) => setTimeout(r, 5_000));
  }
  return ultimo;
}

function reporte(resultado: string, extra: Record<string, string>): string {
  const filas = pasos.map((p) => `| ${p.n} | ${p.nombre} | ${p.estado} | ${p.detalle.replace(/\|/g, "/")} | ${p.hora} |`).join("\n");
  const datos = Object.entries(extra).map(([k, v]) => `- **${k}:** ${v}`).join("\n");
  return `# Prueba automática de cobro Stripe (modo pruebas) · REQ-11081\n\n**Resultado: ${resultado}**\n\n${datos}\n\n| Paso | Qué | Estado | Detalle | Hora (UTC) |\n|---|---|---|---|---|\n${filas}\n`;
}

async function main(): Promise<number> {
  mkdirSync(SALIDA, { recursive: true });
  const extra: Record<string, string> = { sitio: URL_BASE, viaje: CODE };
  if (!TOKEN) { anota(0, "Llave PRUEBA_COBRO_TOKEN", "ROJO", "falta el secreto en el workflow"); writeFileSync(join(SALIDA, "reporte.md"), reporte("ROJO", extra)); return 1; }
  if (MODO === "vivo-verificar") return verificarVivo(extra);

  // 1. Crear
  const creado = await api<Crear>({ action: "crear", code: CODE });
  if (!creado.json.ok) {
    anota(1, "Solicitud «Prueba TP» + enlace $10 MXN", "ROJO", `HTTP ${creado.status} ${JSON.stringify(creado.json)}`);
    writeFileSync(join(SALIDA, "reporte.md"), reporte("ROJO", extra)); return 1;
  }
  const c = creado.json;
  extra.referencia = c.ref; extra.paymentId = c.paymentId; extra.sesion = c.sessionId; extra.modo = c.modo;
  anota(1, "Solicitud «Prueba TP» + enlace $10 MXN", "VERDE", `ref ${c.ref}, pago ${c.paymentId}, ${c.centavos} centavos, modo ${c.modo}`);

  // 2. Modo
  const modo = modoDeSesion(c.sessionId) === "test" && modoDeSesion(c.checkoutUrl) !== "live" ? "test" : modoDeSesion(c.sessionId);
  if (MODO === "vivo-crear") {
    if (modo !== "live") { anota(2, "Sesión en vivo (cs_live_)", "ROJO", `la sesión es ${modo}: la llave cargada no es la real`); writeFileSync(join(SALIDA, "reporte.md"), reporte("ROJO", extra)); return 1; }
    extra["ENLACE PARA EL PO ($10 MXN reales)"] = c.checkoutUrl;
    anota(2, "Sesión en vivo (cs_live_)", "VERDE", `enlace en el resumen de la corrida; al pagarlo, correr «vivo-verificar» con pago ${c.paymentId}`);
    writeFileSync(join(SALIDA, "reporte.md"), reporte("ENLACE LISTO: lo paga el PO", extra)); return 0;
  }
  if (modo !== "test") {
    anota(2, "Sesión de prueba (cs_test_)", "DETENIDO", `la sesión es ${modo}: NO SE PAGA. La llave cargada en Cloudflare no es de prueba.`);
    for (const [n, nombre] of [[3, "Checkout 390/1366 y pago 4242"], [4, "Webhook: pago y solicitud «paid»"], [5, "Reembolso"]] as const) anota(n, nombre, "NO CORRIDO");
    writeFileSync(join(SALIDA, "reporte.md"), reporte("DETENIDO (llave en vivo)", extra)); return 2;
  }
  anota(2, "Sesión de prueba (cs_test_)", "VERDE", c.sessionId.slice(0, 12) + "…");

  // 3. Checkout y pago
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ locale: "es-MX" });
    await pagarEnCheckout(page, c.checkoutUrl, 390, 844, join(SALIDA, "checkout-390.png"));
    await pagarEnCheckout(page, c.checkoutUrl, 1366, 768, join(SALIDA, "checkout-1366.png"));
    await llenarYPagar(page);
    await page.screenshot({ path: join(SALIDA, "pagado-1366.png"), fullPage: true });
    anota(3, "Checkout 390/1366 y pago 4242", "VERDE", `capturas en ${SALIDA}`);
  } catch (e) {
    anota(3, "Checkout 390/1366 y pago 4242", "ROJO", (e as Error).message.split("\n")[0]);
    anota(4, "Webhook: pago y solicitud «paid»", "NO CORRIDO"); anota(5, "Reembolso", "NO CORRIDO");
    writeFileSync(join(SALIDA, "reporte.md"), reporte("ROJO", extra)); await browser.close(); return 1;
  }
  await browser.close();

  // 4. Webhook
  const estado = await esperarPagado(c.paymentId);
  if (!estado.ok || estado.paymentStatus !== "paid") {
    anota(4, "Webhook: pago y solicitud «paid»", "ROJO", `tras ${ESPERA_WEBHOOK_MS / 1000} s: ${JSON.stringify(estado)} (¿el webhook de modo pruebas apunta al sitio y STRIPE_WEBHOOK_SECRET es el de prueba?)`);
    // Intento de reembolso de todos modos NO procede: sin webhook no hay paymentIntent guardado. El PO reembolsa desde Stripe (modo pruebas).
    anota(5, "Reembolso", "NO CORRIDO", "sin paymentIntent guardado; reembolsar desde el panel de Stripe (modo pruebas)");
    writeFileSync(join(SALIDA, "reporte.md"), reporte("ROJO", extra)); return 1;
  }
  extra.paymentIntent = estado.paymentIntent ?? "";
  anota(4, "Webhook: pago y solicitud «paid»", "VERDE", `pago ${estado.paymentStatus}, solicitud ${estado.requestStatus}`);

  // 5. Reembolso
  const re = await api<Reembolso>({ action: "reembolsar", paymentId: c.paymentId });
  if (!re.json.ok) { anota(5, "Reembolso", "ROJO", `HTTP ${re.status} ${JSON.stringify(re.json)}`); writeFileSync(join(SALIDA, "reporte.md"), reporte("ROJO", extra)); return 1; }
  const fin = (await api<Estado>({ action: "estado", paymentId: c.paymentId })).json;
  const refunded = fin.ok && fin.paymentStatus === "refunded";
  extra.reembolso = re.json.refundId;
  anota(5, "Reembolso", refunded ? "VERDE" : "ROJO", `refund ${re.json.refundId}; pago ${fin.ok ? fin.paymentStatus : fin.code}`);
  writeFileSync(join(SALIDA, "reporte.md"), reporte(refunded ? "VERDE" : "ROJO", extra));
  return refunded ? 0 : 1;
}

async function verificarVivo(extra: Record<string, string>): Promise<number> {
  extra.paymentId = PAGO_VIVO; extra.modo = "live";
  if (!/^pay_[a-z0-9]+$/i.test(PAGO_VIVO)) { anota(4, "Webhook real: pago y solicitud «paid»", "ROJO", "falta --pago pay_…"); writeFileSync(join(SALIDA, "reporte.md"), reporte("ROJO", extra)); return 1; }
  const estado = await esperarPagado(PAGO_VIVO);
  if (!estado.ok || estado.paymentStatus !== "paid" || estado.modo !== "live") {
    anota(4, "Webhook real: pago y solicitud «paid»", "ROJO", `${JSON.stringify(estado)} (¿el webhook real apunta al sitio y STRIPE_WEBHOOK_SECRET es el real?)`);
    anota(5, "Reembolso", "NO CORRIDO"); writeFileSync(join(SALIDA, "reporte.md"), reporte("ROJO", extra)); return 1;
  }
  anota(4, "Webhook real: pago y solicitud «paid»", "VERDE", `pago ${estado.paymentStatus}, solicitud ${estado.requestStatus}`);
  const re = await api<Reembolso>({ action: "reembolsar", paymentId: PAGO_VIVO });
  if (!re.json.ok) { anota(5, "Reembolso", "ROJO", `HTTP ${re.status} ${JSON.stringify(re.json)}`); writeFileSync(join(SALIDA, "reporte.md"), reporte("ROJO", extra)); return 1; }
  const fin = (await api<Estado>({ action: "estado", paymentId: PAGO_VIVO })).json;
  const refunded = fin.ok && fin.paymentStatus === "refunded";
  extra.reembolso = re.json.refundId;
  anota(5, "Reembolso", refunded ? "VERDE" : "ROJO", `refund ${re.json.refundId}; pago ${fin.ok ? fin.paymentStatus : fin.code}`);
  writeFileSync(join(SALIDA, "reporte.md"), reporte(refunded ? "VERDE (real)" : "ROJO", extra));
  return refunded ? 0 : 1;
}

main().then((code) => process.exit(code)).catch((e) => { console.error(e); process.exit(1); });
