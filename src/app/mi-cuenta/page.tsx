import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { AccountSettings } from '@/components/account/AccountSettings';
import { getPrisma } from '@/lib/prisma';

import { viajesDeCuenta } from '@/cart/viaje-deps';
import { Navbar } from '@/components/layout/Navbar';

export const dynamic = 'force-dynamic';

/** REQ-1594: datos de la cuenta. */
export default async function AccountPage() {
    const session = await auth().catch(() => null);
    const email = session?.user?.email;
    if (!email) redirect('/mi-cuenta/entrar');
    const user = session?.user?.id ? await getPrisma().user.findUnique({ where: { id: session.user.id }, select: { name: true } }).catch(() => null) : null;
    // REQ-11701 (condición 7): viajes con tarjeta por usar, para quitar un servicio o la tarjeta. Sin ninguno, no sale nada.
    const viajes = session?.user?.id ? await viajesDeCuenta(process.env as Record<string, string | undefined>, session.user.id).catch((e) => { console.error('[mi-cuenta] viajes autorizados:', (e as Error).message); return []; }) : [];
    return (
        <>
            <Navbar />
            <main className="tp-dark min-h-screen">
                <section className="mx-auto w-full max-w-2xl px-4 py-16">
                <div className="mx-auto max-w-sm">
                    <nav className="font-data mb-2.5 flex gap-4 text-xs uppercase tracking-[0.3em] text-[#008DFF]">
                        <Link href="/mi-cuenta/reservas">Mis reservas</Link><span className="text-white">Mi cuenta</span>
                    </nav>
                    <h1 className="font-display text-3xl font-bold text-white">Mi cuenta</h1>
                    {viajes.length > 0 && (
                        <section aria-labelledby="viajes-autorizados" className="mt-8 rounded-xl border border-white/15 p-4">
                            <h2 id="viajes-autorizados" className="font-bold text-white">Viajes autorizados</h2>
                            <p className="mt-1 text-sm text-[#A9B6D6]">Aquí puedes quitar un servicio sin confirmar o tu tarjeta.</p>
                            <ul className="mt-3 space-y-2">
                                {viajes.map((v) => <li key={v.folio}><Link href={v.url} className="inline-flex min-h-11 items-center text-sm text-white underline">{v.folio}{v.ultimos4 ? ` · tarjeta •••• ${v.ultimos4}` : ''}</Link></li>)}
                            </ul>
                        </section>
                    )}
                    <AccountSettings name={user?.name ?? session?.user?.name ?? null} email={email} />
                </div>
                </section>
            </main>
        </>
    );
}
