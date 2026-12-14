import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LegalPage } from '@/components/legal/LegalPage';
import { POLITICA_COOKIES, isCookiesPolicyEnabled, politicaCookiesVigente } from '@/legal/lib/cookies';
import { ANALITICA_CON_CONSENTIMIENTO } from '@/legal/lib/consentimiento';
import { PreferenciasCookies } from '@/components/legal/PreferenciasCookies';
import { legalEnIdioma, metadataLegal } from '@/legal/traduccion';
import { getRouteLanguage } from '@/i18n/server';
import { siteUrl } from '@/destinations/server';

// La bandera es una variable del servidor: se lee en cada visita.
export const dynamic = 'force-dynamic';

const METADATA_ES = {
    title: 'Política de cookies',
    description: 'Qué cookies usa Travel Puzzle, para qué sirven y cómo desactivarlas.',
    alternates: { canonical: '/cookies' },
    robots: { index: false, follow: false },
};

// REQ-11313: con el aviso de consentimiento rige la versión vigente del historial (§A + Google Analytics); con el
// interruptor en false vuelve el §A tal cual.
function textoVigente(): string {
    if (!ANALITICA_CON_CONSENTIMIENTO) return POLITICA_COOKIES;
    return politicaCookiesVigente(new Date().toISOString().slice(0, 10))?.texto ?? POLITICA_COOKIES;
}

// REQ-10802: en /en, /pt, /fr, /de e /it, title y canonical de la traducción de cortesía (sigue noindex).
export async function generateMetadata(): Promise<Metadata> {
    return metadataLegal({ doc: 'cookies', path: '/cookies', espanolVigente: textoVigente(), siteUrl: siteUrl(), es: METADATA_ES, lang: getRouteLanguage });
}

/** REQ-084, REQ-10788: política de cookies (§A del dictamen del abogado, 19-11-2026) tras COOKIES_POLICY_ENABLED; apagada da 404. */
export default async function CookiesPage() {
    if (!isCookiesPolicyEnabled(process.env.COOKIES_POLICY_ENABLED)) notFound();
    const texto = textoVigente();
    // REQ-10802: traducción de cortesía con §J al inicio y al pie; sin traducción al día (p. ej. otra versión vigente), el español.
    const { version: v } = await legalEnIdioma('cookies', texto, { lang: getRouteLanguage });
    return (
        <LegalPage
            eyebrow="TRAVEL PUZZLE · LEGAL"
            title={v?.title ?? 'Política de cookies'}
            markup={v?.markup ?? texto}
            traduccion={v && { lang: v.lang, aviso: v.aviso, enlaceEspanol: v.enlaceEspanol, hrefEspanol: '/cookies' }}
            after={ANALITICA_CON_CONSENTIMIENTO ? <PreferenciasCookies /> : undefined}
        />
    );
}
