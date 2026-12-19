import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const f = (p: string) => readFileSync(p, 'utf8');
/** Líneas de código sin los comentarios de línea (lo comentado queda oculto de forma reversible). */
const code = (p: string) => f(p).split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');

// REQ-11308: LCP móvil ≤ 2.5 s en / y /en. En la simulación de Lighthouse (Lantern) todo lo que se pide junto con la
// foto del carrusel le quita ancho de banda; aquí se fija que lo que no se ve al abrir no se pida al inicio.
describe('REQ-11308: menos peticiones compitiendo con la foto LCP del inicio', () => {
  it('REQ-11308: el ícono de la burbuja de WhatsApp carga en lazy (React ya no lo precarga junto a la foto del carrusel)', () => {
    const img = f('src/components/home/v2/WhatsAppBubble.tsx').match(/<img src="\/brand\/social\/whatsapp\.png"[^>]*\/>/)?.[0] ?? '';
    expect(img).not.toBe('');
    expect(img).toMatch(/\{\.\.\.imgLoading\(false\)\}|loading="lazy"/);
  });
  it('REQ-11308: Poppins ya no declara (ni precarga) el peso 300, que ningún estilo del sitio usa', () => {
    expect(code('src/app/layout.tsx')).not.toMatch(/poppins-latin-300-normal/);
    for (const w of ['400', '500', '600', '700']) expect(code('src/app/layout.tsx')).toContain(`poppins-latin-${w}-normal`);
  });
  it('REQ-11308: ninguna hoja de estilos ni componente del sitio pide Poppins 300 (font-light / --tp-weight-light)', () => {
    const css = f('src/app/globals.css') + f('src/styles/design-system/typography.css');
    expect(css).not.toMatch(/font-weight:\s*var\(--tp-weight-light\)/);
    expect(css).not.toMatch(/font-weight:\s*300/);
    const tsx = (readdirSync('src', { recursive: true }) as string[]).filter((p) => p.endsWith('.tsx'));
    for (const p of tsx) expect(f(join('src', p)), p).not.toMatch(/\bfont-(thin|light)\b|fontWeight:\s*['"]?300/);
    // REQ-11603: el peso 200 (font-extralight) sí se carga (Urbanist), solo para el logotipo de marca «TRAVEL» y, desde REQ-11604, la parte ligera del titular del hero.
    for (const p of tsx.filter((x) => !x.endsWith('PlatformTextLogo.tsx') && !x.endsWith('HeroSearch.tsx'))) expect(f(join('src', p)), p).not.toMatch(/\bfont-extralight\b/);
  });
});

// REQ-11308: el pie (componente de cliente, en todas las páginas) mandaba al navegador los 39 KB de /terminos solo para
// sacar el RNT y el número de Profeco con una expresión regular. La vista del cliente usa ahora los datos ya extraídos.
describe('REQ-11308: el JS del navegador no carga el texto completo de /terminos', () => {
  it('REQ-11308: la vista de credenciales para el cliente no importa terminos.ts', () => {
    const v = f('src/legal/lib/credenciales-vista.ts');
    expect(v).not.toMatch(/from ["']\.\/terminos["']|legal\/lib\/terminos/);
  });
  it('REQ-11308: los datos vigentes son exactamente los que se leen hoy de /terminos (si el texto cambia, esta prueba avisa)', async () => {
    const { credenciales } = await import('@/legal/lib/credenciales');
    const { CREDENCIALES_VIGENTES } = await import('@/legal/lib/credenciales-vista');
    expect(CREDENCIALES_VIGENTES).toEqual(credenciales());
  });
  it('REQ-11308: los componentes de cliente y la ficha toman la vista sin el texto de /terminos', () => {
    for (const p of ['src/components/legal/CredencialesAgencia.tsx', 'src/components/trips/TripRequestForm.tsx', 'src/ficha/lib/guarantees.ts']) {
      expect(f(p), p).toMatch(/legal\/lib\/credenciales-vista/);
      expect(f(p), p).not.toMatch(/legal\/lib\/credenciales["']/);
    }
  });
  it('REQ-11308: credenciales.ts conserva su API (misma vista y mismo texto de una línea)', async () => {
    const m = await import('@/legal/lib/credenciales');
    const v = await import('@/legal/lib/credenciales-vista');
    expect(m.credencialesView('es')).toEqual(v.credencialesView('es'));
    expect(m.credencialesTexto('en')).toBe(v.credencialesTexto('en'));
  });
});
