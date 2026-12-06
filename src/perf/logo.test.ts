import { describe, it, expect } from 'vitest';
import { readFileSync, statSync } from 'node:fs';

describe('REQ-1563: logo del encabezado ligero (gate A)', () => {
  it('REQ-1563: el logo animado servido pesa menos de 250 KB', () => {
    expect(statSync('public/brand/logo-animado-128.webp').size).toBeLessThan(250 * 1024);
  });
  // REQ-11060 reemplaza la parte del WebP: ahora es video de ≤ 40 KB (ver src/perf/lib/logo.test.ts).
  it('REQ-1563: Logo.tsx no precarga el GIF de 6.4 MB', () => {
    const src = readFileSync('src/components/layout/Logo.tsx', 'utf8');
    expect(src).toContain('LOGO_VIDEO');
    expect(src).not.toContain('/logo-travel.gif');
    expect(src).not.toMatch(/\bpriority\b/);
  });
  it('REQ-1563: la pantalla de error tampoco descarga el GIF de 6.4 MB', () => {
    expect(readFileSync('src/app/global-error.tsx', 'utf8')).not.toContain('/logo-travel.gif');
  });
});

describe('REQ-1564: el logo del pie de página no se descarga en la carga inicial', () => {
  it('REQ-1564: SiteFooter carga su logo animado con loading="lazy" y alto reservado (sin brinco)', () => {
    const src = readFileSync('src/components/home/v2/SiteFooter.tsx', 'utf8');
    const tag = src.match(/<img src="\/brand\/logo-animado-tp-oscuro\.gif"[^>]*\/>/)?.[0] ?? '';
    expect(tag).toMatch(/loading="lazy"/);
    expect(tag).toMatch(/height=\{96\}/);
  });
});

describe('REQ-1564: íconos de redes del pie de página fuera de la carga inicial', () => {
  it('REQ-1564: SiteFooter carga los íconos de redes con loading="lazy"', () => {
    const tag = readFileSync('src/components/home/v2/SiteFooter.tsx', 'utf8').match(/<img src=\{`\/brand\/social\/[^>]*\/>/)?.[0] ?? '';
    expect(tag).toMatch(/loading="lazy"/);
    expect(tag).toMatch(/decoding="async"/);
  });
});
