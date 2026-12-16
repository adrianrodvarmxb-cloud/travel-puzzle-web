import type { Metadata } from 'next';
import { pageOpenGraph } from '@/seo/lib/meta';
import { LegalPage } from '@/components/legal/LegalPage';
import { PRIVACIDAD_INTEGRAL } from '@/legal/lib/privacidad';
import { LEGAL_PATHS } from '@/legal/lib/labels';
import { legalEnIdioma, metadataLegal } from '@/legal/traduccion';
import { getRouteLanguage } from '@/i18n/server';
import { siteUrl } from '@/destinations/server';

// El footer y el WhatsApp leen variables del servidor en cada visita (igual que el home).
export const dynamic = 'force-dynamic';

// REQ-11280: el mismo title y description para la página y su Open Graph (title literal: lo revisa REQ-11273).
const PAGE = { title: 'Aviso de privacidad', description: 'Aviso de privacidad integral de Travel Puzzle: qué datos usamos, para qué y cómo ejercer tus derechos ARCO.' };
const METADATA_ES = {
  ...PAGE,
  alternates: { canonical: LEGAL_PATHS.privacy },
  openGraph: pageOpenGraph({ ...PAGE, url: LEGAL_PATHS.privacy }), // REQ-11280
};

// REQ-10802: en /en, /pt, /fr, /de e /it, title y canonical de la traducción de cortesía.
export async function generateMetadata(): Promise<Metadata> {
  return metadataLegal({ doc: 'privacidad', path: LEGAL_PATHS.privacy, espanolVigente: PRIVACIDAD_INTEGRAL, siteUrl: siteUrl(), es: METADATA_ES, lang: getRouteLanguage });
}

export default async function PrivacidadPage() {
  // REQ-10802: traducción de cortesía con §J al inicio y al pie; sin traducción al día, el español.
  const { version: v } = await legalEnIdioma('privacidad', PRIVACIDAD_INTEGRAL, { lang: getRouteLanguage });
  return (
    <LegalPage
      eyebrow="TRAVEL PUZZLE · LEGAL"
      title={v?.title ?? 'Aviso de privacidad integral'}
      markup={v?.markup ?? PRIVACIDAD_INTEGRAL}
      traduccion={v && { lang: v.lang, aviso: v.aviso, enlaceEspanol: v.enlaceEspanol, hrefEspanol: LEGAL_PATHS.privacy }}
    />
  );
}
