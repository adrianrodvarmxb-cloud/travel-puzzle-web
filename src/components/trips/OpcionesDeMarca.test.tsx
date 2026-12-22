import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
vi.mock('@/components/i18n/LocalizedLink', () => ({ default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a> }));
import { OpcionesDeMarca } from './OpcionesDeMarca';

const opciones = [
    { id: 'ext-pot', path: '/destinos/fr/paris/tootbus-1', title: 'Tootbus París, pase de 1 día', price: null, provider: 'Extime Travel' },
    { id: 'ext-pot2', path: '/destinos/fr/paris/tootbus-2', title: 'Tootbus París, pase de 2 días', price: null, provider: 'Extime Travel' },
];
describe('REQ-11715: opciones de la marca en la ficha', () => {
    it('REQ-11715: enlaza las dos duraciones de Tootbus y marca la que está abierta', () => {
        const html = renderToStaticMarkup(<OpcionesDeMarca marca="Tootbus" opciones={opciones} actual="ext-pot" lang="es" />);
        expect(html).toContain('Opciones de Tootbus');
        expect(html).toContain('href="/destinos/fr/paris/tootbus-1"');
        expect(html).toContain('href="/destinos/fr/paris/tootbus-2"');
        expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    });
    it('REQ-11715: el título sale en los 6 idiomas', () => {
        const t = (lang: string) => renderToStaticMarkup(<OpcionesDeMarca marca="Big Bus" opciones={opciones} actual="x" lang={lang} />);
        for (const [l, s] of [['en', 'Big Bus options'], ['pt', 'Opções de Big Bus'], ['fr', 'Options Big Bus'], ['de', 'Big Bus: Optionen'], ['it', 'Opzioni Big Bus']]) expect(t(l)).toContain(s);
    });
});
