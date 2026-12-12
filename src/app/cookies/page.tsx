import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LegalPage } from '@/components/legal/LegalPage';
import { POLITICA_COOKIES, isCookiesPolicyEnabled, politicaCookiesVigente } from '@/legal/lib/cookies';
import { ANALITICA_CON_CONSENTIMIENTO } from '@/legal/lib/consentimiento';
import { PreferenciasCookies } from '@/components/legal/PreferenciasCookies';

// La bandera es una variable del servidor: se lee en cada visita.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
    title: 'Política de cookies',
    description: 'Qué cookies usa Travel Puzzle, para qué sirven y cómo desactivarlas.',
    alternates: { canonical: '/cookies' },
    robots: { index: false, follow: false },
};

/** REQ-084, REQ-10788: política de cookies (§A del dictamen del abogado, 19-11-2026) tras COOKIES_POLICY_ENABLED; apagada da 404. */
export default function CookiesPage() {
    if (!isCookiesPolicyEnabled(process.env.COOKIES_POLICY_ENABLED)) notFound();
    // REQ-11313: con el aviso de consentimiento rige la versión vigente del historial (§A + Google Analytics) y se puede
    // cambiar la elección; con el interruptor en false vuelve el §A tal cual.
    if (!ANALITICA_CON_CONSENTIMIENTO) return <LegalPage eyebrow="TRAVEL PUZZLE · LEGAL" title="Política de cookies" markup={POLITICA_COOKIES} />;
    const texto = politicaCookiesVigente(new Date().toISOString().slice(0, 10))?.texto ?? POLITICA_COOKIES;
    return <LegalPage eyebrow="TRAVEL PUZZLE · LEGAL" title="Política de cookies" markup={texto} after={<PreferenciasCookies />} />;
}
