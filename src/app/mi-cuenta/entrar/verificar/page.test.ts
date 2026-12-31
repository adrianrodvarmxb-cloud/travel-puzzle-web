import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
vi.mock('@/components/layout/Navbar', () => ({ Navbar: () => null }));
vi.mock('@/i18n/server', () => ({ getRouteLanguage: async () => 'es' })); // la página ya sale en el idioma de la visita (REQ-11930)
import VerifyLoginPage from './page';

describe('REQ-12267: enlace de acceso incompleto', () => {
    it('REQ-12267 (UX-01): «Pide uno nuevo» es un botón de 44 px o más', async () => {
        const html = renderToStaticMarkup(await VerifyLoginPage({ searchParams: Promise.resolve({}) }));
        expect(html).toMatch(/<a href="\/mi-cuenta\/entrar" class="[^"]*\bmin-h-11\b[^"]*">Pide uno nuevo<\/a>/);
    });
});
