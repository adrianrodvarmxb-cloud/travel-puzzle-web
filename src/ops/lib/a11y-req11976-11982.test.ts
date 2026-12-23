import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const f = (p: string) => readFileSync(p, 'utf8');
const navbar = () => f('src/components/layout/Navbar.tsx');

describe('accesibilidad, auditoría 23-12', () => {
  it('REQ-11976: el buscador del inicio muestra el foco', () => {
    expect(f('src/components/home/v2/HeroSearch.tsx')).toContain('focus-within:ring-4');
  });
  it('REQ-11977: hay «Saltar al contenido» y cada paso de Reservar recibe el foco', () => {
    expect(navbar()).toContain('href="#contenido"');
    expect(navbar()).toContain('<span id="contenido" tabIndex={-1} />');
    expect(f('src/components/reserva/FlowStepper.tsx')).toContain('<FocoAlPaso />');
    expect(f('src/components/reserva/FocoAlPaso.tsx')).toContain("querySelector<HTMLElement>('[data-cuerpo]')?.focus(");
  });
  it('REQ-11978: el menú móvil se cierra cuando el foco sale de él', () => {
    expect(navbar()).toContain('!e.currentTarget.contains(e.relatedTarget)) setMobileMenuOpen(false)');
  });
  it('REQ-11979: el aviso de cookies va antes del contenido y no tapa el foco', () => {
    const layout = f('src/app/layout.tsx');
    expect(layout.indexOf('<CookiesBanner')).toBeLessThan(layout.indexOf('{children}'));
    expect(f('src/app/globals.css')).toContain('html[data-aviso-cookies] { scroll-padding-bottom');
  });
  it('REQ-11980: las tres plantillas de ficha tienen <main>', () => {
    for (const p of ['src/app/destinos/[pais]/[ciudad]/[slug]/page.tsx', 'src/components/trips/TripFichaUnica.tsx', 'src/components/tours/one/TourDetailClient.tsx'])
      expect(f(p)).toContain('<main className="tp-dark');
  });
  it('REQ-11981: el logotipo no se anima en bucle', () => {
    expect(f('src/components/layout/Logo.tsx')).toContain('const LOGO_ANIMADO: boolean = false;');
  });
  it('REQ-11982: los días del calendario llevan mes y «Entrar» es un solo control', () => {
    const cal = f('src/components/tours/one/ProviderDateCalendar.tsx');
    expect(cal).toContain('<span className="sr-only"> {mes.label}</span>');
    expect(cal).not.toContain("'aria-label': c.bookable");
    expect(navbar()).not.toMatch(/signIn\}[^\n]*>\s*<Button/);
  });
  it('REQ-11941: el logotipo del encabezado queda fijo, sin cuadros a medio animar', () => {
    expect(f('src/components/layout/Logo.tsx')).toContain('if (!LOGO_ANIMADO) return;');
  });
});
