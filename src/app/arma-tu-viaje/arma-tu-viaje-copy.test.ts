import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// REQ-11043 (auditoría 4-12, H43), parte de copy: el botón de /arma-tu-viaje sin pieza dice «Ver experiencias».
describe('REQ-11043: /arma-tu-viaje dice «Ver experiencias»', () => {
  it('REQ-11043: sin «Ver tours» y con «Ver experiencias»', () => {
    const s = readFileSync('src/app/arma-tu-viaje/page.tsx', 'utf8');
    expect(s).toContain('Ver experiencias');
    expect(s).not.toMatch(/>\s*Ver tours\s*</);
  });
});
