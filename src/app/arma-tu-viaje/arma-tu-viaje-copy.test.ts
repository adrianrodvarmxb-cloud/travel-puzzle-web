import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { CART_LANGS, cartCopy } from '@/cart/lib/copy';

// REQ-11043 (auditoría 4-12, H43), parte de copy: el botón de /arma-tu-viaje sin pieza dice «Ver experiencias».
// REQ-11428: el texto vive ahora en `src/cart/lib/copy.ts` (6 idiomas); la página lo lee de ahí.
describe('REQ-11043: /arma-tu-viaje dice «Ver experiencias»', () => {
  it('REQ-11043: sin «Ver tours» y con «Ver experiencias»', () => {
    const s = readFileSync('src/app/arma-tu-viaje/page.tsx', 'utf8');
    expect(cartCopy('es').seeExperiences).toBe('Ver experiencias');
    expect(s).toContain('t.seeExperiences');
    expect(s).not.toMatch(/>\s*Ver tours\s*</);
    for (const lang of CART_LANGS) expect(cartCopy(lang).seeExperiences).not.toMatch(/\btours?\b/i);
  });
});

// REQ-11043 (resto del criterio): header ≤ 64 px en celular y `alt` en las imágenes con contenido de /arma-tu-viaje.
describe('REQ-11043: header de 64 px en celular y alt en /arma-tu-viaje', () => {
  it('REQ-11043: con el carrito apagado, el header mide ≤ 64 px en celular y las imágenes con contenido llevan alt', async () => {
    const { createElement } = await import('react');
    const { renderToStaticMarkup } = await import('react-dom/server');
    // Header: la fila es h-16 (64 px); el py-2 solo aplica desde md; el logo (lg) mide 64 px, no lo estira.
    const nav = readFileSync('src/components/layout/Navbar.tsx', 'utf8');
    const barra = nav.slice(nav.indexOf('<nav'), nav.indexOf('{/* Left: Logo + Brand */}'));
    expect(barra).toContain('className="flex items-center justify-between h-16"');
    expect(barra).toContain('className="container mx-auto px-4 md:py-2"');
    expect(barra).not.toMatch(/(?<![\w-])border-b(?![\w-])/); // un borde sumaba 1 px (65 en producción)
    expect(barra.match(/className="[^"]*"/g)!.join(' ')).not.toMatch(/(?<![:\w-])(py|pt|pb|h|min-h)-(?!16\b)\d+/); // sin padding ni alto extra en celular
    expect(nav).toContain('src="/brand/icono-tp-320.webp" alt="" width={56} height={56} className="h-12 w-auto md:h-14"'); // REQ-12534: 48 px en celular, cabe en la fila de 64
    expect(readFileSync('src/components/layout/Logo.tsx', 'utf8')).toMatch(/\blg: 64,/);
    // La página con el carrito apagado pinta: Navbar (logo), carrusel de ExperienceCard, pie y burbuja de WhatsApp.
    const page = readFileSync('src/app/arma-tu-viaje/page.tsx', 'utf8');
    expect(page).toContain('{suggestions.map((c) => <ExperienceCard key={c.key} card={c} />)}');
    const { ExperienceCard } = await import('@/components/tours/ExperienceCard');
    const { experienceCard } = await import('@/tours/lib/experience-card');
    const { Logo } = await import('@/components/layout/Logo');
    const card = experienceCard({ key: 't1', href: '/tours/t1', title: 'Glaciar Perito Moreno', image: 'https://img/g.jpg', city: 'El Calafate', duration: '8 h', description: '', formato: 'excursion', rating: null, reviews: 0, provider: 'Tangol Tours', price: { text: 'Desde $98 USD', free: false } }, 'es');
    const html = renderToStaticMarkup(createElement('div', null, createElement(ExperienceCard, { card }), createElement(Logo, { size: 'lg', shape: 'circle' })));
    const imgs = html.match(/<img\b[^>]*>/g) ?? [];
    expect(imgs.length).toBe(2);
    for (const i of imgs) expect(i).toMatch(/\balt="[^"]+"/);
    expect(html).toContain('alt="Glaciar Perito Moreno"');
    // Pie: el logo y las redes llevan alt; la burbuja de WhatsApp es decorativa (alt="") dentro de un enlace con aria-label.
    const pie = readFileSync('src/components/home/v2/SiteFooter.tsx', 'utf8');
    for (const i of pie.match(/<img\b[^>]*>/g) ?? []) expect(i).toMatch(/\balt=(\{[^}]+\}|"[^"]+")/);
    const burbuja = readFileSync('src/components/home/v2/WhatsAppBubble.tsx', 'utf8');
    expect(burbuja).toMatch(/aria-label=\{c\.waBubble\}/);
  });
});
