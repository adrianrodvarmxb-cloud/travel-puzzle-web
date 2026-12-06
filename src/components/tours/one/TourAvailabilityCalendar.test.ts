import { describe, it, expect, vi } from 'vitest';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';

// Solo el contexto de Next y el idioma; el componente y sus hooks son los reales.
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: () => {} }) }));
vi.mock('@/lib/language-context', () => ({ useLanguage: () => ({ language: 'es', t: (k: string, d?: string) => d ?? k }) }));

describe('REQ-11007: el calendario no lee la hora al pintar (INC-001)', () => {
  it('REQ-11007: pintar en el servidor no llama a Date.now()', async () => {
    const { TourAvailabilityCalendar } = await import('./TourAvailabilityCalendar');
    const spy = vi.spyOn(Date, 'now');
    const events = [{ id: 1, tourId: 7, language: 'es', date: '2030-01-10 10:00:00', utcDate: '2030-01-10T16:00:00Z' }];
    const html = renderToString(createElement(TourAvailabilityCalendar, { events, tourId: '7' } as never));
    expect(html.length).toBeGreaterThan(0);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
