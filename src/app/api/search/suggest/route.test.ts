import { describe, it, expect, vi } from 'vitest';
import { NextRequest } from 'next/server';

// Solo se reemplaza el acceso a la base; la ruta y su respuesta son las reales.
vi.mock('@/search/suggest-deps', () => ({ pickLanguage: () => 'es', suggestDeps: () => ({}) }));
vi.mock('@/search/suggest', async (orig) => ({ ...(await orig<typeof import('@/search/suggest')>()), suggestFor: async () => ({ q: 'cus', corrected: false, correctedLabel: null, items: [] }) }));

describe('REQ-11016: sugerencias del buscador con caché de navegador', () => {
  it('REQ-11016: una respuesta buena lleva cache-control público de 60 s', async () => {
    process.env.SEARCH_SUGGEST_ENABLED = 'true';
    const { GET } = await import('./route');
    const res = await GET(new NextRequest('https://travelpuzzle.com.mx/api/search/suggest?q=cus'));
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('public, max-age=60, stale-while-revalidate=600');
  });
});
