import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { loadManageView } from '@/booking/manage';
import { manageDeps } from '@/booking/manage-deps';
import { getTourSummary, contactFromEnv } from '@/booking/tour-summary';
import { siteFooterFromEnv } from '@/layout/lib/site-footer';
import { mapsUrlFor, meetingPointText, calendarLinks, daysUntil } from '@/notifications/lib/booking-email';
import { whatsappUrl } from '@/notifications/lib/email-layout';
import { getPrisma } from '@/lib/prisma';
import { BookingPageView } from './BookingPageView';
import { Asistencia } from './Asistencia';
import { Voy } from './Voy';
import { BotonAvisos } from '@/components/pwa/BotonAvisos';
import { llaveVapid } from '@/pwa/lib/push';
import { puedeConfirmar } from '@/booking/lib/voy';
import { puedeResponder } from '@/booking/lib/asistencia';
import { buscarCruce } from '@/booking/cruce';
import { cruceDeps } from '@/booking/cruce-deps';
import { CRUCE_COPY } from '@/booking/lib/cruce';
import { cartFlags } from '@/cart/lib/flags';
import { tripUrl } from '@/cart/lib/links';
import { cancelNotice } from '@/booking/lib/cancel-policy';
import { showAccountInvite } from '@/accounts/lib/policy';
import { ACCOUNTS_ENABLED } from '@/lib/features';
import { auth } from '@/lib/auth';
import { reservaLanguage } from '@/booking/reserva-lang';
import { voucherHref, mensajeGuiaPerdido, type ReservaLang } from '@/booking/lib/reserva-extras';
import { reservaCopy, describeIn, cancelNoticeIn } from '@/booking/lib/reserva-copy';
import { isFreeBooking } from '@/booking/lib/free-booking';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Mi reserva', robots: { index: false, follow: false } };

/** REQ-10604 · REQ-10642: textos en el idioma de la página, voucher, «Antes de ir» y guía (fuera de la página: tsc se quedaba sin pila con tantas líneas seguidas). */
function pageParts(o: { lang: ReservaLang; token: string; ref: string; title: string; provider: string | null; duration: string | null; when: string | null; people: string; tourLang: string | null; meeting: string | null; paid: boolean; free: boolean; eventUtcDate: string | null; whatsapp?: string }) {
    const t = reservaCopy(o.lang);
    const rows: [string, string | null][] = [
        [t.rows.tour, o.title],
        [t.rows.provider, o.provider],
        [t.rows.date, o.when],
        [t.rows.duration, o.duration],
        [t.rows.tourLang, o.tourLang],
        [t.rows.people, o.people],
        [t.rows.meeting, o.meeting],
    ];
    return {
        rows,
        notice: cancelNoticeIn(o.lang, cancelNotice({ paid: o.paid, eventUtcDate: o.eventUtcDate }, new Date())),
        extras: { voucherHref: voucherHref(o.token), free: o.free, guideWa: whatsappUrl(o.whatsapp, mensajeGuiaPerdido(o.lang, o.ref, o.title)) },
    };
}

/**
 * Página privada de la reserva. Mismo lenguaje visual que los correos:
 * marco azul marino, pase tipo boarding pass, secciones numeradas, rojo de marca y burbuja de WhatsApp.
 */
