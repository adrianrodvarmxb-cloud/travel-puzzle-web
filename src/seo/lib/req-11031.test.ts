import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { catalogBreadcrumb, guidesItemList, siteOrganizationLd } from './listing-ld';

const site = 'https://travelpuzzle.com.mx';

describe('REQ-11031: JSON-LD en /tours, /guias y Organization en todo el sitio', () => {
  it('REQ-11031: /tours lleva BreadcrumbList Inicio › catálogo', () => {
    const b = catalogBreadcrumb(site, 'Inicio', 'Tours y experiencias', '/tours');
    expect(b['@type']).toBe('BreadcrumbList');
    expect(b.itemListElement.map((i) => i.item)).toEqual([`${site}/`, `${site}/tours`]);
  });

  it('REQ-11031: /guias lleva ItemList con una entrada por ciudad', () => {
    const l = guidesItemList(site, 'Guías', [{ cities: [{ nombre: 'Cusco', href: '/guias/pe/cusco' }, { nombre: 'Lima', href: '/guias/pe/lima' }] }]);
    expect(l?.['@type']).toBe('ItemList');
    expect(JSON.stringify(l)).toContain(`${site}/guias/pe/cusco`);
    expect(guidesItemList(site, 'Guías', [])).toBeNull();
  });

  it('REQ-11031: Organization con el @id compartido (#organization) se pinta desde el layout', () => {
    const o = siteOrganizationLd(site, [{ name: 'IG', url: 'https://instagram.com/x' }]);
    expect(o['@id']).toBe(`${site}/#organization`);
    expect(o.sameAs).toEqual(['https://instagram.com/x']);
    expect(readFileSync('src/app/layout.tsx', 'utf8')).toContain('siteOrganizationLd(');
    // REQ-11274: el BreadcrumbList de /tours sale de las migas visibles (catalogCrumbs → crumbsBreadcrumb = catalogBreadcrumb).
    expect(readFileSync('src/app/tours/page.tsx', 'utf8')).toMatch(/crumbsBreadcrumb\(siteUrl\(\), crumbs|catalogBreadcrumb\(/);
    expect(readFileSync('src/app/guias/page.tsx', 'utf8')).toContain('guidesItemList(');
  });
});
