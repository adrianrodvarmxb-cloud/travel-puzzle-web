import type { Metadata } from 'next';
import Link from 'next/link';
import { Navbar } from '@/components/layout';
import { confirmPayment } from '@/booking/payment';
import { paymentDeps } from '@/booking/payment-deps';
import { getPreferredLanguage } from '@/lib/utils/cookies';
import { pagoCopy } from '@/booking/lib/pago-copy'; // REQ-11428

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Pago' /* REQ-11273: el template pone la marca */, robots: { index: false, follow: false } };

/** REQ-012: regreso del checkout de Freetour: se verifica el pago antes de confirmar. */
export default async function PaymentSuccessPage({ params }: { params: Promise<{ token: string }> }) {
    const { token } = await params;
    const pref = await getPreferredLanguage();
    const lang = pref === 'es' ? 'es' : 'en'; // correos (es/en)
    const t = pagoCopy(pref); // REQ-11428: la página en los 6 idiomas
    const outcome = process.env.PAID_TOURS_ENABLED === 'true' ? await confirmPayment(token, paymentDeps(lang)).catch(() => 'pending' as const) : 'not_found';
    const [title, text] = outcome === 'paid' ? t.paid : outcome === 'pending' ? t.pending : t.other;
    return (
        <div className="min-h-screen bg-background">
            <Navbar />
            <main className="tp-dark min-h-[70vh]" data-embudo={outcome === 'paid' ? 'pago_completado' : undefined}>{/* REQ-11896 */}
                <section className="mx-auto max-w-xl px-4 py-20 text-center">
                    <p className="text-5xl" aria-hidden>{outcome === 'paid' ? '🎉' : '⏳'}</p>
                    <h1 className="font-display mt-4 text-3xl font-bold text-white">{title}</h1>
                    <p className="mt-3 text-lg text-[#D5DCEE]">{text}</p>
                    <Link href={`/reserva/${encodeURIComponent(token)}`} className="mt-8 inline-flex rounded-xl bg-[#C12909] px-6 py-3 font-semibold text-white">{t.cta} →</Link>
                </section>
            </main>
        </div>
    );
}
