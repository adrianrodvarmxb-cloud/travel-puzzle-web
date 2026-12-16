import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { CART_LANGS, cartCopy } from '@/cart/lib/copy';

// REQ-11043 (auditoría 4-12, H43), parte de copy: el botón de /arma-tu-viaje sin pieza dice «Ver experiencias».
// REQ-11428: el texto vive ahora en `src/cart/lib/copy.ts` (6 idiomas); la página lo lee de ahí.
describe('REQ-11043: /arma-tu-viaje dice «Ver experiencias»', () => {
  it('REQ-11043: sin «Ver tours» y con «Ver experiencias»', () => {
    const s = readFileSync('src/app/arma-tu-viaje/page.tsx', 'utf8');
    expect(cartCopy('es').seeExperiences).toBe('Ver experiencias');
    expect(s).toContain('t.seeExperiences');
    expect(s).not.toMatch(/>\s*Ver tours\s*</);
    for (const lang of CART_LANGS) expect(cartCopy(lang).seeExperiences).not.toMatch(/\btours?\b/i);
  });
});
