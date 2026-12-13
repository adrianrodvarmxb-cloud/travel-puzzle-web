import { describe, it, expect } from 'vitest';
import { estadoReservaApi, ultimaPorSolicitud } from './estado-admin';

describe('estadoReservaApi (panel de solicitudes)', () => {
  it('REQ-11329: sin fila no pinta nada', () => {
    expect(estadoReservaApi(null)).toBeNull();
  });
  it('REQ-11329: Tangol confirmada muestra el número de Tangol y que es real', () => {
    const v = estadoReservaApi({ provider: 'tangol', status: 'CONFIRMED', supplierReference: 'OX2517', delivery: '{"modoTest":false}' });
    expect(v).toEqual({ proveedor: 'Tangol', texto: 'Confirmada', tono: 'ok', numero: 'OX2517', prueba: false, cancelable: true });
  });
  it('REQ-11329: reserva en ModoTest se marca como prueba', () => {
    expect(estadoReservaApi({ provider: 'tangol', status: 'CONFIRMED', supplierReference: 'OX1', delivery: '{"modoTest":true}' })?.prueba).toBe(true);
  });
  it('REQ-11329: revisión, rechazo, cobro fallido y en curso tienen texto claro y tono', () => {
    expect(estadoReservaApi({ provider: 'tangol', status: 'PENDING_REVIEW', supplierReference: null, delivery: null })).toMatchObject({ tono: 'alerta', numero: null, prueba: false });
    expect(estadoReservaApi({ provider: 'tangol', status: 'REJECTED', supplierReference: null, delivery: null })?.tono).toBe('neutro');
    expect(estadoReservaApi({ provider: 'tangol', status: 'CONFIRM_FAILED', supplierReference: 'OX9', delivery: null })).toMatchObject({ tono: 'alerta', numero: 'OX9' });
    expect(estadoReservaApi({ provider: 'tangol', status: 'RESERVING', supplierReference: null, delivery: null })?.tono).toBe('espera');
  });
  it('REQ-11329: Big Bus (OCTO) usa su nombre y sus estados', () => {
    expect(estadoReservaApi({ provider: 'bigbus-octo', status: 'ON_HOLD', supplierReference: null, delivery: null })).toMatchObject({ proveedor: 'Big Bus', tono: 'espera' });
    expect(estadoReservaApi({ provider: 'bigbus-octo', status: 'CANCELLED', supplierReference: 'BB1', delivery: null })).toMatchObject({ tono: 'neutro', numero: 'BB1' });
  });
  it('REQ-11329: estado desconocido o delivery roto no tumban el panel', () => {
    expect(estadoReservaApi({ provider: 'otro', status: 'RARO', supplierReference: null, delivery: '{roto' })).toEqual({ proveedor: 'otro', texto: 'RARO', tono: 'neutro', numero: null, prueba: false, cancelable: false });
  });
  it('REQ-11329: se queda la reserva más reciente de cada solicitud', () => {
    const m = ultimaPorSolicitud([
      { requestId: 'a', provider: 'tangol', status: 'REJECTED', supplierReference: null, delivery: null, createdAt: '2026-12-12 01:00:00' },
      { requestId: 'a', provider: 'tangol', status: 'CONFIRMED', supplierReference: 'OX2', delivery: null, createdAt: '2026-12-12 02:00:00' },
      { requestId: 'b', provider: 'tangol', status: 'RESERVING', supplierReference: null, delivery: null, createdAt: '2026-12-12 00:00:00' },
    ]);
    expect(m.get('a')?.status).toBe('CONFIRMED');
    expect(m.get('b')?.status).toBe('RESERVING');
  });
});
