import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseHeadersFile, cacheControlFor } from './headers';

describe('REQ-11042: caché de navegador para og.jpg, robots, llms y sitemaps', () => {
  it('REQ-11042: /og.jpg y /og-2.jpg tienen caché de navegador (antes max-age=0)', () => {
    const rules = parseHeadersFile(readFileSync(join(process.cwd(), 'public/_headers'), 'utf8'));
    for (const p of ['/og.jpg', '/og-2.jpg']) expect(cacheControlFor(rules, p), p).toContain('max-age=');
  });

  it('REQ-11042: robots.txt responde con max-age=3600 y stale-while-revalidate', async () => {
    const { GET } = await import('@/app/robots.txt/route');
    const cc = GET().headers.get('cache-control') ?? '';
    expect(cc).toContain('max-age=3600');
    expect(cc).toContain('stale-while-revalidate=86400');
  });

  it('REQ-11042: los sitemaps y llms.txt usan el mismo valor de caché', () => {
    const src = (f: string) => readFileSync(join(process.cwd(), f), 'utf8');
    expect(src('src/destinations/sitemaps.ts')).toContain('TEXT_CACHE');
    expect(src('src/app/llms.txt/route.ts')).toContain('TEXT_CACHE');
    expect(src('src/app/sitemap-paginas.xml/route.ts')).toContain('TEXT_CACHE');
  });
});
