import { describe, it, expect } from 'vitest';
import { reservasApiPorSolicitud } from './estado-admin';

describe('reservasApiPorSolicitud (lectura de D1)', () => {
  it('REQ-11329: parte los ids en trozos y una falla de D1 deja el panel sin la línea', async () => {
    const binds: number[] = [];
    const db = {
      prepare: () => ({
        bind: (...v: unknown[]) => ({
          all: async <T,>() => {
            binds.push(v.length);
            return { results: (v[0] === 'r0' ? [{ requestId: 'r0', provider: 'tangol', status: 'CONFIRMED', supplierReference: 'OX2517', delivery: null, createdAt: '2026-12-12' }] : []) as T[] };
          },
        }),
      }),
    };
    const ids = Array.from({ length: 200 }, (_, i) => `r${i}`);
    const m = await reservasApiPorSolicitud(db, ids);
    expect(binds.every((n) => n <= 100)).toBe(true);
    expect(binds.reduce((a, b) => a + b, 0)).toBe(200);
    expect(m.get('r0')).toMatchObject({ proveedor: 'Tangol', numero: 'OX2517' });
    const roto = { prepare: () => { throw new Error('no such table'); } };
    expect((await reservasApiPorSolicitud(roto as never, ['x'])).size).toBe(0);
  });
});