export default async function ManageBookingPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ cambio?: string }> }) {
    const { token } = await params;
    const changed = (await searchParams).cambio === 'ok';
    const view = await loadManageView(token, manageDeps());
    if (!view) notFound();

    const { record, status, canCancel, offline } = view;
    // REQ-10604: la página sale en el idioma del sitio (cookie o prefijo), como GetYourGuide y Viator.
    const lang = await reservaLanguage();
    const mailLang = lang; // REQ-11540: el título y el punto de encuentro caen a inglés si no hay traducción
    const canEdit = view.canEdit && process.env.EDIT_ENABLED === 'true';
    const tour = record.tourExternalId ? await getTourSummary(getPrisma(), record.tourExternalId, mailLang).catch(() => null) : null;
    const { when, people, tourLang } = describeIn(lang, { ...record, tourLanguage: record.language });
    const title = tour?.title ?? `Free tour ${record.tourExternalId ?? ''}`;
    const meeting = meetingPointText(tour?.meetingPoint, mailLang);
    const maps = mapsUrlFor(tour?.meetingPoint);
    const contact = contactFromEnv(process.env as Record<string, string | undefined>);
    const wa = whatsappUrl(contact.whatsapp, `Hola Travel Puzzle, tengo la reserva ${record.refNumber} y tengo una duda.`);
    const active = status === 'active';
    const days = active ? daysUntil(record.eventDate, new Date()) : null;
    const pageUrl = `${(process.env.SITE_URL ?? '').replace(/\/+$/, '')}/reserva/${token}`;
    const cal = active ? calendarLinks({ title, eventDate: record.eventDate, eventUtcDate: record.eventUtcDate, duration: tour?.duration ?? null, location: meeting, details: `${reservaCopy(lang).refLabel}: ${record.refNumber}\n${pageUrl}` }) : null;
    // REQ-931: tour de pago sin pagar → «Completar el pago»; REQ-934: regla de 24 h antes de confirmar la cancelación.
    const pay = record as typeof record & { fullPrice?: number | null; paymentStatus?: string | null };
    const paid = (pay.fullPrice ?? 0) > 0 || record.price > 0;
    const payHref = process.env.PAID_TOURS_ENABLED === 'true' && pay.paymentStatus === 'pending' && ['pending_payment', 'unpaid'].includes(status) ? `/reserva/${encodeURIComponent(token)}/pago/continuar` : null;
    const { notice, extras, rows } = pageParts({ lang, token, ref: record.refNumber, title, provider: tour?.provider ?? null, duration: tour?.duration ?? null, when, people, tourLang, meeting, paid, free: isFreeBooking(pay), eventUtcDate: record.eventUtcDate, whatsapp: contact.whatsapp });
    // REQ-12446: ya terminó el tour y aún no contesta.
    const preguntar = puedeResponder({ status, eventUtcDate: record.eventUtcDate }, tour?.duration, new Date())
        && !(await getPrisma().asistenciaTour.findUnique({ where: { refNumber: record.refNumber } }).catch(() => true));
    const cruce = await buscarCruce(record, cruceDeps()).catch(() => null); // REQ-12447
    return (
        <BookingPageView
            cruce={cruce ? `${CRUCE_COPY[lang]} (${cruce})` : null}
            asistencia={preguntar ? <Asistencia token={token} lang={lang} wa={wa} />
                : puedeConfirmar({ status, eventUtcDate: record.eventUtcDate }, tour?.duration, new Date()) ? <Voy token={token} lang={lang} wa={wa} /> : null}
            avisos={active ? <BotonAvisos llave={llaveVapid(process.env.VAPID_JWK)?.publica ?? null} token={token} lang={lang} className="mx-5" /> : null}
            token={token} title={title} firstName={record.firstName} refNumber={record.refNumber}
            status={status} canCancel={canCancel} canEdit={canEdit} changed={changed} offline={offline} days={days}
            imageUrl={tour?.imageUrl ?? null} rows={rows} when={when} people={people} tourLang={tourLang}
            maps={maps} cal={cal} wa={wa} socials={contact.socials} site={siteFooterFromEnv(process.env as Record<string, string | undefined>)}
            tripUrl={tripUrl({ site: '', token, enabled: cartFlags(process.env as Record<string, string | undefined>).enabled, status })}
            payHref={payHref} cancelNotice={notice} lang={lang}
            extras={extras}
            accountInvite={showAccountInvite({ accountsEnabled: ACCOUNTS_ENABLED, signedIn: ACCOUNTS_ENABLED ? !!(await auth().catch(() => null))?.user : false })}
        />
    );
}
