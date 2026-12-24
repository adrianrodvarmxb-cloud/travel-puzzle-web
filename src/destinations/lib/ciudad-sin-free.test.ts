import { describe, it, expect } from 'vitest';
import { hubCopy } from './hub-copy';
import { cityFreeIntro } from './pieza-libre-copy';
import { cityIntro } from '@/taxonomy/lib/copy';

const guided = (n: number) => Array.from({ length: n }, () => ({ guiaEnPersona: true })) as never[];

describe('REQ-11015: ciudad sin free tours sin conteos en 0 y con título «Qué hacer en {ciudad}» (gate 4 del PO)', () => {
  it('REQ-11015: title firmado por el PO para ciudades sin free tours, en es y en', () => {
    expect(hubCopy('es').cityToursTitle('El Calafate')).toBe('Qué hacer en El Calafate: tours y excursiones | Travel Puzzle');
    expect(hubCopy('en').cityToursTitle('El Calafate')).toBe('Things to do in El Calafate: tours and excursions | Travel Puzzle');
  });

  it('REQ-11015: description e intros omiten el conteo que vale 0', () => {
    const es = hubCopy('es'), en = hubCopy('en');
    const textos = [
      es.cityDescription(0, 54, 'El Calafate', 'Argentina'), en.cityDescription(0, 54, 'El Calafate', 'Argentina'),
      es.cityFreeIntro('El Calafate', 0, 54), en.cityFreeIntro('El Calafate', 0, 54),
      cityFreeIntro('El Calafate', 0, 54), cityIntro('El Calafate', 0, guided(54)),
      es.cityDescription(12, 0, 'Lima', 'Perú'), cityFreeIntro('Lima', 12, 0), cityIntro('Lima', 12, guided(0)),
    ];
    for (const t of textos) expect(t, t).not.toMatch(/(^|\s)0\s/);
    expect(es.cityDescription(0, 54, 'El Calafate', 'Argentina')).toBe('Compara 54 tours en El Calafate, Argentina, con el precio en pesos a la vista. Reserva en línea o con Mila, asistente con IA, por WhatsApp.');
    expect(cityFreeIntro('El Calafate', 0, 54)).toBe('54 tours con guías locales en El Calafate.');
  });

  it('REQ-11015 REQ-11758: con ambos conteos, lo que tiene costo va primero', () => {
    expect(hubCopy('es').cityDescription(3, 5, 'Cusco', 'Perú')).toBe('Compara 5 tours y 3 free tours en Cusco, Perú, con el precio en pesos a la vista. Reserva en línea o con Mila, asistente con IA, por WhatsApp.');
    expect(cityFreeIntro('Cusco', 3, 5)).toBe('3 en Pieza libre y 5 tours con guías locales en Cusco.');
  });
});
