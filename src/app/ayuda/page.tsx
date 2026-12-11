import type { Metadata } from 'next';
import { pageOpenGraph } from '@/seo/lib/meta';
import { notFound } from 'next/navigation';
import { HelpPage } from '@/components/help/HelpPage';
import { HELP_PATH, isHelpVisible } from '@/help/lib/faq';

// El interruptor y el WhatsApp se leen del servidor en cada visita.
export const dynamic = 'force-dynamic';

const TITLE = 'Centro de ayuda';
const DESCRIPTION = 'Respuestas sobre reservas, cancelaciones y el día de tu tour con Travel Puzzle.';
export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: HELP_PATH },
  openGraph: pageOpenGraph({ title: TITLE, description: DESCRIPTION, url: HELP_PATH }), // REQ-11280
};

/** Visible solo con BOOKINGS_ENABLED="true": las respuestas describen reservas y cancelación en línea. */
export default function AyudaPage() {
  if (!isHelpVisible(process.env.BOOKINGS_ENABLED)) notFound();
  return <HelpPage />;
}
