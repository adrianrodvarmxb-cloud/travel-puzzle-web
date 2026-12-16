import type { Metadata } from 'next';
import Link from 'next/link';
import { Navbar } from '@/components/layout';
import { paymentDeps } from '@/booking/payment-deps';
import { getPreferredLanguage } from '@/lib/utils/cookies';
import { pagoCopy } from '@/booking/lib/pago-copy'; // REQ-11428

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Pago' /* REQ-11273: el template pone la marca */, robots: { index: false, follow: false } };

/**
 * REQ-011: el cliente salió del checkout sin pagar. REQ-931: «Intentar otra vez» pasa por /pago/continuar, que reutiliza
 * el enlace vigente o genera uno nuevo si venció hace poco; si ya se canceló por falta de pago, se dice (REQ-932).
 */
export default async function PaymentCanceledPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ estado?: string }> }) {
    const { token } = await params;
    const estado = (await searchParams).estado;
    const pref = await getPreferredLanguage();
    const lang = pref === 'es' ? 'es' : 'en'; // correos (es/en)
    const t = pagoCopy(pref); // REQ-11428
    const row = process.env.PAID_TOURS_ENABLED === 'true' ? await paymentDeps(lang).repo.findByToken(token).catch(() => null) : null;
    const expired = estado === 'vencido' || row?.paymentStatus === 'expired' || row?.status === 'canceled';
    const failed = estado === 'error';
    const retry = !expired && !failed && row?.paymentStatus === 'pending' ? `/reserva/${encodeURIComponent(token)}/pago/continuar` : null;
    return (
        <div className="min-h-screen bg-background">
            <Navbar />
            <main className="tp-dark min-h-[70vh]">
                <section className="mx-auto max-w-xl px-4 py-20 text-center">
                    <h1 className="font-display text-3xl font-bold text-white">{expired ? t.canceled : t.notCompleted}</h1>
                    <p className="mt-3 text-lg text-[#D5DCEE]">{expired ? t.expiredLead : failed ? t.failedLead : t.heldLead}</p>
                    {retry && <a href={retry} className="mt-8 inline-flex rounded-xl bg-[#C12909] px-6 py-3 font-semibold text-white">{t.retry} →</a>}
                    <p className="mt-6"><Link href="/tours" className="text-[#A9B6D6] underline">{t.otherTours}</Link></p>
                </section>
            </main>
        </div>
    );
}
