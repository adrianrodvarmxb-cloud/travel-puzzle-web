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
import { chromium, type Page } from "playwright";
import { hayElegirDivisa, modoDeSesion, muestraDiezPesos } from "../payments/lib/prueba-cobro";

type Paso = { n: number; nombre: string; estado: "VERDE" | "ROJO" | "NO CORRIDO" | "DETENIDO"; detalle: string; hora: string };

const arg = (k: string, def: string) => { const i = process.argv.indexOf(`--${k}`); return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : def; };
const URL_BASE = arg("url", "https://travelpuzzle.com.mx").replace(/\/+$/, "");
const CODE = arg("code", "IWP-PE-T01-029");
const SALIDA = arg("salida", "tmp/prueba-cobro");
const TOKEN = process.env.PRUEBA_COBRO_TOKEN ?? "";
const TARJETA_PRUEBA = "4242424242424242"; // tarjeta de prueba de Stripe: solo funciona con llaves de prueba
const ESPERA_WEBHOOK_MS = 120_000;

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

async function textoDe(page: Page): Promise<string> {
  return (await page.evaluate(() => document.body.innerText).catch(() => "")) ?? "";
}

async function esperarPesos(page: Page, ms: number): Promise<boolean> {
  const fin = Date.now() + ms;
  while (Date.now() < fin) {
    if (muestraDiezPesos(await textoDe(page))) return true;
    await page.waitForTimeout(500);
  }
  return muestraDiezPesos(await textoDe(page));
}

async function asegurarPesos(page: Page): Promise<void> {
  if (await esperarPesos(page, 10_000)) return;
  if (hayElegirDivisa(await textoDe(page))) {
    const opciones = [page.getByRole("radio", { name: /MXN|MX\$|peso/i }), page.getByRole("button", { name: /MXN|MX\$|peso/i }), page.getByText(/MXN|MX\$/)];
    for (const o of opciones) {
      if (await o.count().catch(() => 0)) { await o.first().click({ timeout: 10_000 }).catch(() => undefined); if (await esperarPesos(page, 10_000)) return; }
    }
  }
  // Diagnóstico para el artifact: texto visible y nombres accesibles de botones y radios (sin datos de tarjeta).
  const diag = await page.evaluate(() => {
    const nombres = Array.from(document.querySelectorAll("button, [role=radio], [role=tab], [role=button], input[type=radio], label"))
      .map((e) => `${e.tagName.toLowerCase()}[${e.getAttribute("role") ?? ""}] ${(e.getAttribute("aria-label") ?? "")} | ${(e as HTMLElement).innerText ?? ""}`.replace(/\s+/g, " ").trim())
      .filter((t) => t.length > 3).slice(0, 80);
    const marcos = Array.from(document.querySelectorAll("iframe")).map((f) => f.getAttribute("name") ?? f.getAttribute("title") ?? "iframe");
    return { texto: document.body.innerText.slice(0, 4000), nombres, marcos };
  }).catch((e) => ({ error: String(e) }));
  writeFileSync(join(SALIDA, "checkout-diagnostico.json"), JSON.stringify(diag, null, 2));
  const visible = (await textoDe(page)).replace(/\s+/g, " ").match(/[A-Z]{0,3}\$?\s?\d+[.,]\d{2}\s?[A-Z$]{0,3}/g)?.slice(0, 3).join(" · ") ?? "sin montos";
  throw new Error(`El Checkout no muestra $10.00 MXN (muestra: ${visible})`);
}

async function llenarYPagar(page: Page): Promise<void> {
  // Stripe Checkout alojado: campos con id estables (cardNumber, cardExpiry, cardCvc, billingName) y botón de envío.
  await asegurarPesos(page);
  const email = page.locator("#email");
  if (await email.count()) { const v = await email.inputValue().catch(() => ""); if (!v) await email.fill("info@travelpuzzle.com.mx"); }
  await page.locator("#cardNumber").fill(TARJETA_PRUEBA);
  await page.locator("#cardExpiry").fill("12 / 34");
  await page.locator("#cardCvc").fill("123");
  const name = page.locator("#billingName");
  if (await name.count()) await name.fill("Prueba TP Automática");
  const country = page.locator("#billingCountry");
  if (await country.count()) await country.selectOption("MX").catch(() => undefined);
  const postal = page.locator("#billingPostalCode");
  if (await postal.count()) await postal.fill("06600").catch(() => undefined);
  await page.locator("button.SubmitButton, button[type='submit']").first().click();
  // Éxito = redirección a la success_url del sitio (?pago=recibido) o pantalla de confirmación de Stripe.
  await page.waitForURL((u) => u.toString().includes("pago=recibido") || u.toString().includes("/success"), { timeout: 90_000 });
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

main().then((code) => process.exit(code)).catch((e) => { console.error(e); process.exit(1); });
