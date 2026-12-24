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
