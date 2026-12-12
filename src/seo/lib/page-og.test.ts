import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { pageOpenGraph, OG_IMAGES, SITE_META } from './meta';

// REQ-11280: como en Valor Proyectos (REQ-100: «canónica igual en og:url y canonical»), cada página indexable comparte
// su propia vista previa: og:url = canonical, og:title y og:description de la página y og:locale del idioma.
describe('REQ-11280: Open Graph propio por página', () => {
  it('REQ-11280: og:url es el canonical, con título y descripción de la página', () => {
    const og = pageOpenGraph({ title: 'Nosotros', description: 'Conoce Travel Puzzle.', url: '/nosotros' });
    expect(og).toMatchObject({ type: 'website', siteName: SITE_META.name, url: '/nosotros', title: 'Nosotros · Travel Puzzle', description: 'Conoce Travel Puzzle.', locale: 'es_MX' });
    expect(og.images).toEqual(OG_IMAGES);
  });

  it('REQ-11280: no repite la marca si el título ya la lleva', () => {
    expect(pageOpenGraph({ title: 'Travel Puzzle · Blog', description: 'd', url: '/blog' }).title).toBe('Travel Puzzle · Blog');
  });

  it('REQ-11280: og:locale sigue el idioma de la página', () => {
    expect(pageOpenGraph({ title: 'Blog', description: 'd', url: 'https://travelpuzzle.com.mx/en/blog', lang: 'en' }).locale).toBe('en_US');
  });

  const PAGES: [string, string][] = [
    ['src/app/nosotros/page.tsx', "'/nosotros'"],
    ['src/app/contacto/page.tsx', "'/contacto'"],
    ['src/app/asesores/page.tsx', "'/asesores'"],
    ['src/app/ayuda/page.tsx', 'HELP_PATH'],
    ['src/app/terminos/page.tsx', 'LEGAL_PATHS.terms'],
    ['src/app/privacidad/page.tsx', 'LEGAL_PATHS.privacy'],
    ['src/app/blog/page.tsx', 'canonical'],
    ['src/app/blog/[pilar]/page.tsx', 'canonical'],
  ];
  it.each(PAGES)('REQ-11280: %s arma su openGraph con pageOpenGraph y su canonical (antes heredaba el del inicio)', (file, url) => {
    const src = readFileSync(file, 'utf8');
    const call = src.match(/pageOpenGraph\(\{[^)]*\}\)/)?.[0] ?? '';
    expect(call, `${file} sin pageOpenGraph`).not.toBe('');
    expect(call, `${file}: og:url distinto del canonical`).toContain(`url: ${url}`);
  });
});
