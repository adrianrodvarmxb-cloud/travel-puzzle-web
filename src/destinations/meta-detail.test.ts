import { describe, expect, it, vi } from 'vitest';
import { metaDetailFor } from './meta-detail';

vi.mock('@/actions/tours', () => ({ fetchTourById: vi.fn() }));
vi.mock('@/lib/db/tour-transformer', () => ({
  transformDBTourToUITour: (row: { brief?: string; meetingPoint?: { title?: string } }) => ({ brief: row.brief ?? null, meetingPoint: row.meetingPoint ?? null }),
}));

describe('REQ-11032: datos de la fila para la description de la ficha', () => {
  it('REQ-11032: devuelve proveedor, resumen y punto de encuentro de la fila', async () => {
    const fetchTour = vi.fn().mockResolvedValue({ providerId: 'tangol', brief: 'Visita las pirámides.', meetingPoint: { title: 'Hotel en el centro' } });
    await expect(metaDetailFor('t1', 'es', { fetchTour })).resolves.toEqual({ providerId: 'tangol', brief: 'Visita las pirámides.', meetingPoint: { title: 'Hotel en el centro' } });
    expect(fetchTour).toHaveBeenCalledWith('t1', 'es');
  });
  it('REQ-11032: si la lectura falla o no hay fila, null (la description sale como antes)', async () => {
    await expect(metaDetailFor('t1', 'es', { fetchTour: vi.fn().mockRejectedValue(new Error('D1')) })).resolves.toBeNull();
    await expect(metaDetailFor('t1', 'es', { fetchTour: vi.fn().mockResolvedValue(null) })).resolves.toBeNull();
  });
});
