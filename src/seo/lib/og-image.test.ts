import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { toMetadata } from '@/destinations/metadata';
import { OG_IMAGES, SITE_META } from './meta';

const meta = { title: 'Qué hacer en Cusco', description: 'd', canonical: 'https://travelpuzzle.com.mx/destinos/pe/cusco', index: true } as Parameters<typeof toMetadata>[0];
const imgs = (m: { openGraph?: unknown }) => (m.openGraph as { images?: { url: string }[] } | undefined)?.images;

describe('REQ-11014: og:image en todas las páginas (el openGraph de página pisaba el del layout)', () => {
  it('REQ-11014: país/ciudad/hub sin foto propia llevan la imagen del sitio', () => {
    expect(imgs(toMetadata(meta))?.[0]?.url).toBe(SITE_META.image);
    expect(imgs(toMetadata(meta, null))?.[0]?.url).toBe(SITE_META.image);
  });

  it('REQ-11014: con foto propia https se usa esa', () => {
    expect(imgs(toMetadata(meta, 'https://img.example/x.jpg'))?.[0]?.url).toBe('https://img.example/x.jpg');
  });

  it('REQ-11014: inicio, /tours y los metadatos por idioma repiten OG_IMAGES', () => {
    expect(OG_IMAGES[0]).toMatchObject({ url: SITE_META.image, width: 1200, height: 630 });
    for (const f of ['src/app/tours/page.tsx', 'src/i18n/metadata.ts']) // el inicio hereda las de i18n
      expect(readFileSync(f, 'utf8'), f).toContain('OG_IMAGES');
  });
});
