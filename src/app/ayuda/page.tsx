import type { Metadata } from 'next';
import { pageOpenGraph } from '@/seo/lib/meta';
import { notFound } from 'next/navigation';
import { HelpPage } from '@/components/help/HelpPage';
import { HELP_PATH, isHelpVisible, faqTopics } from '@/help/lib/faq';
import { JsonLd } from '@/components/destinations/JsonLd';
import { helpFaqJsonLd } from '@/seo/lib/jsonld';

// El interruptor y el WhatsApp se leen del servidor en cada visita.
export const dynamic = 'force-dynamic';

// REQ-11280: el mismo title y description para la página y su Open Graph (title literal: lo revisa REQ-11273).
const PAGE = { title: 'Centro de ayuda', description: 'Respuestas sobre reservas, cancelaciones y el día de tu tour con Travel Puzzle.' };
export const metadata: Metadata = {
  ...PAGE,
  alternates: { canonical: HELP_PATH },
  openGraph: pageOpenGraph({ ...PAGE, url: HELP_PATH }), // REQ-11280
};

/** Visible solo con BOOKINGS_ENABLED="true": las respuestas describen reservas y cancelación en línea. */
export default function AyudaPage() {
  if (!isHelpVisible(process.env.BOOKINGS_ENABLED)) notFound();
  // REQ-11283: FAQPage con las mismas preguntas que la página muestra en español.
  return (
    <>
      <JsonLd data={[helpFaqJsonLd(faqTopics('es'))]} />
      <HelpPage />
    </>
  );
}
