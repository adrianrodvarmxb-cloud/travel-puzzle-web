import type { Metadata } from 'next';
import { Navbar } from '@/components/layout';
import { SiteFooter } from '@/components/home/v2/SiteFooter';
import { ReviewForm } from '@/components/reviews/ReviewForm';
import { contactFromEnv } from '@/booking/tour-summary';
import { whatsappUrl } from '@/notifications/lib/email-layout';
import { tripReviewPageState } from '@/reviews/trip';
import { tripReviewDeps } from '@/reviews/trip-deps';
import { parseRate, reviewerDisplayName } from '@/reviews/lib/customer-review';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Tu reseña', robots: { index: false, follow: false } };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

const COPY = {
  es: {
    kicker: 'TRAVEL PUZZLE · TU RESEÑA', title: '¿Qué tal estuvo tu viaje?',
    early: 'Podrás dejar tu reseña cuando termine tu viaje. ¡Que lo disfrutes!',
    notAllowed: 'Esta solicitud no tiene una reserva pagada, así que no tiene reseña.',
    notFound: 'No encontramos esta reserva o el enlace ya venció. Escríbenos por WhatsApp y te ayudamos.',
    wa: (ref: string) => `Hola Travel Puzzle, quiero comentarles algo de mi viaje (reserva ${ref}).`,
  },
  en: {
    kicker: 'TRAVEL PUZZLE · YOUR REVIEW', title: 'How was your trip?',
    early: 'You can leave your review once your trip is over. Enjoy it!',
    notAllowed: 'This request has no paid booking, so it cannot be reviewed.',
    notFound: "We couldn't find this booking or the link has expired. Write to us on WhatsApp and we'll help.",
    wa: (ref: string) => `Hi Travel Puzzle, I'd like to tell you something about my trip (booking ${ref}).`,
  },
} as const;

/**
 * REQ-11405 · Reseña de un viaje de agencia o de Big Bus (enlace firmado del correo post-viaje, REQ-11359). Solo reseña
 * una reserva pagada cuyo viaje ya terminó; la reseña queda pendiente hasta que el equipo la publica. Las estrellas del
 * correo llegan en ?rate=1..5.
 */
export default async function TripReviewPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const q = { ref: one(sp.ref), exp: Number(one(sp.exp)), sig: one(sp.sig) };
  const state = await tripReviewPageState(q, tripReviewDeps()).catch((e) => {
    console.error('[reseñas de viaje] página:', (e as Error).message);
    return { kind: 'not_found' as const };
  });
  const lang = state.kind !== 'not_found' && state.request.language === 'en' ? 'en' : 'es';
  const t = COPY[lang];
  const env = process.env as Record<string, string | undefined>;
  const contact = contactFromEnv(env);
  const footer = { whatsapp: contact.whatsapp, email: env.EMAIL_REPLY_TO, socials: contact.socials };
  const wa = whatsappUrl(contact.whatsapp, t.wa(state.kind === 'not_found' ? '' : state.request.ref)) ?? null;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="tp-dark">
        <section className="mx-auto w-full max-w-2xl px-4 py-16 md:py-24" data-resena-viaje={state.kind}>
          <p className="font-data mb-2.5 text-xs uppercase tracking-[0.3em] text-[#008DFF]">{t.kicker}</p>
          <h1 className="font-display text-4xl font-bold leading-[1.05] text-white md:text-5xl">{t.title}</h1>
          {state.kind !== 'not_found' && <p className="mt-3 text-lg text-[#A9B6D6]">{state.request.tripTitle}</p>}
          <div className="mt-10">
            {state.kind === 'ready' && (
              <ReviewForm
                endpoint="/api/reviews/viaje"
                body={q}
                lang={lang}
                initialRate={parseRate(sp.rate) ?? state.existing?.rate ?? null}
                initialContent={state.existing?.content ?? ''}
                displayName={reviewerDisplayName(state.request.firstName, state.request.lastName)}
                whatsappUrl={wa}
              />
            )}
            {state.kind === 'too_early' && <Notice text={t.early} />}
            {state.kind === 'not_allowed' && <Notice text={t.notAllowed} />}
            {state.kind === 'not_found' && <Notice text={t.notFound} />}
          </div>
        </section>
      </main>
      <SiteFooter contact={footer} />
    </div>
  );
}

function Notice({ text }: { text: string }) {
  return <p className="rounded-2xl border border-white/10 bg-white/5 p-6 text-[#D5DCEE]">{text}</p>;
}
