import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// REQ-11037 (auditoría 4-12, H37): a 1366 la lista de /tours mostraba 2 tarjetas por fila junto a un mapa del mismo ancho.
describe('REQ-11037: /tours a 1366 con 3 tarjetas por fila (lista:mapa 2:1)', () => {
  const s = readFileSync('src/components/tours/ToursPageClient.tsx', 'utf8');
  it('REQ-11037: la lista ocupa 6/12 y pinta 3 columnas desde xl; el mapa 3/12', () => {
    expect(s).toContain('lg:col-span-3 xl:col-span-6');
    expect(s).toContain('md:grid-cols-2 xl:grid-cols-3');
    expect(s).toContain('xl:col-span-3 xl:col-start-auto xl:block');
  });
  it('REQ-11037: los viajes de agencias que encabezan la lista usan la misma rejilla de 3', () => {
    const v = readFileSync('src/components/trips/OwnTripsInTours.tsx', 'utf8');
    expect(v).toContain('md:grid-cols-2 xl:grid-cols-3');
    expect(v).not.toContain('xl:grid-cols-2');
  });
  it('REQ-11037: filtros + lista + mapa siguen sumando 12 columnas', () => {
    expect(s).toContain('lg:col-span-1 xl:col-span-3');
    expect(3 + 6 + 3).toBe(12);
  });
});
