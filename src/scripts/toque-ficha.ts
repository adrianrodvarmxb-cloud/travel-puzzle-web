/**
 * REQ-10933: mide con navegador real (390 px) que los controles de la ficha tengan área de toque ≥ 44 px y
 * foco visible con teclado. Sale con código 1 si alguno no cumple.
 * Uso: npx tsx src/scripts/toque-ficha.ts <url-de-una-ficha>
 */
import { chromium } from "playwright";

async function main() {
  const url = process.argv[2];
  if (!url) {
    console.error("Uso: toque-ficha.ts <url-de-una-ficha>");
    process.exit(2);
  }
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || undefined,
    args: process.env.HTTPS_PROXY ? [`--proxy-server=${process.env.HTTPS_PROXY}`] : [],
  });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await page.goto(url, { waitUntil: "load", timeout: 90_000 });
  await page.waitForTimeout(1500);
  const small = await page.$$eval("[data-bloque] a, [data-bloque] button, [data-bloque] summary", (els) =>
    els.flatMap((e) => {
      const r = e.getBoundingClientRect();
      // Las ligas dentro de un párrafo están exentas (WCAG 2.5.8).
      if (!r.width || getComputedStyle(e).display === "inline" || (r.width >= 44 && r.height >= 44)) return [];
      return [`${e.closest<HTMLElement>("[data-bloque]")?.dataset.bloque} ${e.tagName} ${Math.round(r.width)}x${Math.round(r.height)} ${(e.textContent ?? "").trim().slice(0, 40)}`];
    }),
  );
  const noFocus = new Set<string>();
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press("Tab");
    const bad = await page.evaluate(() => {
      const e = document.activeElement as HTMLElement | null;
      if (!e?.closest("[data-bloque]")) return null;
      const s = getComputedStyle(e);
      return s.outlineStyle === "none" && s.boxShadow === "none" ? `${e.tagName} ${(e.textContent ?? "").trim().slice(0, 40)}` : null;
    });
    if (bad) noFocus.add(bad);
  }
  await browser.close();
  for (const x of small) console.log(`CHICO ${x}`);
  for (const x of noFocus) console.log(`SIN FOCO ${x}`);
  console.log(`${small.length} controles < 44 px, ${noFocus.size} sin foco visible`);
  process.exit(small.length || noFocus.size ? 1 : 0);
}

main();
