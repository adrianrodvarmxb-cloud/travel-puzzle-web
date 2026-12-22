// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/lib/language-context', () => ({ useLanguage: () => ({ language: 'es', t: (k: string, d?: string) => d ?? k }) }));
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(() => { push.mockClear(); document.body.innerHTML = ''; });

const ev = (id: number, language: string, hora: string) => ({ id, tourId: 7, language, date: `2030-01-10 ${hora}:00`, utcDate: `2030-01-10T${hora}:00` });
async function pinta(events: unknown[]) {
  const { TourAvailabilityCalendar } = await import('./TourAvailabilityCalendar');
  const el = document.body.appendChild(document.createElement('div'));
  await act(async () => createRoot(el).render(createElement(TourAvailabilityCalendar, { events, tourId: 'cl1' } as never)));
  return el;
}
const toca = (b: Element | null | undefined) => act(async () => { (b as HTMLElement).click(); });

describe('REQ-11788: el calendario lleva un botón «Lo quiero»', () => {
  it('REQ-11788: elegir la hora no navega; sin hora, «Lo quiero» avisa; con hora, lleva a la reserva', async () => {
    const el = await pinta([ev(1, 'en', '09:40'), ev(2, 'es', '14:00')]);
    const reservar = el.querySelector('[data-reservar-horario]');
    expect(reservar?.textContent).toBe('Lo quiero');
    await toca(reservar);
    expect(push).not.toHaveBeenCalled();
    expect(el.querySelector('[role=alert]')?.textContent).toBe('Elige un horario para continuar.');
    const hora = el.querySelectorAll('[aria-pressed]')[1];
    await toca(hora);
    expect(push).not.toHaveBeenCalled();
    expect(hora.getAttribute('aria-pressed')).toBe('true');
    expect(el.querySelector('[role=alert]')?.textContent).toBe('');
    await toca(reservar);
    expect(push.mock.calls[0][0]).toMatch(/^\/events\/2\?language=es&date=2030-01-10&time=.*&tour=cl1$/);
  });
  it('REQ-11788: con un solo horario ya va elegido y «Lo quiero» continúa directo', async () => {
    const el = await pinta([ev(5, 'es', '10:00')]);
    await toca(el.querySelector('[data-reservar-horario]'));
    expect(push.mock.calls[0][0]).toContain('/events/5?');
  });
});
