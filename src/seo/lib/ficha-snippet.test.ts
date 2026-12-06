import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fichaDescription } from './titles';

describe('REQ-11032: description de ficha con duración y precio (el title ≤ 60 espera decisión del PO)', () => {
  it('REQ-11032: la description suma duración y precio cuando existen, para todos los proveedores', () => {
    expect(fichaDescription('Tour en El Calafate con un guía local.', { duration: '8 h', price: 'Desde US$ 95' }, 'es')).toBe('Tour en El Calafate con un guía local. Duración: 8 h. Desde US$ 95.');
    expect(fichaDescription('Tour in Cusco with a local guide.', { duration: '3 h', price: null }, 'en')).toBe('Tour in Cusco with a local guide. Duration: 3 h.');
    expect(fichaDescription('Free tour en Lima con un guía local.', { duration: null, price: null }, 'es')).toBe('Free tour en Lima con un guía local.');
  });

  it('REQ-11032: la ficha usa fichaDescription', () => {
    const src = readFileSync('src/destinations/lib/page-model.ts', 'utf8');
    expect(src).toContain('fichaDescription(');
  });
});
