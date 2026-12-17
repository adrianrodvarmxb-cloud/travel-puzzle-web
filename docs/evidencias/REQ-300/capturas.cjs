const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:3000';
const out = process.argv[3] || '/tmp/req300/cap';
const pages = [
  ['reserva-activa', '/reserva/req300pruebaActiva0001'],
  ['reserva-cancelada', '/reserva/req300pruebaCancelada01'],
  ['reserva-modificar', '/reserva/req300pruebaActiva0001/modificar'],
  ['evento', '/events/880001'],
];
(async () => {
  const b = await chromium.launch();
  let fallas = 0;
  for (const w of [390, 1366]) {
    const ctx = await b.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 }, deviceScaleFactor: 2, locale: 'es-MX' });
    for (const [n, p] of pages) {
      const pg = await ctx.newPage(); const errs = [];
      pg.on('pageerror', e => errs.push(e.message));
      const r = await pg.goto(base + p, { waitUntil: "load", timeout: 120000 });
      await pg.waitForTimeout(1500); const nb = pg.getByRole('button', { name: /Solo necesarias|Solo las necesarias|Necessary only/ }); if (await nb.count()) { await nb.first().click(); await pg.waitForTimeout(500); }
      const html = await pg.content();
      const headers = await pg.locator('header').count();
      const bad = /Application error/.test(html);
      if (r.status() !== 200 || bad || errs.length) fallas++;
      console.log(`${w} ${n} status=${r.status()} headers=${headers} appError=${bad} pageerror=${JSON.stringify(errs)}`);
      await pg.screenshot({ path: `${out}/REQ-300-${n}-${w}.png`, fullPage: true });
      await pg.close();
    }
    await ctx.close();
  }
  await b.close();
  process.exit(fallas ? 1 : 0);
})();
