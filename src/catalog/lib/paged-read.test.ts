import { describe, it, expect } from 'vitest';
import { readPaged, CATALOG_PAGE_SIZE } from './paged-read';

const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `t${String(i).padStart(5, '0')}`, v: i }));

function fakeDb(all: { id: string; v: number }[]) {
  const calls: { after: string; limit: number }[] = [];
  const fetchPage = async (after: string, limit: number) => {
    calls.push({ after, limit });
    return all.filter((r) => r.id > after).sort((a, b) => (a.id < b.id ? -1 : 1)).slice(0, limit);
  };
  return { calls, fetchPage };
}

describe('REQ-11399: índice del catálogo leído de D1 por páginas', () => {
  it('REQ-11399: trae todas las filas en páginas por llave, en orden y sin repetir', async () => {
    const all = rows(2503);
    const db = fakeDb(all);
    const out = await readPaged(db.fetchPage, (rs) => rs.map((r) => r.v), 1000);
    expect(out).toEqual(all.map((r) => r.v));
    expect(db.calls).toEqual([
      { after: '', limit: 1000 },
      { after: 't00999', limit: 1000 },
      { after: 't01999', limit: 1000 },
    ]);
  });

  it('REQ-11399: convierte cada página al llegar (nunca recibe más filas que el tamaño de página)', async () => {
    const sizes: number[] = [];
    const db = fakeDb(rows(2000));
    await readPaged(db.fetchPage, (rs) => { sizes.push(rs.length); return rs; }, 1000);
    expect(Math.max(...sizes)).toBeLessThanOrEqual(1000);
    // exactamente múltiplo: una consulta extra vacía para saber que terminó
    expect(db.calls.length).toBe(3);
  });

  it('REQ-11399: catálogo vacío = una consulta y lista vacía', async () => {
    const db = fakeDb([]);
    expect(await readPaged(db.fetchPage, (rs) => rs)).toEqual([]);
    expect(db.calls.length).toBe(1);
  });

  it('REQ-11399: si la base devuelve la misma página (orden roto), corta en vez de ciclar', async () => {
    let n = 0;
    const same = async () => { n++; return rows(10); };
    const out = await readPaged(same, (rs) => rs, 10);
    expect(n).toBe(2);
    expect(out.length).toBe(10);
  });

  it('REQ-11399: páginas de 1,000 filas por defecto', () => {
    expect(CATALOG_PAGE_SIZE).toBe(1000);
  });
});
