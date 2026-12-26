import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const f = (p: string) => readFileSync(p, 'utf8');
/** Líneas de import estático (`import … from '…'`), sin comentarios: lo que viaja en el chunk del layout. */
const importsEstaticos = (p: string) => f(p).split('\n').filter((l) => /^\s*import\s/.test(l) && !/^\s*import\s+type\s/.test(l)).join('\n');

// REQ-11395: el TBT del inicio en celular subió de 61–140 ms (12-12 00:45 UTC) a 193–276 ms (18:15 UTC). El chunk del
// layout (todas las páginas) pasó de 8.4 a 20.9 KB: el aviso de cookies traía los tres textos completos de la política
// (cookies.ts) y la analítica traía los pilares del blog (ga.ts → related → pillars) y el cargador de gtag, aunque GA
// solo corre tras «Aceptar». Todo eso se evaluaba en la tarea larga de hidratación.
describe('REQ-11395: el layout no evalúa al arrancar lo que solo hace falta después', () => {
  it('REQ-11395: el aviso de cookies no importa cookies.ts (los textos de la política) ni los textos del aviso', () => {
    const imp = importsEstaticos('src/components/legal/CookiesBanner.tsx');
    expect(imp).not.toMatch(/legal\/lib\/cookies["']/);
    expect(imp).not.toMatch(/legal\/lib\/cookies-banner["']/);
    expect(imp).toMatch(/legal\/lib\/cookies-estado["']/);
  });
  it('REQ-11395: la vista del aviso (textos y botones) se baja aparte, solo cuando el aviso se va a ver', () => {
    const src = f('src/components/legal/CookiesBanner.tsx');
    expect(src).toMatch(/dynamic\(\s*\(\)\s*=>\s*import\(['"]\.\/CookiesAviso['"]\)/);
    expect(importsEstaticos('src/components/legal/CookiesAviso.tsx')).toMatch(/legal\/lib\/cookies-banner["']/);
  });
  it('REQ-11395: cookies.ts conserva su API (mismos textos, claves y reglas que lee /cookies y las pruebas de REQ-10788)', async () => {
    const c = await import('@/legal/lib/cookies');
    const b = await import('@/legal/lib/cookies-banner');
    const e = await import('@/legal/lib/cookies-estado');
    expect(c.BANNER_COOKIES).toBe(b.BANNER_COOKIES);
    expect(c.BANNER_COOKIES_CONSENTIMIENTO).toBe(b.BANNER_COOKIES_CONSENTIMIENTO);
    expect(c.textoBanner('en')).toEqual(b.textoBanner('en'));
    expect(c.textoBannerConsentimiento('fr')).toEqual(b.textoBannerConsentimiento('fr'));
    expect(c.CLAVE_ENTENDIDO).toBe('tp_cookies_entendido');
    expect(e.CLAVE_ENTENDIDO).toBe(c.CLAVE_ENTENDIDO);
    expect(e.bannerVisible({ encendido: true, entendido: null })).toBe(true);
    expect(c.bannerVisible({ encendido: true, entendido: '2026-12-12' })).toBe(false);
  });
  it('REQ-11395: la analítica no importa al arrancar el cargador de gtag ni ga.ts (pilares del blog)', () => {
    const imp = importsEstaticos('src/components/analitica/Analitica.tsx');
    expect(imp).not.toMatch(/analitica\/ga-cliente["']/);
    expect(imp).not.toMatch(/analitica\/lib\/ga["']/);
    expect(imp).toMatch(/analitica\/lib\/decision["']/);
  });
  it('REQ-11313 + REQ-11395: gtag se pide solo dentro del efecto que corre con el consentimiento ya dado (activa)', () => {
    const src = f('src/components/analitica/Analitica.tsx');
    const i = src.indexOf("import('@/analitica/ga-cliente')");
    expect(i).toBeGreaterThan(-1);
    const efecto = src.lastIndexOf('if (!activa) return;', i);
    expect(efecto).toBeGreaterThan(-1);
    expect(src.slice(efecto, i)).not.toMatch(/useEffect/);
  });
  it('REQ-11395: la decisión de cargar GA es la misma regla de ga.ts (solo producción y solo «aceptadas»)', async () => {
    const d = await import('@/analitica/lib/decision');
    const g = await import('@/analitica/lib/ga');
    expect(g.debeCargarGa).toBe(d.debeCargarGa);
    expect(g.HOSTS_PRODUCCION).toBe(d.HOSTS_PRODUCCION);
    expect(d.debeCargarGa({ host: 'travelpuzzle.com.mx', consentimiento: null })).toBe(false);
    expect(d.debeCargarGa({ host: 'travelpuzzle.com.mx', consentimiento: 'necesarias' })).toBe(false);
    expect(d.debeCargarGa({ host: 'pr-1.workers.dev', consentimiento: 'aceptadas' })).toBe(false);
    expect(d.debeCargarGa({ host: 'WWW.travelpuzzle.com.mx', consentimiento: 'aceptadas' })).toBe(true);
  });
});
