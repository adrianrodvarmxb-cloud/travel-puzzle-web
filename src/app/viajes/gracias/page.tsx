import type { Metadata } from 'next';
import Link from '@/components/i18n/LocalizedLink';
import { notFound } from 'next/navigation';
import { Navbar } from '@/components/layout';
import { SiteFooter } from '@/components/home/v2/SiteFooter';
import { contactFromEnv } from '@/booking/tour-summary';
import { isHelpVisible } from '@/help/lib/faq';
import { tripCopy } from '@/trips/lib/copy';
import { intentoDe, vistaGracias } from '@/reservas-proveedor/lib/gracias'; // REQ-11373
import { cargarEstadoFolio, graciasIo } from '@/reservas-proveedor/gracias-load';
import { anyTripsVisible } from '@/trips/public-load';
import { getRouteLanguage } from '@/i18n/server';
import { headers } from 'next/headers';
import { addonsPickOn } from '@/trips/lib/addon-pick';
import { cartFlags } from '@/cart/lib/flags';
import { parseTripPieceQuery, tripPieceHref } from '@/cart/lib/trip-piece';

export const metadata: Metadata = { title: 'Gracias' /* REQ-11273: el template pone la marca */, robots: { index: false, follow: false } };

/** Thank you page de la solicitud (documento 2024). */
export default async function ThanksPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
    if (!anyTripsVisible()) notFound();
    const q = await searchParams;
    const folio = /^SOL-\d{8}-[A-Z0-9]{4}$/.test(q.folio ?? '') ? q.folio! : null;
    const back = q.volver?.startsWith('/viajes/') ? q.volver : '/tours';
    // REQ-11373: el estado real del folio (retenida, confirmando o sin tarjeta), leído en el servidor; si falla, la página de siempre.
    const lang0 = await getRouteLanguage();
    const ret = folio ? await cargarEstadoFolio(folio, lang0, await graciasIo()).then((e) => vistaGracias(e, { lang: lang0, ahoraMs: Date.now(), tarjetaFalta: q.tarjeta === 'falta', intento: intentoDe(q.n), volver: back, folio }))
        .catch((e) => { console.error(`[gracias] estado del folio ${folio}:`, (e as Error).message); return null; }) : null;
    const c = tripCopy(await getRouteLanguage());
    // REQ-11227 (opción B del PO): tras solicitar un viaje de agencia, «Arma tu viaje» con sus adicionales y complementos.
    const env = process.env as Record<string, string | undefined>;
    const pieza = cartFlags(env).enabled && addonsPickOn(env.FICHA_ADDONS_ENABLED, (await headers()).get('host')) ? parseTripPieceQuery({ ...q, folio: folio ?? undefined }) : null;
    const arma = pieza ? tripPieceHref(pieza) : null;
    const wa = process.env.WHATSAPP_NUMBER ? `https://wa.me/${process.env.WHATSAPP_NUMBER}?text=${encodeURIComponent(`Hola Travel Puzzle, mi folio es ${folio ?? ''}.`)}` : null;
    return (
        <div className="min-h-screen bg-background">
            <Navbar />
            <main className="tp-dark min-h-[70vh]">
                <section className="mx-auto max-w-xl px-4 py-20 text-center">
                    <p className="text-5xl" aria-hidden>🧩</p>
                    {ret?.kind === 'confirmando' && <meta httpEquiv="refresh" content={`${ret.recargaSeg};url=${ret.siguiente}`} />}
                    <h1 className="font-display mt-4 text-3xl font-bold text-white md:text-4xl">{ret?.titulo ?? c.thanksTitle}</h1>
                    {ret ? (
                        <div data-retencion={ret.kind} className="mt-3 space-y-2 text-lg text-[#D5DCEE]">
                            {ret.lineas.map((l) => <p key={l}>{l}</p>)}
                            {ret.kind === 'sin_tarjeta' && <a href={ret.boton.href} className="mt-4 inline-block rounded-full bg-[#008DFF] px-6 py-3 text-sm font-bold text-white">{ret.boton.label}</a>}
                        </div>
                    ) : <p className="mt-3 text-lg text-[#D5DCEE]">{c.thanksLead}</p>}
                    {folio && <p className="font-data mt-6 text-sm uppercase tracking-[0.2em] text-[#A9B6D6]">{c.thanksFolio}: <span className="text-white">{folio}</span></p>}
                    <p className="mt-2 text-sm text-[#A9B6D6]">{c.thanksMail}</p>
                    <div className="mt-8 flex flex-col items-center gap-3">
                        {arma && <Link href={arma} data-arma-tu-viaje className="rounded-full bg-[#EAF54F] px-6 py-3 text-sm font-bold text-[#0A1330]">{c.thanksBuild}</Link>}
                        {wa && <a href={wa} className="rounded-full bg-[#25D366] px-6 py-3 text-sm font-bold text-[#0A1330]">{c.thanksWa}</a>}
                        <Link href={back} className="text-sm text-[#7CC4FF] underline">{c.thanksBack}</Link>
                    </div>
                </section>
            </main>
            <SiteFooter contact={{ whatsapp: contactFromEnv(process.env as Record<string, string | undefined>).whatsapp, email: process.env.EMAIL_REPLY_TO, socials: contactFromEnv(process.env as Record<string, string | undefined>).socials }} helpEnabled={isHelpVisible(process.env.BOOKINGS_ENABLED)} />
        </div>
    );
}
