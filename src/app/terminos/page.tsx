import type { Metadata } from 'next';
import { pageOpenGraph } from '@/seo/lib/meta';
import { LegalPage } from '@/components/legal/LegalPage';
import { TERMINOS } from '@/legal/lib/terminos';
import { LEGAL_PATHS } from '@/legal/lib/labels';
import { geoAttributionFor } from '@/geo/lib/attribution';
import { GeoAttribution } from '@/components/legal/GeoAttribution';
import { CredencialesAgencia } from '@/components/legal/CredencialesAgencia';

// El footer y el WhatsApp leen variables del servidor en cada visita (igual que el home).
export const dynamic = 'force-dynamic';

const TITLE = 'Términos y condiciones';
const DESCRIPTION = 'Términos y condiciones de uso de travelpuzzle.com.mx y de los tours que ofrece Travel Puzzle.';
export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: LEGAL_PATHS.terms },
  openGraph: pageOpenGraph({ title: TITLE, description: DESCRIPTION, url: LEGAL_PATHS.terms }), // REQ-11280
};

export default function TerminosPage() {
  // REQ-139 (gate G5): atribución de GeoNames solo aquí, tras GEO_ATTRIBUTION_ENABLED (apagada).
  const geo = geoAttributionFor(LEGAL_PATHS.terms, process.env as { GEO_ATTRIBUTION_ENABLED?: string });
  return <LegalPage eyebrow="TRAVEL PUZZLE · LEGAL" title="Términos y condiciones" markup={TERMINOS} after={<GeoAttribution items={geo} />} lead={<CredencialesAgencia lang="es" variant="caja" /> /* REQ-11242 */} />;
}
