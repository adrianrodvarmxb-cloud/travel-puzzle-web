import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FromBlog } from './FromBlog';

const card = { href: '/blog/colombia/x', pillar: 'Colombia', title: 'T', summary: 'S', date: '10 dic 2026', draft: false, cover: { src: '/blog/img/x/p-800.jpg', alt: 'a' } };

describe('FromBlog (REQ-11268)', () => {
  it('REQ-11268: sin artículos no pinta nada', () => {
    expect(renderToStaticMarkup(createElement(FromBlog, { cards: [], guides: [], lang: 'es' }))).toBe('');
  });
  it('REQ-11268 + REQ-1564: imágenes en lazy, guía del pilar y enlace a todos los artículos', () => {
    const html = renderToStaticMarkup(createElement(FromBlog, { cards: [card], guides: [{ href: "/blog/colombia", label: "Viajar a Colombia desde México" }], lang: 'es' }));
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('Del blog');
    expect(html).toContain('href="/blog/colombia"');
    expect(html).toContain('href="/blog"');
  });

  it('REQ-11954: sin artículos pero con guía pilar, enlaza la guía; varias guías, todas', () => {
    const html = renderToStaticMarkup(createElement(FromBlog, { cards: [], guides: [{ href: '/blog/peru', label: 'Perú' }, { href: '/blog/chile', label: 'Chile' }], lang: 'es' }));
    for (const h of ['/blog/peru', '/blog/chile']) expect(html).toContain(`href="${h}"`);
  });
});
