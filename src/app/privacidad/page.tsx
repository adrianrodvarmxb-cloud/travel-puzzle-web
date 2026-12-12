import type { Metadata } from 'next';
import { pageOpenGraph } from '@/seo/lib/meta';
import { LegalPage } from '@/components/legal/LegalPage';
import { PRIVACIDAD_INTEGRAL } from '@/legal/lib/privacidad';
import { LEGAL_PATHS } from '@/legal/lib/labels';

// El footer y el WhatsApp leen variables del servidor en cada visita (igual que el home).
export const dynamic = 'force-dynamic';

// REQ-11280: el mismo title y description para la página y su Open Graph (title literal: lo revisa REQ-11273).
const PAGE = { title: 'Aviso de privacidad', description: 'Aviso de privacidad integral de Travel Puzzle: qué datos usamos, para qué y cómo ejercer tus derechos ARCO.' };
export const metadata: Metadata = {
  ...PAGE,
  alternates: { canonical: LEGAL_PATHS.privacy },
  openGraph: pageOpenGraph({ ...PAGE, url: LEGAL_PATHS.privacy }), // REQ-11280
};

export default function PrivacidadPage() {
  return <LegalPage eyebrow="TRAVEL PUZZLE · LEGAL" title="Aviso de privacidad integral" markup={PRIVACIDAD_INTEGRAL} />;
}
