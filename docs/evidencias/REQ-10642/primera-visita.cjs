// Primera visita desde el correo: sin cookie ni localStorage, navegador en inglés (en-US).
const { chromium } = require('playwright');
const base = process.argv[2]; const out = process.argv[3];
(async () => {
  const b = await chromium.launch(); let fallas = 0;
  for (const w of [390, 1366]) {
    const ctx = await b.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 }, deviceScaleFactor: 2, locale: 'en-US' });
    const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    const r = await pg.goto(base + '/reserva/req300pruebaActiva0001', { waitUntil: 'load', timeout: 120000 });
    await pg.waitForTimeout(2500);
    const nb = pg.getByRole('button', { name: /Necessary only|Solo necesarias/ }); if (await nb.count()) { await nb.first().click(); await pg.waitForTimeout(500); }
    const html = await pg.content();
    if (r.status() !== 200 || /Application error/.test(html) || errs.length) fallas++;
    console.log(`${w} primera-visita-en status=${r.status()} body-en=${/Your spot is booked/.test(html)} nav-en=${/Destinations|Experiences/.test(html)} pageerror=${JSON.stringify(errs)}`);
    await pg.screenshot({ path: `${out}/REQ-300-primera-visita-en-${w}.png`, fullPage: true });
    await ctx.close();
  }
  await b.close(); process.exit(fallas ? 1 : 0);
})();
