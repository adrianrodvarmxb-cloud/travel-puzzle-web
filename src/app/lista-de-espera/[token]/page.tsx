import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import type { Metadata } from 'next';
import { EmailFrame, Hero } from '@/components/booking/email-ui';
import { contactFromEnv } from '@/booking/tour-summary';
import { siteFooterFromEnv } from '@/layout/lib/site-footer';
import { whatsappUrl } from '@/notifications/lib/email-layout';
import { waitlistOn } from '@/waitlist/lib/flag';
import { linkOutcome } from '@/waitlist/lib/link';
import { entryByToken } from '@/waitlist/deps';
import { paginaListaEspera } from '@/waitlist/lib/pagina-copy';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Lista de espera', robots: { index: false, follow: false } };

interface Props {
    params: Promise<{ token: string }>;
    searchParams: Promise<{ baja?: string; hecho?: string; error?: string }>;
}

/**
 * REQ-11409 (REQ-11165, PR 4 de 4): enlace del correo «Se liberó un lugar». Vigente (2 h), lleva al paso de reserva del
 * evento; vencido, lo dice. «Ya no me interesa» pide confirmar con un botón (POST), nunca con el GET del enlace.
 */
export default async function ListaDeEsperaPage({ params, searchParams }: Props) {
    const env = process.env as Record<string, string | undefined>;
    if (!waitlistOn(env.ADULT_CONTACT_CHECK_ENABLED, (await headers()).get('host'))) redirect('/tours');
    const { token } = await params;
    const sp = await searchParams;
    const entry = await entryByToken(token).catch(() => null);
    const out = sp.hecho ? null : linkOutcome(entry, new Date(), sp.baja === '1');
    if (out?.kind === 'reserve') redirect(out.url);

    const c = contactFromEnv(env);
    const t = paginaListaEspera(entry?.idioma); // REQ-11673
    const wa = whatsappUrl(c.whatsapp, t.wa);
    const reintentar = !!sp.error; // REQ-11985: la baja no se guardó
    const texto = sp.hecho ? t.hecho : reintentar ? t.fallo : out?.kind === 'confirm-baja' ? t.baja : t.vencido;
    return (
        <EmailFrame wa={wa} socials={c.socials} site={siteFooterFromEnv(env)}>
            <Hero status={texto.status} dot="bg-[#9AAEE0]" statusText="text-[#F3F8B0]" title={texto.title} subtitle={texto.subtitle} />
            <div className="px-6 py-7">
                {reintentar || out?.kind === 'confirm-baja' ? (
                    <form method="post" action="/api/lista-espera/baja">
                        <input type="hidden" name="token" value={token} />
                        <button type="submit" className="block w-full rounded-xl bg-[#C12909] px-5 py-4 text-center text-base font-bold text-white hover:opacity-90">{t.confirmar}</button>
                    </form>
                ) : (
                    <a href="/tours" className="block w-full rounded-xl bg-[#C12909] px-5 py-4 text-center text-base font-bold text-white hover:opacity-90">{t.verTours}</a>
                )}
            </div>
        </EmailFrame>
    );
}
