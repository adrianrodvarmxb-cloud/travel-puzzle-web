import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// Se reemplaza solo el I/O (sesión, FREETOUR, pasarela, D1, avisos); la ruta y compensateUnrecorded son las reales.
const cancelBooking = vi.fn(async () => ({ refNumber: 'TP1' }));
const avisarPO = vi.fn(async () => ({ canales: ['whatsapp'], omitidos: [], errores: [] }));
const startPayment = vi.fn(async () => 'https://pago');
const booking = { refNumber: 'TP1', eventId: 77, status: 'confirmed', canBeCanceled: 1, canBeEdited: 1, createdAt: '2026-12-18' };

vi.mock('@/accounts/booking-session', () => ({ sessionIdentity: async () => ({ ok: true, email: 'ana@example.com' }) }));
vi.mock('@/freetour/lib/hosts', () => ({ resolveFreetourConfig: () => ({ apiVersion: '2.0' }) }));
vi.mock('@/freetour/api', () => ({ createFreetourApi: () => ({ get: async () => ({ data: [] }) }) }));
vi.mock('@/booking/gateway-client', () => ({ createGatewayClient: () => ({ cancelBooking }) }));
vi.mock('@/booking/repository', () => ({ createBookingRepo: () => ({ save: async () => { throw new Error('D1 DB is overloaded'); } }) }));
vi.mock('@/lib/prisma', () => ({ getPrisma: () => ({}) }));
vi.mock('@/notifications/aviso-po', () => ({ avisarPO, canalesAvisoPODesdeEntorno: () => ({}) }));
vi.mock('@/notifications/resend', () => ({ sendEmail: async () => {} }));
vi.mock('@/booking/payment', () => ({ startPayment }));
vi.mock('@/booking/service', async (orig) => {
  const real = await orig<typeof import('@/booking/service')>();
  return {
    ...real,
    placeBooking: async () => ({ booking, price: 300, fullPrice: 300, isPaid: true }),
    // El guardado real (con sus reintentos) contra el repo que falla, sin esperar entre intentos.
    recordBooking: (input: Parameters<typeof real.recordBooking>[0], deps: Parameters<typeof real.recordBooking>[1]) => real.recordBooking(input, { ...deps, sleep: async () => {} }),
  };
});

const body = { eventId: 77, adults: 2, children: 0, price: 300, customer: { email: 'ana@example.com', firstName: 'Ana', lastName: 'Pérez' } };

describe('REQ-11535: la ruta de FREETOUR nunca dice «confirmada» sin registro en D1', () => {
  beforeEach(() => { cancelBooking.mockClear(); avisarPO.mockClear(); startPayment.mockClear(); });

  it('REQ-11535: tour de pago con D1 caída: 503, sin checkout, reserva anulada y aviso al PO', async () => {
    const { POST } = await import('./route');
    const res = await POST(new NextRequest('https://travelpuzzle.com.mx/api/freetour/booking', { method: 'POST', body: JSON.stringify(body) }));
    const json = await res.json();
    expect(res.status).toBe(503);
    expect(json).toMatchObject({ error: 'record_failed' });
    expect(json.success).toBeUndefined();
    expect(json.message).toMatch(/no se te cobró nada/);
    expect(startPayment).not.toHaveBeenCalled();
    expect(cancelBooking).toHaveBeenCalledWith({ refNumber: 'TP1', eventId: 77, adults: 2, children: 0 });
    expect(avisarPO).toHaveBeenCalledTimes(1);
  });
});
