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
import { cookies, headers } from 'next/headers';
import { folioPropio, nombreCookieFolio } from '@/trips/lib/folio-cookie';
import { addonsPickOn } from '@/trips/lib/addon-pick';
import { cartAddOn, cartFlags } from '@/cart/lib/flags';
import { cartCopy, cartLang } from '@/cart/lib/copy';
import { CART_COOKIE } from '@/cart/lib/priced-piece';
import { parseTripPieceQuery, tripPieceHref } from '@/cart/lib/trip-piece';
import { intentoDeQuery, reservaConfirmadaView } from '@/booking/lib/reserva-confirmada';
import { MilaChat } from '@/components/reserva/MilaChat';
import { milaArmaGracias } from '@/booking/mila-arma'; // REQ-11808
import { loadReservaEnLinea, reservaConfirmadaIo } from '@/booking/reserva-confirmada-load';

export const metadata: Metadata = { title: 'Gracias' /* REQ-11273: el template pone la marca */, robots: { index: false, follow: false } };

/** Thank you page de la solicitud (documento 2024); REQ-11335: confirmación de la reserva en línea de Tangol. */
export default async function ThanksPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
    if (!anyTripsVisible()) notFound();
    const q = await searchParams;
    const folio = /^SOL-\d{8}-[A-Z0-9]{4}$/.test(q.folio ?? '') ? q.folio! : null;
    // REQ-12263: sin la cookie de quien hizo la solicitud, la página no lee nada del folio.
    const mio = folio && (await folioPropio(process.env, folio, (await cookies()).get(nombreCookieFolio(folio))?.value)) ? folio : null;
    const back = q.volver?.startsWith('/viajes/') ? q.volver : '/tours';
    // REQ-11373: el estado real del folio (retenida, confirmando o sin tarjeta), leído en el servidor; si falla, la página de siempre.
    const lang0 = await getRouteLanguage();
    const ret = mio ? await cargarEstadoFolio(mio, lang0, await graciasIo()).then((e) => vistaGracias(e, { lang: lang0, ahoraMs: Date.now(), tarjetaFalta: q.tarjeta === 'falta', intento: intentoDe(q.n), volver: back, folio: mio }))
        .catch((e) => { console.error(`[gracias] estado del folio ${folio}:`, (e as Error).message); return null; }) : null;
    const c = tripCopy(await getRouteLanguage());
    // REQ-11227 (opción B del PO): tras solicitar un viaje de agencia, «Arma tu viaje» con sus adicionales y complementos.
    const env = process.env as Record<string, string | undefined>;
    const pieza = cartFlags(env).enabled && addonsPickOn(env.FICHA_ADDONS_ENABLED, (await headers()).get('host')) ? parseTripPieceQuery({ ...q, folio: folio ?? undefined }) : null;
    const arma = pieza ? tripPieceHref(pieza) : null;
    // REQ-12398: si vino de su carrito, regresa a «Tu viaje» para seguir con el que falta.
    const host = (await headers()).get('host');
    const cookie = cartAddOn(env, host) ? (await cookies()).get(CART_COOKIE)?.value ?? null : null;
    const conCarrito = !!cookie && await import('@/cart/carrito-deps').then((m) => m.tieneCarrito(host, cookie)).catch(() => false);
    const alViaje = conCarrito && <Link href="/arma-tu-viaje" data-volver-al-viaje className="inline-flex min-h-12 items-center rounded-full bg-[#C12909] px-6 text-base font-semibold text-white hover:bg-[#A32207]">{cartCopy(cartLang(lang0)).backToTrip}</Link>;
    const wa = process.env.WHATSAPP_NUMBER ? `https://wa.me/${process.env.WHATSAPP_NUMBER}?text=${encodeURIComponent(`Hola Travel Puzzle, mi folio es ${folio ?? ''}.`)}` : null;
    const footer = <SiteFooter contact={{ whatsapp: contactFromEnv(process.env as Record<string, string | undefined>).whatsapp, email: process.env.EMAIL_REPLY_TO, socials: contactFromEnv(process.env as Record<string, string | undefined>).socials }} helpEnabled={isHelpVisible(process.env.BOOKINGS_ENABLED)} />;

    // REQ-11335: reserva en línea (Tangol): «Tu reserva está confirmada» con el número del proveedor, como los referentes.
    const enLinea = mio ? await loadReservaEnLinea(mio, await reservaConfirmadaIo()).catch((e) => { console.error(`[gracias] reserva en línea ${folio}:`, (e as Error).message); return null; }) : null;
    if (enLinea) {
        const v = reservaConfirmadaView(enLinea, { lang: await getRouteLanguage(), intento: intentoDeQuery(q.n), thanksPath: '/viajes/gracias', backHref: '/' });
        const resto = v.kind === 'confirmada' ? await milaArmaGracias({ reserva: enLinea, lang: lang0, whatsappHref: wa, env, host: (await headers()).get('host') }) : null;
        return (
            <div className="min-h-screen bg-background">
                {v.kind === 'confirmando' && <meta httpEquiv="refresh" content={`${v.refreshSeconds};url=${v.nextHref}`} />}
                <Navbar />
                <main className="tp-dark min-h-[70vh]">
                    <section data-reserva-en-linea={v.kind} className="mx-auto max-w-xl px-4 py-20 text-center">
                        <p className="text-5xl" aria-hidden>{v.kind === 'confirmada' ? '✅' : '🧩'}</p>
                        <h1 className="font-display mt-4 text-3xl font-bold text-white md:text-4xl">{v.title}</h1>
                        <p className="mt-3 text-lg text-[#D5DCEE]">{v.lead}</p>
                        {v.kind === 'confirmada' ? (
                            <>
                                <dl className="mx-auto mt-8 max-w-md rounded-2xl bg-white/10 p-5 text-left text-white">
                                    {v.rows.map(([k, val]) => (
                                        <div key={k} className="flex justify-between gap-4 border-b border-white/10 py-2 last:border-0">
                                            <dt className="text-sm text-[#A9B6D6]">{k}</dt>
                                            <dd className="text-right text-sm font-semibold">{val}</dd>
                                        </div>
                                    ))}
                                </dl>
                                <p className="mt-4 text-sm text-[#A9B6D6]">{v.mail}</p>
                                {resto && <div className="mt-8"><MilaChat soloSinPlatica {...resto} /></div>}
                            </>
                        ) : (
                            <p className="font-data mt-6 text-sm uppercase tracking-[0.2em] text-[#A9B6D6]">{v.folio}</p>
                        )}
                        <div className="mt-8 flex flex-col items-center gap-3">
                            {alViaje}
                            {v.kind === 'confirmando' && <a href={v.nextHref} className="text-sm text-[#7CC4FF] underline">↻</a>}
                            <Link href="/" className="text-sm text-[#7CC4FF] underline">{v.back}</Link>
                        </div>
                    </section>
                </main>
                {footer}
            </div>
        );
    }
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
                            {ret.kind === 'sin_tarjeta' && <a href={ret.boton.href} className="mt-4 inline-block rounded-full bg-tp-cta px-6 py-3 text-sm font-bold text-white">{ret.boton.label}</a>}
                        </div>
                    ) : <p className="mt-3 text-lg text-[#D5DCEE]">{c.thanksLead}</p>}
                    {folio && <p className="font-data mt-6 text-sm uppercase tracking-[0.2em] text-[#A9B6D6]">{c.thanksFolio}: <span className="text-white">{folio}</span></p>}
                    <p className="mt-2 text-sm text-[#A9B6D6]">{c.thanksMail}</p>
                    <div className="mt-8 flex flex-col items-center gap-3">
                        {alViaje || arma && <Link href={arma} data-arma-tu-viaje className="rounded-full bg-[#EAF54F] px-6 py-3 text-sm font-bold text-[#0A1330]">{c.thanksBuild}</Link>}
                        {wa && <a href={wa} className="rounded-full bg-[#25D366] px-6 py-3 text-sm font-bold text-[#0A1330]">{c.thanksWa}</a>}
                        <Link href={back} className="text-sm text-[#7CC4FF] underline">{c.thanksBack}</Link>
                    </div>
                </section>
            </main>
            {footer}
        </div>
    );
}
