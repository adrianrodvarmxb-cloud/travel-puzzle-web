import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const f = (p: string) => readFileSync(p, 'utf8');

describe('REQ-1563: las fotos grandes usan srcset + sizes (el celular baja un tamaño menor)', () => {
  it('REQ-1563: hero del home', () => {
    const s = f('src/components/home/v2/HeroSearch.tsx');
    expect(s).toMatch(/srcSet=\{transformedSrcSet\(s\.image, \[480, 828, 1200, 1600\]\)\}/);
    expect(s).toMatch(/sizes="100vw"/);
  });
  it('REQ-1563: tarjeta de experiencia', () => {
    const s = f('src/components/tours/ExperienceCard.tsx');
    expect(s).toMatch(/srcSet=\{transformedSrcSet\(card\.image, \[320, 480, 640\]\)\}/);
    expect(s).toMatch(/sizes="\(max-width: 640px\) 92vw, \(max-width: 1024px\) 46vw, 320px"/);
  });
  it('REQ-1563: galería del viaje y ficha del tour', () => {
    expect(f('src/components/trips/TripGallery.tsx')).toMatch(/srcSet=\{transformedSrcSet\(im\.url, /);
    expect(f('src/components/tours/one/TourHeroSection.tsx')).toMatch(/srcSet=\{transformedSrcSet\(main, HERO_WIDTHS \/\* REQ-1560 \*\/\)\}/);
  });

  it("REQ-1560: la foto principal ofrece 750 y 828 para el celular (sin brincar de 640 a 960)", async () => {
    const { HERO_WIDTHS, transformedSrcSet } = await import("@/perf/lib/image");
    expect(HERO_WIDTHS).toEqual([640, 750, 828, 960, 1200]);
    const set = transformedSrcSet("/home/hero/singapur.webp", HERO_WIDTHS, true) ?? "";
    expect(set).toMatch(/ 750w/);
    expect(set).toMatch(/ 828w/);
    for (const f of ["src/components/ficha/blocks/GaleriaBlock.tsx", "src/components/trips/TripGallery.tsx"]) {
      const { readFileSync } = await import("node:fs");
      expect(readFileSync(f, "utf8")).toMatch(/HERO_WIDTHS \/\* REQ-1560 \*\//);
    }
  });
});
