import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// Se reemplaza solo el I/O (sesión, FREETOUR, pasarela, D1, avisos); la ruta y compensateUnrecorded son las reales.
const cancelBooking = vi.fn(async () => ({ refNumber: 'TP1' }));
const avisarPO = vi.fn(async () => ({ canales: ['whatsapp'], omitidos: [], errores: [] }));
const startPayment = vi.fn(async () => 'https://pago');
const save = vi.fn(async (_r?: unknown): Promise<unknown> => { throw new Error('D1 DB is overloaded'); });
const markPayment = vi.fn(async () => ({}));
const createFreetourApi = vi.fn((_: unknown) => ({ get: async () => ({ data: [] }) }));
const booking = { refNumber: 'TP1', eventId: 77, status: 'confirmed', canBeCanceled: 1, canBeEdited: 1, createdAt: '2026-12-18' };

vi.mock('@/accounts/booking-session', () => ({ sessionIdentity: async () => ({ ok: true, email: 'ana@example.com' }) }));
vi.mock('@/freetour/lib/hosts', () => ({ resolveFreetourConfig: () => ({ apiVersion: '2.0' }) }));
vi.mock('@/freetour/api', () => ({ createFreetourApi: (d: unknown) => createFreetourApi(d) }));
vi.mock('@/cache/kv-binding', async (orig) => ({ ...(await orig<object>()), cacheKvText: () => ({ get: async () => null, put: async () => {} }) }));
vi.mock('@/marketing/booking-consent', () => ({ recordBookingConsent: async () => {} }));
vi.mock('@/marketing/deps', () => ({ marketingRepo: () => ({}) }));
vi.mock('@/booking/gateway-client', () => ({ createGatewayClient: () => ({ cancelBooking }) }));
vi.mock('@/booking/repository', () => ({ createBookingRepo: () => ({ save, markPayment }) }));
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

describe('REQ-11543: si no se puede abrir el cobro, la reserva del proveedor no queda colgada', () => {
  beforeEach(() => {
    cancelBooking.mockClear(); avisarPO.mockClear(); markPayment.mockClear();
    save.mockImplementation(async (r?: unknown) => r);
    startPayment.mockImplementation(async () => { throw new Error('SITE_URL debe ser https para cobrar'); });
  });

  it('REQ-11543: startPayment falla: 503 sin «success», anula con el proveedor, marca cancelada y avisa al PO', async () => {
    const { POST } = await import('./route');
    const res = await POST(new NextRequest('https://travelpuzzle.com.mx/api/freetour/booking', { method: 'POST', body: JSON.stringify(body) }));
    const json = await res.json();
    expect(res.status).toBe(503);
    expect(json).toMatchObject({ error: 'payment_start_failed' });
    expect(json.success).toBeUndefined();
    expect(json.message).toMatch(/no se te cobró nada/);
    expect(cancelBooking).toHaveBeenCalledWith({ refNumber: 'TP1', eventId: 77, adults: 2, children: 0 });
    expect(markPayment).toHaveBeenCalledWith('TP1', 'canceled', expect.any(Date));
    expect(avisarPO).toHaveBeenCalledTimes(1);
  });
});

describe('REQ-11544: la reserva reutiliza el token de FREETOUR compartido (sin un /login por reserva)', () => {
  it('REQ-11544: la ruta crea la API de FREETOUR con el almacén de token de KV', async () => {
    createFreetourApi.mockClear();
    const { POST } = await import('./route');
    await POST(new NextRequest('https://travelpuzzle.com.mx/api/freetour/booking', { method: 'POST', body: JSON.stringify(body) }));
    expect(createFreetourApi).toHaveBeenCalledWith(expect.objectContaining({ tokenStore: expect.objectContaining({ get: expect.any(Function), put: expect.any(Function) }) }));
  });
});
