// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { readFileSync } from 'node:fs';
import { SearchDropdown } from '@/components/forms/SearchDropdown';
import { GalleryViewer } from '@/components/trips/TripGallery';
import { FiltersSheet } from '@/components/tours/filters/FiltersSheet';
import { PriceSlider } from '@/components/tours/filters/PriceSlider';
import { DurationSlider } from '@/components/tours/filters/DurationSlider';
import { Dropdown } from '@/components/ui/Dropdown';
import { AddToTripForm } from '@/components/ficha/panel/AddToTripForm';
import { ProviderDateCalendar } from '@/components/tours/one/ProviderDateCalendar';
import { ariaCopy } from '@/i18n/lib/aria-copy';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(() => { document.body.innerHTML = ''; });

async function pinta(node: React.ReactNode) {
  const el = document.body.appendChild(document.createElement('div'));
  const root = createRoot(el);
  await act(async () => root.render(node));
  return { el, root };
}
const tecla = (t: Element | Document, key: string, shiftKey = false) =>
  act(async () => { t.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true })); });

describe('REQ-12352: el país se elige con teclado', () => {
  it('REQ-12352: es un combobox; flecha abajo y Enter eligen, Escape cierra', async () => {
    const onSelect = vi.fn();
    const paises = [{ name: 'Argentina' }, { name: 'Brasil' }];
    const { el } = await pinta(createElement(SearchDropdown<{ name: string }>, { id: 'pais', onSelect, dataPromise: async () => paises, renderItem: (p) => p.name, getItemLabel: (p) => p.name }));
    const campo = el.querySelector('input')!;
    await act(async () => { campo.focus(); });
    expect(campo.getAttribute('role')).toBe('combobox');
    expect(campo.id).toBe('pais');
    expect(el.querySelectorAll('[role=option]')).toHaveLength(2);
    await tecla(campo, 'ArrowDown');
    await tecla(campo, 'ArrowDown');
    expect(campo.getAttribute('aria-activedescendant')).toBe(el.querySelectorAll('[role=option]')[1].id);
    await tecla(campo, 'Enter');
    expect(onSelect).toHaveBeenCalledWith(paises[1]);
    expect(campo.getAttribute('aria-expanded')).toBe('false');
    await tecla(campo, 'ArrowDown');
    await tecla(campo, 'Escape');
    expect(el.querySelector('[role=listbox]')).toBeNull();
  });
});

const fotos = [{ url: 'https://img.example.com/1.jpg', alt: '' }, { url: 'https://img.example.com/2.jpg', alt: '' }];
async function conBoton(hijo: (close: () => void) => React.ReactNode) {
  const antes = document.body.appendChild(document.createElement('button'));
  antes.focus();
  const onClose = vi.fn();
  const { el, root } = await pinta(hijo(onClose));
  return { antes, onClose, el, root };
}

describe('REQ-12353: la galería no suelta el foco', () => {
  it('REQ-12353: el foco entra, Tab da la vuelta, Escape cierra y regresa a la foto', async () => {
    const { antes, onClose, el, root } = await conBoton((close) => createElement(GalleryViewer, { images: fotos, title: 'Tour', start: 0, onClose: close }));
    const botones = [...el.querySelectorAll('button')];
    expect(document.activeElement).toBe(botones[0]);
    await tecla(botones[0], 'Tab', true);
    expect(document.activeElement).toBe(botones[botones.length - 1]);
    await tecla(botones[botones.length - 1], 'Tab');
    expect(document.activeElement).toBe(botones[0]);
    await tecla(document, 'Escape');
    expect(onClose).toHaveBeenCalled();
    await act(async () => root.unmount());
    expect(document.activeElement).toBe(antes);
  });
});

describe('REQ-12354: el panel de filtros en celular', () => {
  const sheet = (open: boolean) => (close: () => void) => createElement(FiltersSheet, { open, onClose: close, onClear: () => {}, count: 1, lang: 'es', children: createElement('input') });
  it('REQ-12354: abierto, el foco entra y Escape lo cierra; cerrado, no toca el foco', async () => {
    const a = await conBoton(sheet(true));
    expect(a.el.contains(document.activeElement)).toBe(true);
    await tecla(document, 'Escape');
    expect(a.onClose).toHaveBeenCalled();
    document.body.innerHTML = '';
    const c = await conBoton(sheet(false));
    expect(document.activeElement).toBe(c.antes);
    await tecla(document, 'Escape');
    expect(c.onClose).not.toHaveBeenCalled();
  });
});

