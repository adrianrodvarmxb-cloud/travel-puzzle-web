/**
 * REQ-10934: recorre la compra en el preview a 390 y 1366 px y guarda una captura por paso. No decide si el PR pasa;
 * el paso que no se encuentre sale como aviso. Uso: npx tsx src/scripts/recorrido.ts <url-base> <carpeta>
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { RECORRIDOS } from "../booking/lib/recorrido";

async function main() {
  const [base, dir] = process.argv.slice(2);
  if (!base || !dir) throw new Error("Uso: recorrido.ts <url-base> <carpeta>");
  mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  for (const width of [390, 1366]) {
    for (const { nombre, inicio, pasos } of RECORRIDOS) {
      const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 900 }, locale: "es-MX" });
      const foto = (n: number) => page.screenshot({ path: join(dir, `${nombre}-${n}-${width}.jpg`), type: "jpeg", quality: 80, fullPage: true });
      let n = 0;
      try {
        await page.goto(new URL(inicio, base).href, { waitUntil: "load", timeout: 60_000 });
        for (const paso of pasos) {
          const enlace = page.locator(paso).first();
          await enlace.waitFor({ timeout: 30_000 });
          await foto(n++);
          const href = await enlace.getAttribute("href");
          await page.goto(new URL(href!, page.url()).href, { waitUntil: "load", timeout: 60_000 });
        }
        await page.waitForTimeout(3_000);
        await foto(n);
        console.log(`recorrido ${nombre} a ${width}: ${pasos.length} pasos completos`);
      } catch (e) {
        await foto(n).catch(() => {});
        console.log(`::warning::recorrido ${nombre} a ${width} se detuvo en el paso ${n + 1}: ${(e as Error).message.split("\n")[0]}`);
      }
      await page.close();
    }
  }
  await browser.close();
}

main().catch((e) => { console.error(e); process.exit(1); });
