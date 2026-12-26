import type { Metadata } from 'next';
import Link from '@/components/i18n/LocalizedLink';
import { Navbar } from '@/components/layout';
import { SiteFooter } from '@/components/home/v2/SiteFooter';
import { PageHeader } from '@/components/site/PageHeader';
import { EncuestaForm } from '@/components/encuesta/EncuestaForm';
import { contactFromEnv } from '@/booking/tour-summary';
import { isHelpVisible } from '@/help/lib/faq';
import { LEGAL_PATHS } from '@/legal/lib/labels';
import { pageOpenGraph } from '@/seo/lib/meta';

export const dynamic = 'force-dynamic';

const title = '¿Cómo quieres viajar en 2027?';
const description = 'Encuesta anónima de Travel Puzzle para personas que viven en México: diez preguntas, unos tres minutos.';
// noindex: lo que debe salir en Google es el informe, no el formulario.
export const metadata: Metadata = { title, description, alternates: { canonical: '/encuesta' }, robots: { index: false, follow: true }, openGraph: pageOpenGraph({ title, description, url: '/encuesta' }) };

/** REQ-11905: encuesta de viajes 2027. Solo en español: es para personas que viven en México. Sin burbuja de WhatsApp (UX-53). */
export default function EncuestaPage() {
  const env = process.env as Record<string, string | undefined>;
  const contact = contactFromEnv(env);
  return (
    <div className="min-h-screen bg-background" lang="es">
      <Navbar />
      <main className="tp-dark">
        <PageHeader crumbs={[{ name: 'Inicio', href: '/' }, { name: 'Encuesta', href: '/encuesta' }]} eyebrow="Encuesta de viajes" title={title}
          lead="Son diez preguntas y toma unos tres minutos. Es anónima: no pedimos tu nombre, correo ni teléfono." />
        <section className="mx-auto max-w-5xl px-4 pb-16">
          <div className="max-w-2xl">
            <EncuestaForm />
            <p className="mt-4 text-sm leading-relaxed text-[#C9D6F5]">Usaremos las respuestas, siempre sumadas con las de otras personas, para un informe público sobre viajes. <Link href={LEGAL_PATHS.privacy} className="underline underline-offset-4 hover:text-white">Aviso de privacidad</Link></p>
          </div>
        </section>
      </main>
      <SiteFooter contact={{ whatsapp: contact.whatsapp, email: env.EMAIL_REPLY_TO, socials: contact.socials }} helpEnabled={isHelpVisible(env.BOOKINGS_ENABLED)} />
    </div>
  );
}