describe('REQ-12355: la barra fija no tapa el foco', () => {
  it('REQ-12355: con barra en pantalla se reserva espacio abajo al mover el foco', () => {
    expect(readFileSync('src/app/globals.css', 'utf8')).toMatch(/html:has\(\[data-barra-celular\]\)[^{]*\{\s*scroll-padding-bottom: 7rem/);
  });
});

describe('REQ-12356: los deslizadores dicen qué son y cuánto marcan', () => {
  it('REQ-12356: nombre en el idioma del sitio y valor legible', async () => {
    const { el } = await pinta(createElement('div', null,
      createElement(PriceSlider, { onChange: () => {}, lang: 'es' }),
      createElement(DurationSlider, { min: 60, max: null, lang: 'fr', onChange: () => {} })));
    const r = [...el.querySelectorAll('input[type=range]')];
    expect(r.map((i) => i.getAttribute('aria-label'))).toEqual(['mínimo', 'máximo', 'minimum', 'maximum']);
    expect(r[2].getAttribute('aria-valuetext')).toBe('1 h');
    expect(r.every((i) => i.getAttribute('aria-valuetext'))).toBe(true);
  });
});

describe('REQ-12357: el número de resultados se anuncia', () => {
  it('REQ-12357: el contador de /tours es una región de estado', () => {
    expect(readFileSync('src/components/tours/ToursHeader.tsx', 'utf8')).toMatch(/<p role="status"[^>]*>\{t\('tours\.eyebrow'/);
  });
});

describe('REQ-12358: el menú de idioma', () => {
  it('REQ-12358: dice si está abierto y Escape lo cierra devolviendo el foco', async () => {
    const { el } = await pinta(createElement(Dropdown, { buttonContent: 'ES', children: createElement('button', null, 'English') }));
    const boton = el.querySelector('button')!;
    expect(boton.getAttribute('aria-expanded')).toBe('false');
    await act(async () => { boton.click(); });
    expect(boton.getAttribute('aria-expanded')).toBe('true');
    const opcion = [...el.querySelectorAll('button')][1];
    opcion.focus();
    await tecla(opcion, 'Escape');
    expect(el.querySelectorAll('button')).toHaveLength(1);
    expect(document.activeElement).toBe(boton);
  });
});

describe('REQ-12359: «Agregar a mi viaje» no pierde el foco', () => {
  it('REQ-12359: al abrir va a la fecha y al cancelar regresa al botón', async () => {
    const { el } = await pinta(createElement(AddToTripForm, { view: { label: 'Agregar a mi viaje', ref: 'x', quote: false, note: null } as never, locator: { lang: 'es' } as never }));
    await act(async () => { el.querySelector('button')!.click(); });
    expect((document.activeElement as HTMLInputElement).type).toBe('date');
    await act(async () => { [...el.querySelectorAll<HTMLButtonElement>('form button[type=button]')].at(-1)!.click(); });
    expect(document.activeElement?.textContent).toBe('Agregar a mi viaje');
  });
});

describe('REQ-12360: el calendario se entiende sin verlo', () => {
  it('REQ-12360: cada día dice día de la semana, mes y si no hay salida; el mes se anuncia', async () => {
    const view = { start: 0, weekdays: ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'], copy: { title: 't', prev: 'p', next: 'n', note: '', closed: 'sin salida' },
      months: [{ label: 'enero 2027', cells: [{ date: '2027-01-04', day: 4, bookable: false }] }] };
    const { el } = await pinta(createElement(ProviderDateCalendar, { view: view as never }));
    expect(el.querySelector('[data-ofrecido]')?.textContent).toBe('lun 4 enero 2027, sin salida');
    expect(el.querySelector('[aria-live=polite]')?.textContent).toBe('enero 2027');
  });
});

describe('REQ-12361: nombres en el idioma del sitio', () => {
  it('REQ-12361: menú, carrusel y paginación en los 6 idiomas', () => {
    expect(ariaCopy('de')).toEqual({ destinos: 'Reiseziele', anterior: 'zurück', siguiente: 'weiter', paginacion: 'Seitennavigation', sinResultados: 'Keine Ergebnisse' });
    expect(readFileSync('src/components/forms/SearchDropdown.tsx', 'utf8')).not.toContain('No results found');
    for (const l of ['es', 'en', 'pt', 'de', 'fr', 'it']) expect(Object.values(ariaCopy(l)).every(Boolean)).toBe(true);
    for (const f of ['src/components/layout/Navbar.tsx', 'src/components/home/v2/SiteFooter.tsx']) {
      expect(readFileSync(f, 'utf8')).toContain('destinos: ariaCopy(language).destinos');
    }
    expect(readFileSync('src/components/tours/CardRail.tsx', 'utf8')).toContain('${a.anterior}');
  });
});

describe('REQ-12352 REQ-12353: teclado con listas cortas y paneles encimados', () => {
  const lee = (f: string) => readFileSync(f, 'utf8');
  it('REQ-12352: Enter nunca toma un lugar que ya no existe en la lista', () => {
    expect(lee('src/components/forms/SearchDropdown.tsx')).toContain('active >= 0 && active < n ? active : 0');
  });
  it('REQ-12353: solo el panel de arriba atiende el teclado, sin contar lo oculto', () => {
    const hook = lee('src/lib/use-modal-focus.ts');
    expect(hook).toContain('abiertos.at(-1) !== el');
    expect(hook).toContain('getClientRects().length > 0');
    expect(lee('src/components/ui/Dropdown.tsx')).toContain('e.stopPropagation()');
  });
});
