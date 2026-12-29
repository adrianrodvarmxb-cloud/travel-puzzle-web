/**
 * REQ-12343: capturas del PR para el OK visual de Adri, ya que las direcciones de prueba públicas están apagadas (REQ-12236).
 * Toma a 390 y 1366 px las rutas de tests/smoke/capturas.json y las guarda con la evidencia del humo. No decide si el
 * PR pasa. «/ruta#id» baja a esa sección. Cada PR cambia la lista por las páginas que toca.
 * Uso: npx tsx src/scripts/capturas.ts <url-base> <carpeta>
 */
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

async function main() {
  const [base, dir] = process.argv.slice(2);
  if (!base || !dir) throw new Error("Uso: capturas.ts <url-base> <carpeta>");
  mkdirSync(dir, { recursive: true });
  const rutas: string[] = JSON.parse(readFileSync("tests/smoke/capturas.json", "utf8"));
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  for (const width of [390, 1366]) {
    const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 900 }, deviceScaleFactor: 2, locale: "es-MX" });
    for (const ruta of rutas) {
      const [path, id] = ruta.split("#");
      const nombre = `${ruta.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "inicio"}-${width}.jpg`;
      try {
        const r = await page.goto(new URL(path, base).href, { waitUntil: "load", timeout: 60_000 });
        // Las imágenes de abajo cargan al bajar: sin este recorrido saldrían vacías en la captura completa.
        await page.evaluate(async () => {
          for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise((ok) => setTimeout(ok, 150)); }
          scrollTo(0, 0);
        });
        if (id) await page.locator(`#${id}`).scrollIntoViewIfNeeded({ timeout: 10_000 });
        await page.waitForTimeout(5_000); // la portada muestra su animación de carga
        await page.screenshot({ path: join(dir, nombre), type: "jpeg", quality: 80, fullPage: !id });
        console.log(`captura ${nombre} (HTTP ${r?.status()})`);
      } catch (e) {
        console.log(`::warning::sin captura de ${ruta} a ${width}: ${(e as Error).message.split("\n")[0]}`);
      }
    }
    await page.close();
  }
  await browser.close();
}

main().catch((e) => { console.error(e); process.exit(1); });
