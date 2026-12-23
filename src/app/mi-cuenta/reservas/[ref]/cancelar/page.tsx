import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { accountSelfCancelDeps } from '@/accounts/deps';
import { esTitular, previewSelfCancel } from '@/accounts/self-cancel';
import { milaHref, selfCancelMessage } from '@/accounts/lib/self-cancel';
import { Navbar } from '@/components/layout/Navbar';
import { reembolsoTotal } from '@/payments/lib/reembolso-total';

/** REQ-11403: dentro del plazo sin cargo, reembolso total de lo que pagó, en pesos. */
const REEMBOLSO_TOTAL = reembolsoTotal('ahora', 'es');

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Cancelar mi reserva', robots: { index: false, follow: false } };

const BTN = 'inline-block rounded-full px-4 py-2 text-sm font-semibold';

/**
 * REQ-11398: «Cancelar mi reserva» (Tangol). Paso 1: un solo escalón de retención (cambiar la fecha con Mila).
 * Paso 2 (`?paso=confirmar`): plazo sin cargo leído en vivo y botón que cancela. Fuera de plazo: Mila lo atiende.
 */
export default async function CancelMyBookingPage({ params, searchParams }: { params: Promise<{ ref: string }>; searchParams: Promise<{ paso?: string; resultado?: string }> }) {
    if (process.env.TANGOL_RESERVA_AUTO_ENABLED !== 'true') notFound();
    const session = await auth().catch(() => null);
    const email = session?.user?.email;
    if (!email) redirect('/mi-cuenta/entrar');
    const ref = decodeURIComponent((await params).ref).slice(0, 60);
    const sp = await searchParams;
    const wa = process.env.WHATSAPP_NUMBER?.trim() || null;
    const resultado = selfCancelMessage(sp.resultado);
    const preview = resultado ? null : await previewSelfCancel(ref, email, accountSelfCancelDeps()).catch((e) => {
        console.error('[mi-cuenta] cancelar (vista):', (e as Error)?.message ?? e);
        return null;
    });
    if (!resultado && !preview) notFound();
    if (resultado && !(await esTitular(ref, email, accountSelfCancelDeps()))) notFound(); // REQ-12267: el aviso solo sobre una reserva propia
    const volver = <Link href="/mi-cuenta/reservas" className="mt-6 inline-block text-sm text-[#008DFF] underline">Volver a Mis reservas</Link>;
    let body: React.ReactNode;
    if (resultado) {
        body = <><p className="mt-4 text-[#D5DCEE]">{resultado}</p>{sp.resultado !== 'ok' && sp.resultado !== 'duplicate' && sp.resultado !== 'review' && <a href={milaHref(wa, ref, 'ayuda')} target="_blank" rel="noopener noreferrer" className={`${BTN} mt-4 bg-[#008DFF] text-white`}>Escribirle a Mila</a>}</>;
    } else if (preview!.action === 'advisor') {
        body = <><p className="mt-4 text-[#D5DCEE]">{preview!.reason}</p><a href={milaHref(wa, ref, 'ayuda')} target="_blank" rel="noopener noreferrer" className={`${BTN} mt-4 bg-[#008DFF] text-white`}>Escribirle a Mila</a></>;
    } else if (sp.paso !== 'confirmar') {
        body = (
            <>
                <p className="mt-4 text-[#D5DCEE]">¿Y si mejor cambias la fecha? Mila te ayuda a buscar otro día para la misma experiencia, sin perder tu lugar.</p>
                <div className="mt-5 flex flex-wrap gap-3">
                    <a href={milaHref(wa, ref, 'fecha')} target="_blank" rel="noopener noreferrer" className={`${BTN} bg-[#008DFF] text-white`}>Cambiar la fecha con Mila</a>
                    <Link href={`/mi-cuenta/reservas/${encodeURIComponent(ref)}/cancelar?paso=confirmar`} className={`${BTN} border border-white/20 text-[#D5DCEE]`}>No, quiero cancelar</Link>
                </div>
            </>
        );
    } else {
        body = (
            <>
                <p className="mt-4 text-[#D5DCEE]">Puedes cancelar sin cargo hasta el {preview!.deadlineLabel}. Al confirmar, cancelamos tu reserva con el operador y te enviamos la confirmación por correo. {REEMBOLSO_TOTAL}</p>
                <form method="post" action={`/api/mi-cuenta/reservas/${encodeURIComponent(ref)}/cancelar`} className="mt-5">
                    <button type="submit" className={`${BTN} bg-[#C12909] text-white`}>Sí, cancelar mi reserva</button>
                </form>
            </>
        );
    }
    return (
        <>
            <Navbar />
            <main className="tp-dark min-h-screen">
                <section className="mx-auto w-full max-w-2xl px-4 py-16">
                    <nav className="font-data mb-2.5 flex gap-4 text-xs uppercase tracking-[0.3em] text-[#008DFF]">
                        <Link href="/mi-cuenta/reservas">Mis reservas</Link><span className="text-white">Cancelar</span>
                    </nav>
                    <h1 className="font-display text-3xl font-bold text-white">Cancelar mi reserva</h1>
                    <p className="mt-2 font-data text-xs uppercase tracking-wider text-[#9AAEE0]">Reserva · {ref}</p>
                    {body}
                    <div>{volver}</div>
                </section>
            </main>
        </>
    );
}
