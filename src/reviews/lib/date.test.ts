import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { reviewMonth } from './date';

describe('REQ-11025: mes de la reseña igual en servidor y navegador (INC-001)', () => {
  it('REQ-11025: una reseña del 1 de marzo 00:30 UTC es «marzo» aunque el navegador esté en CDMX (UTC-6)', () => {
    expect(reviewMonth('2026-03-01T00:30:00.000Z', 'es')).toBe('marzo de 2026');
    expect(reviewMonth('2026-03-01T00:30:00.000Z', 'en')).toBe('March 2026');
    expect(reviewMonth(new Date('2026-12-31T23:59:00Z'), 'xx')).toBe('December 2026');
  });

  it('REQ-11025: las dos tarjetas de reseñas usan el formateo común', () => {
    for (const f of ['src/components/home/v2/HomeReviews.tsx', 'src/components/reviews/ReviewCard.tsx']) {
      const src = readFileSync(f, 'utf8');
      expect(src, f).toContain('reviewMonth(');
      expect(src, f).not.toContain('toLocaleDateString');
    }
  });
});
