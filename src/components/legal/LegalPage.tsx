import { Navbar } from '@/components/layout';
import { SiteFooter } from '@/components/home/v2/SiteFooter';
import { WhatsAppBubble } from '@/components/home/v2/WhatsAppBubble';
import { contactFromEnv } from '@/booking/tour-summary';
import { toBlocks } from '@/legal/lib/blocks';
import { isHelpVisible } from '@/help/lib/faq';
import { LegalDocument } from './LegalDocument';
import { SpanishOnlyNotice } from './SpanishOnlyNotice';
import { AvisoTraduccion } from './AvisoTraduccion';

/** REQ-10802: versión traducida de cortesía; con ella el §J va al inicio y al pie (sin ella, el aviso de solo español). */
export interface LegalTraduccion { lang: string; aviso: string; enlaceEspanol: string; hrefEspanol: string }

/** Página legal completa (header, documento y footer del sitio). Recibe el texto ya marcado; `after` va al final del documento. */
/** `lead`: va arriba del texto, tras el aviso de idioma (REQ-11242: recuadro del contrato Profeco). */
export function LegalPage({ eyebrow, title, markup, after, lead, traduccion }: { eyebrow: string; title: string; markup: string; after?: React.ReactNode; lead?: React.ReactNode; traduccion?: LegalTraduccion | null }) {
  const env = process.env as Record<string, string | undefined>;
  const contact = contactFromEnv(env);
  const footer = { whatsapp: contact.whatsapp, email: env.EMAIL_REPLY_TO, socials: contact.socials };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="tp-dark">
        <LegalDocument
          eyebrow={eyebrow}
          title={title}
          lang={traduccion?.lang}
          blocks={toBlocks(markup)}
          notice={<>{traduccion ? <AvisoTraduccion {...traduccion} lugar="inicio" /> : <SpanishOnlyNotice />}{lead}</>}
        />
        {after}
        {traduccion && <AvisoTraduccion {...traduccion} lugar="pie" /> /* REQ-10802 */}
      </main>
      <SiteFooter contact={footer} helpEnabled={isHelpVisible(env.BOOKINGS_ENABLED)} />
      <WhatsAppBubble whatsapp={contact.whatsapp} />
    </div>
  );
}
