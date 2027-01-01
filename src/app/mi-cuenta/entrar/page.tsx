import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { AccountSignIn } from '@/components/account/AccountSignIn';
import { safeReturnTo, DEFAULT_RETURN_TO } from '@/accounts/lib/booking-identity';

import { signInCopy } from '@/accounts/lib/sign-in-copy';
import { getRouteLanguage } from '@/i18n/server';
import { Navbar } from '@/components/layout/Navbar';

export const dynamic = 'force-dynamic';

/** REQ-1599: entrada de clientes (enlace al correo o Google). REQ-11075: `?volver=` regresa a la reserva tras entrar. */
export default async function AccountSignInPage({ searchParams }: { searchParams: Promise<{ volver?: string }> }) {
    const volver = safeReturnTo((await searchParams).volver);
    const fromBooking = volver !== DEFAULT_RETURN_TO;
    const session = await auth().catch(() => null);
    if (session?.user) redirect(volver);
    const c = signInCopy(await getRouteLanguage()); // REQ-11930
    return (
        <>
            <Navbar />
            <main className="tp-dark min-h-screen">
                <section className="mx-auto w-full max-w-2xl px-4 py-16">
                <div className="mx-auto max-w-sm">
                    <p className="font-data mb-2.5 text-xs uppercase tracking-[0.3em] text-[#008DFF]">{c.kicker}</p>
                    <h1 className="font-display text-3xl font-bold text-white">{fromBooking ? c.bookingTitle : c.accountTitle}</h1>
                    <p className="mt-2 text-sm text-[#A9B6D6]">{fromBooking ? c.bookingLead : c.accountLead}</p>
                    <AccountSignIn returnTo={volver} c={c} />
                </div>
                </section>
            </main>
        </>
    );
}
