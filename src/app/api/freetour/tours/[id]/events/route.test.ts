import { describe, it, expect, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POLICY } from '@/cache/edge';

// Solo se reemplaza la llamada a FREETOUR; la ruta y la caché compartida son las reales.
const fetchEventsByTourId = vi.fn(async (id: string) => ({ data: [{ id: 1, tourId: Number(id), language: 'es', date: '2027-01-10 10:00' }] }));
vi.mock('@/lib/api/freetour-client', () => ({ freeTourClient: { fetchEventsByTourId: (id: string) => fetchEventsByTourId(id) } }));

const pedir = async (id: string) => {
  const { GET } = await import('./route');
  return GET(new NextRequest(`https://travelpuzzle.com.mx/api/freetour/tours/${id}/events`), { params: Promise.resolve({ id }) });
};

describe('REQ-11531: disponibilidad de proveedores con caché corta ante un pico de tráfico', () => {
  it('REQ-11531: dos visitantes de la misma ficha en el mismo minuto hacen una sola llamada a FREETOUR', async () => {
    fetchEventsByTourId.mockClear();
    expect((await pedir('4101')).status).toBe(200);
    expect((await pedir('4101')).status).toBe(200);
    expect(fetchEventsByTourId).toHaveBeenCalledTimes(1);
  });

  it('REQ-11531: un error de FREETOUR no se guarda: el siguiente visitante vuelve a intentar', async () => {
    fetchEventsByTourId.mockClear();
    fetchEventsByTourId.mockRejectedValueOnce(new Error('FREETOUR 503'));
    expect((await pedir('4202')).status).toBeGreaterThanOrEqual(500);
    expect((await pedir('4202')).status).toBe(200);
    expect(fetchEventsByTourId).toHaveBeenCalledTimes(2);
  });

  it('REQ-11531: la disponibilidad se guarda 1 minuto como máximo', () => {
    expect(POLICY.disponibilidad.ttlSec).toBeLessThanOrEqual(60);
  });
});
