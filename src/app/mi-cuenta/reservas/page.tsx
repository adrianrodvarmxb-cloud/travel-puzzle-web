import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { loadAccountRows } from '@/accounts/deps';
import { accountBookings } from '@/accounts/lib/bookings';
import { BookingList } from '@/components/account/BookingList';
import { HolaflyCard } from '@/components/companions/HolaflyCard';
import { holaflyPara } from '@/companions/lib/holafly';

import { Navbar } from '@/components/layout/Navbar';

export const dynamic = 'force-dynamic';

/** REQ-1593: todas las reservas hechas con el correo de la cuenta. */
export default async function MyBookingsPage() {
    const session = await auth().catch(() => null);
    const email = session?.user?.email;
    if (!email) redirect('/mi-cuenta/entrar');
    const items = accountBookings({ ...(await loadAccountRows(email)), now: new Date(), whatsapp: process.env.WHATSAPP_NUMBER?.trim() || null, selfCancel: process.env.TANGOL_RESERVA_AUTO_ENABLED === 'true' /* REQ-11398 */ });
    return (
        <>
            <Navbar />
            <main className="tp-dark min-h-screen">
                <section className="mx-auto w-full max-w-2xl px-4 py-16">
                <div>
                    <nav className="font-data mb-2.5 flex gap-4 text-xs uppercase tracking-[0.3em] text-[#008DFF]">
                        <span className="text-white">Mis reservas</span><Link href="/mi-cuenta">Mi cuenta</Link>
                    </nav>
                    <h1 className="font-display text-3xl font-bold text-white">Mis reservas</h1>
                    <p className="mt-2 text-sm text-[#A9B6D6]">Todo lo que reservaste o solicitaste con {email}.</p>
                    {items.length === 0 ? (
                        <div className="mt-8 rounded-2xl border border-white/10 bg-white/5 p-6 text-[#D5DCEE]">
                            <p>Aún no hay reservas con este correo.</p>
                            <Link href="/tours" className="mt-3 inline-block text-[#008DFF] underline">Ver experiencias</Link>
                        </div>
                    ) : (
                        <>
                            <BookingList items={items} />
                            {/* REQ-12289 */}
                            <div className="mt-6"><HolaflyCard esim={holaflyPara(null, 'es')} /></div>
                        </>
                    )}
                </div>
                </section>
            </main>
        </>
    );
}
