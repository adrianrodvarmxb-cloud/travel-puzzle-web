import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { COOKIES_BANNER_CLASS } from './CookiesBanner';

// REQ-11017 (auditoría 4-12, H17): el aviso de cookies tapaba el buscador del hero (1366) y el H1/primera tarjeta (390).
describe('REQ-11017: aviso de cookies compacto que no tapa el contenido principal', () => {
  const cls = COOKIES_BANNER_CLASS.split(' ');
  it('REQ-11017: celular = franja pegada al borde inferior, sin margen ni centrado', () => {
    for (const c of ['fixed', 'inset-x-0', 'bottom-0', 'text-[11px]']) expect(cls).toContain(c);
    expect(cls).not.toContain('left-1/2');
  });
  it('REQ-11017: escritorio = abajo a la derecha con ancho ≤ 360 px', () => {
    for (const c of ['sm:right-4', 'sm:bottom-4', 'sm:inset-x-auto', 'sm:w-[360px]']) expect(cls).toContain(c);
  });
  it('REQ-11017: se pinta tras whenIdle (no puede ser el LCP) y conserva el texto §B completo', () => {
    const src = readFileSync('src/components/legal/CookiesBanner.tsx', 'utf8');
    expect(src).toMatch(/whenIdle\(\)\.then/);
    expect(src).toContain('{t.texto}');
    expect(src).not.toMatch(/line-clamp|truncate/);
  });
});
