import type { Metadata } from 'next';
import { pageOpenGraph } from '@/seo/lib/meta';
import { LegalPage } from '@/components/legal/LegalPage';
import { TERMINOS } from '@/legal/lib/terminos';
import { LEGAL_PATHS } from '@/legal/lib/labels';
import { geoAttributionFor } from '@/geo/lib/attribution';
import { GeoAttribution } from '@/components/legal/GeoAttribution';
import { CredencialesAgencia } from '@/components/legal/CredencialesAgencia';
import { legalEnIdioma, metadataLegal } from '@/legal/traduccion';
import { getRouteLanguage } from '@/i18n/server';
import { siteUrl } from '@/destinations/server';

// El footer y el WhatsApp leen variables del servidor en cada visita (igual que el home).
export const dynamic = 'force-dynamic';

// REQ-11280: el mismo title y description para la página y su Open Graph (title literal: lo revisa REQ-11273).
const PAGE = { title: 'Términos y condiciones', description: 'Términos y condiciones de uso de travelpuzzle.com.mx y de los tours que ofrece Travel Puzzle.' };
const METADATA_ES = {
  ...PAGE,
  alternates: { canonical: LEGAL_PATHS.terms },
  openGraph: pageOpenGraph({ ...PAGE, url: LEGAL_PATHS.terms }), // REQ-11280
};

// REQ-10802: en /en, /pt, /fr, /de e /it, title y canonical de la traducción de cortesía.
export async function generateMetadata(): Promise<Metadata> {
  return metadataLegal({ doc: 'terminos', path: LEGAL_PATHS.terms, espanolVigente: TERMINOS, siteUrl: siteUrl(), es: METADATA_ES, lang: getRouteLanguage });
}

export default async function TerminosPage() {
  // REQ-139 (gate G5): atribución de GeoNames solo aquí, tras GEO_ATTRIBUTION_ENABLED (apagada).
  const geo = geoAttributionFor(LEGAL_PATHS.terms, process.env as { GEO_ATTRIBUTION_ENABLED?: string });
  // REQ-10802: traducción de cortesía con §J al inicio y al pie; sin traducción al día, el español.
  const { lang, version: v } = await legalEnIdioma('terminos', TERMINOS, { lang: getRouteLanguage });
  return (
    <LegalPage
      eyebrow="TRAVEL PUZZLE · LEGAL"
      title={v?.title ?? 'Términos y condiciones'}
      markup={v?.markup ?? TERMINOS}
      traduccion={v && { lang: v.lang, aviso: v.aviso, enlaceEspanol: v.enlaceEspanol, hrefEspanol: LEGAL_PATHS.terms }}
      after={<GeoAttribution items={geo} />}
      lead={<CredencialesAgencia lang={v ? lang : 'es'} variant="caja" /> /* REQ-11242 */}
    />
  );
}
