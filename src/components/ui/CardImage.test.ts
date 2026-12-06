import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { CardImage } from './CardImage';

const CARDS = [
  'src/components/destinations/DestinationTourCard.tsx', 'src/components/destinations/hub/ContinentTabs.tsx', 'src/components/destinations/hub/TopDestinations.tsx',
  'src/components/ficha/blocks/OtrasExperienciasBlock.tsx', 'src/components/home/v2/FeaturedTours.tsx', 'src/components/home/v2/PopularDestinations.tsx',
  'src/components/tours/TourCard.tsx', 'src/components/trips/OwnTripCard.tsx',
];

describe('REQ-11013: CardImage común en las 8 tarjetas con foto', () => {
  it('REQ-11013: pinta srcset 320/480/640, sizes, width/height y lazy', () => {
    const html = renderToString(createElement(CardImage, { src: '/home/destinos/paris.webp', alt: 'París' }));
    for (const w of [320, 480, 640]) expect(html).toContain(`${w}w`);
    expect(html).toMatch(/sizes="[^"]+"/);
    expect(html).toContain('width="640"');
    expect(html).toContain('height="480"');
    expect(html).toContain('loading="lazy"');
  });
  it('REQ-11013: arriba del pliegue va eager con prioridad alta', () => {
    expect(renderToString(createElement(CardImage, { src: '/a.jpg', alt: '', priority: true }))).toMatch(/loading="eager"/);
  });
  it('REQ-11013: ninguna de las 8 tarjetas conserva un <img> propio', () => {
    for (const f of CARDS) {
      const s = readFileSync(f, 'utf8');
      expect(s, f).toContain('<CardImage');
      expect(s, f).not.toMatch(/<img\b/);
    }
  });
});
