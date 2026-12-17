import { NextResponse } from 'next/server';
import { loadManageView } from '@/booking/manage';
import { manageDeps } from '@/booking/manage-deps';
import { getTourSummary, contactFromEnv } from '@/booking/tour-summary';
import { describeBooking, mapsUrlFor, meetingPointText } from '@/notifications/lib/booking-email';
import { isFreeBooking } from '@/booking/lib/free-booking';
import { voucherReserva } from '@/booking/lib/voucher-reserva';
import { reservaLanguage } from '@/booking/reserva-lang';
import { getPrisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

const HEADERS = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };

/**
 * REQ-10642: voucher de la reserva por enlace, sin iniciar sesión (como GetYourGuide y Civitatis): el mismo token
 * privado del correo abre el voucher. Solo con la reserva confirmada; nunca el teléfono del operador ni el neto.
 */
export async function GET(_request: Request, ctx: { params: Promise<{ token: string }> }) {
    const { token } = await ctx.params;
    const view = await loadManageView(token, manageDeps()).catch(() => null);
    if (!view || view.status !== 'active') {
        return new NextResponse('Este voucher no está disponible. Revisa el enlace de tu reserva o escríbenos por WhatsApp.', { status: 404, headers: { ...HEADERS, 'Content-Type': 'text/plain; charset=utf-8' } });
    }
    const { record } = view;
    const lang = await reservaLanguage();
    const mailLang = lang === 'es' ? 'es' : 'en';
    const env = process.env as Record<string, string | undefined>;
    const site = (env.SITE_URL ?? '').replace(/\/+$/, '');
    const contact: { whatsapp?: string; socials: { name: string; url: string }[] } = contactFromEnv(env);
    const tour = record.tourExternalId ? await getTourSummary(getPrisma(), record.tourExternalId, mailLang).catch(() => null) : null;
    const { when, people, tourLang } = describeBooking(mailLang, { ...record, tourLanguage: record.language });
    const v = voucherReserva({
        lang,
        refNumber: record.refNumber,
        titular: `${record.firstName} ${record.lastName}`.trim(),
        tour: tour?.title ?? `Free tour ${record.tourExternalId ?? ''}`.trim(),
        operador: tour?.provider ?? null,
        when, duration: tour?.duration ?? null, tourLang, people,
        meetingPoint: meetingPointText(tour?.meetingPoint, mailLang),
        mapsUrl: mapsUrlFor(tour?.meetingPoint),
        free: isFreeBooking(record as { price?: number | null; fullPrice?: number | null }),
        manageUrl: `${site}/reserva/${encodeURIComponent(token)}`,
        logoUrl: `${site}/brand/logo-tp-oscuro.png`,
        animatedLogoUrl: `${site}/brand/logo-animado-tp-oscuro.gif`,
        iconsBaseUrl: `${site}/brand/social`,
        socials: contact.socials,
        whatsapp: contact.whatsapp ?? null,
        ...(site ? { siteUrl: site } : {}),
    });
    return new NextResponse(v.html, { status: 200, headers: { ...HEADERS, 'Content-Type': 'text/html; charset=utf-8' } });
}
